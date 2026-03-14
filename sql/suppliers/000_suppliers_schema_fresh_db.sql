-- 000_suppliers_schema_fresh_db.sql
-- Fresh DB bootstrap for the "suppliers" domain only.
-- Creates: tbl_suppliers, tbl_supplier_products
--
-- Notes:
-- - This is intended for an EMPTY database (or a database where these tables do not exist).
-- - tbl_supplier_products is a junction table mapping suppliers to products.

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

START TRANSACTION;

DROP TABLE IF EXISTS `tbl_supplier_products`;
DROP TABLE IF EXISTS `tbl_suppliers`;

CREATE TABLE `tbl_suppliers` (
  `id` INT NOT NULL AUTO_INCREMENT,

  -- Basic details
  `name` VARCHAR(255) NOT NULL,
  `email` VARCHAR(255) NULL,
  `phone` VARCHAR(50) NULL,

  -- Free-form address (same UX as customers)
  `address` TEXT NULL,

  -- Optional structured location details
  `latitude` DECIMAL(10,7) NULL,
  `longitude` DECIMAL(10,7) NULL,
  `place_id` VARCHAR(191) NULL,
  `map_url` VARCHAR(500) NULL,

  `notes` TEXT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,

  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  UNIQUE KEY `suppliers_email_unique` (`email`),
  UNIQUE KEY `suppliers_phone_unique` (`phone`),
  KEY `suppliers_is_active_index` (`is_active`),
  KEY `suppliers_name_index` (`name`),
  KEY `suppliers_created_at_index` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `tbl_supplier_products` (
  `id` INT NOT NULL AUTO_INCREMENT,

  `supplier_id` INT NOT NULL,
  `product_id` INT NOT NULL,

  -- Optional supplier-specific metadata
  `supplier_sku` VARCHAR(100) NULL,
  `default_cost` DECIMAL(12,2) NULL,

  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  UNIQUE KEY `supplier_products_supplier_product_unique` (`supplier_id`, `product_id`),
  KEY `supplier_products_supplier_index` (`supplier_id`),
  KEY `supplier_products_product_index` (`product_id`),

  CONSTRAINT `fk_supplier_products_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `tbl_suppliers`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_supplier_products_product` FOREIGN KEY (`product_id`) REFERENCES `tbl_products`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

COMMIT;
