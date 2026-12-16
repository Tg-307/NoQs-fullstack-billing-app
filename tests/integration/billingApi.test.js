const request = require('supertest');
const createApp = require('../../src/app');
const billRepository = require('../../src/db/billRepository');

// Phase 3: Database Isolation Mocking — isolate API routes from persistent storage
jest.mock('../../src/db/billRepository');

describe('Phases 2 & 3: HTTP Endpoint Verification & DB Isolation Mocking', () => {
  let app;

  beforeEach(() => {
    app = createApp();
    jest.clearAllMocks();
  });

  describe('GET /api/health', () => {
    test('returns 200 OK with JSON content-type and service health schema', async () => {
      const res = await request(app).get('/api/health');

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toMatch(/application\/json/);
      expect(res.body).toEqual(
        expect.objectContaining({
          status: 'ok',
          service: 'noqs-billing-api',
          timestamp: expect.any(String),
        })
      );
    });
  });

  describe('POST /api/bills/calculate', () => {
    test('returns 200 OK with calculated breakdown for valid payload', async () => {
      const res = await request(app)
        .post('/api/bills/calculate')
        .send({
          items: [{ name: 'Coffee', price: 4.5, quantity: 2 }],
          discount: { type: 'fixed', value: 1 },
          taxRate: 10,
          splitCount: 2,
        });

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toMatch(/application\/json/);
      expect(res.body).toEqual({
        success: true,
        data: {
          subtotal: 9,
          discountAmount: 1,
          discountedSubtotal: 8,
          taxRate: 10,
          taxAmount: 0.8,
          total: 8.8,
          split: {
            splitCount: 2,
            basePerPerson: 4.4,
            shares: [4.4, 4.4],
          },
        },
      });
    });

    test('returns 400 Bad Request when items array is empty or invalid', async () => {
      const res = await request(app).post('/api/bills/calculate').send({ items: [] });

      expect(res.statusCode).toBe(400);
      expect(res.body).toEqual({
        success: false,
        error: 'items must be a non-empty array',
      });
    });
  });

  describe('POST /api/bills', () => {
    test('returns 201 Created and persists computed bill via mocked repository', async () => {
      const mockSavedBill = {
        id: 'BILL-0001',
        customerName: 'Alice',
        items: [{ name: 'Pasta', price: 15, quantity: 2 }],
        discount: null,
        subtotal: 30,
        discountAmount: 0,
        discountedSubtotal: 30,
        taxRate: 10,
        taxAmount: 3,
        total: 33,
        split: { splitCount: 1, basePerPerson: 33, shares: [33] },
        status: 'PENDING',
        createdAt: '2026-12-16T10:00:00.000Z',
      };
      billRepository.createBill.mockResolvedValue(mockSavedBill);

      const res = await request(app)
        .post('/api/bills')
        .send({
          customerName: 'Alice',
          items: [{ name: 'Pasta', price: 15, quantity: 2 }],
          taxRate: 10,
        });

      expect(res.statusCode).toBe(201);
      expect(res.headers['content-type']).toMatch(/application\/json/);
      expect(billRepository.createBill).toHaveBeenCalledTimes(1);
      expect(billRepository.createBill).toHaveBeenCalledWith(
        expect.objectContaining({
          customerName: 'Alice',
          subtotal: 30,
          taxAmount: 3,
          total: 33,
        })
      );
      expect(res.body).toEqual({
        success: true,
        data: mockSavedBill,
      });
    });

    test('returns 400 Bad Request when customerName is missing', async () => {
      const res = await request(app)
        .post('/api/bills')
        .send({
          items: [{ name: 'Pasta', price: 15, quantity: 1 }],
        });

      expect(res.statusCode).toBe(400);
      expect(billRepository.createBill).not.toHaveBeenCalled();
      expect(res.body.success).toBe(false);
    });

    test('returns 500 Internal Server Error when mocked repository rejects', async () => {
      billRepository.createBill.mockRejectedValue(new Error('DB connection lost'));

      const res = await request(app)
        .post('/api/bills')
        .send({
          customerName: 'Bob',
          items: [{ name: 'Tea', price: 3, quantity: 1 }],
        });

      expect(res.statusCode).toBe(500);
      expect(res.body).toEqual({
        success: false,
        error: 'Internal server error',
      });
    });
  });

  describe('GET /api/bills', () => {
    test('returns 200 OK with mocked list of bills', async () => {
      const mockBills = [
        { id: 'BILL-0001', customerName: 'Alice', total: 33, status: 'PENDING' },
        { id: 'BILL-0002', customerName: 'Bob', total: 15, status: 'PAID' },
      ];
      billRepository.findAllBills.mockResolvedValue(mockBills);

      const res = await request(app).get('/api/bills');

      expect(res.statusCode).toBe(200);
      expect(billRepository.findAllBills).toHaveBeenCalledTimes(1);
      expect(res.body).toEqual({
        success: true,
        count: 2,
        data: mockBills,
      });
    });
  });

  describe('GET /api/bills/:id', () => {
    test('returns 200 OK when bill exists in mocked repository', async () => {
      const mockBill = { id: 'BILL-0001', customerName: 'Alice', total: 33, status: 'PENDING' };
      billRepository.findBillById.mockResolvedValue(mockBill);

      const res = await request(app).get('/api/bills/BILL-0001');

      expect(res.statusCode).toBe(200);
      expect(billRepository.findBillById).toHaveBeenCalledWith('BILL-0001');
      expect(res.body).toEqual({ success: true, data: mockBill });
    });

    test('returns 404 Not Found when mocked repository returns null', async () => {
      billRepository.findBillById.mockResolvedValue(null);

      const res = await request(app).get('/api/bills/BILL-9999');

      expect(res.statusCode).toBe(404);
      expect(res.body).toEqual({ success: false, error: 'Bill not found' });
    });
  });

  describe('PATCH /api/bills/:id/status', () => {
    test('returns 200 OK when updating status to PAID', async () => {
      const updatedBill = { id: 'BILL-0001', status: 'PAID' };
      billRepository.updateBillStatus.mockResolvedValue(updatedBill);

      const res = await request(app)
        .patch('/api/bills/BILL-0001/status')
        .send({ status: 'PAID' });

      expect(res.statusCode).toBe(200);
      expect(billRepository.updateBillStatus).toHaveBeenCalledWith('BILL-0001', 'PAID');
      expect(res.body).toEqual({ success: true, data: updatedBill });
    });

    test('returns 400 Bad Request for invalid status value', async () => {
      const res = await request(app)
        .patch('/api/bills/BILL-0001/status')
        .send({ status: 'ARCHIVED' });

      expect(res.statusCode).toBe(400);
      expect(billRepository.updateBillStatus).not.toHaveBeenCalled();
    });

    test('returns 404 Not Found when bill to update does not exist', async () => {
      billRepository.updateBillStatus.mockResolvedValue(null);

      const res = await request(app)
        .patch('/api/bills/BILL-9999/status')
        .send({ status: 'CANCELLED' });

      expect(res.statusCode).toBe(404);
    });
  });

  describe('DELETE /api/bills/:id', () => {
    test('returns 200 OK when bill is deleted', async () => {
      billRepository.deleteBill.mockResolvedValue(true);

      const res = await request(app).delete('/api/bills/BILL-0001');

      expect(res.statusCode).toBe(200);
      expect(billRepository.deleteBill).toHaveBeenCalledWith('BILL-0001');
      expect(res.body).toEqual({ success: true, message: 'Bill deleted' });
    });

    test('returns 404 Not Found when bill does not exist', async () => {
      billRepository.deleteBill.mockResolvedValue(false);

      const res = await request(app).delete('/api/bills/BILL-9999');

      expect(res.statusCode).toBe(404);
    });
  });

  describe('Fallback 404 handler', () => {
    test('returns 404 JSON for unknown API paths', async () => {
      const res = await request(app).get('/api/non-existent');

      expect(res.statusCode).toBe(404);
      expect(res.body).toEqual({ success: false, error: 'Route not found' });
    });
  });
});
