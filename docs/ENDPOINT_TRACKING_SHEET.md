# NoQs Billing Platform — Automated Testing Pipeline & Endpoint Tracking Sheet

## 1. Automated Test Execution Codebase File Matrix

| Layer / Phase | File Path | Purpose |
| :--- | :--- | :--- |
| **Core Business Logic** | `src/utils/billingCalculator.js` | Subtotal, percentage/fixed discounts, tax additions, and cent-accurate split-billing calculators |
| **Database Layer** | `src/db/billRepository.js` | Persistent storage interface (`createBill`, `findBillById`, `findAllBills`, `updateBillStatus`, `deleteBill`) |
| **API Routing** | `src/routes/billingRoutes.js` | Express router for health, calculation, and CRUD billing endpoints |
| **App Factory** | `src/app.js` | Express application factory (isolated from `app.listen` for Supertest) |
| **Server Entrypoint** | `src/server.js` | Production HTTP server listener |
| **Phase 1: Unit Tests** | `tests/unit/billingCalculator.test.js` | Jest unit test blocks for all calculator functions and edge cases |
| **Phases 2 & 3: Integration Tests** | `tests/integration/billingApi.test.js` | Supertest HTTP endpoint verification with `jest.mock` DB isolation |
| **Pipeline Orchestrator** | `scripts/run-pipeline.js` | Runs unit, integration, coverage, and JSON report generation sequentially |

---

## 2. Endpoint Request Evaluation Tracking Sheet

| Endpoint | Method | Expected Status | Required Headers | Request Payload | Expected JSON Response Schema | DB Isolation Mock |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `/api/health` | `GET` | `200 OK` | `Content-Type: application/json` | N/A | `{ status: 'ok', service: 'noqs-billing-api', timestamp: string }` | None required |
| `/api/bills/calculate` | `POST` | `200 OK` / `400` | `Content-Type: application/json` | `{ items, discount?, taxRate?, splitCount? }` | `{ success: true, data: { subtotal, discountAmount, discountedSubtotal, taxRate, taxAmount, total, split } }` | None required (pure logic) |
| `/api/bills` | `POST` | `201 Created` / `400` / `500` | `Content-Type: application/json` | `{ customerName, items, discount?, taxRate?, splitCount? }` | `{ success: true, data: { id, customerName, ..., status, createdAt } }` | `billRepository.createBill` |
| `/api/bills` | `GET` | `200 OK` | `Content-Type: application/json` | N/A | `{ success: true, count: number, data: Bill[] }` | `billRepository.findAllBills` |
| `/api/bills/:id` | `GET` | `200 OK` / `404` | `Content-Type: application/json` | N/A | `{ success: true, data: Bill }` or `{ success: false, error: 'Bill not found' }` | `billRepository.findBillById` |
| `/api/bills/:id/status` | `PATCH` | `200 OK` / `400` / `404` | `Content-Type: application/json` | `{ status: 'PENDING' \| 'PAID' \| 'CANCELLED' }` | `{ success: true, data: Bill }` | `billRepository.updateBillStatus` |
| `/api/bills/:id` | `DELETE` | `200 OK` / `404` | `Content-Type: application/json` | N/A | `{ success: true, message: 'Bill deleted' }` | `billRepository.deleteBill` |
| `/api/non-existent` | `GET` | `404 Not Found` | `Content-Type: application/json` | N/A | `{ success: false, error: 'Route not found' }` | N/A |
