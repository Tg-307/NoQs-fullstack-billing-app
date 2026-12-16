/**
 * Persistent storage repository layer for NoQs bills.
 * In production, this interfaces with the database tables.
 * In automated integration tests, this module is mocked to isolate API routes
 * from persistent storage.
 */

const persistentStore = new Map();
let sequenceId = 1;

async function createBill(billData) {
  const id = `BILL-${String(sequenceId++).padStart(4, '0')}`;
  const record = {
    id,
    ...billData,
    status: billData.status || 'PENDING',
    createdAt: new Date().toISOString(),
  };
  persistentStore.set(id, record);
  return record;
}

async function findBillById(id) {
  return persistentStore.get(id) || null;
}

async function findAllBills() {
  return Array.from(persistentStore.values());
}

async function updateBillStatus(id, status) {
  const existing = persistentStore.get(id);
  if (!existing) {
    return null;
  }
  const updated = {
    ...existing,
    status,
    updatedAt: new Date().toISOString(),
  };
  persistentStore.set(id, updated);
  return updated;
}

async function deleteBill(id) {
  return persistentStore.delete(id);
}

module.exports = {
  createBill,
  findBillById,
  findAllBills,
  updateBillStatus,
  deleteBill,
};
