-- 003_payment_methods_table.sql
-- Creates tbl_payment_methods used by POS checkout and settings.

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

START TRANSACTION;

CREATE TABLE IF NOT EXISTS `tbl_payment_methods` (
  `id` INT NOT NULL AUTO_INCREMENT,

  `name` VARCHAR(191) NOT NULL,
  `slug` VARCHAR(64) NOT NULL,

  -- percentage rate charged by payment provider (e.g., 2.50)
  `rate` DECIMAL(8,2) NOT NULL DEFAULT 0.00,

  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `image` VARCHAR(191) NULL,

  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  UNIQUE KEY `payment_methods_slug_unique` (`slug`),
  KEY `payment_methods_is_active_index` (`is_active`),
  KEY `payment_methods_created_at_index` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

COMMIT;
