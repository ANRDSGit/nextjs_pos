-- 000_offers_schema_fresh_db.sql
-- Fresh DB bootstrap for the "offers" domain.
-- Creates:
--  - tbl_offers
--  - tbl_offer_product
--  - tbl_offer_product_category
--  - tbl_offer_supplier
--
-- Notes:
-- - Intended for an EMPTY database (or a database where these tables do not exist).
-- - Requires existing product tables:
--    - tbl_products
--    - tbl_product_categories
-- - If you use supplier-level offers, also requires:
--    - tbl_suppliers

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

START TRANSACTION;

DROP TABLE IF EXISTS `tbl_offer_supplier`;
DROP TABLE IF EXISTS `tbl_offer_product_category`;
DROP TABLE IF EXISTS `tbl_offer_product`;
DROP TABLE IF EXISTS `tbl_offers`;

CREATE TABLE `tbl_offers` (
  `id` INT NOT NULL AUTO_INCREMENT,

  `title` VARCHAR(191) NOT NULL,
  `description` TEXT NULL,

  `start_date` DATETIME NOT NULL,
  `expiration_date` DATETIME NULL,

  `offer_type` ENUM('percentage', 'fixed') NOT NULL DEFAULT 'percentage',
  `bulk_offer` DECIMAL(12,2) NULL,

  `is_active` TINYINT(1) NOT NULL DEFAULT 1,

  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  KEY `offers_is_active_index` (`is_active`),
  KEY `offers_start_date_index` (`start_date`),
  KEY `offers_expiration_date_index` (`expiration_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `tbl_offer_product` (
  `id` INT NOT NULL AUTO_INCREMENT,

  `offer_id` INT NOT NULL,
  `product_id` INT NOT NULL,

  -- Override discount amount. When NULL, fall back to tbl_offers.bulk_offer.
  -- Interpretation depends on tbl_offers.offer_type:
  --  - percentage: 0..100
  --  - fixed: 0..(price)
  `offer_amount` DECIMAL(12,2) NULL,

  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  UNIQUE KEY `offer_product_offer_product_unique` (`offer_id`, `product_id`),
  KEY `offer_product_offer_index` (`offer_id`),
  KEY `offer_product_product_index` (`product_id`),

  CONSTRAINT `fk_offer_product_offer` FOREIGN KEY (`offer_id`) REFERENCES `tbl_offers`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_offer_product_product` FOREIGN KEY (`product_id`) REFERENCES `tbl_products`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `tbl_offer_product_category` (
  `id` INT NOT NULL AUTO_INCREMENT,

  `offer_id` INT NOT NULL,
  `product_category_id` INT NOT NULL,

  -- Override discount amount. When NULL, fall back to tbl_offers.bulk_offer.
  `offer_amount` DECIMAL(12,2) NULL,

  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  UNIQUE KEY `offer_product_category_offer_category_unique` (`offer_id`, `product_category_id`),
  KEY `offer_product_category_offer_index` (`offer_id`),
  KEY `offer_product_category_category_index` (`product_category_id`),

  CONSTRAINT `fk_offer_product_category_offer` FOREIGN KEY (`offer_id`) REFERENCES `tbl_offers`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_offer_product_category_category` FOREIGN KEY (`product_category_id`) REFERENCES `tbl_product_categories`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `tbl_offer_supplier` (
  `id` INT NOT NULL AUTO_INCREMENT,

  `offer_id` INT NOT NULL,
  `supplier_id` INT NOT NULL,

  -- Override discount amount. When NULL, fall back to tbl_offers.bulk_offer.
  -- Interpretation depends on tbl_offers.offer_type:
  --  - percentage: 0..100
  --  - fixed: 0..(price)
  `offer_amount` DECIMAL(12,2) NULL,

  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  UNIQUE KEY `offer_supplier_offer_supplier_unique` (`offer_id`, `supplier_id`),
  KEY `offer_supplier_offer_index` (`offer_id`),
  KEY `offer_supplier_supplier_index` (`supplier_id`),

  CONSTRAINT `fk_offer_supplier_offer` FOREIGN KEY (`offer_id`) REFERENCES `tbl_offers`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_offer_supplier_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `tbl_suppliers`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

COMMIT;
