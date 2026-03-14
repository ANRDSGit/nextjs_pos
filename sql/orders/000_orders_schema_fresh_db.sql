-- 000_orders_schema_fresh_db.sql
-- Fresh DB bootstrap for POS orders domain.
-- Creates:
--  - tbl_order_histories
--  - tbl_order_returns
--
-- Notes:
-- - Intended for an EMPTY database (or a database where these tables do not exist).
-- - If you already have legacy order tables, use migrations/ALTER scripts instead.

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

START TRANSACTION;

CREATE TABLE IF NOT EXISTS `tbl_order_histories` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `order_number` VARCHAR(100) NOT NULL,

  `customer_id` INT NULL,
  `user_id` INT NULL,

  `subtotal` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `tax_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `discount_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `total_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `paid_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `change_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `payment_method` VARCHAR(191) NULL,

  `status` VARCHAR(50) NOT NULL DEFAULT 'completed',
  `notes` TEXT NULL,

  -- JSON snapshot of cart lines at time of sale
  `products_data` LONGTEXT NULL,

  `commission` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `net_revenue` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `completed_at` DATETIME NULL,

  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  UNIQUE KEY `order_histories_order_number_unique` (`order_number`),
  KEY `order_histories_customer_index` (`customer_id`),
  KEY `order_histories_user_index` (`user_id`),
  KEY `order_histories_status_index` (`status`),
  KEY `order_histories_created_at_index` (`created_at`),

  CONSTRAINT `fk_order_histories_customer` FOREIGN KEY (`customer_id`) REFERENCES `tbl_customers`(`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_order_histories_user` FOREIGN KEY (`user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tbl_order_returns` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `order_history_id` BIGINT NOT NULL,
  `return_number` VARCHAR(100) NOT NULL,
  `user_id` INT NULL,

  `refund_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `items_data` LONGTEXT NULL,
  `reason` VARCHAR(191) NULL,

  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  UNIQUE KEY `order_returns_return_number_unique` (`return_number`),
  KEY `order_returns_order_history_index` (`order_history_id`),
  KEY `order_returns_user_index` (`user_id`),
  KEY `order_returns_created_at_index` (`created_at`),

  CONSTRAINT `fk_order_returns_order_history` FOREIGN KEY (`order_history_id`) REFERENCES `tbl_order_histories`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_order_returns_user` FOREIGN KEY (`user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

COMMIT;
