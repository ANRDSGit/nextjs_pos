-- 000_customers_schema_fresh_db.sql
-- Fresh DB bootstrap for the "customers" domain only.
-- Creates: tbl_customers, tbl_customer_credit_ledger
--
-- Notes:
-- - This is intended for an EMPTY database (or a database where these tables do not exist).
-- - If you already have legacy customer tables, use migrations/ALTER scripts instead.

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

START TRANSACTION;

DROP TABLE IF EXISTS `tbl_customer_credit_ledger`;
DROP TABLE IF EXISTS `tbl_customers`;

CREATE TABLE `tbl_customers` (
  `id` INT NOT NULL AUTO_INCREMENT,

  -- Basic info
  `name` VARCHAR(191) NOT NULL,
  `email` VARCHAR(191) NULL,
  `phone` VARCHAR(50) NULL,

  -- Free-form address for quick entry (keeps compatibility with existing app usage)
  `address` TEXT NULL,

  -- Optional structured location details
  -- Map connectivity
  `latitude` DECIMAL(10,7) NULL,
  `longitude` DECIMAL(10,7) NULL,
  `place_id` VARCHAR(191) NULL,
  `map_url` VARCHAR(500) NULL,

  -- Credit feature (interpreted as: how much the customer OWES on credit)
  `credit_enabled` TINYINT(1) NOT NULL DEFAULT 0,
  `credit_limit` DECIMAL(12,2) NULL,
  `credit_balance` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `notes` TEXT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,

  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  UNIQUE KEY `customers_email_unique` (`email`),
  UNIQUE KEY `customers_phone_unique` (`phone`),
  KEY `customers_is_active_index` (`is_active`),
  KEY `customers_name_index` (`name`),
  KEY `customers_credit_enabled_index` (`credit_enabled`),
  KEY `customers_created_at_index` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `tbl_customer_credit_ledger` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `customer_id` INT NOT NULL,

  -- Signed delta (positive increases amount owed; negative reduces it)
  `amount_delta` DECIMAL(12,2) NOT NULL,
  `balance_after` DECIMAL(12,2) NOT NULL,

  `action` VARCHAR(50) NOT NULL,
  `reference_type` VARCHAR(50) NULL,
  `reference_id` BIGINT NULL,
  `note` VARCHAR(255) NULL,

  `created_by_user_id` INT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),
  KEY `customer_credit_ledger_customer_index` (`customer_id`),
  KEY `customer_credit_ledger_created_at_index` (`created_at`),
  KEY `customer_credit_ledger_reference_index` (`reference_type`, `reference_id`),
  KEY `customer_credit_ledger_created_by_user_index` (`created_by_user_id`),

  CONSTRAINT `fk_customer_credit_ledger_customer` FOREIGN KEY (`customer_id`) REFERENCES `tbl_customers`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

COMMIT;
