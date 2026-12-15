const API_BASE = '/api';
const CLIENT_SUBDIR = '/billing';

let selectedCustomerId = null;

const el = {
  searchInput: document.getElementById('searchInput'),
  customerList: document.getElementById('customerList'),
  newCustomerForm: document.getElementById('newCustomerForm'),
  selectedCustomerTitle: document.getElementById('selectedCustomerTitle'),
  selectedBalance: document.getElementById('selectedBalance'),
  statusBanner: document.getElementById('statusBanner'),
  invoiceTableBody: document.getElementById('invoiceTableBody'),
  newInvoiceForm: document.getElementById('newInvoiceForm'),
  txList: document.getElementById('txList'),
};

function showBanner(message, isError = false) {
  el.statusBanner.textContent = message;
  el.statusBanner.className = `banner ${isError ? 'err' : 'ok'}`;
}

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-Client-Subdir': CLIENT_SUBDIR,
      ...(options.headers || {}),
    },
  });
  const body = await response.json();
  if (!response.ok) {
    throw new Error(body.error || 'Request failed');
  }
  return body.data;
}

async function loadCustomers(search = '') {
  const query = search ? `?search=${encodeURIComponent(search)}` : '';
  const customers = await apiRequest(`/customers${query}`);
  el.customerList.innerHTML = '';

  customers.forEach((customer) => {
    const li = document.createElement('li');
    if (customer.id === selectedCustomerId) {
      li.classList.add('active');
    }
    const nameSpan = document.createElement('span');
    nameSpan.textContent = `${customer.full_name} (${customer.email})`;
    const balSpan = document.createElement('strong');
    balSpan.textContent = `$${Number(customer.account_balance).toFixed(2)}`;
    li.append(nameSpan, balSpan);
    li.addEventListener('click', () => selectCustomer(customer.id));
    el.customerList.appendChild(li);
  });

  if (!selectedCustomerId && customers.length > 0) {
    await selectCustomer(customers[0].id);
  }
}

async function selectCustomer(customerId) {
  selectedCustomerId = customerId;
  const [customer, invoices, transactions] = await Promise.all([
    apiRequest(`/customers/${customerId}`),
    apiRequest(`/customers/${customerId}/invoices`),
    apiRequest(`/customers/${customerId}/transactions`),
  ]);

  el.selectedCustomerTitle.textContent = `${customer.full_name} — ${customer.email}`;
  el.selectedBalance.textContent = `Balance: $${Number(customer.account_balance).toFixed(2)}`;

  renderInvoices(invoices);
  renderTransactions(transactions);
  await loadCustomers(el.searchInput.value);
}

function renderInvoices(invoices) {
  el.invoiceTableBody.innerHTML = '';
  invoices.forEach((inv) => {
    const tr = document.createElement('tr');
    const tdNum = document.createElement('td');
    tdNum.textContent = inv.invoice_number;
    const tdDesc = document.createElement('td');
    tdDesc.textContent = inv.description;
    const tdAmt = document.createElement('td');
    tdAmt.textContent = `$${Number(inv.amount).toFixed(2)}`;
    const tdStatus = document.createElement('td');
    tdStatus.textContent = inv.status;
    const tdAction = document.createElement('td');

    if (inv.status === 'PENDING') {
      const btn = document.createElement('button');
      btn.textContent = 'Pay Now';
      btn.addEventListener('click', () => payInvoice(inv.id));
      tdAction.appendChild(btn);
    } else {
      tdAction.textContent = '—';
    }

    tr.append(tdNum, tdDesc, tdAmt, tdStatus, tdAction);
    el.invoiceTableBody.appendChild(tr);
  });
}

function renderTransactions(transactions) {
  el.txList.innerHTML = '';
  transactions.forEach((tx) => {
    const li = document.createElement('li');
    const left = document.createElement('span');
    left.textContent = `${tx.reference_code} (${tx.tx_type})`;
    const right = document.createElement('strong');
    right.textContent = `$${Number(tx.amount).toFixed(2)}`;
    li.append(left, right);
    el.txList.appendChild(li);
  });
}

async function payInvoice(invoiceId) {
  try {
    const receipt = await apiRequest(
      `/customers/${selectedCustomerId}/invoices/${invoiceId}/pay`,
      { method: 'POST' }
    );
    showBanner(`Paid ${receipt.invoiceNumber} (${receipt.referenceCode}). Remaining balance: $${receipt.remainingBalance.toFixed(2)}`);
    await selectCustomer(selectedCustomerId);
  } catch (err) {
    showBanner(err.message, true);
  }
}

el.searchInput.addEventListener('input', () => {
  loadCustomers(el.searchInput.value).catch((err) => showBanner(err.message, true));
});

el.newCustomerForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    const customer = await apiRequest('/customers', {
      method: 'POST',
      body: JSON.stringify({
        fullName: document.getElementById('custName').value,
        email: document.getElementById('custEmail').value,
        initialBalance: document.getElementById('custBalance').value,
      }),
    });
    el.newCustomerForm.reset();
    showBanner(`Created customer ${customer.full_name}.`);
    await selectCustomer(customer.id);
  } catch (err) {
    showBanner(err.message, true);
  }
});

el.newInvoiceForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!selectedCustomerId) {
    showBanner('Please select a customer first.', true);
    return;
  }
  try {
    const invoice = await apiRequest(`/customers/${selectedCustomerId}/invoices`, {
      method: 'POST',
      body: JSON.stringify({
        description: document.getElementById('invDesc').value,
        amount: document.getElementById('invAmount').value,
      }),
    });
    el.newInvoiceForm.reset();
    showBanner(`Issued invoice ${invoice.invoice_number}.`);
    await selectCustomer(selectedCustomerId);
  } catch (err) {
    showBanner(err.message, true);
  }
});

loadCustomers().catch((err) => showBanner(err.message, true));
