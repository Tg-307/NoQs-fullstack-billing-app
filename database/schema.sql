-- Secure Full-Stack Billing Ecosystem Schema
CREATE DATABASE IF NOT EXISTS billing_ecosystem
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE billing_ecosystem;

CREATE TABLE IF NOT EXISTS customers (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  account_balance DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  status ENUM('ACTIVE', 'SUSPENDED') NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS invoices (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  customer_id INT UNSIGNED NOT NULL,
  invoice_number VARCHAR(40) NOT NULL UNIQUE,
  description VARCHAR(255) NOT NULL,
  amount DECIMAL(12, 2) NOT NULL,
  status ENUM('PENDING', 'PAID', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  paid_at TIMESTAMP NULL DEFAULT NULL,
  CONSTRAINT fk_invoices_customer
    FOREIGN KEY (customer_id) REFERENCES customers(id)
    ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS billing_transactions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  customer_id INT UNSIGNED NOT NULL,
  invoice_id INT UNSIGNED NULL,
  tx_type ENUM('PAYMENT', 'CREDIT', 'REFUND') NOT NULL,
  amount DECIMAL(12, 2) NOT NULL,
  reference_code VARCHAR(64) NOT NULL UNIQUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tx_customer
    FOREIGN KEY (customer_id) REFERENCES customers(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_tx_invoice
    FOREIGN KEY (invoice_id) REFERENCES invoices(id)
    ON DELETE SET NULL ON UPDATE CASCADE
);

-- Seed sample records
INSERT IGNORE INTO customers (id, full_name, email, account_balance, status) VALUES
  (1, 'Aarav Mehta', 'aarav.mehta@example.com', 1250.00, 'ACTIVE'),
  (2, 'Priya Sharma', 'priya.sharma@example.com', 840.50, 'ACTIVE'),
  (3, 'Rohan Verma', 'rohan.verma@example.com', 320.00, 'ACTIVE');

INSERT IGNORE INTO invoices (id, customer_id, invoice_number, description, amount, status) VALUES
  (1, 1, 'INV-2026-1001', 'Cloud Compute Subscription - Dec', 249.00, 'PENDING'),
  (2, 1, 'INV-2026-1002', 'Managed Database Add-on', 99.00, 'PAID'),
  (3, 2, 'INV-2026-1003', 'API Gateway Enterprise Tier', 450.00, 'PENDING'),
  (4, 3, 'INV-2026-1004', 'Storage & CDN Overage', 75.50, 'PENDING');
