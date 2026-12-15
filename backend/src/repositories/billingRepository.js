const crypto = require('crypto');
const db = require('../config/db');

/**
 * Object-relational repository abstraction for customer billing operations.
 * Every query uses strict `?` parameterized placeholders (no string concatenation).
 */
class BillingRepository {
  constructor(database = db) {
    this.db = database;
  }

  /**
   * Lists customers with optional parameterized search filtering.
   */
  async listCustomers({ search = '', limit = 50, offset = 0 } = {}) {
    const safeLimit = Math.min(Math.max(Number.parseInt(limit, 10) || 50, 1), 100);
    const safeOffset = Math.max(Number.parseInt(offset, 10) || 0, 0);
    const trimmed = String(search || '').trim();

    if (trimmed.length > 0) {
      const pattern = `%${trimmed}%`;
      const sql = `
        SELECT id, full_name, email, account_balance, status, created_at, updated_at
        FROM customers
        WHERE full_name LIKE ? OR email LIKE ?
        ORDER BY id DESC
        LIMIT ? OFFSET ?
      `;
      return this.db.executeQuery(sql, [pattern, pattern, safeLimit, safeOffset]);
    }

    const sql = `
      SELECT id, full_name, email, account_balance, status, created_at, updated_at
      FROM customers
      ORDER BY id DESC
      LIMIT ? OFFSET ?
    `;
    return this.db.executeQuery(sql, [safeLimit, safeOffset]);
  }

  async getCustomerById(customerId) {
    const sql = `
      SELECT id, full_name, email, account_balance, status, created_at, updated_at
      FROM customers
      WHERE id = ?
      LIMIT 1
    `;
    const rows = await this.db.executeQuery(sql, [customerId]);
    return rows[0] || null;
  }

  async createCustomer({ fullName, email, initialBalance = 0 }) {
    const sql = `
      INSERT INTO customers (full_name, email, account_balance, status)
      VALUES (?, ?, ?, 'ACTIVE')
    `;
    const result = await this.db.executeQuery(sql, [fullName, email, Number(initialBalance)]);
    return this.getCustomerById(result.insertId);
  }

  async listInvoicesByCustomer(customerId) {
    const sql = `
      SELECT id, customer_id, invoice_number, description, amount, status, created_at, paid_at
      FROM invoices
      WHERE customer_id = ?
      ORDER BY created_at DESC, id DESC
    `;
    return this.db.executeQuery(sql, [customerId]);
  }

  async createInvoice({ customerId, description, amount }) {
    const invoiceNumber = `INV-${Date.now()}-${crypto.randomInt(100, 999)}`;
    const sql = `
      INSERT INTO invoices (customer_id, invoice_number, description, amount, status)
      VALUES (?, ?, ?, ?, 'PENDING')
    `;
    const result = await this.db.executeQuery(sql, [
      customerId,
      invoiceNumber,
      description,
      Number(amount),
    ]);

    const rows = await this.db.executeQuery(
      `SELECT id, customer_id, invoice_number, description, amount, status, created_at, paid_at
       FROM invoices WHERE id = ? LIMIT 1`,
      [result.insertId]
    );
    return rows[0];
  }

  async listTransactionsByCustomer(customerId) {
    const sql = `
      SELECT id, customer_id, invoice_id, tx_type, amount, reference_code, created_at
      FROM billing_transactions
      WHERE customer_id = ?
      ORDER BY created_at DESC, id DESC
    `;
    return this.db.executeQuery(sql, [customerId]);
  }

  /**
   * Executes an atomic payment transaction:
   * 1. Locks customer & invoice rows with FOR UPDATE
   * 2. Validates ownership, PENDING status, and sufficient balance
   * 3. Debits customer balance, marks invoice PAID, and records billing_transactions entry
   */
  async payInvoiceTransactional({ customerId, invoiceId }) {
    return this.db.withTransaction(async (conn) => {
      const [customerRows] = await conn.execute(
        'SELECT id, account_balance, status FROM customers WHERE id = ? FOR UPDATE',
        [customerId]
      );
      const customer = customerRows[0];
      if (!customer) {
        const err = new Error('Customer not found.');
        err.statusCode = 404;
        throw err;
      }
      if (customer.status !== 'ACTIVE') {
        const err = new Error('Customer account is not active.');
        err.statusCode = 403;
        throw err;
      }

      const [invoiceRows] = await conn.execute(
        'SELECT id, customer_id, invoice_number, amount, status FROM invoices WHERE id = ? AND customer_id = ? FOR UPDATE',
        [invoiceId, customerId]
      );
      const invoice = invoiceRows[0];
      if (!invoice) {
        const err = new Error('Invoice not found for this customer.');
        err.statusCode = 404;
        throw err;
      }
      if (invoice.status !== 'PENDING') {
        const err = new Error(`Invoice cannot be paid from status ${invoice.status}.`);
        err.statusCode = 409;
        throw err;
      }

      const currentBalance = Number(customer.account_balance);
      const invoiceAmount = Number(invoice.amount);
      if (currentBalance < invoiceAmount) {
        const err = new Error('Insufficient account balance.');
        err.statusCode = 400;
        throw err;
      }

      const newBalance = Number((currentBalance - invoiceAmount).toFixed(2));
      const referenceCode = `TX-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

      await conn.execute(
        'UPDATE customers SET account_balance = ? WHERE id = ?',
        [newBalance, customerId]
      );

      await conn.execute(
        "UPDATE invoices SET status = 'PAID', paid_at = NOW() WHERE id = ?",
        [invoiceId]
      );

      const [txResult] = await conn.execute(
        `INSERT INTO billing_transactions (customer_id, invoice_id, tx_type, amount, reference_code)
         VALUES (?, ?, 'PAYMENT', ?, ?)`,
        [customerId, invoiceId, invoiceAmount, referenceCode]
      );

      return {
        transactionId: txResult.insertId,
        referenceCode,
        customerId,
        invoiceId,
        invoiceNumber: invoice.invoice_number,
        amountPaid: invoiceAmount,
        remainingBalance: newBalance,
      };
    });
  }
}

module.exports = { BillingRepository };
