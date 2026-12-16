const express = require('express');
const { calculateBill } = require('../utils/billingCalculator');
const billRepository = require('../db/billRepository');

const router = express.Router();

const ALLOWED_STATUSES = new Set(['PENDING', 'PAID', 'CANCELLED']);

router.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'noqs-billing-api',
    timestamp: new Date().toISOString(),
  });
});

router.post('/bills/calculate', (req, res) => {
  try {
    const { items, discount = null, taxRate = 0, splitCount = 1 } = req.body || {};
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'items must be a non-empty array',
      });
    }

    const calculation = calculateBill({ items, discount, taxRate, splitCount });
    return res.status(200).json({
      success: true,
      data: calculation,
    });
  } catch (err) {
    return res.status(400).json({
      success: false,
      error: err.message,
    });
  }
});

router.post('/bills', async (req, res) => {
  try {
    const { customerName, items, discount = null, taxRate = 0, splitCount = 1 } = req.body || {};

    if (!customerName || typeof customerName !== 'string' || !customerName.trim()) {
      return res.status(400).json({
        success: false,
        error: 'customerName is required',
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'items must be a non-empty array',
      });
    }

    const calculation = calculateBill({ items, discount, taxRate, splitCount });
    const createdBill = await billRepository.createBill({
      customerName: customerName.trim(),
      items,
      discount,
      ...calculation,
    });

    return res.status(201).json({
      success: true,
      data: createdBill,
    });
  } catch (err) {
    if (err instanceof TypeError || err instanceof RangeError) {
      return res.status(400).json({
        success: false,
        error: err.message,
      });
    }
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
  }
});

router.get('/bills', async (req, res) => {
  try {
    const bills = await billRepository.findAllBills();
    return res.status(200).json({
      success: true,
      count: bills.length,
      data: bills,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
  }
});

router.get('/bills/:id', async (req, res) => {
  try {
    const bill = await billRepository.findBillById(req.params.id);
    if (!bill) {
      return res.status(404).json({
        success: false,
        error: 'Bill not found',
      });
    }
    return res.status(200).json({
      success: true,
      data: bill,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
  }
});

router.patch('/bills/:id/status', async (req, res) => {
  try {
    const { status } = req.body || {};
    if (!ALLOWED_STATUSES.has(status)) {
      return res.status(400).json({
        success: false,
        error: 'status must be one of PENDING, PAID, CANCELLED',
      });
    }

    const updated = await billRepository.updateBillStatus(req.params.id, status);
    if (!updated) {
      return res.status(404).json({
        success: false,
        error: 'Bill not found',
      });
    }

    return res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
  }
});

router.delete('/bills/:id', async (req, res) => {
  try {
    const deleted = await billRepository.deleteBill(req.params.id);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Bill not found',
      });
    }
    return res.status(200).json({
      success: true,
      message: 'Bill deleted',
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
  }
});

module.exports = router;
