const express = require('express');
const {
  parsePositiveInt,
  parsePositiveAmount,
  parseNonEmptyString,
  parseEmail,
} = require('../middleware/validateInput');

function createBillingRouter(repository) {
  const router = express.Router();

  router.get('/customers', async (req, res, next) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 100) : '';
      const limit = req.query.limit ?? 50;
      const offset = req.query.offset ?? 0;
      const customers = await repository.listCustomers({ search, limit, offset });
      res.json({ data: customers });
    } catch (err) {
      next(err);
    }
  });

  router.get('/customers/:id', async (req, res, next) => {
    try {
      const customerId = parsePositiveInt(req.params.id, 'customerId');
      const customer = await repository.getCustomerById(customerId);
      if (!customer) {
        return res.status(404).json({ error: 'Customer not found.' });
      }
      res.json({ data: customer });
    } catch (err) {
      next(err);
    }
  });

  router.post('/customers', async (req, res, next) => {
    try {
      const fullName = parseNonEmptyString(req.body.fullName, 'fullName', 120);
      const email = parseEmail(req.body.email);
      const initialBalance =
        req.body.initialBalance === undefined || req.body.initialBalance === ''
          ? 0
          : parsePositiveAmount(req.body.initialBalance, 'initialBalance');

      const customer = await repository.createCustomer({ fullName, email, initialBalance });
      res.status(201).json({ data: customer });
    } catch (err) {
      if (err && err.code === 'ER_DUP_ENTRY') {
        err.statusCode = 409;
        err.message = 'A customer with this email already exists.';
      }
      next(err);
    }
  });

  router.get('/customers/:id/invoices', async (req, res, next) => {
    try {
      const customerId = parsePositiveInt(req.params.id, 'customerId');
      const invoices = await repository.listInvoicesByCustomer(customerId);
      res.json({ data: invoices });
    } catch (err) {
      next(err);
    }
  });

  router.post('/customers/:id/invoices', async (req, res, next) => {
    try {
      const customerId = parsePositiveInt(req.params.id, 'customerId');
      const description = parseNonEmptyString(req.body.description, 'description', 255);
      const amount = parsePositiveAmount(req.body.amount, 'amount');

      const customer = await repository.getCustomerById(customerId);
      if (!customer) {
        return res.status(404).json({ error: 'Customer not found.' });
      }

      const invoice = await repository.createInvoice({ customerId, description, amount });
      res.status(201).json({ data: invoice });
    } catch (err) {
      next(err);
    }
  });

  router.get('/customers/:id/transactions', async (req, res, next) => {
    try {
      const customerId = parsePositiveInt(req.params.id, 'customerId');
      const transactions = await repository.listTransactionsByCustomer(customerId);
      res.json({ data: transactions });
    } catch (err) {
      next(err);
    }
  });

  router.post('/customers/:id/invoices/:invoiceId/pay', async (req, res, next) => {
    try {
      const customerId = parsePositiveInt(req.params.id, 'customerId');
      const invoiceId = parsePositiveInt(req.params.invoiceId, 'invoiceId');
      const receipt = await repository.payInvoiceTransactional({ customerId, invoiceId });
      res.json({ data: receipt });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = { createBillingRouter };
