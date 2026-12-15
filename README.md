# Secure Full-Stack Billing Ecosystem

Full-stack customer billing application built with **Node.js**, **Express**, **MySQL (`mysql2/promise`)**, and a **vanilla HTML/CSS/JS** customer portal.

## Architecture & Security Phases

1. **Driver Layer Linkage (`backend/src/config/db.js`, `backend/src/repositories/billingRepository.js`)**
   - Uses `mysql2/promise` connection pooling (`createPool`) and ACID transactions (`beginTransaction` / `commit` / `rollback`).
   - Replaces hardcoded arrays with live relational queries across `customers`, `invoices`, and `billing_transactions`.
2. **SQL Injection Defense (`backend/src/repositories/billingRepository.js`, `backend/src/middleware/validateInput.js`)**
   - Zero raw string concatenation in SQL statements; every query uses prepared statements (`pool.execute` / `conn.execute`) with strict `?` placeholders.
   - Route inputs are validated before reaching the repository layer.
3. **Cross-Origin CORS Isolation (`backend/src/middleware/corsConfig.js`)**
   - Enforces an explicit origin allowlist (`ALLOWED_ORIGINS`) and authorized domain subdirectory checks (`ALLOWED_ORIGIN_PATHS`, e.g. `/billing`, `/customer-portal`).
   - Rejects unauthorized origins (`CORS_ORIGIN_DENIED`) and unauthorized subdirectories (`CORS_SUBDIR_DENIED`) with HTTP `403`.

## Quick Start

1. Initialize MySQL schema and seed records:
   ```sql
   SOURCE database/schema.sql;
   ```
2. Copy `.env.example` to `.env` and set your MySQL credentials (`DB_PASSWORD`, etc.).
3. Install dependencies and start the server:
   ```bash
   npm install
   npm start
   ```
4. Open `http://localhost:4000/billing` in your browser.

## Run Automated Tests

```bash
npm test
```
