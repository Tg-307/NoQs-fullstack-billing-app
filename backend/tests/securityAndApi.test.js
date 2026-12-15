const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { BillingRepository } = require('../src/repositories/billingRepository');
const { createApp } = require('../src/app');

function startTestServer(app) {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

describe('Phase 1 & 2: Parameterized Repository & Transactions', () => {
  it('uses strict ? placeholders instead of string concatenation for search queries', async () => {
    const recordedCalls = [];
    const mockDb = {
      async executeQuery(sql, params) {
        recordedCalls.push({ sql, params });
        return [];
      },
      async withTransaction(fn) {
        return fn();
      },
    };

    const repo = new BillingRepository(mockDb);
    const sqliPayload = "'; DROP TABLE customers; --";
    await repo.listCustomers({ search: sqliPayload, limit: 10, offset: 0 });

    assert.equal(recordedCalls.length, 1);
    const { sql, params } = recordedCalls[0];
    assert.equal(sql.includes('DROP TABLE'), false);
    assert.equal(sql.includes('LIKE ?'), true);
    assert.deepEqual(params, [`%${sqliPayload}%`, `%${sqliPayload}%`, 10, 0]);
  });

  it('commits atomic payment transaction and debits balance', async () => {
    const executed = [];
    const mockConn = {
      async execute(sql, params) {
        executed.push({ sql, params });
        if (sql.includes('FROM customers')) {
          return [[{ id: 1, account_balance: 500.0, status: 'ACTIVE' }]];
        }
        if (sql.includes('FROM invoices')) {
          return [[{ id: 7, customer_id: 1, invoice_number: 'INV-7', amount: 120.5, status: 'PENDING' }]];
        }
        if (sql.includes('INSERT INTO billing_transactions')) {
          return [{ insertId: 99 }];
        }
        return [{ affectedRows: 1 }];
      },
    };

    const mockDb = {
      async executeQuery() {
        return [];
      },
      async withTransaction(work) {
        return work(mockConn);
      },
    };

    const repo = new BillingRepository(mockDb);
    const receipt = await repo.payInvoiceTransactional({ customerId: 1, invoiceId: 7 });

    assert.equal(receipt.transactionId, 99);
    assert.equal(receipt.amountPaid, 120.5);
    assert.equal(receipt.remainingBalance, 379.5);
    assert.equal(executed.length, 5);
  });

  it('rejects payment when account balance is insufficient', async () => {
    const mockConn = {
      async execute(sql) {
        if (sql.includes('FROM customers')) {
          return [[{ id: 1, account_balance: 50.0, status: 'ACTIVE' }]];
        }
        if (sql.includes('FROM invoices')) {
          return [[{ id: 7, customer_id: 1, invoice_number: 'INV-7', amount: 120.5, status: 'PENDING' }]];
        }
        return [[]];
      },
    };

    const mockDb = {
      async withTransaction(work) {
        return work(mockConn);
      },
    };

    const repo = new BillingRepository(mockDb);
    await assert.rejects(
      () => repo.payInvoiceTransactional({ customerId: 1, invoiceId: 7 }),
      (err) => err.statusCode === 400 && /Insufficient account balance/.test(err.message)
    );
  });
});

describe('Phase 2 & 3: API Validation & Cross-Origin CORS Isolation', () => {
  it('allows authorized origin and /billing subdirectory, blocks unauthorized origin/subdir', async () => {
    const fakeRepo = {
      async listCustomers() {
        return [{ id: 1, full_name: 'Aarav Mehta', email: 'aarav@example.com', account_balance: 100 }];
      },
      async createCustomer({ fullName, email, initialBalance }) {
        return { id: 2, full_name: fullName, email, account_balance: initialBalance };
      },
    };

    const app = createApp({
      repository: fakeRepo,
      corsOptions: {
        allowedOrigins: ['https://portal.example.com'],
        allowedPaths: ['/billing'],
      },
    });

    const { server, baseUrl } = await startTestServer(app);
    try {
      // 1. Authorized origin + authorized subdirectory
      const okRes = await fetch(`${baseUrl}/api/customers`, {
        headers: {
          Origin: 'https://portal.example.com',
          'X-Client-Subdir': '/billing',
        },
      });
      assert.equal(okRes.status, 200);
      assert.equal(okRes.headers.get('access-control-allow-origin'), 'https://portal.example.com');

      // 1b. Same-origin POST request (e.g. browser on http://127.0.0.1:<port>/billing)
      const sameOriginRes = await fetch(`${baseUrl}/api/customers`, {
        method: 'POST',
        headers: {
          Origin: baseUrl,
          'X-Client-Subdir': '/billing',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ fullName: 'Test User', email: 'test@example.com', initialBalance: 100 }),
      });
      assert.equal(sameOriginRes.status, 201);

      // 2. Unauthorized origin
      const badOriginRes = await fetch(`${baseUrl}/api/customers`, {
        headers: {
          Origin: 'https://evil.attacker.com',
          'X-Client-Subdir': '/billing',
        },
      });
      assert.equal(badOriginRes.status, 403);
      const badOriginBody = await badOriginRes.json();
      assert.equal(badOriginBody.code, 'CORS_ORIGIN_DENIED');

      // 3. Authorized origin but unauthorized subdirectory
      const badSubdirRes = await fetch(`${baseUrl}/api/customers`, {
        headers: {
          Origin: 'https://portal.example.com',
          'X-Client-Subdir': '/admin',
        },
      });
      assert.equal(badSubdirRes.status, 403);
      const badSubdirBody = await badSubdirRes.json();
      assert.equal(badSubdirBody.code, 'CORS_SUBDIR_DENIED');

      // 4. SQLi-shaped path parameter rejected by input validator
      const sqliParamRes = await fetch(`${baseUrl}/api/customers/1%20OR%201=1`);
      assert.equal(sqliParamRes.status, 400);
    } finally {
      server.close();
    }
  });
});
