-- 000_warranties_schema_fresh_db.sql
-- Fresh DB bootstrap for the "warranties" domain.
-- Creates:
--  - tbl_warranties
--
-- Notes:
-- - Intended for an EMPTY database (or a database where these tables do not exist).
-- - If you already have legacy warranty tables, use migrations/ALTER scripts instead.

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

START TRANSACTION;

DROP TABLE IF EXISTS `tbl_warranties`;

CREATE TABLE `tbl_warranties` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `warranty_number` VARCHAR(50) NOT NULL,

  `product_id` INT NOT NULL,
  `customer_id` INT NULL,

  -- Optional reference (invoice/order/receipt no.) from POS
  `sale_reference` VARCHAR(191) NULL,

  `start_date` DATE NOT NULL,
  `end_date` DATE NULL,

  -- ACTIVE | EXPIRED | CLAIMED | VOID
  `status` VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  `claimed_at` DATETIME NULL,

  `notes` TEXT NULL,

  `created_by_user_id` INT NULL,
  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  UNIQUE KEY `warranties_number_unique` (`warranty_number`),

  KEY `warranties_product_index` (`product_id`),
  KEY `warranties_customer_index` (`customer_id`),
  KEY `warranties_status_index` (`status`),
  KEY `warranties_end_date_index` (`end_date`),
  KEY `warranties_created_at_index` (`created_at`),

  CONSTRAINT `fk_warranties_product` FOREIGN KEY (`product_id`) REFERENCES `tbl_products`(`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_warranties_customer` FOREIGN KEY (`customer_id`) REFERENCES `tbl_customers`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

COMMIT;
