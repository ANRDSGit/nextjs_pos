-- ===================================================================
-- skypos full database import
-- Generated: 2026-02-17
--
-- This file creates the database, tables, triggers, and stored procedures
-- by concatenating the project SQL scripts in a safe order.
--
-- Import (MySQL CLI):
--   mysql -u root -p < "000_skypos_full_import.sql"
--
-- Optional: start clean (UNCOMMENT if you really want to drop):
--   -- DROP DATABASE IF EXISTS `skypos`;
-- ===================================================================

CREATE DATABASE IF NOT EXISTS `skypos` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `skypos`;

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
SET FOREIGN_KEY_CHECKS = 0;

-- ===================================================================
-- SOURCE: D:\POS\skypos\nextjs_pos\sql\orders\000_orders_schema_fresh_db.sql
-- Notes:
-- - POS sales/orders tables.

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

-- ===================================================================
-- SOURCE: D:\POS\skypos\nextjs_pos\sql\settings\003_payment_methods_table.sql
-- Notes:
-- - Payment methods used by POS checkout.

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

START TRANSACTION;

CREATE TABLE IF NOT EXISTS `tbl_payment_methods` (
  `id` INT NOT NULL AUTO_INCREMENT,

  `name` VARCHAR(191) NOT NULL,
  `slug` VARCHAR(64) NOT NULL,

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

-- ===================================================================
-- SOURCE: D:\POS\skypos\nextjs_pos\sql\products\000_products_schema_fresh_db.sql
-- Notes:
-- - Intended for an EMPTY database (or a database where these tables do not exist).
-- - If you already have legacy product tables, use migrations/ALTER scripts instead.

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

START TRANSACTION;

CREATE TABLE IF NOT EXISTS `tbl_product_categories` (
  `id` INT NOT NULL AUTO_INCREMENT,

  `name` VARCHAR(191) NOT NULL,
  `slug` VARCHAR(191) NOT NULL,
  `description` TEXT NULL,

  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  UNIQUE KEY `product_categories_slug_unique` (`slug`),
  KEY `product_categories_name_index` (`name`),
  KEY `product_categories_is_active_index` (`is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `tbl_products` (
  `id` INT NOT NULL AUTO_INCREMENT,

  `name` VARCHAR(191) NOT NULL,
  `sku` VARCHAR(100) NULL,
  `barcode` VARCHAR(100) NULL,

  -- Requested name: category
  `category` INT NULL,

  -- Requested names: base_cost / base_price
  `base_cost` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `base_price` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `is_featured` TINYINT(1) NOT NULL DEFAULT 0,

  `description` TEXT NULL,
  `url` VARCHAR(500) NULL,
  `tags` TEXT NULL,

  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  UNIQUE KEY `products_sku_unique` (`sku`),
  UNIQUE KEY `products_barcode_unique` (`barcode`),

  KEY `products_category_index` (`category`),
  KEY `products_name_index` (`name`),
  KEY `products_is_active_index` (`is_active`),

  CONSTRAINT `fk_products_category` FOREIGN KEY (`category`) REFERENCES `tbl_product_categories`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `tbl_product_variations` (
  `id` INT NOT NULL AUTO_INCREMENT,

  `product_id` INT NOT NULL,

  `sku` VARCHAR(100) NOT NULL,
  `size` VARCHAR(100) NULL,
  `color` VARCHAR(100) NULL,
  `material` VARCHAR(100) NULL,

  `cost_price` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `selling_price` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  UNIQUE KEY `product_variations_sku_unique` (`sku`),
  UNIQUE KEY `product_variations_product_attributes_unique` (`product_id`, `size`, `color`, `material`),

  KEY `product_variations_product_index` (`product_id`),

  CONSTRAINT `fk_product_variations_product` FOREIGN KEY (`product_id`) REFERENCES `tbl_products`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `tbl_product_images` (
  `id` INT NOT NULL AUTO_INCREMENT,

  `product_id` INT NOT NULL,
  `image_url` VARCHAR(500) NOT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),
  UNIQUE KEY `product_images_product_sort_unique` (`product_id`, `sort_order`),
  KEY `product_images_product_index` (`product_id`),

  CONSTRAINT `fk_product_images_product` FOREIGN KEY (`product_id`) REFERENCES `tbl_products`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `tbl_product_variation_images` (
  `id` INT NOT NULL AUTO_INCREMENT,

  `variation_id` INT NOT NULL,
  `image_url` VARCHAR(500) NOT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),
  UNIQUE KEY `product_variation_images_variation_sort_unique` (`variation_id`, `sort_order`),
  KEY `product_variation_images_variation_index` (`variation_id`),

  CONSTRAINT `fk_product_variation_images_variation` FOREIGN KEY (`variation_id`) REFERENCES `tbl_product_variations`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

COMMIT;




-- ===================================================================
-- SOURCE: D:\POS\skypos\nextjs_pos\sql\suppliers\000_suppliers_schema_fresh_db.sql
-- ===================================================================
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




-- 000_stocks_schema_fresh_db.sql
-- Fresh DB bootstrap for the "inventory / stocks" domain.
-- Creates:
--  - tbl_stocks (per-product aggregate inventory)
--  - tbl_stock_batches (FIFO/LIFO batches / receipts)
--  - tbl_stock_movements (audit trail of stock changes)
--  - tbl_product_variation_stocks (per-variation aggregate inventory)
--  - tbl_product_variation_stock_batches
--  - tbl_product_variation_stock_movements
--
-- Notes:
-- - Requires tbl_products, tbl_product_variations and tbl_suppliers to already exist.
-- - Intended for an EMPTY database (or a database where these tables do not exist).

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

START TRANSACTION;

DROP TABLE IF EXISTS `tbl_product_variation_stock_movements`;
DROP TABLE IF EXISTS `tbl_product_variation_stock_batches`;
DROP TABLE IF EXISTS `tbl_product_variation_stocks`;

DROP TABLE IF EXISTS `tbl_stock_movements`;
DROP TABLE IF EXISTS `tbl_stock_batches`;
DROP TABLE IF EXISTS `tbl_stocks`;

-- Aggregate stock per product (the UI calls this "Inventory")
CREATE TABLE `tbl_stocks` (
  `id` INT NOT NULL AUTO_INCREMENT,

  `product_id` INT NOT NULL,
  `supplier_id` INT NULL,

  `quantity` INT NOT NULL DEFAULT 0,
  `min_stock` INT NOT NULL DEFAULT 0,

  -- Keep as VARCHAR for flexibility (code uses values like: 'in_stock')
  `status` VARCHAR(50) NOT NULL DEFAULT 'in_stock',

  -- Convenience "current" cost/price snapshot used by GRN + POS
  `cost` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `price` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  UNIQUE KEY `stocks_product_unique` (`product_id`),

  KEY `stocks_supplier_index` (`supplier_id`),
  KEY `stocks_quantity_index` (`quantity`),

  CONSTRAINT `fk_stocks_product` FOREIGN KEY (`product_id`) REFERENCES `tbl_products`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_stocks_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `tbl_suppliers`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Individual received batches (GRN/returns/etc)
CREATE TABLE `tbl_stock_batches` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `product_id` INT NOT NULL,
  `supplier_id` INT NULL,

  `batch_reference` VARCHAR(191) NULL,

  `original_quantity` INT NOT NULL,
  `remaining_quantity` INT NOT NULL,

  `unit_cost` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `unit_price` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `received_at` DATETIME NOT NULL,

  -- Example values from code: 'purchase', 'return'
  `source_type` VARCHAR(50) NOT NULL,

  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),

  KEY `stock_batches_product_index` (`product_id`),
  KEY `stock_batches_supplier_index` (`supplier_id`),
  KEY `stock_batches_received_at_index` (`received_at`),
  KEY `stock_batches_remaining_qty_index` (`remaining_quantity`),

  CONSTRAINT `fk_stock_batches_product` FOREIGN KEY (`product_id`) REFERENCES `tbl_products`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_stock_batches_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `tbl_suppliers`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Stock movement log (purchases, sales, adjustments, returns, etc)
CREATE TABLE `tbl_stock_movements` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `product_id` INT NOT NULL,
  `stock_batch_id` BIGINT NULL,

  -- Positive numbers for IN, negative for OUT (enforced by app logic)
  `quantity` INT NOT NULL,

  `unit_cost` DECIMAL(12,2) NULL,

  -- Example values from code: 'purchase', 'return', 'sale', 'adjustment'
  `movement_type` VARCHAR(50) NOT NULL,

  `reference_type` VARCHAR(191) NULL,
  `reference_id` BIGINT NULL,

  `remaining_quantity_after` INT NULL,

  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),

  KEY `stock_movements_product_index` (`product_id`),
  KEY `stock_movements_batch_index` (`stock_batch_id`),
  KEY `stock_movements_created_at_index` (`created_at`),
  KEY `stock_movements_reference_index` (`reference_type`, `reference_id`),

  CONSTRAINT `fk_stock_movements_product` FOREIGN KEY (`product_id`) REFERENCES `tbl_products`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_stock_movements_batch` FOREIGN KEY (`stock_batch_id`) REFERENCES `tbl_stock_batches`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------
-- Per-variation inventory tables
-- -----------------------------

-- Aggregate stock per product variation
CREATE TABLE `tbl_product_variation_stocks` (
  `id` INT NOT NULL AUTO_INCREMENT,

  `variation_id` INT NOT NULL,
  `supplier_id` INT NULL,

  `quantity` INT NOT NULL DEFAULT 0,
  `min_stock` INT NOT NULL DEFAULT 0,

  `status` VARCHAR(50) NOT NULL DEFAULT 'in_stock',

  `cost` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `price` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  UNIQUE KEY `variation_stocks_variation_unique` (`variation_id`),

  KEY `variation_stocks_supplier_index` (`supplier_id`),
  KEY `variation_stocks_quantity_index` (`quantity`),

  CONSTRAINT `fk_variation_stocks_variation` FOREIGN KEY (`variation_id`) REFERENCES `tbl_product_variations`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_variation_stocks_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `tbl_suppliers`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Individual received batches (GRN/returns/etc) for variations
CREATE TABLE `tbl_product_variation_stock_batches` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `variation_id` INT NOT NULL,
  `supplier_id` INT NULL,

  `batch_reference` VARCHAR(191) NULL,

  `original_quantity` INT NOT NULL,
  `remaining_quantity` INT NOT NULL,

  `unit_cost` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `unit_price` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `received_at` DATETIME NOT NULL,

  `source_type` VARCHAR(50) NOT NULL,

  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),

  KEY `variation_stock_batches_variation_index` (`variation_id`),
  KEY `variation_stock_batches_supplier_index` (`supplier_id`),
  KEY `variation_stock_batches_received_at_index` (`received_at`),
  KEY `variation_stock_batches_remaining_qty_index` (`remaining_quantity`),

  CONSTRAINT `fk_variation_stock_batches_variation` FOREIGN KEY (`variation_id`) REFERENCES `tbl_product_variations`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_variation_stock_batches_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `tbl_suppliers`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Stock movement log for variations
CREATE TABLE `tbl_product_variation_stock_movements` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `variation_id` INT NOT NULL,
  `stock_batch_id` BIGINT NULL,

  `quantity` INT NOT NULL,

  `unit_cost` DECIMAL(12,2) NULL,

  `movement_type` VARCHAR(50) NOT NULL,

  `reference_type` VARCHAR(191) NULL,
  `reference_id` BIGINT NULL,

  `remaining_quantity_after` INT NULL,

  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),

  KEY `variation_stock_movements_variation_index` (`variation_id`),
  KEY `variation_stock_movements_batch_index` (`stock_batch_id`),
  KEY `variation_stock_movements_created_at_index` (`created_at`),
  KEY `variation_stock_movements_reference_index` (`reference_type`, `reference_id`),

  CONSTRAINT `fk_variation_stock_movements_variation` FOREIGN KEY (`variation_id`) REFERENCES `tbl_product_variations`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_variation_stock_movements_batch` FOREIGN KEY (`stock_batch_id`) REFERENCES `tbl_product_variation_stock_batches`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

COMMIT;




-- ===================================================================
-- SOURCE: D:\POS\skypos\nextjs_pos\sql\offers\000_offers_schema_fresh_db.sql
-- ===================================================================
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




-- ===================================================================
-- SOURCE: D:\POS\skypos\nextjs_pos\sql\customers\000_customers_schema_fresh_db.sql
-- ===================================================================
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




-- ===================================================================
-- SOURCE: D:\POS\skypos\nextjs_pos\sql\users\000_users_schema_fresh_db.sql
-- ===================================================================
-- 000_users_schema_fresh_db.sql
-- Fresh DB bootstrap for the "users" domain only.
-- Creates: tbl_user_accounts, tbl_user_roles, tbl_user_account_roles, tbl_user_change_logs, tbl_user_superadmin_confirmations
--
-- Notes:
-- - This is intended for an EMPTY database.
-- - If you already have legacy tables, do not run this; use migrations/ALTER scripts instead.

-- Ensure consistent connection character set/collation during import.
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

START TRANSACTION;

-- 0) Core users table
DROP TABLE IF EXISTS `tbl_user_superadmin_confirmations`;
DROP TABLE IF EXISTS `tbl_user_change_logs`;
DROP TABLE IF EXISTS `tbl_user_account_roles`;
DROP TABLE IF EXISTS `tbl_user_accounts`;
DROP TABLE IF EXISTS `tbl_user_roles`;

CREATE TABLE `tbl_user_accounts` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(191) NOT NULL,
  `email` VARCHAR(191) NULL,
  `username` VARCHAR(50) NOT NULL,
  `password` VARCHAR(255) NOT NULL,

  `email_verified_at` DATETIME NULL,
  `last_login_at` DATETIME NULL,
  `last_login_ip` VARCHAR(45) NULL,
  `failed_login_attempts` INT NOT NULL DEFAULT 0,
  `locked_until` DATETIME NULL,

  `is_active` TINYINT(1) NOT NULL DEFAULT 1,

  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  UNIQUE KEY `users_username_unique` (`username`),
  UNIQUE KEY `users_email_unique` (`email`),
  KEY `users_is_active_index` (`is_active`),
  KEY `users_locked_until_index` (`locked_until`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 1) Roles table (only names are required for this app)
CREATE TABLE `tbl_user_roles` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(191) NOT NULL,
  `guard_name` VARCHAR(191) NOT NULL DEFAULT 'web',
  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  UNIQUE KEY `roles_name_guard_name_unique` (`name`, `guard_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2) Dedicated user-role mapping (single-role-per-user enforced by UNIQUE(user_id))
CREATE TABLE `tbl_user_account_roles` (
  `user_id` INT NOT NULL,
  `role_id` INT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by_user_id` INT NULL,

  PRIMARY KEY (`user_id`, `role_id`),
  UNIQUE KEY `user_roles_user_unique` (`user_id`),
  KEY `user_roles_role_id_index` (`role_id`),
  KEY `user_roles_created_by_index` (`created_by_user_id`),

  CONSTRAINT `fk_user_roles_user` FOREIGN KEY (`user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_user_roles_role` FOREIGN KEY (`role_id`) REFERENCES `tbl_user_roles`(`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_user_roles_created_by` FOREIGN KEY (`created_by_user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3) Audit log table for user changes
CREATE TABLE `tbl_user_change_logs` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `target_user_id` INT NOT NULL,
  `changed_by_user_id` INT NOT NULL,
  `action` VARCHAR(50) NOT NULL,
  `old_values` JSON NULL,
  `new_values` JSON NULL,
  `change_reason` VARCHAR(255) NULL,
  `changed_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),
  KEY `user_change_logs_target_index` (`target_user_id`),
  KEY `user_change_logs_changed_by_index` (`changed_by_user_id`),
  KEY `user_change_logs_changed_at_index` (`changed_at`),

  CONSTRAINT `fk_user_change_logs_target_user` FOREIGN KEY (`target_user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_user_change_logs_changed_by_user` FOREIGN KEY (`changed_by_user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4) Confirmation tokens to gate privileged changes
CREATE TABLE `tbl_user_superadmin_confirmations` (
  `token` CHAR(36) NOT NULL,
  `super_admin_user_id` INT NOT NULL,
  `issued_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `expires_at` DATETIME NOT NULL,
  `used_at` DATETIME NULL,

  PRIMARY KEY (`token`),
  KEY `superadmin_confirmations_user_index` (`super_admin_user_id`),
  KEY `superadmin_confirmations_expires_index` (`expires_at`),

  CONSTRAINT `fk_superadmin_confirmations_user` FOREIGN KEY (`super_admin_user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

COMMIT;

-- 5) DB-level enforcement: restrict roles to the fixed set.
-- This prevents the app (or any client) from creating/renaming/deleting roles.
--
-- After running this file, insert the roles manually (example below).
-- NOTE: Triggers cannot be created inside a transaction; they are defined after COMMIT.

DROP TRIGGER IF EXISTS `trg_user_roles_validate_insert`;
DROP TRIGGER IF EXISTS `trg_user_roles_validate_update`;
DROP TRIGGER IF EXISTS `trg_user_roles_prevent_delete`;
DROP TRIGGER IF EXISTS `trg_user_account_roles_prevent_superadmin_assign`;

DELIMITER //

CREATE TRIGGER `trg_user_roles_validate_insert`
BEFORE INSERT ON `tbl_user_roles`
FOR EACH ROW
BEGIN
  -- normalize guard_name
  IF NEW.guard_name IS NULL OR (NEW.guard_name COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SET NEW.guard_name = 'web';
  END IF;

  IF (NEW.guard_name COLLATE utf8mb4_unicode_ci) <> ('web' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid guard_name. Only web is allowed.';
  END IF;

  IF (NEW.name COLLATE utf8mb4_unicode_ci) NOT IN (
    ('super_admin' COLLATE utf8mb4_unicode_ci),
    ('admin' COLLATE utf8mb4_unicode_ci),
    ('cashier' COLLATE utf8mb4_unicode_ci)
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid role. Only super_admin, admin, cashier are allowed.';
  END IF;
END//

CREATE TRIGGER `trg_user_roles_validate_update`
BEFORE UPDATE ON `tbl_user_roles`
FOR EACH ROW
BEGIN
  -- prevent renaming / changing guard
  IF (NEW.guard_name COLLATE utf8mb4_unicode_ci) <> (OLD.guard_name COLLATE utf8mb4_unicode_ci)
     OR (NEW.name COLLATE utf8mb4_unicode_ci) <> (OLD.name COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Roles are fixed and cannot be renamed or moved to another guard.';
  END IF;

  IF (NEW.guard_name COLLATE utf8mb4_unicode_ci) <> ('web' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid guard_name. Only web is allowed.';
  END IF;

  IF (NEW.name COLLATE utf8mb4_unicode_ci) NOT IN (
    ('super_admin' COLLATE utf8mb4_unicode_ci),
    ('admin' COLLATE utf8mb4_unicode_ci),
    ('cashier' COLLATE utf8mb4_unicode_ci)
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid role. Only super_admin, admin, cashier are allowed.';
  END IF;
END//

CREATE TRIGGER `trg_user_roles_prevent_delete`
BEFORE DELETE ON `tbl_user_roles`
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Roles are fixed and cannot be deleted.';
END//

-- Prevent creating new super_admin mappings via app flows.
-- Allow only manual provisioning (created_by_user_id IS NULL).
CREATE TRIGGER `trg_user_account_roles_prevent_superadmin_assign`
BEFORE INSERT ON `tbl_user_account_roles`
FOR EACH ROW
BEGIN
  DECLARE v_super_role_id INT;

  SELECT id INTO v_super_role_id
  FROM tbl_user_roles
  WHERE name = ('super_admin' COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
  LIMIT 1;

  IF v_super_role_id IS NOT NULL
    AND NEW.role_id = v_super_role_id
    AND NEW.created_by_user_id IS NOT NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'super_admin role can only be assigned via manual provisioning';
  END IF;
END//

DELIMITER ;

-- Manual role inserts (run once):
-- INSERT INTO tbl_user_roles (name, guard_name, created_at, updated_at)
-- VALUES
--   ('super_admin', 'web', NOW(), NOW()),
--   ('admin', 'web', NOW(), NOW()),
--   ('cashier', 'web', NOW(), NOW());




-- ===================================================================
-- SOURCE: D:\POS\skypos\nextjs_pos\sql\products\001_products_stored_procedures.sql
-- ===================================================================
-- 001_products_stored_procedures.sql
-- Stored procedures for product category/product/variation/image CRUD.

-- Categories
DROP PROCEDURE IF EXISTS `sp_product_category_create`;
DROP PROCEDURE IF EXISTS `sp_product_category_update`;
DROP PROCEDURE IF EXISTS `sp_product_category_delete`;
DROP PROCEDURE IF EXISTS `sp_product_category_get_by_id`;
DROP PROCEDURE IF EXISTS `sp_product_category_list`;

-- Products
DROP PROCEDURE IF EXISTS `sp_product_create`;
DROP PROCEDURE IF EXISTS `sp_product_update`;
DROP PROCEDURE IF EXISTS `sp_product_delete`;
DROP PROCEDURE IF EXISTS `sp_product_get_by_id`;
DROP PROCEDURE IF EXISTS `sp_product_list`;

-- Variations
DROP PROCEDURE IF EXISTS `sp_product_variation_create`;
DROP PROCEDURE IF EXISTS `sp_product_variation_update`;
DROP PROCEDURE IF EXISTS `sp_product_variation_delete`;
DROP PROCEDURE IF EXISTS `sp_product_variation_list_by_product`;

-- Images
DROP PROCEDURE IF EXISTS `sp_product_image_add`;
DROP PROCEDURE IF EXISTS `sp_product_image_delete`;
DROP PROCEDURE IF EXISTS `sp_product_variation_image_add`;
DROP PROCEDURE IF EXISTS `sp_product_variation_image_delete`;

DELIMITER $$

-- -------------------------
-- Categories
-- -------------------------
CREATE PROCEDURE `sp_product_category_create`(
  IN p_name VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_slug VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_description TEXT,
  IN p_is_active TINYINT
)
BEGIN
  DECLARE v_new_id INT;
  DECLARE v_slug VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  IF p_name IS NULL OR (p_name COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Category name is required';
  END IF;

  -- If slug not provided, generate a simple one.
  SET v_slug = NULLIF(p_slug, '');
  IF v_slug IS NULL THEN
    SET v_slug = LOWER(REPLACE(p_name, ' ', '-'));
  END IF;

  INSERT INTO tbl_product_categories(
    name,
    slug,
    description,
    is_active,
    created_at,
    updated_at
  ) VALUES (
    p_name,
    v_slug,
    p_description,
    IFNULL(p_is_active, 1),
    NOW(),
    NOW()
  );

  SET v_new_id = LAST_INSERT_ID();
  SELECT v_new_id AS category_id;
END$$

CREATE PROCEDURE `sp_product_category_update`(
  IN p_category_id INT,
  IN p_name VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_slug VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_description TEXT,
  IN p_is_active TINYINT
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_product_categories WHERE id = p_category_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Category not found';
  END IF;

  UPDATE tbl_product_categories
  SET
    name = COALESCE(p_name, name),
    slug = CASE WHEN p_slug IS NULL THEN slug ELSE NULLIF(p_slug, '') END,
    description = COALESCE(p_description, description),
    is_active = COALESCE(p_is_active, is_active),
    updated_at = NOW()
  WHERE id = p_category_id;

  SELECT p_category_id AS category_id;
END$$

CREATE PROCEDURE `sp_product_category_delete`(
  IN p_category_id INT
)
BEGIN
  -- Products will be set to NULL category due to FK ON DELETE SET NULL.
  DELETE FROM tbl_product_categories WHERE id = p_category_id;
  SELECT ROW_COUNT() AS affected_rows;
END$$

CREATE PROCEDURE `sp_product_category_get_by_id`(
  IN p_category_id INT
)
BEGIN
  SELECT c.*
  FROM tbl_product_categories c
  WHERE c.id = p_category_id
  LIMIT 1;
END$$

CREATE PROCEDURE `sp_product_category_list`(
  IN p_page INT,
  IN p_limit INT,
  IN p_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_is_active TINYINT
)
BEGIN
  DECLARE v_page INT;
  DECLARE v_limit INT;
  DECLARE v_offset INT;
  DECLARE v_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  SET v_page = IFNULL(p_page, 1);
  SET v_limit = IFNULL(p_limit, 10);

  IF v_page < 1 THEN SET v_page = 1; END IF;
  IF v_limit < 1 THEN SET v_limit = 10; END IF;
  IF v_limit > 200 THEN SET v_limit = 200; END IF;

  SET v_offset = (v_page - 1) * v_limit;
  SET v_search = NULLIF(p_search, '');

  SELECT c.*
  FROM tbl_product_categories c
  WHERE
    (p_is_active IS NULL OR c.is_active = p_is_active)
    AND (
      v_search IS NULL
      OR c.name LIKE CONCAT('%', v_search, '%')
      OR c.slug LIKE CONCAT('%', v_search, '%')
    )
  ORDER BY c.name ASC
  LIMIT v_limit OFFSET v_offset;

  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS page_limit,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_product_categories c
  WHERE
    (p_is_active IS NULL OR c.is_active = p_is_active)
    AND (
      v_search IS NULL
      OR c.name LIKE CONCAT('%', v_search, '%')
      OR c.slug LIKE CONCAT('%', v_search, '%')
    );
END$$

-- -------------------------
-- Products
-- -------------------------
CREATE PROCEDURE `sp_product_create`(
  IN p_name VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_category_id INT,
  IN p_base_cost DECIMAL(12,2),
  IN p_base_price DECIMAL(12,2),
  IN p_sku VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_barcode VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_description TEXT,
  IN p_url VARCHAR(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_tags TEXT,
  IN p_is_active TINYINT,
  IN p_is_featured TINYINT
)
BEGIN
  DECLARE v_new_id INT;

  IF p_name IS NULL OR (p_name COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product name is required';
  END IF;

  IF p_category_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_product_categories WHERE id = p_category_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid category';
  END IF;

  IF p_base_cost IS NOT NULL AND p_base_cost < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'base_cost cannot be negative';
  END IF;

  IF p_base_price IS NOT NULL AND p_base_price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'base_price cannot be negative';
  END IF;

  INSERT INTO tbl_products(
    name,
    sku,
    barcode,
    category,
    base_cost,
    base_price,
    is_active,
    is_featured,
    description,
    url,
    tags,
    created_at,
    updated_at
  ) VALUES (
    p_name,
    NULLIF(p_sku, ''),
    NULLIF(p_barcode, ''),
    p_category_id,
    IFNULL(p_base_cost, 0.00),
    IFNULL(p_base_price, 0.00),
    IFNULL(p_is_active, 1),
    IFNULL(p_is_featured, 0),
    p_description,
    p_url,
    p_tags,
    NOW(),
    NOW()
  );

  SET v_new_id = LAST_INSERT_ID();
  SELECT v_new_id AS product_id;
END$$

CREATE PROCEDURE `sp_product_update`(
  IN p_product_id INT,
  IN p_name VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_category_id INT,
  IN p_base_cost DECIMAL(12,2),
  IN p_base_price DECIMAL(12,2),
  IN p_sku VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_barcode VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_description TEXT,
  IN p_url VARCHAR(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_tags TEXT,
  IN p_is_active TINYINT,
  IN p_is_featured TINYINT
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  IF p_category_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_product_categories WHERE id = p_category_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid category';
  END IF;

  IF p_base_cost IS NOT NULL AND p_base_cost < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'base_cost cannot be negative';
  END IF;

  IF p_base_price IS NOT NULL AND p_base_price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'base_price cannot be negative';
  END IF;

  UPDATE tbl_products
  SET
    name = COALESCE(p_name, name),
    sku = CASE WHEN p_sku IS NULL THEN sku ELSE NULLIF(p_sku, '') END,
    barcode = CASE WHEN p_barcode IS NULL THEN barcode ELSE NULLIF(p_barcode, '') END,
    category = COALESCE(p_category_id, category),
    base_cost = COALESCE(p_base_cost, base_cost),
    base_price = COALESCE(p_base_price, base_price),
    is_active = COALESCE(p_is_active, is_active),
    is_featured = COALESCE(p_is_featured, is_featured),
    description = COALESCE(p_description, description),
    url = COALESCE(p_url, url),
    tags = COALESCE(p_tags, tags),
    updated_at = NOW()
  WHERE id = p_product_id;

  SELECT p_product_id AS product_id;
END$$

CREATE PROCEDURE `sp_product_delete`(
  IN p_product_id INT
)
BEGIN
  DELETE FROM tbl_products WHERE id = p_product_id;
  SELECT ROW_COUNT() AS affected_rows;
END$$

CREATE PROCEDURE `sp_product_get_by_id`(
  IN p_product_id INT
)
BEGIN
  -- Result set 1: product + category
  SELECT
    p.*, 
    c.name AS category_name,
    c.slug AS category_slug
  FROM tbl_products p
  LEFT JOIN tbl_product_categories c ON c.id = p.category
  WHERE p.id = p_product_id
  LIMIT 1;

  -- Result set 2: product images
  SELECT i.*
  FROM tbl_product_images i
  WHERE i.product_id = p_product_id
  ORDER BY i.sort_order ASC, i.id ASC;

  -- Result set 3: variations
  SELECT v.*
  FROM tbl_product_variations v
  WHERE v.product_id = p_product_id
  ORDER BY v.id ASC;

  -- Result set 4: variation images
  SELECT vi.*
  FROM tbl_product_variation_images vi
  INNER JOIN tbl_product_variations v ON v.id = vi.variation_id
  WHERE v.product_id = p_product_id
  ORDER BY vi.variation_id ASC, vi.sort_order ASC, vi.id ASC;
END$$

CREATE PROCEDURE `sp_product_list`(
  IN p_page INT,
  IN p_limit INT,
  IN p_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_category_id INT,
  IN p_is_active TINYINT
)
BEGIN
  DECLARE v_page INT;
  DECLARE v_limit INT;
  DECLARE v_offset INT;
  DECLARE v_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  SET v_page = IFNULL(p_page, 1);
  SET v_limit = IFNULL(p_limit, 10);

  IF v_page < 1 THEN SET v_page = 1; END IF;
  IF v_limit < 1 THEN SET v_limit = 10; END IF;
  IF v_limit > 200 THEN SET v_limit = 200; END IF;

  SET v_offset = (v_page - 1) * v_limit;
  SET v_search = NULLIF(p_search, '');

  SELECT
    p.*,
    c.name AS category_name
  FROM tbl_products p
  LEFT JOIN tbl_product_categories c ON c.id = p.category
  WHERE
    (p_is_active IS NULL OR p.is_active = p_is_active)
    AND (p_category_id IS NULL OR p.category = p_category_id)
    AND (
      v_search IS NULL
      OR p.name LIKE CONCAT('%', v_search, '%')
      OR p.sku LIKE CONCAT('%', v_search, '%')
      OR p.barcode LIKE CONCAT('%', v_search, '%')
    )
  ORDER BY p.created_at DESC
  LIMIT v_limit OFFSET v_offset;

  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS page_limit,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_products p
  WHERE
    (p_is_active IS NULL OR p.is_active = p_is_active)
    AND (p_category_id IS NULL OR p.category = p_category_id)
    AND (
      v_search IS NULL
      OR p.name LIKE CONCAT('%', v_search, '%')
      OR p.sku LIKE CONCAT('%', v_search, '%')
      OR p.barcode LIKE CONCAT('%', v_search, '%')
    );
END$$

-- -------------------------
-- Variations
-- -------------------------
CREATE PROCEDURE `sp_product_variation_create`(
  IN p_product_id INT,
  IN p_sku VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_size VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_color VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_material VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_cost_price DECIMAL(12,2),
  IN p_selling_price DECIMAL(12,2)
)
BEGIN
  DECLARE v_new_id INT;

  IF NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  IF p_sku IS NULL OR (p_sku COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Variation sku is required';
  END IF;

  IF p_cost_price IS NOT NULL AND p_cost_price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'cost_price cannot be negative';
  END IF;

  IF p_selling_price IS NOT NULL AND p_selling_price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'selling_price cannot be negative';
  END IF;

  INSERT INTO tbl_product_variations(
    product_id,
    sku,
    size,
    color,
    material,
    cost_price,
    selling_price,
    created_at,
    updated_at
  ) VALUES (
    p_product_id,
    p_sku,
    NULLIF(p_size, ''),
    NULLIF(p_color, ''),
    NULLIF(p_material, ''),
    IFNULL(p_cost_price, 0.00),
    IFNULL(p_selling_price, 0.00),
    NOW(),
    NOW()
  );

  SET v_new_id = LAST_INSERT_ID();
  SELECT v_new_id AS variation_id;
END$$

CREATE PROCEDURE `sp_product_variation_update`(
  IN p_variation_id INT,
  IN p_sku VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_size VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_color VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_material VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_cost_price DECIMAL(12,2),
  IN p_selling_price DECIMAL(12,2)
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_product_variations WHERE id = p_variation_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Variation not found';
  END IF;

  IF p_cost_price IS NOT NULL AND p_cost_price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'cost_price cannot be negative';
  END IF;

  IF p_selling_price IS NOT NULL AND p_selling_price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'selling_price cannot be negative';
  END IF;

  UPDATE tbl_product_variations
  SET
    sku = COALESCE(NULLIF(p_sku, ''), sku),
    size = CASE WHEN p_size IS NULL THEN size ELSE NULLIF(p_size, '') END,
    color = CASE WHEN p_color IS NULL THEN color ELSE NULLIF(p_color, '') END,
    material = CASE WHEN p_material IS NULL THEN material ELSE NULLIF(p_material, '') END,
    cost_price = COALESCE(p_cost_price, cost_price),
    selling_price = COALESCE(p_selling_price, selling_price),
    updated_at = NOW()
  WHERE id = p_variation_id;

  SELECT p_variation_id AS variation_id;
END$$

CREATE PROCEDURE `sp_product_variation_delete`(
  IN p_variation_id INT
)
BEGIN
  DELETE FROM tbl_product_variations WHERE id = p_variation_id;
  SELECT ROW_COUNT() AS affected_rows;
END$$

CREATE PROCEDURE `sp_product_variation_list_by_product`(
  IN p_product_id INT
)
BEGIN
  SELECT v.*
  FROM tbl_product_variations v
  WHERE v.product_id = p_product_id
  ORDER BY v.id ASC;
END$$

-- -------------------------
-- Images
-- -------------------------
CREATE PROCEDURE `sp_product_image_add`(
  IN p_product_id INT,
  IN p_image_url VARCHAR(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_max_images INT
)
BEGIN
  DECLARE v_new_id INT;
  DECLARE v_next_sort INT;
  DECLARE v_max INT;

  IF NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  IF p_image_url IS NULL OR (p_image_url COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'image_url is required';
  END IF;

  SET v_max = IFNULL(p_max_images, 5);
  IF v_max < 1 THEN SET v_max = 1; END IF;

  IF (SELECT COUNT(*) FROM tbl_product_images WHERE product_id = p_product_id) >= v_max THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Max product images reached';
  END IF;

  SELECT IFNULL(MAX(sort_order), -1) + 1 INTO v_next_sort
  FROM tbl_product_images
  WHERE product_id = p_product_id;

  INSERT INTO tbl_product_images(product_id, image_url, sort_order, created_at)
  VALUES (p_product_id, p_image_url, v_next_sort, NOW());

  SET v_new_id = LAST_INSERT_ID();
  SELECT v_new_id AS image_id, v_next_sort AS sort_order;
END$$

CREATE PROCEDURE `sp_product_image_delete`(
  IN p_image_id INT
)
BEGIN
  DELETE FROM tbl_product_images WHERE id = p_image_id;
  SELECT ROW_COUNT() AS affected_rows;
END$$

CREATE PROCEDURE `sp_product_variation_image_add`(
  IN p_variation_id INT,
  IN p_image_url VARCHAR(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_max_images INT
)
BEGIN
  DECLARE v_new_id INT;
  DECLARE v_next_sort INT;
  DECLARE v_max INT;

  IF NOT EXISTS (SELECT 1 FROM tbl_product_variations WHERE id = p_variation_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Variation not found';
  END IF;

  IF p_image_url IS NULL OR (p_image_url COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'image_url is required';
  END IF;

  SET v_max = IFNULL(p_max_images, 5);
  IF v_max < 1 THEN SET v_max = 1; END IF;

  IF (SELECT COUNT(*) FROM tbl_product_variation_images WHERE variation_id = p_variation_id) >= v_max THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Max variation images reached';
  END IF;

  SELECT IFNULL(MAX(sort_order), -1) + 1 INTO v_next_sort
  FROM tbl_product_variation_images
  WHERE variation_id = p_variation_id;

  INSERT INTO tbl_product_variation_images(variation_id, image_url, sort_order, created_at)
  VALUES (p_variation_id, p_image_url, v_next_sort, NOW());

  SET v_new_id = LAST_INSERT_ID();
  SELECT v_new_id AS image_id, v_next_sort AS sort_order;
END$$

CREATE PROCEDURE `sp_product_variation_image_delete`(
  IN p_image_id INT
)
BEGIN
  DELETE FROM tbl_product_variation_images WHERE id = p_image_id;
  SELECT ROW_COUNT() AS affected_rows;
END$$

DELIMITER ;




-- ===================================================================
-- SOURCE: D:\POS\skypos\nextjs_pos\sql\suppliers\001_suppliers_stored_procedures.sql
-- ===================================================================
-- 001_suppliers_stored_procedures.sql
-- Stored procedures for supplier CRUD and supplierâ†”product mapping.

-- Suppliers
DROP PROCEDURE IF EXISTS `sp_supplier_create`;
DROP PROCEDURE IF EXISTS `sp_supplier_update`;
DROP PROCEDURE IF EXISTS `sp_supplier_delete`;
DROP PROCEDURE IF EXISTS `sp_supplier_get_by_id`;
DROP PROCEDURE IF EXISTS `sp_supplier_list`;
DROP PROCEDURE IF EXISTS `sp_supplier_set_active_status`;

-- Supplier products (junction)
DROP PROCEDURE IF EXISTS `sp_supplier_products_list_by_supplier`;
DROP PROCEDURE IF EXISTS `sp_supplier_products_set`;
DROP PROCEDURE IF EXISTS `sp_supplier_products_upsert`;
DROP PROCEDURE IF EXISTS `sp_supplier_products_remove`;

DELIMITER $$

-- -------------------------
-- Suppliers
-- -------------------------
CREATE PROCEDURE `sp_supplier_create`(
  IN p_name VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_email VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_phone VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_address TEXT,
  IN p_notes TEXT,

  IN p_latitude DECIMAL(10,7),
  IN p_longitude DECIMAL(10,7),
  IN p_place_id VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_map_url VARCHAR(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,

  IN p_is_active TINYINT
)
BEGIN
  DECLARE v_new_id INT;

  IF p_name IS NULL OR (p_name COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier name is required';
  END IF;

  INSERT INTO tbl_suppliers(
    name,
    email,
    phone,
    address,
    latitude,
    longitude,
    place_id,
    map_url,
    notes,
    is_active,
    created_at,
    updated_at
  ) VALUES (
    p_name,
    NULLIF(p_email, ''),
    NULLIF(p_phone, ''),
    p_address,
    p_latitude,
    p_longitude,
    p_place_id,
    p_map_url,
    p_notes,
    IFNULL(p_is_active, 1),
    NOW(),
    NOW()
  );

  SET v_new_id = LAST_INSERT_ID();
  SELECT v_new_id AS supplier_id;
END$$

CREATE PROCEDURE `sp_supplier_update`(
  IN p_supplier_id INT,
  IN p_name VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_email VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_phone VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_address TEXT,
  IN p_notes TEXT,

  IN p_latitude DECIMAL(10,7),
  IN p_longitude DECIMAL(10,7),
  IN p_place_id VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_map_url VARCHAR(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,

  IN p_is_active TINYINT
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  UPDATE tbl_suppliers
  SET
    name = COALESCE(NULLIF(p_name, ''), name),
    email = CASE WHEN p_email IS NULL THEN email ELSE NULLIF(p_email, '') END,
    phone = CASE WHEN p_phone IS NULL THEN phone ELSE NULLIF(p_phone, '') END,
    address = COALESCE(p_address, address),
    notes = COALESCE(p_notes, notes),

    latitude = COALESCE(p_latitude, latitude),
    longitude = COALESCE(p_longitude, longitude),
    place_id = COALESCE(p_place_id, place_id),
    map_url = COALESCE(p_map_url, map_url),

    is_active = COALESCE(p_is_active, is_active),
    updated_at = NOW()
  WHERE id = p_supplier_id;

  SELECT p_supplier_id AS supplier_id;
END$$

CREATE PROCEDURE `sp_supplier_delete`(
  IN p_supplier_id INT
)
BEGIN
  DELETE FROM tbl_suppliers WHERE id = p_supplier_id;
  SELECT ROW_COUNT() AS affected_rows;
END$$

CREATE PROCEDURE `sp_supplier_get_by_id`(
  IN p_supplier_id INT
)
BEGIN
  SELECT s.*
  FROM tbl_suppliers s
  WHERE s.id = p_supplier_id
  LIMIT 1;

  -- Mapped products for this supplier
  SELECT
    sp.id AS supplier_product_id,
    sp.supplier_id,
    sp.product_id,
    sp.supplier_sku,
    sp.default_cost,
    sp.created_at,
    sp.updated_at,
    p.name AS product_name,
    p.sku AS product_sku,
    p.barcode AS product_barcode
  FROM tbl_supplier_products sp
  INNER JOIN tbl_products p ON p.id = sp.product_id
  WHERE sp.supplier_id = p_supplier_id
  ORDER BY p.name ASC;
END$$

CREATE PROCEDURE `sp_supplier_list`(
  IN p_page INT,
  IN p_limit INT,
  IN p_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_is_active TINYINT
)
BEGIN
  DECLARE v_page INT;
  DECLARE v_limit INT;
  DECLARE v_offset INT;
  DECLARE v_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  SET v_page = IFNULL(p_page, 1);
  SET v_limit = IFNULL(p_limit, 10);

  IF v_page < 1 THEN SET v_page = 1; END IF;
  IF v_limit < 1 THEN SET v_limit = 10; END IF;
  IF v_limit > 200 THEN SET v_limit = 200; END IF;

  SET v_offset = (v_page - 1) * v_limit;
  SET v_search = NULLIF(p_search, '');

  -- Data result set
  SELECT s.*
  FROM tbl_suppliers s
  WHERE
    (p_is_active IS NULL OR s.is_active = p_is_active)
    AND (
      v_search IS NULL
      OR s.name LIKE CONCAT('%', v_search, '%')
      OR s.email LIKE CONCAT('%', v_search, '%')
      OR s.phone LIKE CONCAT('%', v_search, '%')
      OR s.address LIKE CONCAT('%', v_search, '%')
      OR s.notes LIKE CONCAT('%', v_search, '%')
    )
  ORDER BY s.created_at DESC
  LIMIT v_limit OFFSET v_offset;

  -- Total count result set
  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS page_limit,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_suppliers s
  WHERE
    (p_is_active IS NULL OR s.is_active = p_is_active)
    AND (
      v_search IS NULL
      OR s.name LIKE CONCAT('%', v_search, '%')
      OR s.email LIKE CONCAT('%', v_search, '%')
      OR s.phone LIKE CONCAT('%', v_search, '%')
      OR s.address LIKE CONCAT('%', v_search, '%')
      OR s.notes LIKE CONCAT('%', v_search, '%')
    );
END$$

CREATE PROCEDURE `sp_supplier_set_active_status`(
  IN p_supplier_id INT,
  IN p_is_active TINYINT
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  UPDATE tbl_suppliers
  SET is_active = IFNULL(p_is_active, 1),
      updated_at = NOW()
  WHERE id = p_supplier_id;

  SELECT p_supplier_id AS supplier_id;
END$$

-- -------------------------
-- Supplier products
-- -------------------------
CREATE PROCEDURE `sp_supplier_products_list_by_supplier`(
  IN p_supplier_id INT
)
BEGIN
  SELECT
    sp.id AS supplier_product_id,
    sp.supplier_id,
    sp.product_id,
    sp.supplier_sku,
    sp.default_cost,
    sp.created_at,
    sp.updated_at,
    p.name AS product_name,
    p.sku AS product_sku,
    p.barcode AS product_barcode
  FROM tbl_supplier_products sp
  INNER JOIN tbl_products p ON p.id = sp.product_id
  WHERE sp.supplier_id = p_supplier_id
  ORDER BY p.name ASC;
END$$

-- Upsert a single supplier-product row (allows editing supplier_sku/default_cost)
CREATE PROCEDURE `sp_supplier_products_upsert`(
  IN p_supplier_id INT,
  IN p_product_id INT,
  IN p_supplier_sku VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_default_cost DECIMAL(12,2)
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  IF p_default_cost IS NOT NULL AND p_default_cost < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'default_cost cannot be negative';
  END IF;

  INSERT INTO tbl_supplier_products(
    supplier_id,
    product_id,
    supplier_sku,
    default_cost,
    created_at,
    updated_at
  ) VALUES (
    p_supplier_id,
    p_product_id,
    NULLIF(p_supplier_sku, ''),
    p_default_cost,
    NOW(),
    NOW()
  )
  ON DUPLICATE KEY UPDATE
    supplier_sku = NULLIF(p_supplier_sku, ''),
    default_cost = p_default_cost,
    updated_at = NOW();

  SELECT p_supplier_id AS supplier_id, p_product_id AS product_id;
END$$

CREATE PROCEDURE `sp_supplier_products_remove`(
  IN p_supplier_id INT,
  IN p_product_id INT
)
BEGIN
  DELETE FROM tbl_supplier_products
  WHERE supplier_id = p_supplier_id AND product_id = p_product_id;

  SELECT ROW_COUNT() AS affected_rows;
END$$

-- Replace all supplier-product mappings for a supplier using a JSON array of objects:
--   [{"product_id":1,"supplier_sku":"ABC","default_cost":123.45}, ...]
-- This is designed for "save all" forms.
CREATE PROCEDURE `sp_supplier_products_set`(
  IN p_supplier_id INT,
  IN p_items_json JSON
)
BEGIN
  DECLARE v_len INT DEFAULT 0;
  DECLARE v_i INT DEFAULT 0;

  IF NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  IF p_items_json IS NULL OR JSON_TYPE(p_items_json) != 'ARRAY' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'items_json must be a JSON array';
  END IF;

  -- Start with a clean slate
  DELETE FROM tbl_supplier_products WHERE supplier_id = p_supplier_id;

  SET v_len = JSON_LENGTH(p_items_json);

  WHILE v_i < v_len DO
    SET @v_product_id = JSON_EXTRACT(p_items_json, CONCAT('$[', v_i, '].product_id'));
    SET @v_supplier_sku = JSON_UNQUOTE(JSON_EXTRACT(p_items_json, CONCAT('$[', v_i, '].supplier_sku')));
    SET @v_default_cost = JSON_EXTRACT(p_items_json, CONCAT('$[', v_i, '].default_cost'));

    IF @v_product_id IS NOT NULL THEN
      -- Validate product exists
      IF NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = CAST(@v_product_id AS UNSIGNED)) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found in items_json';
      END IF;

      INSERT INTO tbl_supplier_products(
        supplier_id,
        product_id,
        supplier_sku,
        default_cost,
        created_at,
        updated_at
      ) VALUES (
        p_supplier_id,
        CAST(@v_product_id AS UNSIGNED),
        NULLIF(@v_supplier_sku, ''),
        CAST(@v_default_cost AS DECIMAL(12,2)),
        NOW(),
        NOW()
      );
    END IF;

    SET v_i = v_i + 1;
  END WHILE;

  SELECT p_supplier_id AS supplier_id, v_len AS items_received;
END$$

DELIMITER ;




-- ===================================================================
-- SOURCE: D:\POS\skypos\nextjs_pos\sql\stocks\001_stocks_stored_procedures.sql
-- ===================================================================
-- 001_stocks_stored_procedures.sql
-- Stored procedures for inventory management.
-- Covers:
--  - tbl_stocks (per-product aggregate inventory)
--  - tbl_stock_batches
--  - tbl_stock_movements
--
-- Notes:
-- - These procedures are written for MySQL/MariaDB.
-- - Quantity semantics:
--    - p_delta_qty > 0 = stock IN
--    - p_delta_qty < 0 = stock OUT

-- Stocks (aggregate)
DROP PROCEDURE IF EXISTS `sp_stock_get_by_product`;
DROP PROCEDURE IF EXISTS `sp_stock_list`;
DROP PROCEDURE IF EXISTS `sp_stock_upsert`;
DROP PROCEDURE IF EXISTS `sp_stock_set_min_stock`;
DROP PROCEDURE IF EXISTS `sp_stock_set_status`;
DROP PROCEDURE IF EXISTS `sp_stock_adjust_quantity`;

-- FIFO / batch allocation helpers
DROP PROCEDURE IF EXISTS `sp_stock_receive_batch`;
DROP PROCEDURE IF EXISTS `sp_stock_consume_fifo`;

-- Batches
DROP PROCEDURE IF EXISTS `sp_stock_batches_list_by_product`;
DROP PROCEDURE IF EXISTS `sp_stock_batches_get_by_id`;

-- Movements
DROP PROCEDURE IF EXISTS `sp_stock_movements_list_by_product`;
DROP PROCEDURE IF EXISTS `sp_stock_movements_list_by_batch`;

DELIMITER $$

-- -------------------------
-- Stocks
-- -------------------------

CREATE PROCEDURE `sp_stock_get_by_product`(
  IN p_product_id INT
)
BEGIN
  IF p_product_id IS NULL OR p_product_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'product_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  SELECT
    s.*,
    p.name AS product_name,
    p.sku AS product_sku,
    p.barcode AS product_barcode,
    sup.name AS supplier_name
  FROM tbl_stocks s
  INNER JOIN tbl_products p ON p.id = s.product_id
  LEFT JOIN tbl_suppliers sup ON sup.id = s.supplier_id
  WHERE s.product_id = p_product_id
  LIMIT 1;
END$$

CREATE PROCEDURE `sp_stock_list`(
  IN p_page INT,
  IN p_limit INT,
  IN p_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_status VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_low_stock_only TINYINT
)
BEGIN
  DECLARE v_page INT;
  DECLARE v_limit INT;
  DECLARE v_offset INT;
  DECLARE v_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_status VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  SET v_page = IFNULL(p_page, 1);
  SET v_limit = IFNULL(p_limit, 20);

  IF v_page < 1 THEN SET v_page = 1; END IF;
  IF v_limit < 1 THEN SET v_limit = 20; END IF;
  IF v_limit > 200 THEN SET v_limit = 200; END IF;

  SET v_offset = (v_page - 1) * v_limit;
  SET v_search = NULLIF(p_search, '');
  SET v_status = NULLIF(p_status, '');

  -- Data result set
  SELECT
    s.*,
    p.name AS product_name,
    p.sku AS product_sku,
    p.barcode AS product_barcode,
    sup.name AS supplier_name
  FROM tbl_stocks s
  INNER JOIN tbl_products p ON p.id = s.product_id
  LEFT JOIN tbl_suppliers sup ON sup.id = s.supplier_id
  WHERE
    (v_status IS NULL OR s.status = v_status)
    AND (p_low_stock_only IS NULL OR p_low_stock_only = 0 OR s.quantity <= s.min_stock)
    AND (
      v_search IS NULL
      OR p.name LIKE CONCAT('%', v_search, '%')
      OR p.sku LIKE CONCAT('%', v_search, '%')
      OR p.barcode LIKE CONCAT('%', v_search, '%')
      OR sup.name LIKE CONCAT('%', v_search, '%')
    )
  ORDER BY s.quantity ASC
  LIMIT v_limit OFFSET v_offset;

  -- Total count result set
  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS page_limit,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_stocks s
  INNER JOIN tbl_products p ON p.id = s.product_id
  LEFT JOIN tbl_suppliers sup ON sup.id = s.supplier_id
  WHERE
    (v_status IS NULL OR s.status = v_status)
    AND (p_low_stock_only IS NULL OR p_low_stock_only = 0 OR s.quantity <= s.min_stock)
    AND (
      v_search IS NULL
      OR p.name LIKE CONCAT('%', v_search, '%')
      OR p.sku LIKE CONCAT('%', v_search, '%')
      OR p.barcode LIKE CONCAT('%', v_search, '%')
      OR sup.name LIKE CONCAT('%', v_search, '%')
    );
END$$

-- Create/update the aggregate stock row for a product.
-- If it does not exist, it will be created.
CREATE PROCEDURE `sp_stock_upsert`(
  IN p_product_id INT,
  IN p_supplier_id INT,
  IN p_quantity INT,
  IN p_min_stock INT,
  IN p_status VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_cost DECIMAL(12,2),
  IN p_price DECIMAL(12,2)
)
BEGIN
  IF p_product_id IS NULL OR p_product_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'product_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  IF p_supplier_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  IF p_quantity IS NOT NULL AND p_quantity < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity cannot be negative';
  END IF;

  IF p_min_stock IS NOT NULL AND p_min_stock < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'min_stock cannot be negative';
  END IF;

  IF p_cost IS NOT NULL AND p_cost < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'cost cannot be negative';
  END IF;

  IF p_price IS NOT NULL AND p_price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'price cannot be negative';
  END IF;

  INSERT INTO tbl_stocks(
    product_id,
    supplier_id,
    quantity,
    min_stock,
    status,
    cost,
    price,
    created_at,
    updated_at
  ) VALUES (
    p_product_id,
    p_supplier_id,
    IFNULL(p_quantity, 0),
    IFNULL(p_min_stock, 0),
    COALESCE(NULLIF(p_status, ''), 'in_stock'),
    IFNULL(p_cost, 0.00),
    IFNULL(p_price, 0.00),
    NOW(),
    NOW()
  )
  ON DUPLICATE KEY UPDATE
    supplier_id = CASE WHEN p_supplier_id IS NULL THEN supplier_id ELSE p_supplier_id END,
    quantity = COALESCE(p_quantity, quantity),
    min_stock = COALESCE(p_min_stock, min_stock),
    status = COALESCE(NULLIF(p_status, ''), status),
    cost = COALESCE(p_cost, cost),
    price = COALESCE(p_price, price),
    updated_at = NOW();

  SELECT p_product_id AS product_id;
END$$

CREATE PROCEDURE `sp_stock_set_min_stock`(
  IN p_product_id INT,
  IN p_min_stock INT
)
BEGIN
  IF p_product_id IS NULL OR p_product_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'product_id is required';
  END IF;

  IF p_min_stock IS NULL OR p_min_stock < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'min_stock must be >= 0';
  END IF;

  -- Ensure row exists
  INSERT INTO tbl_stocks(product_id, quantity, min_stock, status, cost, price, created_at, updated_at)
  VALUES (p_product_id, 0, p_min_stock, 'in_stock', 0.00, 0.00, NOW(), NOW())
  ON DUPLICATE KEY UPDATE
    min_stock = p_min_stock,
    updated_at = NOW();

  SELECT p_product_id AS product_id;
END$$

CREATE PROCEDURE `sp_stock_set_status`(
  IN p_product_id INT,
  IN p_status VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
)
BEGIN
  IF p_product_id IS NULL OR p_product_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'product_id is required';
  END IF;

  IF p_status IS NULL OR (p_status COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'status is required';
  END IF;

  -- Ensure row exists
  INSERT INTO tbl_stocks(product_id, quantity, min_stock, status, cost, price, created_at, updated_at)
  VALUES (p_product_id, 0, 0, p_status, 0.00, 0.00, NOW(), NOW())
  ON DUPLICATE KEY UPDATE
    status = p_status,
    updated_at = NOW();

  SELECT p_product_id AS product_id;
END$$

-- Adjust stock quantity and write a movement log.
-- This does NOT implement FIFO allocation; it simply records the change.
CREATE PROCEDURE `sp_stock_adjust_quantity`(
  IN p_product_id INT,
  IN p_delta_qty INT,
  IN p_unit_cost DECIMAL(12,2),
  IN p_movement_type VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reference_type VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reference_id BIGINT,
  IN p_stock_batch_id BIGINT
)
BEGIN
  DECLARE v_current_qty INT;
  DECLARE v_new_qty INT;

  IF p_product_id IS NULL OR p_product_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'product_id is required';
  END IF;

  IF p_delta_qty IS NULL OR p_delta_qty = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'delta_qty must be non-zero';
  END IF;

  IF p_movement_type IS NULL OR (p_movement_type COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'movement_type is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  IF p_stock_batch_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_stock_batches WHERE id = p_stock_batch_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'stock_batch not found';
  END IF;

  START TRANSACTION;

  -- Ensure aggregate row exists
  INSERT INTO tbl_stocks(product_id, quantity, min_stock, status, cost, price, created_at, updated_at)
  VALUES (p_product_id, 0, 0, 'in_stock', 0.00, 0.00, NOW(), NOW())
  ON DUPLICATE KEY UPDATE updated_at = NOW();

  SELECT quantity INTO v_current_qty
  FROM tbl_stocks
  WHERE product_id = p_product_id
  FOR UPDATE;

  SET v_new_qty = v_current_qty + p_delta_qty;

  IF v_new_qty < 0 THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Insufficient stock (would go negative)';
  END IF;

  UPDATE tbl_stocks
  SET
    quantity = v_new_qty,
    updated_at = NOW()
  WHERE product_id = p_product_id;

  -- Re-read to ensure we log what is persisted
  SELECT quantity INTO v_new_qty
  FROM tbl_stocks
  WHERE product_id = p_product_id
  LIMIT 1;

  INSERT INTO tbl_stock_movements(
    product_id,
    stock_batch_id,
    quantity,
    unit_cost,
    movement_type,
    reference_type,
    reference_id,
    remaining_quantity_after,
    created_at,
    updated_at
  ) VALUES (
    p_product_id,
    p_stock_batch_id,
    p_delta_qty,
    p_unit_cost,
    p_movement_type,
    NULLIF(p_reference_type, ''),
    p_reference_id,
    v_new_qty,
    NOW(),
    NOW()
  );

  COMMIT;

  SELECT p_product_id AS product_id, v_new_qty AS quantity_after;
END$$

-- -------------------------
-- Batches
-- -------------------------

CREATE PROCEDURE `sp_stock_batches_list_by_product`(
  IN p_product_id INT,
  IN p_only_with_remaining TINYINT
)
BEGIN
  IF p_product_id IS NULL OR p_product_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'product_id is required';
  END IF;

  SELECT
    b.*,
    sup.name AS supplier_name
  FROM tbl_stock_batches b
  LEFT JOIN tbl_suppliers sup ON sup.id = b.supplier_id
  WHERE
    b.product_id = p_product_id
    AND (p_only_with_remaining IS NULL OR p_only_with_remaining = 0 OR b.remaining_quantity > 0)
  ORDER BY b.received_at DESC, b.id DESC;
END$$

CREATE PROCEDURE `sp_stock_batches_get_by_id`(
  IN p_batch_id BIGINT
)
BEGIN
  IF p_batch_id IS NULL OR p_batch_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'batch_id is required';
  END IF;

  SELECT
    b.*,
    p.name AS product_name,
    p.sku AS product_sku,
    p.barcode AS product_barcode,
    sup.name AS supplier_name
  FROM tbl_stock_batches b
  INNER JOIN tbl_products p ON p.id = b.product_id
  LEFT JOIN tbl_suppliers sup ON sup.id = b.supplier_id
  WHERE b.id = p_batch_id
  LIMIT 1;

  -- Movements for this batch
  SELECT
    m.*
  FROM tbl_stock_movements m
  WHERE m.stock_batch_id = p_batch_id
  ORDER BY m.created_at ASC, m.id ASC;
END$$

-- -------------------------
-- FIFO / Batch Allocation
-- -------------------------

-- Receive stock into a new batch and update aggregate quantity.
-- This creates ONE batch row and ONE movement row.
CREATE PROCEDURE `sp_stock_receive_batch`(
  IN p_product_id INT,
  IN p_supplier_id INT,
  IN p_quantity_in INT,
  IN p_unit_cost DECIMAL(12,2),
  IN p_unit_price DECIMAL(12,2),
  IN p_received_at DATETIME,
  IN p_source_type VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_batch_reference VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reference_type VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reference_id BIGINT
)
BEGIN
  DECLARE v_current_qty INT;
  DECLARE v_new_qty INT;
  DECLARE v_batch_id BIGINT;

  IF p_product_id IS NULL OR p_product_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'product_id is required';
  END IF;

  IF p_quantity_in IS NULL OR p_quantity_in < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity_in must be >= 1';
  END IF;

  IF p_unit_cost IS NULL OR p_unit_cost < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'unit_cost must be >= 0';
  END IF;

  IF p_unit_price IS NOT NULL AND p_unit_price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'unit_price must be >= 0';
  END IF;

  IF p_source_type IS NULL OR (p_source_type COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'source_type is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  IF p_supplier_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  START TRANSACTION;

  -- Ensure aggregate row exists
  INSERT INTO tbl_stocks(product_id, quantity, min_stock, status, cost, price, created_at, updated_at)
  VALUES (p_product_id, 0, 0, 'in_stock', 0.00, 0.00, NOW(), NOW())
  ON DUPLICATE KEY UPDATE updated_at = NOW();

  SELECT quantity INTO v_current_qty
  FROM tbl_stocks
  WHERE product_id = p_product_id
  FOR UPDATE;

  SET v_new_qty = v_current_qty + p_quantity_in;

  INSERT INTO tbl_stock_batches(
    product_id,
    supplier_id,
    batch_reference,
    original_quantity,
    remaining_quantity,
    unit_cost,
    unit_price,
    received_at,
    source_type,
    created_at,
    updated_at
  ) VALUES (
    p_product_id,
    p_supplier_id,
    NULLIF(p_batch_reference, ''),
    p_quantity_in,
    p_quantity_in,
    p_unit_cost,
    IFNULL(p_unit_price, 0.00),
    IFNULL(p_received_at, NOW()),
    p_source_type,
    NOW(),
    NOW()
  );

  SET v_batch_id = LAST_INSERT_ID();

  UPDATE tbl_stocks
  SET
    supplier_id = CASE WHEN p_supplier_id IS NULL THEN supplier_id ELSE p_supplier_id END,
    quantity = v_new_qty,
    cost = p_unit_cost,
    price = COALESCE(p_unit_price, price),
    updated_at = NOW()
  WHERE product_id = p_product_id;

  INSERT INTO tbl_stock_movements(
    product_id,
    stock_batch_id,
    quantity,
    unit_cost,
    movement_type,
    reference_type,
    reference_id,
    remaining_quantity_after,
    created_at,
    updated_at
  ) VALUES (
    p_product_id,
    v_batch_id,
    p_quantity_in,
    p_unit_cost,
    p_source_type,
    NULLIF(p_reference_type, ''),
    p_reference_id,
    v_new_qty,
    NOW(),
    NOW()
  );

  COMMIT;

  SELECT v_batch_id AS stock_batch_id, p_product_id AS product_id, v_new_qty AS quantity_after;
END$$

-- Consume stock OUT using FIFO batches (oldest received_at first).
-- This decrements batch.remaining_quantity and writes one movement row per affected batch.
CREATE PROCEDURE `sp_stock_consume_fifo`(
  IN p_product_id INT,
  IN p_quantity_out INT,
  IN p_movement_type VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reference_type VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reference_id BIGINT
)
BEGIN
  DECLARE v_current_qty INT;
  DECLARE v_new_qty INT;
  DECLARE v_remaining_to_consume INT;
  DECLARE v_batch_id BIGINT;
  DECLARE v_batch_remaining INT;
  DECLARE v_batch_unit_cost DECIMAL(12,2);
  DECLARE v_consume_now INT;
  DECLARE v_consumed_total INT;

  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_batch_id = NULL;

  IF p_product_id IS NULL OR p_product_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'product_id is required';
  END IF;

  IF p_quantity_out IS NULL OR p_quantity_out < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity_out must be >= 1';
  END IF;

  IF p_movement_type IS NULL OR (p_movement_type COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'movement_type is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  START TRANSACTION;

  -- Ensure aggregate row exists
  INSERT INTO tbl_stocks(product_id, quantity, min_stock, status, cost, price, created_at, updated_at)
  VALUES (p_product_id, 0, 0, 'in_stock', 0.00, 0.00, NOW(), NOW())
  ON DUPLICATE KEY UPDATE updated_at = NOW();

  SELECT quantity INTO v_current_qty
  FROM tbl_stocks
  WHERE product_id = p_product_id
  FOR UPDATE;

  IF v_current_qty < p_quantity_out THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Insufficient stock';
  END IF;

  SET v_remaining_to_consume = p_quantity_out;
  SET v_consumed_total = 0;

  WHILE v_remaining_to_consume > 0 DO
    SET v_batch_id = NULL;
    SET v_batch_remaining = 0;
    SET v_batch_unit_cost = 0.00;

    SELECT
      b.id,
      b.remaining_quantity,
      b.unit_cost
    INTO
      v_batch_id,
      v_batch_remaining,
      v_batch_unit_cost
    FROM tbl_stock_batches b
    WHERE b.product_id = p_product_id AND b.remaining_quantity > 0
    ORDER BY b.received_at ASC, b.id ASC
    LIMIT 1
    FOR UPDATE;

    IF v_batch_id IS NULL THEN
      ROLLBACK;
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Not enough batch stock to consume (batch totals mismatch)';
    END IF;

    SET v_consume_now = LEAST(v_batch_remaining, v_remaining_to_consume);

    UPDATE tbl_stock_batches
    SET
      remaining_quantity = remaining_quantity - v_consume_now,
      updated_at = NOW()
    WHERE id = v_batch_id;

    SET v_remaining_to_consume = v_remaining_to_consume - v_consume_now;
    SET v_consumed_total = v_consumed_total + v_consume_now;

    SET v_new_qty = v_current_qty - v_consumed_total;

    INSERT INTO tbl_stock_movements(
      product_id,
      stock_batch_id,
      quantity,
      unit_cost,
      movement_type,
      reference_type,
      reference_id,
      remaining_quantity_after,
      created_at,
      updated_at
    ) VALUES (
      p_product_id,
      v_batch_id,
      -v_consume_now,
      v_batch_unit_cost,
      p_movement_type,
      NULLIF(p_reference_type, ''),
      p_reference_id,
      v_new_qty,
      NOW(),
      NOW()
    );
  END WHILE;

  UPDATE tbl_stocks
  SET
    quantity = v_new_qty,
    updated_at = NOW()
  WHERE product_id = p_product_id;

  COMMIT;

  SELECT p_product_id AS product_id, v_new_qty AS quantity_after;
END$$

-- -------------------------
-- Movements
-- -------------------------

CREATE PROCEDURE `sp_stock_movements_list_by_product`(
  IN p_product_id INT,
  IN p_page INT,
  IN p_limit INT
)
BEGIN
  DECLARE v_page INT;
  DECLARE v_limit INT;
  DECLARE v_offset INT;

  IF p_product_id IS NULL OR p_product_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'product_id is required';
  END IF;

  SET v_page = IFNULL(p_page, 1);
  SET v_limit = IFNULL(p_limit, 50);

  IF v_page < 1 THEN SET v_page = 1; END IF;
  IF v_limit < 1 THEN SET v_limit = 50; END IF;
  IF v_limit > 500 THEN SET v_limit = 500; END IF;

  SET v_offset = (v_page - 1) * v_limit;

  SELECT
    m.*
  FROM tbl_stock_movements m
  WHERE m.product_id = p_product_id
  ORDER BY m.created_at DESC, m.id DESC
  LIMIT v_limit OFFSET v_offset;

  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS page_limit,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_stock_movements m
  WHERE m.product_id = p_product_id;
END$$

CREATE PROCEDURE `sp_stock_movements_list_by_batch`(
  IN p_stock_batch_id BIGINT
)
BEGIN
  IF p_stock_batch_id IS NULL OR p_stock_batch_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'stock_batch_id is required';
  END IF;

  SELECT
    m.*
  FROM tbl_stock_movements m
  WHERE m.stock_batch_id = p_stock_batch_id
  ORDER BY m.created_at ASC, m.id ASC;
END$$

DELIMITER ;




-- ===================================================================
-- SOURCE: D:\POS\skypos\nextjs_pos\sql\stocks\002_variation_stocks_stored_procedures.sql
-- ===================================================================
-- 002_variation_stocks_stored_procedures.sql
-- Stored procedures for VARIATION-level inventory management.
-- Covers:
--  - tbl_product_variation_stocks (per-variation aggregate inventory)
--  - tbl_product_variation_stock_batches
--  - tbl_product_variation_stock_movements
--
-- Notes:
-- - These procedures are written for MySQL/MariaDB.
-- - Quantity semantics:
--    - p_delta_qty > 0 = stock IN
--    - p_delta_qty < 0 = stock OUT

-- Stocks (aggregate)
DROP PROCEDURE IF EXISTS `sp_variation_stock_get_by_variation`;
DROP PROCEDURE IF EXISTS `sp_variation_stock_list`;
DROP PROCEDURE IF EXISTS `sp_variation_stock_upsert`;
DROP PROCEDURE IF EXISTS `sp_variation_stock_set_min_stock`;
DROP PROCEDURE IF EXISTS `sp_variation_stock_set_status`;
DROP PROCEDURE IF EXISTS `sp_variation_stock_adjust_quantity`;

-- FIFO / batch allocation helpers
DROP PROCEDURE IF EXISTS `sp_variation_stock_receive_batch`;
DROP PROCEDURE IF EXISTS `sp_variation_stock_consume_fifo`;

-- Batches
DROP PROCEDURE IF EXISTS `sp_variation_stock_batches_list_by_variation`;
DROP PROCEDURE IF EXISTS `sp_variation_stock_batches_get_by_id`;

-- Movements
DROP PROCEDURE IF EXISTS `sp_variation_stock_movements_list_by_variation`;
DROP PROCEDURE IF EXISTS `sp_variation_stock_movements_list_by_batch`;

DELIMITER $$

-- -------------------------
-- Variation Stocks
-- -------------------------

CREATE PROCEDURE `sp_variation_stock_get_by_variation`(
  IN p_variation_id INT
)
BEGIN
  IF p_variation_id IS NULL OR p_variation_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variation_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_product_variations WHERE id = p_variation_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Variation not found';
  END IF;

  SELECT
    vs.*,
    v.sku AS variation_sku,
    v.size AS variation_size,
    v.color AS variation_color,
    v.material AS variation_material,
    p.id AS product_id,
    p.name AS product_name,
    p.sku AS product_sku,
    p.barcode AS product_barcode,
    sup.name AS supplier_name
  FROM tbl_product_variation_stocks vs
  INNER JOIN tbl_product_variations v ON v.id = vs.variation_id
  INNER JOIN tbl_products p ON p.id = v.product_id
  LEFT JOIN tbl_suppliers sup ON sup.id = vs.supplier_id
  WHERE vs.variation_id = p_variation_id
  LIMIT 1;
END$$

CREATE PROCEDURE `sp_variation_stock_list`(
  IN p_page INT,
  IN p_limit INT,
  IN p_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_status VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_low_stock_only TINYINT
)
BEGIN
  DECLARE v_page INT;
  DECLARE v_limit INT;
  DECLARE v_offset INT;
  DECLARE v_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_status VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  SET v_page = IFNULL(p_page, 1);
  SET v_limit = IFNULL(p_limit, 20);

  IF v_page < 1 THEN SET v_page = 1; END IF;
  IF v_limit < 1 THEN SET v_limit = 20; END IF;
  IF v_limit > 200 THEN SET v_limit = 200; END IF;

  SET v_offset = (v_page - 1) * v_limit;
  SET v_search = NULLIF(p_search, '');
  SET v_status = NULLIF(p_status, '');

  -- Data result set
  SELECT
    vs.*,
    v.sku AS variation_sku,
    v.size AS variation_size,
    v.color AS variation_color,
    v.material AS variation_material,
    p.id AS product_id,
    p.name AS product_name,
    p.sku AS product_sku,
    p.barcode AS product_barcode,
    sup.name AS supplier_name
  FROM tbl_product_variation_stocks vs
  INNER JOIN tbl_product_variations v ON v.id = vs.variation_id
  INNER JOIN tbl_products p ON p.id = v.product_id
  LEFT JOIN tbl_suppliers sup ON sup.id = vs.supplier_id
  WHERE
    (v_status IS NULL OR vs.status = v_status)
    AND (p_low_stock_only IS NULL OR p_low_stock_only = 0 OR vs.quantity <= vs.min_stock)
    AND (
      v_search IS NULL
      OR p.name LIKE CONCAT('%', v_search, '%')
      OR p.sku LIKE CONCAT('%', v_search, '%')
      OR p.barcode LIKE CONCAT('%', v_search, '%')
      OR v.sku LIKE CONCAT('%', v_search, '%')
      OR v.size LIKE CONCAT('%', v_search, '%')
      OR v.color LIKE CONCAT('%', v_search, '%')
      OR v.material LIKE CONCAT('%', v_search, '%')
      OR sup.name LIKE CONCAT('%', v_search, '%')
    )
  ORDER BY vs.quantity ASC
  LIMIT v_limit OFFSET v_offset;

  -- Total count result set
  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS page_limit,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_product_variation_stocks vs
  INNER JOIN tbl_product_variations v ON v.id = vs.variation_id
  INNER JOIN tbl_products p ON p.id = v.product_id
  LEFT JOIN tbl_suppliers sup ON sup.id = vs.supplier_id
  WHERE
    (v_status IS NULL OR vs.status = v_status)
    AND (p_low_stock_only IS NULL OR p_low_stock_only = 0 OR vs.quantity <= vs.min_stock)
    AND (
      v_search IS NULL
      OR p.name LIKE CONCAT('%', v_search, '%')
      OR p.sku LIKE CONCAT('%', v_search, '%')
      OR p.barcode LIKE CONCAT('%', v_search, '%')
      OR v.sku LIKE CONCAT('%', v_search, '%')
      OR v.size LIKE CONCAT('%', v_search, '%')
      OR v.color LIKE CONCAT('%', v_search, '%')
      OR v.material LIKE CONCAT('%', v_search, '%')
      OR sup.name LIKE CONCAT('%', v_search, '%')
    );
END$$

CREATE PROCEDURE `sp_variation_stock_upsert`(
  IN p_variation_id INT,
  IN p_supplier_id INT,
  IN p_quantity INT,
  IN p_min_stock INT,
  IN p_status VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_cost DECIMAL(12,2),
  IN p_price DECIMAL(12,2)
)
BEGIN
  IF p_variation_id IS NULL OR p_variation_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variation_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_product_variations WHERE id = p_variation_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Variation not found';
  END IF;

  IF p_supplier_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  IF p_quantity IS NOT NULL AND p_quantity < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity cannot be negative';
  END IF;

  IF p_min_stock IS NOT NULL AND p_min_stock < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'min_stock cannot be negative';
  END IF;

  IF p_cost IS NOT NULL AND p_cost < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'cost cannot be negative';
  END IF;

  IF p_price IS NOT NULL AND p_price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'price cannot be negative';
  END IF;

  INSERT INTO tbl_product_variation_stocks(
    variation_id,
    supplier_id,
    quantity,
    min_stock,
    status,
    cost,
    price,
    created_at,
    updated_at
  ) VALUES (
    p_variation_id,
    p_supplier_id,
    IFNULL(p_quantity, 0),
    IFNULL(p_min_stock, 0),
    COALESCE(NULLIF(p_status, ''), 'in_stock'),
    IFNULL(p_cost, 0.00),
    IFNULL(p_price, 0.00),
    NOW(),
    NOW()
  )
  ON DUPLICATE KEY UPDATE
    supplier_id = CASE WHEN p_supplier_id IS NULL THEN supplier_id ELSE p_supplier_id END,
    quantity = COALESCE(p_quantity, quantity),
    min_stock = COALESCE(p_min_stock, min_stock),
    status = COALESCE(NULLIF(p_status, ''), status),
    cost = COALESCE(p_cost, cost),
    price = COALESCE(p_price, price),
    updated_at = NOW();

  SELECT p_variation_id AS variation_id;
END$$

CREATE PROCEDURE `sp_variation_stock_set_min_stock`(
  IN p_variation_id INT,
  IN p_min_stock INT
)
BEGIN
  IF p_variation_id IS NULL OR p_variation_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variation_id is required';
  END IF;

  IF p_min_stock IS NULL OR p_min_stock < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'min_stock must be >= 0';
  END IF;

  INSERT INTO tbl_product_variation_stocks(variation_id, quantity, min_stock, status, cost, price, created_at, updated_at)
  VALUES (p_variation_id, 0, p_min_stock, 'in_stock', 0.00, 0.00, NOW(), NOW())
  ON DUPLICATE KEY UPDATE
    min_stock = p_min_stock,
    updated_at = NOW();

  SELECT p_variation_id AS variation_id;
END$$

CREATE PROCEDURE `sp_variation_stock_set_status`(
  IN p_variation_id INT,
  IN p_status VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
)
BEGIN
  IF p_variation_id IS NULL OR p_variation_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variation_id is required';
  END IF;

  IF p_status IS NULL OR (p_status COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'status is required';
  END IF;

  INSERT INTO tbl_product_variation_stocks(variation_id, quantity, min_stock, status, cost, price, created_at, updated_at)
  VALUES (p_variation_id, 0, 0, p_status, 0.00, 0.00, NOW(), NOW())
  ON DUPLICATE KEY UPDATE
    status = p_status,
    updated_at = NOW();

  SELECT p_variation_id AS variation_id;
END$$

CREATE PROCEDURE `sp_variation_stock_adjust_quantity`(
  IN p_variation_id INT,
  IN p_delta_qty INT,
  IN p_unit_cost DECIMAL(12,2),
  IN p_movement_type VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reference_type VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reference_id BIGINT,
  IN p_stock_batch_id BIGINT
)
BEGIN
  DECLARE v_current_qty INT;
  DECLARE v_new_qty INT;

  IF p_variation_id IS NULL OR p_variation_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variation_id is required';
  END IF;

  IF p_delta_qty IS NULL OR p_delta_qty = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'delta_qty must be non-zero';
  END IF;

  IF p_movement_type IS NULL OR (p_movement_type COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'movement_type is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_product_variations WHERE id = p_variation_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Variation not found';
  END IF;

  IF p_stock_batch_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_product_variation_stock_batches WHERE id = p_stock_batch_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'stock_batch not found';
  END IF;

  START TRANSACTION;

  INSERT INTO tbl_product_variation_stocks(variation_id, quantity, min_stock, status, cost, price, created_at, updated_at)
  VALUES (p_variation_id, 0, 0, 'in_stock', 0.00, 0.00, NOW(), NOW())
  ON DUPLICATE KEY UPDATE updated_at = NOW();

  SELECT quantity INTO v_current_qty
  FROM tbl_product_variation_stocks
  WHERE variation_id = p_variation_id
  FOR UPDATE;

  SET v_new_qty = v_current_qty + p_delta_qty;

  IF v_new_qty < 0 THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Insufficient stock (would go negative)';
  END IF;

  UPDATE tbl_product_variation_stocks
  SET
    quantity = v_new_qty,
    updated_at = NOW()
  WHERE variation_id = p_variation_id;

  SELECT quantity INTO v_new_qty
  FROM tbl_product_variation_stocks
  WHERE variation_id = p_variation_id
  LIMIT 1;

  INSERT INTO tbl_product_variation_stock_movements(
    variation_id,
    stock_batch_id,
    quantity,
    unit_cost,
    movement_type,
    reference_type,
    reference_id,
    remaining_quantity_after,
    created_at,
    updated_at
  ) VALUES (
    p_variation_id,
    p_stock_batch_id,
    p_delta_qty,
    p_unit_cost,
    p_movement_type,
    NULLIF(p_reference_type, ''),
    p_reference_id,
    v_new_qty,
    NOW(),
    NOW()
  );

  COMMIT;

  SELECT p_variation_id AS variation_id, v_new_qty AS quantity_after;
END$$

-- -------------------------
-- Variation Batches
-- -------------------------

CREATE PROCEDURE `sp_variation_stock_batches_list_by_variation`(
  IN p_variation_id INT,
  IN p_only_with_remaining TINYINT
)
BEGIN
  IF p_variation_id IS NULL OR p_variation_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variation_id is required';
  END IF;

  SELECT
    b.*,
    sup.name AS supplier_name
  FROM tbl_product_variation_stock_batches b
  LEFT JOIN tbl_suppliers sup ON sup.id = b.supplier_id
  WHERE
    b.variation_id = p_variation_id
    AND (p_only_with_remaining IS NULL OR p_only_with_remaining = 0 OR b.remaining_quantity > 0)
  ORDER BY b.received_at DESC, b.id DESC;
END$$

CREATE PROCEDURE `sp_variation_stock_batches_get_by_id`(
  IN p_batch_id BIGINT
)
BEGIN
  IF p_batch_id IS NULL OR p_batch_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'batch_id is required';
  END IF;

  SELECT
    b.*,
    v.sku AS variation_sku,
    v.size AS variation_size,
    v.color AS variation_color,
    v.material AS variation_material,
    p.id AS product_id,
    p.name AS product_name,
    p.sku AS product_sku,
    p.barcode AS product_barcode,
    sup.name AS supplier_name
  FROM tbl_product_variation_stock_batches b
  INNER JOIN tbl_product_variations v ON v.id = b.variation_id
  INNER JOIN tbl_products p ON p.id = v.product_id
  LEFT JOIN tbl_suppliers sup ON sup.id = b.supplier_id
  WHERE b.id = p_batch_id
  LIMIT 1;

  SELECT
    m.*
  FROM tbl_product_variation_stock_movements m
  WHERE m.stock_batch_id = p_batch_id
  ORDER BY m.created_at ASC, m.id ASC;
END$$

-- -------------------------
-- FIFO / Batch Allocation
-- -------------------------

-- Receive stock into a new variation batch and update aggregate quantity.
CREATE PROCEDURE `sp_variation_stock_receive_batch`(
  IN p_variation_id INT,
  IN p_supplier_id INT,
  IN p_quantity_in INT,
  IN p_unit_cost DECIMAL(12,2),
  IN p_unit_price DECIMAL(12,2),
  IN p_received_at DATETIME,
  IN p_source_type VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_batch_reference VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reference_type VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reference_id BIGINT
)
BEGIN
  DECLARE v_current_qty INT;
  DECLARE v_new_qty INT;
  DECLARE v_batch_id BIGINT;

  IF p_variation_id IS NULL OR p_variation_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variation_id is required';
  END IF;

  IF p_quantity_in IS NULL OR p_quantity_in < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity_in must be >= 1';
  END IF;

  IF p_unit_cost IS NULL OR p_unit_cost < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'unit_cost must be >= 0';
  END IF;

  IF p_unit_price IS NOT NULL AND p_unit_price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'unit_price must be >= 0';
  END IF;

  IF p_source_type IS NULL OR (p_source_type COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'source_type is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_product_variations WHERE id = p_variation_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Variation not found';
  END IF;

  IF p_supplier_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  START TRANSACTION;

  INSERT INTO tbl_product_variation_stocks(variation_id, quantity, min_stock, status, cost, price, created_at, updated_at)
  VALUES (p_variation_id, 0, 0, 'in_stock', 0.00, 0.00, NOW(), NOW())
  ON DUPLICATE KEY UPDATE updated_at = NOW();

  SELECT quantity INTO v_current_qty
  FROM tbl_product_variation_stocks
  WHERE variation_id = p_variation_id
  FOR UPDATE;

  SET v_new_qty = v_current_qty + p_quantity_in;

  INSERT INTO tbl_product_variation_stock_batches(
    variation_id,
    supplier_id,
    batch_reference,
    original_quantity,
    remaining_quantity,
    unit_cost,
    unit_price,
    received_at,
    source_type,
    created_at,
    updated_at
  ) VALUES (
    p_variation_id,
    p_supplier_id,
    NULLIF(p_batch_reference, ''),
    p_quantity_in,
    p_quantity_in,
    p_unit_cost,
    IFNULL(p_unit_price, 0.00),
    IFNULL(p_received_at, NOW()),
    p_source_type,
    NOW(),
    NOW()
  );

  SET v_batch_id = LAST_INSERT_ID();

  UPDATE tbl_product_variation_stocks
  SET
    supplier_id = CASE WHEN p_supplier_id IS NULL THEN supplier_id ELSE p_supplier_id END,
    quantity = v_new_qty,
    cost = p_unit_cost,
    price = COALESCE(p_unit_price, price),
    updated_at = NOW()
  WHERE variation_id = p_variation_id;

  INSERT INTO tbl_product_variation_stock_movements(
    variation_id,
    stock_batch_id,
    quantity,
    unit_cost,
    movement_type,
    reference_type,
    reference_id,
    remaining_quantity_after,
    created_at,
    updated_at
  ) VALUES (
    p_variation_id,
    v_batch_id,
    p_quantity_in,
    p_unit_cost,
    p_source_type,
    NULLIF(p_reference_type, ''),
    p_reference_id,
    v_new_qty,
    NOW(),
    NOW()
  );

  COMMIT;

  SELECT v_batch_id AS stock_batch_id, p_variation_id AS variation_id, v_new_qty AS quantity_after;
END$$

-- Consume variation stock OUT using FIFO batches (oldest received_at first).
CREATE PROCEDURE `sp_variation_stock_consume_fifo`(
  IN p_variation_id INT,
  IN p_quantity_out INT,
  IN p_movement_type VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reference_type VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reference_id BIGINT
)
BEGIN
  DECLARE v_current_qty INT;
  DECLARE v_new_qty INT;
  DECLARE v_remaining_to_consume INT;
  DECLARE v_batch_id BIGINT;
  DECLARE v_batch_remaining INT;
  DECLARE v_batch_unit_cost DECIMAL(12,2);
  DECLARE v_consume_now INT;
  DECLARE v_consumed_total INT;

  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_batch_id = NULL;

  IF p_variation_id IS NULL OR p_variation_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variation_id is required';
  END IF;

  IF p_quantity_out IS NULL OR p_quantity_out < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity_out must be >= 1';
  END IF;

  IF p_movement_type IS NULL OR (p_movement_type COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'movement_type is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_product_variations WHERE id = p_variation_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Variation not found';
  END IF;

  START TRANSACTION;

  INSERT INTO tbl_product_variation_stocks(variation_id, quantity, min_stock, status, cost, price, created_at, updated_at)
  VALUES (p_variation_id, 0, 0, 'in_stock', 0.00, 0.00, NOW(), NOW())
  ON DUPLICATE KEY UPDATE updated_at = NOW();

  SELECT quantity INTO v_current_qty
  FROM tbl_product_variation_stocks
  WHERE variation_id = p_variation_id
  FOR UPDATE;

  IF v_current_qty < p_quantity_out THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Insufficient stock';
  END IF;

  SET v_remaining_to_consume = p_quantity_out;
  SET v_consumed_total = 0;

  WHILE v_remaining_to_consume > 0 DO
    SET v_batch_id = NULL;
    SET v_batch_remaining = 0;
    SET v_batch_unit_cost = 0.00;

    SELECT
      b.id,
      b.remaining_quantity,
      b.unit_cost
    INTO
      v_batch_id,
      v_batch_remaining,
      v_batch_unit_cost
    FROM tbl_product_variation_stock_batches b
    WHERE b.variation_id = p_variation_id AND b.remaining_quantity > 0
    ORDER BY b.received_at ASC, b.id ASC
    LIMIT 1
    FOR UPDATE;

    IF v_batch_id IS NULL THEN
      ROLLBACK;
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Not enough batch stock to consume (batch totals mismatch)';
    END IF;

    SET v_consume_now = LEAST(v_batch_remaining, v_remaining_to_consume);

    UPDATE tbl_product_variation_stock_batches
    SET
      remaining_quantity = remaining_quantity - v_consume_now,
      updated_at = NOW()
    WHERE id = v_batch_id;

    SET v_remaining_to_consume = v_remaining_to_consume - v_consume_now;
    SET v_consumed_total = v_consumed_total + v_consume_now;

    SET v_new_qty = v_current_qty - v_consumed_total;

    INSERT INTO tbl_product_variation_stock_movements(
      variation_id,
      stock_batch_id,
      quantity,
      unit_cost,
      movement_type,
      reference_type,
      reference_id,
      remaining_quantity_after,
      created_at,
      updated_at
    ) VALUES (
      p_variation_id,
      v_batch_id,
      -v_consume_now,
      v_batch_unit_cost,
      p_movement_type,
      NULLIF(p_reference_type, ''),
      p_reference_id,
      v_new_qty,
      NOW(),
      NOW()
    );
  END WHILE;

  UPDATE tbl_product_variation_stocks
  SET
    quantity = v_new_qty,
    updated_at = NOW()
  WHERE variation_id = p_variation_id;

  COMMIT;

  SELECT p_variation_id AS variation_id, v_new_qty AS quantity_after;
END$$

-- -------------------------
-- Variation Movements
-- -------------------------

CREATE PROCEDURE `sp_variation_stock_movements_list_by_variation`(
  IN p_variation_id INT,
  IN p_page INT,
  IN p_limit INT
)
BEGIN
  DECLARE v_page INT;
  DECLARE v_limit INT;
  DECLARE v_offset INT;

  IF p_variation_id IS NULL OR p_variation_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variation_id is required';
  END IF;

  SET v_page = IFNULL(p_page, 1);
  SET v_limit = IFNULL(p_limit, 50);

  IF v_page < 1 THEN SET v_page = 1; END IF;
  IF v_limit < 1 THEN SET v_limit = 50; END IF;
  IF v_limit > 500 THEN SET v_limit = 500; END IF;

  SET v_offset = (v_page - 1) * v_limit;

  SELECT
    m.*
  FROM tbl_product_variation_stock_movements m
  WHERE m.variation_id = p_variation_id
  ORDER BY m.created_at DESC, m.id DESC
  LIMIT v_limit OFFSET v_offset;

  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS page_limit,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_product_variation_stock_movements m
  WHERE m.variation_id = p_variation_id;
END$$

CREATE PROCEDURE `sp_variation_stock_movements_list_by_batch`(
  IN p_stock_batch_id BIGINT
)
BEGIN
  IF p_stock_batch_id IS NULL OR p_stock_batch_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'stock_batch_id is required';
  END IF;

  SELECT
    m.*
  FROM tbl_product_variation_stock_movements m
  WHERE m.stock_batch_id = p_stock_batch_id
  ORDER BY m.created_at ASC, m.id ASC;
END$$

DELIMITER ;




-- ===================================================================
-- SOURCE: D:\POS\skypos\nextjs_pos\sql\offers\001_offers_stored_procedures.sql
-- ===================================================================
-- 001_offers_stored_procedures.sql
-- Stored procedures for offer CRUD and offer targeting (products/categories).

-- Offers
DROP PROCEDURE IF EXISTS `sp_offer_create`;
DROP PROCEDURE IF EXISTS `sp_offer_update`;
DROP PROCEDURE IF EXISTS `sp_offer_delete`;
DROP PROCEDURE IF EXISTS `sp_offer_get_by_id`;
DROP PROCEDURE IF EXISTS `sp_offer_list`;

-- Targeting
DROP PROCEDURE IF EXISTS `sp_offer_add_product`;
DROP PROCEDURE IF EXISTS `sp_offer_remove_product`;
DROP PROCEDURE IF EXISTS `sp_offer_add_category`;
DROP PROCEDURE IF EXISTS `sp_offer_remove_category`;

DELIMITER $$

-- -------------------------
-- Offers
-- -------------------------
CREATE PROCEDURE `sp_offer_create`(
  IN p_title VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_description TEXT,
  IN p_start_date DATETIME,
  IN p_expiration_date DATETIME,
  IN p_offer_type VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_bulk_offer DECIMAL(12,2),
  IN p_is_active TINYINT
)
BEGIN
  DECLARE v_new_id INT;

  IF p_title IS NULL OR (p_title COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Offer title is required';
  END IF;

  IF p_start_date IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Start date is required';
  END IF;

  IF p_expiration_date IS NOT NULL AND p_expiration_date < p_start_date THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'End date must be after start date';
  END IF;

  IF p_offer_type IS NULL OR (p_offer_type COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SET p_offer_type = 'percentage';
  END IF;

  IF p_offer_type NOT IN ('percentage', 'fixed') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid offer type';
  END IF;

  IF p_bulk_offer IS NOT NULL AND p_bulk_offer < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Default discount cannot be negative';
  END IF;

  IF p_offer_type = 'percentage' AND p_bulk_offer IS NOT NULL AND p_bulk_offer > 100 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Percentage discount cannot exceed 100';
  END IF;

  INSERT INTO tbl_offers(
    title,
    description,
    start_date,
    expiration_date,
    offer_type,
    bulk_offer,
    is_active,
    created_at,
    updated_at
  ) VALUES (
    p_title,
    p_description,
    p_start_date,
    p_expiration_date,
    p_offer_type,
    p_bulk_offer,
    IFNULL(p_is_active, 1),
    NOW(),
    NOW()
  );

  SET v_new_id = LAST_INSERT_ID();
  SELECT v_new_id AS offer_id;
END$$

CREATE PROCEDURE `sp_offer_update`(
  IN p_offer_id INT,
  IN p_title VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_description TEXT,
  IN p_start_date DATETIME,
  IN p_expiration_date DATETIME,
  IN p_offer_type VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_bulk_offer DECIMAL(12,2),
  IN p_is_active TINYINT
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_offers WHERE id = p_offer_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Offer not found';
  END IF;

  IF p_offer_type IS NOT NULL AND p_offer_type NOT IN ('percentage', 'fixed') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid offer type';
  END IF;

  IF p_expiration_date IS NOT NULL AND p_start_date IS NOT NULL AND p_expiration_date < p_start_date THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'End date must be after start date';
  END IF;

  IF p_bulk_offer IS NOT NULL AND p_bulk_offer < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Default discount cannot be negative';
  END IF;

  UPDATE tbl_offers
  SET
    title = COALESCE(NULLIF(p_title, ''), title),
    description = COALESCE(p_description, description),
    start_date = COALESCE(p_start_date, start_date),
    expiration_date = p_expiration_date,
    offer_type = COALESCE(NULLIF(p_offer_type, ''), offer_type),
    bulk_offer = p_bulk_offer,
    is_active = COALESCE(p_is_active, is_active),
    updated_at = NOW()
  WHERE id = p_offer_id;

  SELECT p_offer_id AS offer_id;
END$$

CREATE PROCEDURE `sp_offer_delete`(
  IN p_offer_id INT
)
BEGIN
  DELETE FROM tbl_offers WHERE id = p_offer_id;
  SELECT ROW_COUNT() AS affected_rows;
END$$

CREATE PROCEDURE `sp_offer_get_by_id`(
  IN p_offer_id INT
)
BEGIN
  SELECT o.*
  FROM tbl_offers o
  WHERE o.id = p_offer_id
  LIMIT 1;

  SELECT op.*
  FROM tbl_offer_product op
  WHERE op.offer_id = p_offer_id;

  SELECT oc.*
  FROM tbl_offer_product_category oc
  WHERE oc.offer_id = p_offer_id;
END$$

CREATE PROCEDURE `sp_offer_list`(
  IN p_page INT,
  IN p_limit INT,
  IN p_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_is_active TINYINT
)
BEGIN
  DECLARE v_page INT;
  DECLARE v_limit INT;
  DECLARE v_offset INT;
  DECLARE v_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  SET v_page = IFNULL(p_page, 1);
  SET v_limit = IFNULL(p_limit, 10);

  IF v_page < 1 THEN SET v_page = 1; END IF;
  IF v_limit < 1 THEN SET v_limit = 10; END IF;
  IF v_limit > 200 THEN SET v_limit = 200; END IF;

  SET v_offset = (v_page - 1) * v_limit;
  SET v_search = NULLIF(p_search, '');

  SELECT o.*
  FROM tbl_offers o
  WHERE
    (p_is_active IS NULL OR o.is_active = p_is_active)
    AND (
      v_search IS NULL
      OR o.title LIKE CONCAT('%', v_search, '%')
    )
  ORDER BY o.created_at DESC
  LIMIT v_limit OFFSET v_offset;

  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS page_limit,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_offers o
  WHERE
    (p_is_active IS NULL OR o.is_active = p_is_active)
    AND (
      v_search IS NULL
      OR o.title LIKE CONCAT('%', v_search, '%')
    );
END$$

-- -------------------------
-- Targeting: Products
-- -------------------------
CREATE PROCEDURE `sp_offer_add_product`(
  IN p_offer_id INT,
  IN p_product_id INT,
  IN p_offer_amount DECIMAL(12,2)
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_offers WHERE id = p_offer_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Offer not found';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  INSERT INTO tbl_offer_product(
    offer_id,
    product_id,
    offer_amount,
    created_at,
    updated_at
  ) VALUES (
    p_offer_id,
    p_product_id,
    p_offer_amount,
    NOW(),
    NOW()
  )
  ON DUPLICATE KEY UPDATE
    offer_amount = VALUES(offer_amount),
    updated_at = NOW();

  SELECT p_offer_id AS offer_id, p_product_id AS product_id;
END$$

CREATE PROCEDURE `sp_offer_remove_product`(
  IN p_offer_id INT,
  IN p_product_id INT
)
BEGIN
  DELETE FROM tbl_offer_product
  WHERE offer_id = p_offer_id AND product_id = p_product_id;

  SELECT ROW_COUNT() AS affected_rows;
END$$

-- -------------------------
-- Targeting: Categories
-- -------------------------
CREATE PROCEDURE `sp_offer_add_category`(
  IN p_offer_id INT,
  IN p_category_id INT,
  IN p_offer_amount DECIMAL(12,2)
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_offers WHERE id = p_offer_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Offer not found';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_product_categories WHERE id = p_category_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Category not found';
  END IF;

  INSERT INTO tbl_offer_product_category(
    offer_id,
    product_category_id,
    offer_amount,
    created_at,
    updated_at
  ) VALUES (
    p_offer_id,
    p_category_id,
    p_offer_amount,
    NOW(),
    NOW()
  )
  ON DUPLICATE KEY UPDATE
    offer_amount = VALUES(offer_amount),
    updated_at = NOW();

  SELECT p_offer_id AS offer_id, p_category_id AS category_id;
END$$

CREATE PROCEDURE `sp_offer_remove_category`(
  IN p_offer_id INT,
  IN p_category_id INT
)
BEGIN
  DELETE FROM tbl_offer_product_category
  WHERE offer_id = p_offer_id AND product_category_id = p_category_id;

  SELECT ROW_COUNT() AS affected_rows;
END$$

DELIMITER ;




-- ===================================================================
-- SOURCE: D:\POS\skypos\nextjs_pos\sql\customers\001_customers_stored_procedures.sql
-- ===================================================================
-- 001_customers_stored_procedures.sql
-- Stored procedures for customer CRUD and credit-balance operations.
--
-- Credit semantics in this file:
-- - tbl_customers.credit_balance represents the amount OWED by the customer on credit.
-- - Positive delta increases amount owed (e.g., a credit sale).
-- - Negative delta decreases amount owed (e.g., a payment/settlement).

DROP PROCEDURE IF EXISTS `sp_customer_create`;
DROP PROCEDURE IF EXISTS `sp_customer_update`;
DROP PROCEDURE IF EXISTS `sp_customer_delete`;
DROP PROCEDURE IF EXISTS `sp_customer_get_by_id`;
DROP PROCEDURE IF EXISTS `sp_customer_list`;
DROP PROCEDURE IF EXISTS `sp_customer_set_active_status`;
DROP PROCEDURE IF EXISTS `sp_customer_set_credit_settings`;
DROP PROCEDURE IF EXISTS `sp_customer_adjust_credit_balance`;

DELIMITER $$

CREATE PROCEDURE `sp_customer_create`(
  IN p_name VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_email VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_phone VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_address TEXT,
  IN p_notes TEXT,

  IN p_credit_enabled TINYINT,
  IN p_credit_limit DECIMAL(12,2),

  IN p_latitude DECIMAL(10,7),
  IN p_longitude DECIMAL(10,7),
  IN p_place_id VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_map_url VARCHAR(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,

  IN p_is_active TINYINT
)
BEGIN
  DECLARE v_new_id INT;
  DECLARE v_credit_enabled TINYINT;

  IF p_name IS NULL OR (p_name COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Customer name is required';
  END IF;

  SET v_credit_enabled = IFNULL(p_credit_enabled, 0);

  IF v_credit_enabled = 1 AND p_credit_limit IS NOT NULL AND p_credit_limit < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'credit_limit cannot be negative';
  END IF;

  INSERT INTO tbl_customers(
    name,
    email,
    phone,
    address,
    notes,
    credit_enabled,
    credit_limit,
    credit_balance,
    latitude,
    longitude,
    place_id,
    map_url,
    is_active,
    created_at,
    updated_at
  ) VALUES (
    p_name,
    NULLIF(p_email, ''),
    NULLIF(p_phone, ''),
    p_address,
    p_notes,
    v_credit_enabled,
    CASE WHEN v_credit_enabled = 1 THEN p_credit_limit ELSE NULL END,
    0.00,
    p_latitude,
    p_longitude,
    p_place_id,
    p_map_url,
    IFNULL(p_is_active, 1),
    NOW(),
    NOW()
  );

  SET v_new_id = LAST_INSERT_ID();
  SELECT v_new_id AS customer_id;
END$$

CREATE PROCEDURE `sp_customer_update`(
  IN p_customer_id INT,
  IN p_name VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_email VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_phone VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_address TEXT,
  IN p_notes TEXT,
  IN p_latitude DECIMAL(10,7),
  IN p_longitude DECIMAL(10,7),
  IN p_place_id VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_map_url VARCHAR(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,

  IN p_is_active TINYINT
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_customers WHERE id = p_customer_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Customer not found';
  END IF;

  UPDATE tbl_customers
  SET
    name = COALESCE(p_name, name),
    email = CASE WHEN p_email IS NULL THEN email ELSE NULLIF(p_email, '') END,
    phone = CASE WHEN p_phone IS NULL THEN phone ELSE NULLIF(p_phone, '') END,
    address = COALESCE(p_address, address),
    notes = COALESCE(p_notes, notes),

    latitude = COALESCE(p_latitude, latitude),
    longitude = COALESCE(p_longitude, longitude),
    place_id = COALESCE(p_place_id, place_id),
    map_url = COALESCE(p_map_url, map_url),

    is_active = COALESCE(p_is_active, is_active),
    updated_at = NOW()
  WHERE id = p_customer_id;

  SELECT p_customer_id AS customer_id;
END$$

CREATE PROCEDURE `sp_customer_delete`(
  IN p_customer_id INT
)
BEGIN
  DELETE FROM tbl_customers WHERE id = p_customer_id;
  SELECT ROW_COUNT() AS affected_rows;
END$$

CREATE PROCEDURE `sp_customer_get_by_id`(
  IN p_customer_id INT
)
BEGIN
  SELECT
    c.*
  FROM tbl_customers c
  WHERE c.id = p_customer_id
  LIMIT 1;
END$$

CREATE PROCEDURE `sp_customer_list`(
  IN p_page INT,
  IN p_limit INT,
  IN p_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_is_active TINYINT
)
BEGIN
  DECLARE v_page INT;
  DECLARE v_limit INT;
  DECLARE v_offset INT;
  DECLARE v_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  SET v_page = IFNULL(p_page, 1);
  SET v_limit = IFNULL(p_limit, 10);

  IF v_page < 1 THEN SET v_page = 1; END IF;
  IF v_limit < 1 THEN SET v_limit = 10; END IF;
  IF v_limit > 200 THEN SET v_limit = 200; END IF;

  SET v_offset = (v_page - 1) * v_limit;
  SET v_search = NULLIF(p_search, '');

  -- Data result set
  SELECT
    c.*
  FROM tbl_customers c
  WHERE
    (p_is_active IS NULL OR c.is_active = p_is_active)
    AND (
      v_search IS NULL
      OR c.name LIKE CONCAT('%', v_search, '%')
      OR c.email LIKE CONCAT('%', v_search, '%')
      OR c.phone LIKE CONCAT('%', v_search, '%')
    )
  ORDER BY c.created_at DESC
  LIMIT v_limit OFFSET v_offset;

  -- Total count result set
  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS page_limit,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_customers c
  WHERE
    (p_is_active IS NULL OR c.is_active = p_is_active)
    AND (
      v_search IS NULL
      OR c.name LIKE CONCAT('%', v_search, '%')
      OR c.email LIKE CONCAT('%', v_search, '%')
      OR c.phone LIKE CONCAT('%', v_search, '%')
    );
END$$

CREATE PROCEDURE `sp_customer_set_active_status`(
  IN p_customer_id INT,
  IN p_is_active TINYINT
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_customers WHERE id = p_customer_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Customer not found';
  END IF;

  UPDATE tbl_customers
  SET is_active = IFNULL(p_is_active, 1),
      updated_at = NOW()
  WHERE id = p_customer_id;

  SELECT p_customer_id AS customer_id;
END$$

CREATE PROCEDURE `sp_customer_set_credit_settings`(
  IN p_customer_id INT,
  IN p_credit_enabled TINYINT,
  IN p_credit_limit DECIMAL(12,2)
)
BEGIN
  DECLARE v_enabled TINYINT;

  IF NOT EXISTS (SELECT 1 FROM tbl_customers WHERE id = p_customer_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Customer not found';
  END IF;

  SET v_enabled = IFNULL(p_credit_enabled, 0);

  IF v_enabled = 1 AND p_credit_limit IS NOT NULL AND p_credit_limit < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'credit_limit cannot be negative';
  END IF;

  UPDATE tbl_customers
  SET
    credit_enabled = v_enabled,
    credit_limit = CASE WHEN v_enabled = 1 THEN p_credit_limit ELSE NULL END,
    updated_at = NOW()
  WHERE id = p_customer_id;

  SELECT p_customer_id AS customer_id;
END$$

CREATE PROCEDURE `sp_customer_adjust_credit_balance`(
  IN p_customer_id INT,
  IN p_amount_delta DECIMAL(12,2),
  IN p_action VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reference_type VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reference_id BIGINT,
  IN p_note VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_created_by_user_id INT
)
BEGIN
  DECLARE v_old_balance DECIMAL(12,2);
  DECLARE v_new_balance DECIMAL(12,2);
  DECLARE v_credit_enabled TINYINT;
  DECLARE v_credit_limit DECIMAL(12,2);

  IF p_amount_delta IS NULL OR p_amount_delta = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'amount_delta must be non-zero';
  END IF;

  START TRANSACTION;

  SELECT credit_balance, credit_enabled, credit_limit
  INTO v_old_balance, v_credit_enabled, v_credit_limit
  FROM tbl_customers
  WHERE id = p_customer_id
  FOR UPDATE;

  IF v_old_balance IS NULL THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Customer not found';
  END IF;

  -- Prevent increasing credit (debt) if credit is not enabled
  IF p_amount_delta > 0 AND IFNULL(v_credit_enabled, 0) = 0 THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Credit is disabled for this customer';
  END IF;

  SET v_new_balance = v_old_balance + p_amount_delta;

  IF v_new_balance < 0 THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Credit balance cannot be negative';
  END IF;

  IF p_amount_delta > 0 AND v_credit_limit IS NOT NULL AND v_new_balance > v_credit_limit THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Credit limit exceeded';
  END IF;

  UPDATE tbl_customers
  SET credit_balance = v_new_balance,
      updated_at = NOW()
  WHERE id = p_customer_id;

  INSERT INTO tbl_customer_credit_ledger(
    customer_id,
    amount_delta,
    balance_after,
    action,
    reference_type,
    reference_id,
    note,
    created_by_user_id,
    created_at
  ) VALUES (
    p_customer_id,
    p_amount_delta,
    v_new_balance,
    COALESCE(NULLIF(p_action, ''), 'ADJUST'),
    NULLIF(p_reference_type, ''),
    p_reference_id,
    p_note,
    p_created_by_user_id,
    NOW()
  );

  COMMIT;

  SELECT v_new_balance AS credit_balance;
END$$

DELIMITER ;




-- ===================================================================
-- SOURCE: D:\POS\skypos\nextjs_pos\sql\users\002_users_stored_procedures.sql
-- ===================================================================
-- 002_users_stored_procedures.sql
-- Stored procedures for user creation and privileged user changes.
--
-- Important:
-- - MySQL cannot verify bcrypt hashes natively.
-- - These procedures enforce ROLE checks inside MySQL.
-- - Password confirmation must be done in the application BEFORE calling the privileged procedures.

-- Clean re-create
DROP PROCEDURE IF EXISTS `sp_user_issue_superadmin_confirmation`;
DROP PROCEDURE IF EXISTS `sp_user_create_account_with_role`;
DROP PROCEDURE IF EXISTS `sp_user_set_account_active_status`;
DROP PROCEDURE IF EXISTS `sp_user_set_account_role`;
DROP PROCEDURE IF EXISTS `sp_user_reset_account_password`;

-- Back-compat cleanup (old names)
DROP PROCEDURE IF EXISTS `sp_issue_superadmin_confirmation`;
DROP PROCEDURE IF EXISTS `sp_create_user_with_role`;
DROP PROCEDURE IF EXISTS `sp_set_user_active_status`;
DROP PROCEDURE IF EXISTS `sp_set_user_role`;
DROP PROCEDURE IF EXISTS `sp_reset_user_password`;

DELIMITER $$

-- Helper: issue a short-lived token for privileged actions.
-- App flow:
--  1) Verify super-admin password (bcrypt) in app
--  2) CALL sp_user_issue_superadmin_confirmation(superAdminUserId, 300)
--  3) Pass returned token into privileged procedures
CREATE PROCEDURE `sp_user_issue_superadmin_confirmation`(
  IN p_super_admin_user_id INT,
  IN p_expires_in_seconds INT
)
BEGIN
  DECLARE v_role_id INT;
  DECLARE v_token CHAR(36) CHARACTER SET ascii;

  SELECT id INTO v_role_id
  FROM tbl_user_roles
  WHERE name = ('super_admin' COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
  LIMIT 1;

  IF v_role_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'super_admin role not found in tbl_user_roles';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM tbl_user_account_roles ur
    WHERE ur.user_id = p_super_admin_user_id AND ur.role_id = v_role_id
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'User is not super_admin';
  END IF;

  SET v_token = UUID();

  INSERT INTO tbl_user_superadmin_confirmations(token, super_admin_user_id, expires_at)
  VALUES (
    v_token,
    p_super_admin_user_id,
    DATE_ADD(NOW(), INTERVAL IFNULL(p_expires_in_seconds, 300) SECOND)
  );

  SELECT v_token AS token;
END$$

-- Create a new user and assign a role.
-- Actor must be admin or super_admin.
-- Admin can create other admins and regular users, but cannot assign super_admin.
CREATE PROCEDURE `sp_user_create_account_with_role`(
  IN p_actor_user_id INT,
  IN p_username VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_name VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_email VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_password_hash VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_role_name VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_is_active TINYINT
)
BEGIN
  DECLARE v_admin_role_id INT;
  DECLARE v_super_role_id INT;
  DECLARE v_target_role_id INT;
  DECLARE v_new_user_id INT;

  SELECT id INTO v_admin_role_id
  FROM tbl_user_roles
  WHERE name = ('admin' COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
  LIMIT 1;

  SELECT id INTO v_super_role_id
  FROM tbl_user_roles
  WHERE name = ('super_admin' COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
  LIMIT 1;
  SELECT id INTO v_target_role_id
  FROM tbl_user_roles
  WHERE name = (CONVERT(p_role_name USING utf8mb4) COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
  LIMIT 1;

  -- Super admin users must be provisioned manually (outside stored procedures / dashboard).
  IF v_target_role_id = v_super_role_id THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Creating/assigning super_admin is not allowed';
  END IF;

  IF v_target_role_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid role';
  END IF;

  -- must be admin or super_admin
  IF NOT EXISTS (
    SELECT 1 FROM tbl_user_account_roles ur
    WHERE ur.user_id = p_actor_user_id AND ur.role_id IN (v_admin_role_id, v_super_role_id)
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Not authorized to create users';
  END IF;

  -- admins cannot assign super_admin
  IF v_target_role_id = v_super_role_id AND EXISTS (
    SELECT 1 FROM tbl_user_account_roles ur
    WHERE ur.user_id = p_actor_user_id AND ur.role_id = v_admin_role_id
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Admins cannot assign super_admin role';
  END IF;

  -- Create user
  INSERT INTO tbl_user_accounts(name, email, username, password, is_active, created_at, updated_at)
  VALUES (
    p_name,
    p_email,
    p_username,
    p_password_hash,
    IFNULL(p_is_active, 1),
    NOW(),
    NOW()
  );

  SET v_new_user_id = LAST_INSERT_ID();

  -- Assign role
  INSERT INTO tbl_user_account_roles(user_id, role_id, created_by_user_id)
  VALUES (v_new_user_id, v_target_role_id, p_actor_user_id);

  -- Audit
  INSERT INTO tbl_user_change_logs(
    target_user_id,
    changed_by_user_id,
    action,
    old_values,
    new_values,
    changed_at
  ) VALUES (
    v_new_user_id,
    p_actor_user_id,
    'CREATE_USER',
    NULL,
    JSON_OBJECT(
      'name', p_name,
      'email', p_email,
      'username', p_username,
      'is_active', IFNULL(p_is_active, 1),
      'role', p_role_name
    ),
    NOW()
  );

  SELECT v_new_user_id AS user_id;
END$$


-- Privileged: set user active status.
-- Requires a valid, unexpired super-admin confirmation token.
CREATE PROCEDURE `sp_user_set_account_active_status`(
  IN p_super_admin_user_id INT,
  IN p_confirmation_token CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_target_user_id INT,
  IN p_is_active TINYINT,
  IN p_reason VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
)
BEGIN
  DECLARE v_old_active TINYINT;

  IF NOT EXISTS (
    SELECT 1
    FROM tbl_user_superadmin_confirmations c
    WHERE c.token = p_confirmation_token
      AND c.super_admin_user_id = p_super_admin_user_id
      AND c.used_at IS NULL
      AND c.expires_at > NOW()
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid or expired confirmation token';
  END IF;

  SELECT is_active INTO v_old_active
  FROM tbl_user_accounts
  WHERE id = p_target_user_id
  LIMIT 1;

  UPDATE tbl_user_accounts
  SET is_active = IFNULL(p_is_active, 1),
      updated_at = NOW()
  WHERE id = p_target_user_id;

  UPDATE tbl_user_superadmin_confirmations
  SET used_at = NOW()
  WHERE token = p_confirmation_token;

  INSERT INTO tbl_user_change_logs(
    target_user_id,
    changed_by_user_id,
    action,
    old_values,
    new_values,
    change_reason,
    changed_at
  ) VALUES (
    p_target_user_id,
    p_super_admin_user_id,
    'SET_ACTIVE',
    JSON_OBJECT('is_active', v_old_active),
    JSON_OBJECT('is_active', IFNULL(p_is_active, 1)),
    p_reason,
    NOW()
  );
END$$

-- Privileged: set user's role.
-- Requires super-admin confirmation token.
CREATE PROCEDURE `sp_user_set_account_role`(
  IN p_super_admin_user_id INT,
  IN p_confirmation_token CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_target_user_id INT,
  IN p_role_name VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reason VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
)
BEGIN
  DECLARE v_new_role_id INT;

  IF NOT EXISTS (
    SELECT 1
    FROM tbl_user_superadmin_confirmations c
    WHERE c.token = p_confirmation_token
      AND c.super_admin_user_id = p_super_admin_user_id
      AND c.used_at IS NULL
      AND c.expires_at > NOW()
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid or expired confirmation token';
  END IF;

  SELECT id INTO v_new_role_id
  FROM tbl_user_roles
  WHERE name = (CONVERT(p_role_name USING utf8mb4) COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
  LIMIT 1;

  IF v_new_role_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid role';
  END IF;

  -- Replace role(s) with one role for now (keeps UI simple)
  DELETE FROM tbl_user_account_roles WHERE user_id = p_target_user_id;
  INSERT INTO tbl_user_account_roles(user_id, role_id, created_by_user_id)
  VALUES (p_target_user_id, v_new_role_id, p_super_admin_user_id);

  UPDATE tbl_user_superadmin_confirmations
  SET used_at = NOW()
  WHERE token = p_confirmation_token;

  INSERT INTO tbl_user_change_logs(
    target_user_id,
    changed_by_user_id,
    action,
    old_values,
    new_values,
    change_reason,
    changed_at
  ) VALUES (
    p_target_user_id,
    p_super_admin_user_id,
    'SET_ROLE',
    NULL,
    JSON_OBJECT('role', p_role_name),
    p_reason,
    NOW()
  );
END$$

-- Privileged: reset user's password.
-- Requires super-admin confirmation token.
CREATE PROCEDURE `sp_user_reset_account_password`(
  IN p_super_admin_user_id INT,
  IN p_confirmation_token CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_target_user_id INT,
  IN p_new_password_hash VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reason VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
)
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM tbl_user_superadmin_confirmations c
    WHERE c.token = p_confirmation_token
      AND c.super_admin_user_id = p_super_admin_user_id
      AND c.used_at IS NULL
      AND c.expires_at > NOW()
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid or expired confirmation token';
  END IF;

  UPDATE tbl_user_accounts
  SET password = p_new_password_hash,
      updated_at = NOW()
  WHERE id = p_target_user_id;

  UPDATE tbl_user_superadmin_confirmations
  SET used_at = NOW()
  WHERE token = p_confirmation_token;

  INSERT INTO tbl_user_change_logs(
    target_user_id,
    changed_by_user_id,
    action,
    old_values,
    new_values,
    change_reason,
    changed_at
  ) VALUES (
    p_target_user_id,
    p_super_admin_user_id,
    'RESET_PASSWORD',
    NULL,
    JSON_OBJECT('password_reset', TRUE),
    p_reason,
    NOW()
  );
END$$

DELIMITER ;

-- DB-level guardrail (can be applied to existing DBs safely):
-- Prevent creating new super_admin mappings via app flows.
-- Allow only manual provisioning (created_by_user_id IS NULL).
DROP TRIGGER IF EXISTS `trg_user_account_roles_prevent_superadmin_assign`;
-- Back-compat cleanup (old name)
DROP TRIGGER IF EXISTS `trg_user_roles_prevent_superadmin_assign`;

DELIMITER //

CREATE TRIGGER `trg_user_account_roles_prevent_superadmin_assign`
BEFORE INSERT ON `tbl_user_account_roles`
FOR EACH ROW
BEGIN
  DECLARE v_super_role_id INT;

  SELECT id INTO v_super_role_id
  FROM tbl_user_roles
  WHERE name = ('super_admin' COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
  LIMIT 1;

  IF v_super_role_id IS NOT NULL
    AND NEW.role_id = v_super_role_id
    AND NEW.created_by_user_id IS NOT NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'super_admin role can only be assigned via manual provisioning';
  END IF;
END//

DELIMITER ;



SET FOREIGN_KEY_CHECKS = 1;

-- ===================================================================
-- OPTIONAL: manual super_admin provisioning template (commented out)
-- ===================================================================
-- -- 003_super_admin_manual_insert_template.sql
-- -- Manual super admin creation (you asked to insert this yourself).
-- --
-- -- NOTE: `tbl_user_accounts.password` must store a bcrypt hash.
-- -- Generate a bcrypt hash from Node:
-- --   node -e "const bcrypt=require('bcryptjs'); bcrypt.hash('YourStrongPassword', 10).then(console.log)"
-- -- Then paste that hash into @password_hash below.
--
-- -- Ensure consistent connection character set/collation during import.
-- SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
--
-- -- 1) Ensure roles exist (run once; safe to re-run)
-- INSERT INTO tbl_user_roles (name, guard_name, created_at, updated_at)
-- SELECT 'super_admin', 'web', NOW(), NOW()
-- WHERE NOT EXISTS (
--   SELECT 1
--   FROM tbl_user_roles
--   WHERE name = ('super_admin' COLLATE utf8mb4_unicode_ci)
--     AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
-- );
--
-- INSERT INTO tbl_user_roles (name, guard_name, created_at, updated_at)
-- SELECT 'admin', 'web', NOW(), NOW()
-- WHERE NOT EXISTS (
--   SELECT 1
--   FROM tbl_user_roles
--   WHERE name = ('admin' COLLATE utf8mb4_unicode_ci)
--     AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
-- );
--
-- INSERT INTO tbl_user_roles (name, guard_name, created_at, updated_at)
-- SELECT 'cashier', 'web', NOW(), NOW()
-- WHERE NOT EXISTS (
--   SELECT 1
--   FROM tbl_user_roles
--   WHERE name = ('cashier' COLLATE utf8mb4_unicode_ci)
--     AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
-- );
--
-- SELECT id, name, guard_name
-- FROM tbl_user_roles
-- WHERE name IN (
--   ('super_admin' COLLATE utf8mb4_unicode_ci),
--   ('admin' COLLATE utf8mb4_unicode_ci),
--   ('cashier' COLLATE utf8mb4_unicode_ci)
-- )
--   AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
-- ORDER BY id;
--
-- -- 2) Set variables
-- SET @name = 'Super Admin';
-- SET @email = 'sadmin@local';
-- SET @username = 'sadmin';
-- SET @password_hash = '$2b$10$/fVhu81RzCojLX05ZYf03udapK7uQh0cy.E6C42X/eaib6UVr1Hs6';
--
-- -- 3) Insert user
-- INSERT INTO tbl_user_accounts (
--   name,
--   email,
--   username,
--   password,
--   is_active,
--   email_verified_at,
--   created_at,
--   updated_at
-- ) VALUES (
--   @name,
--   @email,
--   @username,
--   @password_hash,
--   1,
--   NOW(),
--   NOW(),
--   NOW()
-- )
-- ON DUPLICATE KEY UPDATE
--   name = VALUES(name),
--   email = VALUES(email),
--   password = VALUES(password),
--   is_active = VALUES(is_active),
--   updated_at = VALUES(updated_at);
--
-- SELECT id INTO @user_id
-- FROM tbl_user_accounts
-- WHERE username = @username
-- LIMIT 1;
--
-- -- 4) Assign super_admin role
-- SELECT id INTO @super_role_id
-- FROM tbl_user_roles
-- WHERE name = ('super_admin' COLLATE utf8mb4_unicode_ci)
--   AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
-- LIMIT 1;
--
-- -- Replace any existing role mapping for this user (single-role design)
-- DELETE FROM tbl_user_account_roles WHERE user_id = @user_id;
--
-- INSERT INTO tbl_user_account_roles (user_id, role_id, created_by_user_id)
-- VALUES (@user_id, @super_role_id, NULL);
--
-- -- 5) Verify
-- SELECT u.id, u.username, u.email, u.is_active, GROUP_CONCAT(r.name) AS roles
-- FROM tbl_user_accounts u
-- LEFT JOIN tbl_user_account_roles ur ON ur.user_id = u.id
-- LEFT JOIN tbl_user_roles r ON r.id = ur.role_id
-- WHERE u.id = @user_id
-- GROUP BY u.id;


-- ===================================================================
-- SOURCE: D:\POS\skypos\nextjs_pos\sql\grn\000_grn_schema.sql
-- 000_grn_schema.sql
-- GRN (Goods Received Note) tables.

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

START TRANSACTION;

DROP TABLE IF EXISTS `tbl_grn_items`;
DROP TABLE IF EXISTS `tbl_grns`;

CREATE TABLE `tbl_grns` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `purchase_order_id` BIGINT NULL,
  `supplier_id` INT NOT NULL,

  `grn_number` VARCHAR(50) NOT NULL,
  `received_date` DATETIME NOT NULL,

  `status` ENUM('PARTIAL','COMPLETE') NOT NULL DEFAULT 'PARTIAL',
  `received_by_user_id` INT NULL,

  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  UNIQUE KEY `grns_grn_number_unique` (`grn_number`),

  KEY `grns_supplier_index` (`supplier_id`),
  KEY `grns_received_date_index` (`received_date`),
  KEY `grns_status_index` (`status`),
  KEY `grns_received_by_index` (`received_by_user_id`),
  KEY `grns_purchase_order_index` (`purchase_order_id`),

  CONSTRAINT `fk_grns_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `tbl_suppliers`(`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_grns_received_by_user` FOREIGN KEY (`received_by_user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `tbl_grn_items` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `grn_id` BIGINT NOT NULL,
  `purchase_order_item_id` BIGINT NULL,

  `product_id` INT NOT NULL,
  `variant_id` INT NULL,

  `quantity_received` INT NOT NULL,
  `quantity_rejected` INT NOT NULL DEFAULT 0,

  `unit_cost` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `unit_price` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `remarks` TEXT NULL,

  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),

  KEY `grn_items_grn_index` (`grn_id`),
  KEY `grn_items_product_index` (`product_id`),
  KEY `grn_items_variant_index` (`variant_id`),
  KEY `grn_items_purchase_order_item_index` (`purchase_order_item_id`),

  CONSTRAINT `fk_grn_items_grn` FOREIGN KEY (`grn_id`) REFERENCES `tbl_grns`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_grn_items_product` FOREIGN KEY (`product_id`) REFERENCES `tbl_products`(`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_grn_items_variant` FOREIGN KEY (`variant_id`) REFERENCES `tbl_product_variations`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

COMMIT;


-- ===================================================================
-- SOURCE: D:\POS\skypos\nextjs_pos\sql\grn\002_grn_drafts_schema.sql
-- 002_grn_drafts_schema.sql
-- GRN Draft tables.

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

START TRANSACTION;

DROP TABLE IF EXISTS `tbl_grn_draft_items`;
DROP TABLE IF EXISTS `tbl_grn_drafts`;

CREATE TABLE `tbl_grn_drafts` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `draft_number` VARCHAR(50) NOT NULL,
  `user_id` INT NOT NULL,

  `supplier_id` INT NULL,
  `received_date` DATETIME NULL,

  `default_discount_percent` DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  `default_profit_margin_percent` DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  `default_category_id` INT NULL,

  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NULL,
  `last_saved_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  UNIQUE KEY `grn_drafts_draft_number_unique` (`draft_number`),

  KEY `grn_drafts_user_index` (`user_id`),
  KEY `grn_drafts_supplier_index` (`supplier_id`),
  KEY `grn_drafts_last_saved_index` (`last_saved_at`),

  CONSTRAINT `fk_grn_drafts_user` FOREIGN KEY (`user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_grn_drafts_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `tbl_suppliers`(`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_grn_drafts_default_category` FOREIGN KEY (`default_category_id`) REFERENCES `tbl_product_categories`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `tbl_grn_draft_items` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `draft_id` BIGINT NOT NULL,
  `item_type` ENUM('EXISTING','EXISTING_PRODUCT','NEW') NOT NULL,

  `variant_id` INT NULL,

  `product_id` INT NULL,

  `supplier_id` INT NULL,
  `product_name` VARCHAR(191) NULL,
  `category_id` INT NULL,
  `product_sku` VARCHAR(100) NULL,
  `product_barcode` VARCHAR(100) NULL,
  `variant_sku` VARCHAR(100) NULL,
  `size` VARCHAR(100) NULL,
  `color` VARCHAR(100) NULL,
  `material` VARCHAR(100) NULL,

  `quantity_received` INT NOT NULL DEFAULT 0,
  `quantity_rejected` INT NOT NULL DEFAULT 0,
  `unit_cost` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `unit_price` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `remarks` TEXT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,

  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),

  KEY `grn_draft_items_draft_index` (`draft_id`),
  KEY `grn_draft_items_variant_index` (`variant_id`),
  KEY `grn_draft_items_product_index` (`product_id`),
  KEY `grn_draft_items_supplier_index` (`supplier_id`),
  KEY `grn_draft_items_category_index` (`category_id`),
  KEY `grn_draft_items_sort_index` (`sort_order`),

  CONSTRAINT `fk_grn_draft_items_draft` FOREIGN KEY (`draft_id`) REFERENCES `tbl_grn_drafts`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_grn_draft_items_variant` FOREIGN KEY (`variant_id`) REFERENCES `tbl_product_variations`(`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_grn_draft_items_product` FOREIGN KEY (`product_id`) REFERENCES `tbl_products`(`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_grn_draft_items_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `tbl_suppliers`(`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_grn_draft_items_category` FOREIGN KEY (`category_id`) REFERENCES `tbl_product_categories`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

COMMIT;


-- ===================================================================
-- SOURCE: D:\POS\skypos\nextjs_pos\sql\grn\001_grn_stored_procedures.sql
-- 001_grn_stored_procedures.sql
-- Stored procedures for GRN management.

DROP PROCEDURE IF EXISTS `sp_grn_create`;
DROP PROCEDURE IF EXISTS `sp_grn_set_status`;
DROP PROCEDURE IF EXISTS `sp_grn_add_item`;
DROP PROCEDURE IF EXISTS `sp_grn_add_product_item`;
DROP PROCEDURE IF EXISTS `sp_grn_add_new_item`;
DROP PROCEDURE IF EXISTS `sp_grn_get`;
DROP PROCEDURE IF EXISTS `sp_grn_list`;
DROP PROCEDURE IF EXISTS `sp_supplier_variations_list_by_supplier`;

-- ===================================================================
-- SOURCE: D:\POS\skypos\nextjs_pos\sql\grn\003_grn_drafts_stored_procedures.sql
-- 003_grn_drafts_stored_procedures.sql
-- Stored procedures for GRN drafts.

DROP PROCEDURE IF EXISTS `sp_grn_draft_upsert`;
DROP PROCEDURE IF EXISTS `sp_grn_draft_clear_items`;
DROP PROCEDURE IF EXISTS `sp_grn_draft_add_item_existing`;
DROP PROCEDURE IF EXISTS `sp_grn_draft_add_item_existing_product`;
DROP PROCEDURE IF EXISTS `sp_grn_draft_add_item_new`;
DROP PROCEDURE IF EXISTS `sp_grn_draft_get`;
DROP PROCEDURE IF EXISTS `sp_grn_draft_list`;
DROP PROCEDURE IF EXISTS `sp_grn_draft_delete`;
DROP PROCEDURE IF EXISTS `sp_grn_create_from_draft`;

DELIMITER $$

CREATE PROCEDURE `sp_grn_create`(
  IN p_purchase_order_id BIGINT,
  IN p_supplier_id INT,
  IN p_received_date DATETIME,
  IN p_received_by_user_id INT
)
BEGIN
  DECLARE v_new_id BIGINT;
  DECLARE v_grn_number VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  IF p_supplier_id IS NULL OR p_supplier_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  IF p_received_by_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_user_accounts WHERE id = p_received_by_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Received-by user not found';
  END IF;

  INSERT INTO tbl_grns(
    purchase_order_id,
    supplier_id,
    grn_number,
    received_date,
    status,
    received_by_user_id,
    created_at,
    updated_at
  ) VALUES (
    p_purchase_order_id,
    p_supplier_id,
    'TEMP',
    IFNULL(p_received_date, NOW()),
    'COMPLETE',
    p_received_by_user_id,
    NOW(),
    NOW()
  );

  SET v_new_id = LAST_INSERT_ID();
  SET v_grn_number = CONCAT('GRN-', DATE_FORMAT(NOW(), '%Y'), '-', LPAD(v_new_id, 6, '0'));

  UPDATE tbl_grns
  SET grn_number = v_grn_number, updated_at = NOW()
  WHERE id = v_new_id;

  SELECT v_new_id AS grn_id, v_grn_number AS grn_number;
END$$

CREATE PROCEDURE `sp_grn_set_status`(
  IN p_grn_id BIGINT,
  IN p_status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
)
BEGIN
  IF p_grn_id IS NULL OR p_grn_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'grn_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_grns WHERE id = p_grn_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'GRN not found';
  END IF;

  IF p_status IS NULL OR (p_status COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'status is required';
  END IF;

  IF (p_status COLLATE utf8mb4_unicode_ci) NOT IN (('PARTIAL' COLLATE utf8mb4_unicode_ci), ('COMPLETE' COLLATE utf8mb4_unicode_ci)) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid status';
  END IF;

  UPDATE tbl_grns
  SET status = p_status, updated_at = NOW()
  WHERE id = p_grn_id;

  SELECT p_grn_id AS grn_id;
END$$

CREATE PROCEDURE `sp_grn_add_item`(
  IN p_grn_id BIGINT,
  IN p_purchase_order_item_id BIGINT,
  IN p_variant_id INT,
  IN p_quantity_received INT,
  IN p_quantity_rejected INT,
  IN p_unit_cost DECIMAL(12,2),
  IN p_unit_price DECIMAL(12,2),
  IN p_remarks TEXT
)
BEGIN
  DECLARE v_net_qty INT;
  DECLARE v_supplier_id INT;
  DECLARE v_received_date DATETIME;
  DECLARE v_grn_number VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_product_id INT;
  DECLARE v_item_id BIGINT;

  IF p_grn_id IS NULL OR p_grn_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'grn_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_grns WHERE id = p_grn_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'GRN not found';
  END IF;

  IF p_variant_id IS NULL OR p_variant_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variant_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_product_variations WHERE id = p_variant_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Variation not found';
  END IF;

  IF p_quantity_received IS NULL OR p_quantity_received < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity_received must be >= 0';
  END IF;

  IF p_quantity_rejected IS NULL OR p_quantity_rejected < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity_rejected must be >= 0';
  END IF;

  IF p_quantity_rejected > p_quantity_received THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity_rejected cannot exceed quantity_received';
  END IF;

  IF p_unit_cost IS NULL OR p_unit_cost < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'unit_cost must be >= 0';
  END IF;

  IF p_unit_price IS NOT NULL AND p_unit_price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'unit_price must be >= 0';
  END IF;

  SELECT supplier_id, received_date, grn_number
  INTO v_supplier_id, v_received_date, v_grn_number
  FROM tbl_grns
  WHERE id = p_grn_id
  LIMIT 1;

  SELECT product_id INTO v_product_id
  FROM tbl_product_variations
  WHERE id = p_variant_id
  LIMIT 1;

  SET v_net_qty = p_quantity_received - p_quantity_rejected;

  INSERT INTO tbl_grn_items(
    grn_id,
    purchase_order_item_id,
    product_id,
    variant_id,
    quantity_received,
    quantity_rejected,
    unit_cost,
    unit_price,
    remarks,
    created_at
  ) VALUES (
    p_grn_id,
    p_purchase_order_item_id,
    v_product_id,
    p_variant_id,
    p_quantity_received,
    p_quantity_rejected,
    IFNULL(p_unit_cost, 0.00),
    IFNULL(p_unit_price, 0.00),
    p_remarks,
    NOW()
  );

  SET v_item_id = LAST_INSERT_ID();

  UPDATE tbl_product_variations
  SET
    cost_price = COALESCE(p_unit_cost, cost_price),
    selling_price = COALESCE(p_unit_price, selling_price),
    updated_at = NOW()
  WHERE id = p_variant_id;

  IF v_net_qty > 0 THEN
    CALL sp_stock_receive_batch(
      v_product_id,
      v_supplier_id,
      v_net_qty,
      p_unit_cost,
      p_unit_price,
      v_received_date,
      'purchase',
      v_grn_number,
      'grn_item',
      v_item_id
    );

    CALL sp_variation_stock_receive_batch(
      p_variant_id,
      v_supplier_id,
      v_net_qty,
      p_unit_cost,
      p_unit_price,
      v_received_date,
      'purchase',
      v_grn_number,
      'grn_item',
      v_item_id
    );
  END IF;

  SELECT v_item_id AS grn_item_id, p_variant_id AS variant_id, v_net_qty AS quantity_in;
END$$

CREATE PROCEDURE `sp_grn_add_product_item`(
  IN p_grn_id BIGINT,
  IN p_purchase_order_item_id BIGINT,
  IN p_product_id INT,
  IN p_quantity_received INT,
  IN p_quantity_rejected INT,
  IN p_unit_cost DECIMAL(12,2),
  IN p_unit_price DECIMAL(12,2),
  IN p_remarks TEXT
)
BEGIN
  DECLARE v_net_qty INT;
  DECLARE v_supplier_id INT;
  DECLARE v_received_date DATETIME;
  DECLARE v_grn_number VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_item_id BIGINT;

  IF p_grn_id IS NULL OR p_grn_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'grn_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_grns WHERE id = p_grn_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'GRN not found';
  END IF;

  IF p_product_id IS NULL OR p_product_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'product_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  IF p_quantity_received IS NULL OR p_quantity_received < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity_received must be >= 0';
  END IF;

  IF p_quantity_rejected IS NULL OR p_quantity_rejected < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity_rejected must be >= 0';
  END IF;

  IF p_quantity_rejected > p_quantity_received THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity_rejected cannot exceed quantity_received';
  END IF;

  IF p_unit_cost IS NULL OR p_unit_cost < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'unit_cost must be >= 0';
  END IF;

  IF p_unit_price IS NOT NULL AND p_unit_price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'unit_price must be >= 0';
  END IF;

  SELECT supplier_id, received_date, grn_number
  INTO v_supplier_id, v_received_date, v_grn_number
  FROM tbl_grns
  WHERE id = p_grn_id
  LIMIT 1;

  SET v_net_qty = p_quantity_received - p_quantity_rejected;

  INSERT INTO tbl_grn_items(
    grn_id,
    purchase_order_item_id,
    product_id,
    variant_id,
    quantity_received,
    quantity_rejected,
    unit_cost,
    unit_price,
    remarks,
    created_at
  ) VALUES (
    p_grn_id,
    p_purchase_order_item_id,
    p_product_id,
    NULL,
    p_quantity_received,
    p_quantity_rejected,
    IFNULL(p_unit_cost, 0.00),
    IFNULL(p_unit_price, 0.00),
    p_remarks,
    NOW()
  );

  SET v_item_id = LAST_INSERT_ID();

  IF v_net_qty > 0 THEN
    CALL sp_stock_receive_batch(
      p_product_id,
      v_supplier_id,
      v_net_qty,
      p_unit_cost,
      p_unit_price,
      v_received_date,
      'purchase',
      v_grn_number,
      'grn_item',
      v_item_id
    );
  END IF;

  SELECT v_item_id AS grn_item_id, p_product_id AS product_id, v_net_qty AS quantity_in;
END$$

CREATE PROCEDURE `sp_grn_add_new_item`(
  IN p_grn_id BIGINT,
  IN p_supplier_id INT,
  IN p_product_name VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_category_id INT,
  IN p_product_sku VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_product_barcode VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_variant_sku VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_size VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_color VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_material VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_quantity_received INT,
  IN p_quantity_rejected INT,
  IN p_unit_cost DECIMAL(12,2),
  IN p_unit_price DECIMAL(12,2),
  IN p_remarks TEXT
)
BEGIN
  DECLARE v_product_id INT;
  DECLARE v_variant_id INT;

  IF p_grn_id IS NULL OR p_grn_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'grn_id is required';
  END IF;

  IF p_supplier_id IS NULL OR p_supplier_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  -- Product
  INSERT INTO tbl_products(
    name,
    sku,
    barcode,
    category,
    base_cost,
    base_price,
    is_active,
    is_featured,
    description,
    url,
    tags,
    created_at,
    updated_at
  ) VALUES (
    p_product_name,
    NULLIF(p_product_sku, ''),
    NULLIF(p_product_barcode, ''),
    p_category_id,
    IFNULL(p_unit_cost, 0.00),
    IFNULL(p_unit_price, 0.00),
    1,
    0,
    NULL,
    NULL,
    NULL,
    NOW(),
    NOW()
  );

  SET v_product_id = LAST_INSERT_ID();

  INSERT INTO tbl_supplier_products(supplier_id, product_id, supplier_sku, default_cost, created_at, updated_at)
  VALUES (p_supplier_id, v_product_id, NULL, p_unit_cost, NOW(), NOW())
  ON DUPLICATE KEY UPDATE
    default_cost = COALESCE(p_unit_cost, default_cost),
    updated_at = NOW();

  -- Variation
  INSERT INTO tbl_product_variations(
    product_id,
    sku,
    size,
    color,
    material,
    cost_price,
    selling_price,
    created_at,
    updated_at
  ) VALUES (
    v_product_id,
    p_variant_sku,
    NULLIF(p_size, ''),
    NULLIF(p_color, ''),
    NULLIF(p_material, ''),
    IFNULL(p_unit_cost, 0.00),
    IFNULL(p_unit_price, 0.00),
    NOW(),
    NOW()
  );

  SET v_variant_id = LAST_INSERT_ID();

  CALL sp_grn_add_item(
    p_grn_id,
    NULL,
    v_variant_id,
    p_quantity_received,
    p_quantity_rejected,
    p_unit_cost,
    p_unit_price,
    p_remarks
  );

  SELECT v_product_id AS product_id, v_variant_id AS variant_id;
END$$

CREATE PROCEDURE `sp_grn_get`(
  IN p_grn_id BIGINT
)
BEGIN
  IF p_grn_id IS NULL OR p_grn_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'grn_id is required';
  END IF;

  SELECT
    g.id,
    g.purchase_order_id,
    g.supplier_id,
    g.grn_number,
    g.received_date,
    g.status,
    g.received_by_user_id,
    g.created_at,
    g.updated_at,
    s.name AS supplier_name,
    u.name AS received_by_name
  FROM tbl_grns g
  INNER JOIN tbl_suppliers s ON s.id = g.supplier_id
  LEFT JOIN tbl_user_accounts u ON u.id = g.received_by_user_id
  WHERE g.id = p_grn_id
  LIMIT 1;

  SELECT
    gi.id,
    gi.grn_id,
    gi.purchase_order_item_id,
    gi.product_id,
    gi.variant_id,
    gi.quantity_received,
    gi.quantity_rejected,
    gi.unit_cost,
    gi.unit_price,
    gi.remarks,
    gi.created_at,
    v.sku AS variant_sku,
    v.size AS variant_size,
    v.color AS variant_color,
    v.material AS variant_material,
    p.name AS product_name
  FROM tbl_grn_items gi
  INNER JOIN tbl_products p ON p.id = gi.product_id
  LEFT JOIN tbl_product_variations v ON v.id = gi.variant_id
  WHERE gi.grn_id = p_grn_id
  ORDER BY gi.id ASC;
END$$

CREATE PROCEDURE `sp_grn_list`(
  IN p_page INT,
  IN p_limit INT,
  IN p_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
)
BEGIN
  DECLARE v_page INT;
  DECLARE v_limit INT;
  DECLARE v_offset INT;
  DECLARE v_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  SET v_page = IFNULL(p_page, 1);
  SET v_limit = IFNULL(p_limit, 20);
  IF v_page < 1 THEN SET v_page = 1; END IF;
  IF v_limit < 1 THEN SET v_limit = 20; END IF;
  IF v_limit > 200 THEN SET v_limit = 200; END IF;

  SET v_offset = (v_page - 1) * v_limit;
  SET v_search = NULLIF(p_search, '');

  SELECT
    g.id,
    g.grn_number,
    g.received_date,
    g.status,
    g.supplier_id,
    s.name AS supplier_name,
    g.created_at
  FROM tbl_grns g
  INNER JOIN tbl_suppliers s ON s.id = g.supplier_id
  WHERE
    v_search IS NULL
    OR g.grn_number LIKE CONCAT('%', v_search, '%')
    OR s.name LIKE CONCAT('%', v_search, '%')
  ORDER BY g.created_at DESC
  LIMIT v_limit OFFSET v_offset;

  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS page_limit,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_grns g
  INNER JOIN tbl_suppliers s ON s.id = g.supplier_id
  WHERE
    v_search IS NULL
    OR g.grn_number LIKE CONCAT('%', v_search, '%')
    OR s.name LIKE CONCAT('%', v_search, '%');
END$$

CREATE PROCEDURE `sp_supplier_variations_list_by_supplier`(
  IN p_supplier_id INT,
  IN p_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
)
BEGIN
  DECLARE v_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  SET v_search = NULLIF(p_search, '');

  IF p_supplier_id IS NULL OR p_supplier_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_id is required';
  END IF;

  SELECT
    v.id AS variant_id,
    v.sku AS variant_sku,
    v.size,
    v.color,
    v.material,
    v.cost_price,
    v.selling_price,
    p.id AS product_id,
    p.name AS product_name
  FROM tbl_supplier_products sp
  INNER JOIN tbl_products p ON p.id = sp.product_id
  INNER JOIN tbl_product_variations v ON v.product_id = p.id
  WHERE sp.supplier_id = p_supplier_id
    AND (
      v_search IS NULL
      OR p.name LIKE CONCAT('%', v_search, '%')
      OR v.sku LIKE CONCAT('%', v_search, '%')
      OR v.size LIKE CONCAT('%', v_search, '%')
      OR v.color LIKE CONCAT('%', v_search, '%')
      OR v.material LIKE CONCAT('%', v_search, '%')
    )
  ORDER BY p.name ASC, v.sku ASC;
END$$

CREATE PROCEDURE `sp_grn_draft_upsert`(
  IN p_draft_id BIGINT,
  IN p_user_id INT,
  IN p_supplier_id INT,
  IN p_received_date DATETIME,
  IN p_default_discount_percent DECIMAL(6,2),
  IN p_default_profit_margin_percent DECIMAL(6,2),
  IN p_default_category_id INT
)
BEGIN
  DECLARE v_new_id BIGINT;
  DECLARE v_draft_number VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  IF p_user_id IS NULL OR p_user_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'user_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_user_accounts WHERE id = p_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'User not found';
  END IF;

  IF p_supplier_id IS NOT NULL AND p_supplier_id > 0 AND NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  IF p_default_category_id IS NOT NULL AND p_default_category_id > 0 AND NOT EXISTS (SELECT 1 FROM tbl_product_categories WHERE id = p_default_category_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Category not found';
  END IF;

  IF p_draft_id IS NULL OR p_draft_id < 1 THEN
    SET v_draft_number = CONCAT('TMP-', UUID());

    INSERT INTO tbl_grn_drafts(
      draft_number,
      user_id,
      supplier_id,
      received_date,
      default_discount_percent,
      default_profit_margin_percent,
      default_category_id,
      created_at,
      updated_at,
      last_saved_at
    ) VALUES (
      v_draft_number,
      p_user_id,
      NULLIF(p_supplier_id, 0),
      p_received_date,
      IFNULL(p_default_discount_percent, 0.00),
      IFNULL(p_default_profit_margin_percent, 0.00),
      NULLIF(p_default_category_id, 0),
      NOW(),
      NOW(),
      NOW()
    );

    SET v_new_id = LAST_INSERT_ID();

    SET v_draft_number = CONCAT('GRND-', DATE_FORMAT(NOW(), '%Y%m%d'), '-', LPAD(v_new_id, 6, '0'));
    UPDATE tbl_grn_drafts
    SET draft_number = v_draft_number
    WHERE id = v_new_id;
  ELSE
    IF NOT EXISTS (SELECT 1 FROM tbl_grn_drafts WHERE id = p_draft_id AND user_id = p_user_id) THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Draft not found';
    END IF;

    UPDATE tbl_grn_drafts
    SET
      supplier_id = NULLIF(p_supplier_id, 0),
      received_date = p_received_date,
      default_discount_percent = IFNULL(p_default_discount_percent, 0.00),
      default_profit_margin_percent = IFNULL(p_default_profit_margin_percent, 0.00),
      default_category_id = NULLIF(p_default_category_id, 0),
      updated_at = NOW(),
      last_saved_at = NOW()
    WHERE id = p_draft_id;

    SET v_new_id = p_draft_id;
    SELECT draft_number INTO v_draft_number FROM tbl_grn_drafts WHERE id = v_new_id;
  END IF;

  SELECT
    v_new_id AS draft_id,
    v_draft_number AS draft_number;
END$$

CREATE PROCEDURE `sp_grn_draft_clear_items`(
  IN p_draft_id BIGINT,
  IN p_user_id INT
)
BEGIN
  IF p_draft_id IS NULL OR p_draft_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'draft_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_grn_drafts WHERE id = p_draft_id AND user_id = p_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Draft not found';
  END IF;

  DELETE FROM tbl_grn_draft_items WHERE draft_id = p_draft_id;

  UPDATE tbl_grn_drafts
  SET updated_at = NOW(), last_saved_at = NOW()
  WHERE id = p_draft_id;
END$$

CREATE PROCEDURE `sp_grn_draft_add_item_existing`(
  IN p_draft_id BIGINT,
  IN p_user_id INT,
  IN p_variant_id INT,
  IN p_quantity_received INT,
  IN p_quantity_rejected INT,
  IN p_unit_cost DECIMAL(12,2),
  IN p_unit_price DECIMAL(12,2),
  IN p_remarks TEXT,
  IN p_sort_order INT
)
BEGIN
  IF p_draft_id IS NULL OR p_draft_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'draft_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_grn_drafts WHERE id = p_draft_id AND user_id = p_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Draft not found';
  END IF;

  IF p_variant_id IS NULL OR p_variant_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variant_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_product_variations WHERE id = p_variant_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product variation not found';
  END IF;

  INSERT INTO tbl_grn_draft_items(
    draft_id,
    item_type,
    variant_id,
    quantity_received,
    quantity_rejected,
    unit_cost,
    unit_price,
    remarks,
    sort_order,
    created_at
  ) VALUES (
    p_draft_id,
    'EXISTING',
    p_variant_id,
    IFNULL(p_quantity_received, 0),
    IFNULL(p_quantity_rejected, 0),
    IFNULL(p_unit_cost, 0.00),
    IFNULL(p_unit_price, 0.00),
    p_remarks,
    IFNULL(p_sort_order, 0),
    NOW()
  );

  UPDATE tbl_grn_drafts
  SET updated_at = NOW(), last_saved_at = NOW()
  WHERE id = p_draft_id;
END$$

CREATE PROCEDURE `sp_grn_draft_add_item_existing_product`(
  IN p_draft_id BIGINT,
  IN p_user_id INT,
  IN p_product_id INT,
  IN p_quantity_received INT,
  IN p_quantity_rejected INT,
  IN p_unit_cost DECIMAL(12,2),
  IN p_unit_price DECIMAL(12,2),
  IN p_remarks TEXT,
  IN p_sort_order INT
)
BEGIN
  IF p_draft_id IS NULL OR p_draft_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'draft_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_grn_drafts WHERE id = p_draft_id AND user_id = p_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Draft not found';
  END IF;

  IF p_product_id IS NULL OR p_product_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'product_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  INSERT INTO tbl_grn_draft_items(
    draft_id,
    item_type,
    product_id,
    quantity_received,
    quantity_rejected,
    unit_cost,
    unit_price,
    remarks,
    sort_order,
    created_at
  ) VALUES (
    p_draft_id,
    'EXISTING_PRODUCT',
    p_product_id,
    IFNULL(p_quantity_received, 0),
    IFNULL(p_quantity_rejected, 0),
    IFNULL(p_unit_cost, 0.00),
    IFNULL(p_unit_price, 0.00),
    p_remarks,
    IFNULL(p_sort_order, 0),
    NOW()
  );

  UPDATE tbl_grn_drafts
  SET updated_at = NOW(), last_saved_at = NOW()
  WHERE id = p_draft_id;
END$$

CREATE PROCEDURE `sp_grn_draft_add_item_new`(
  IN p_draft_id BIGINT,
  IN p_user_id INT,
  IN p_supplier_id INT,
  IN p_product_name VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_category_id INT,
  IN p_product_sku VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_product_barcode VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_variant_sku VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_size VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_color VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_material VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_quantity_received INT,
  IN p_quantity_rejected INT,
  IN p_unit_cost DECIMAL(12,2),
  IN p_unit_price DECIMAL(12,2),
  IN p_remarks TEXT,
  IN p_sort_order INT
)
BEGIN
  IF p_draft_id IS NULL OR p_draft_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'draft_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_grn_drafts WHERE id = p_draft_id AND user_id = p_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Draft not found';
  END IF;

  IF p_supplier_id IS NULL OR p_supplier_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_id is required for new items';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  IF p_product_name IS NULL OR LENGTH(TRIM(p_product_name)) = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'product_name is required';
  END IF;

  IF p_variant_sku IS NULL OR LENGTH(TRIM(p_variant_sku)) = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variant_sku is required';
  END IF;

  IF p_category_id IS NOT NULL AND p_category_id > 0 AND NOT EXISTS (SELECT 1 FROM tbl_product_categories WHERE id = p_category_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Category not found';
  END IF;

  INSERT INTO tbl_grn_draft_items(
    draft_id,
    item_type,
    supplier_id,
    product_name,
    category_id,
    product_sku,
    product_barcode,
    variant_sku,
    size,
    color,
    material,
    quantity_received,
    quantity_rejected,
    unit_cost,
    unit_price,
    remarks,
    sort_order,
    created_at
  ) VALUES (
    p_draft_id,
    'NEW',
    p_supplier_id,
    TRIM(p_product_name),
    NULLIF(p_category_id, 0),
    NULLIF(TRIM(p_product_sku), ''),
    NULLIF(TRIM(p_product_barcode), ''),
    TRIM(p_variant_sku),
    NULLIF(TRIM(p_size), ''),
    NULLIF(TRIM(p_color), ''),
    NULLIF(TRIM(p_material), ''),
    IFNULL(p_quantity_received, 0),
    IFNULL(p_quantity_rejected, 0),
    IFNULL(p_unit_cost, 0.00),
    IFNULL(p_unit_price, 0.00),
    p_remarks,
    IFNULL(p_sort_order, 0),
    NOW()
  );

  UPDATE tbl_grn_drafts
  SET updated_at = NOW(), last_saved_at = NOW()
  WHERE id = p_draft_id;
END$$

CREATE PROCEDURE `sp_grn_draft_get`(
  IN p_draft_id BIGINT,
  IN p_user_id INT
)
BEGIN
  IF p_draft_id IS NULL OR p_draft_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'draft_id is required';
  END IF;

  SELECT
    d.id AS id,
    d.draft_number AS draft_number,
    d.user_id AS user_id,
    d.supplier_id AS supplier_id,
    s.name AS supplier_name,
    d.received_date AS received_date,
    d.default_discount_percent AS default_discount_percent,
    d.default_profit_margin_percent AS default_profit_margin_percent,
    d.default_category_id AS default_category_id,
    d.created_at AS created_at,
    d.updated_at AS updated_at,
    d.last_saved_at AS last_saved_at
  FROM tbl_grn_drafts d
  LEFT JOIN tbl_suppliers s ON s.id = d.supplier_id
  WHERE d.id = p_draft_id AND d.user_id = p_user_id
  LIMIT 1;

  SELECT
    i.id AS id,
    i.draft_id AS draft_id,
    i.item_type AS item_type,
    i.variant_id AS variant_id,

    i.product_id AS product_id,

    p.name AS existing_product_name,
    v.sku AS existing_variant_sku,
    v.size AS existing_size,
    v.color AS existing_color,
    v.material AS existing_material,

    i.supplier_id AS supplier_id,
    i.product_name AS product_name,
    i.category_id AS category_id,
    c.name AS category_name,
    i.product_sku AS product_sku,
    i.product_barcode AS product_barcode,
    i.variant_sku AS variant_sku,
    i.size AS size,
    i.color AS color,
    i.material AS material,

    i.quantity_received AS quantity_received,
    i.quantity_rejected AS quantity_rejected,
    i.unit_cost AS unit_cost,
    i.unit_price AS unit_price,
    i.remarks AS remarks,
    i.sort_order AS sort_order,
    i.created_at AS created_at
  FROM tbl_grn_draft_items i
  LEFT JOIN tbl_product_variations v ON v.id = i.variant_id
  LEFT JOIN tbl_products p ON p.id = COALESCE(v.product_id, i.product_id)
  LEFT JOIN tbl_product_categories c ON c.id = i.category_id
  WHERE i.draft_id = p_draft_id
  ORDER BY i.sort_order ASC, i.id ASC;
END$$

CREATE PROCEDURE `sp_grn_draft_list`(
  IN p_user_id INT,
  IN p_page INT,
  IN p_limit INT,
  IN p_search VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
)
BEGIN
  DECLARE v_offset INT;
  DECLARE v_page INT;
  DECLARE v_limit INT;
  DECLARE v_search VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  SET v_page = IFNULL(p_page, 1);
  IF v_page < 1 THEN SET v_page = 1; END IF;

  SET v_limit = IFNULL(p_limit, 10);
  IF v_limit < 1 THEN SET v_limit = 10; END IF;
  IF v_limit > 100 THEN SET v_limit = 100; END IF;

  SET v_offset = (v_page - 1) * v_limit;
  SET v_search = TRIM(IFNULL(p_search, ''));

  SELECT
    d.id AS id,
    d.draft_number AS draft_number,
    d.supplier_id AS supplier_id,
    s.name AS supplier_name,
    d.received_date AS received_date,
    (SELECT COUNT(*) FROM tbl_grn_draft_items i WHERE i.draft_id = d.id) AS item_count,
    d.created_at AS created_at,
    d.updated_at AS updated_at,
    d.last_saved_at AS last_saved_at
  FROM tbl_grn_drafts d
  LEFT JOIN tbl_suppliers s ON s.id = d.supplier_id
  WHERE d.user_id = p_user_id
    AND (
      v_search = ''
      OR d.draft_number LIKE CONCAT('%', v_search, '%')
      OR s.name LIKE CONCAT('%', v_search, '%')
    )
  ORDER BY COALESCE(d.last_saved_at, d.updated_at, d.created_at) DESC
  LIMIT v_limit OFFSET v_offset;

  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS `limit`,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_grn_drafts d
  LEFT JOIN tbl_suppliers s ON s.id = d.supplier_id
  WHERE d.user_id = p_user_id
    AND (
      v_search = ''
      OR d.draft_number LIKE CONCAT('%', v_search, '%')
      OR s.name LIKE CONCAT('%', v_search, '%')
    );
END$$

CREATE PROCEDURE `sp_grn_draft_delete`(
  IN p_draft_id BIGINT,
  IN p_user_id INT
)
BEGIN
  IF p_draft_id IS NULL OR p_draft_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'draft_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_grn_drafts WHERE id = p_draft_id AND user_id = p_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Draft not found';
  END IF;

  DELETE FROM tbl_grn_drafts WHERE id = p_draft_id;
END$$

CREATE PROCEDURE `sp_grn_create_from_draft`(
  IN p_draft_id BIGINT,
  IN p_user_id INT
)
BEGIN
  DECLARE v_grn_id BIGINT;
  DECLARE v_grn_number VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_supplier_id INT;
  DECLARE v_received_date DATETIME;
  DECLARE v_item_type VARCHAR(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_variant_id INT;
  DECLARE v_product_id INT;
  DECLARE v_item_supplier_id INT;
  DECLARE v_product_name VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_category_id INT;
  DECLARE v_product_sku VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_product_barcode VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_variant_sku VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_size VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_color VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_material VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_qty_received INT;
  DECLARE v_qty_rejected INT;
  DECLARE v_unit_cost DECIMAL(12,2);
  DECLARE v_unit_price DECIMAL(12,2);
  DECLARE v_remarks TEXT;
  DECLARE done INT DEFAULT 0;
  DECLARE v_existing_product_id INT;

  DECLARE cur CURSOR FOR
    SELECT
      item_type,
      variant_id,
      product_id,
      supplier_id,
      product_name,
      category_id,
      product_sku,
      product_barcode,
      variant_sku,
      size,
      color,
      material,
      quantity_received,
      quantity_rejected,
      unit_cost,
      unit_price,
      remarks
    FROM tbl_grn_draft_items
    WHERE draft_id = p_draft_id
    ORDER BY sort_order ASC, id ASC;

  DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = 1;

  IF p_draft_id IS NULL OR p_draft_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'draft_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_grn_drafts WHERE id = p_draft_id AND user_id = p_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Draft not found';
  END IF;

  SELECT supplier_id, received_date
  INTO v_supplier_id, v_received_date
  FROM tbl_grn_drafts
  WHERE id = p_draft_id AND user_id = p_user_id
  LIMIT 1;

  IF v_supplier_id IS NULL OR v_supplier_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_id is required to create GRN';
  END IF;

  IF v_received_date IS NULL THEN
    SET v_received_date = NOW();
  END IF;

  SET v_grn_number = CONCAT('TMP-', UUID());
  INSERT INTO tbl_grns(
    purchase_order_id,
    supplier_id,
    grn_number,
    received_date,
    status,
    received_by_user_id,
    created_at,
    updated_at
  ) VALUES (
    NULL,
    v_supplier_id,
    v_grn_number,
    v_received_date,
    'COMPLETE',
    p_user_id,
    NOW(),
    NOW()
  );

  SET v_grn_id = LAST_INSERT_ID();
  SET v_grn_number = CONCAT('GRN-', DATE_FORMAT(NOW(), '%Y%m%d'), '-', LPAD(v_grn_id, 6, '0'));
  UPDATE tbl_grns SET grn_number = v_grn_number WHERE id = v_grn_id;

  OPEN cur;

  read_loop: LOOP
    FETCH cur INTO
      v_item_type,
      v_variant_id,
      v_product_id,
      v_item_supplier_id,
      v_product_name,
      v_category_id,
      v_product_sku,
      v_product_barcode,
      v_variant_sku,
      v_size,
      v_color,
      v_material,
      v_qty_received,
      v_qty_rejected,
      v_unit_cost,
      v_unit_price,
      v_remarks;

    IF done = 1 THEN
      LEAVE read_loop;
    END IF;

    IF v_item_type = 'EXISTING' THEN
      CALL sp_grn_add_item(
        v_grn_id,
        NULL,
        v_variant_id,
        IFNULL(v_qty_received, 0),
        IFNULL(v_qty_rejected, 0),
        IFNULL(v_unit_cost, 0.00),
        IFNULL(v_unit_price, 0.00),
        v_remarks
      );
    ELSEIF v_item_type = 'EXISTING_PRODUCT' THEN
      CALL sp_grn_add_product_item(
        v_grn_id,
        NULL,
        v_product_id,
        IFNULL(v_qty_received, 0),
        IFNULL(v_qty_rejected, 0),
        IFNULL(v_unit_cost, 0.00),
        IFNULL(v_unit_price, 0.00),
        v_remarks
      );
    ELSE
      -- If the SKU already exists, treat this as an existing variant to avoid unique constraint failures.
      -- NOTE: Using a scalar subquery avoids triggering the NOT FOUND handler used by the cursor.
      SET v_variant_id = NULL;
      IF v_variant_sku IS NOT NULL AND LENGTH(TRIM(v_variant_sku)) > 0 THEN
        SET v_variant_id = (
          SELECT id
          FROM tbl_product_variations
          WHERE sku = TRIM(v_variant_sku)
          LIMIT 1
        );
      END IF;

      IF v_variant_id IS NOT NULL AND v_variant_id > 0 THEN
        CALL sp_grn_add_item(
          v_grn_id,
          NULL,
          v_variant_id,
          IFNULL(v_qty_received, 0),
          IFNULL(v_qty_rejected, 0),
          IFNULL(v_unit_cost, 0.00),
          IFNULL(v_unit_price, 0.00),
          v_remarks
        );
      ELSE
        -- If product SKU/barcode already exists, attach to existing product instead of inserting a duplicate.
        SET v_existing_product_id = NULL;
        IF v_product_sku IS NOT NULL AND LENGTH(TRIM(v_product_sku)) > 0 THEN
          SET v_existing_product_id = (
            SELECT id
            FROM tbl_products
            WHERE sku = TRIM(v_product_sku)
            LIMIT 1
          );
        END IF;

        IF v_existing_product_id IS NULL AND v_product_barcode IS NOT NULL AND LENGTH(TRIM(v_product_barcode)) > 0 THEN
          SET v_existing_product_id = (
            SELECT id
            FROM tbl_products
            WHERE barcode = TRIM(v_product_barcode)
            LIMIT 1
          );
        END IF;

        IF v_existing_product_id IS NOT NULL AND v_existing_product_id > 0 THEN
          INSERT INTO tbl_supplier_products(supplier_id, product_id, supplier_sku, default_cost, created_at, updated_at)
          VALUES (COALESCE(v_item_supplier_id, v_supplier_id), v_existing_product_id, NULL, v_unit_cost, NOW(), NOW())
          ON DUPLICATE KEY UPDATE
            default_cost = COALESCE(v_unit_cost, default_cost),
            updated_at = NOW();

          IF v_variant_sku IS NULL OR LENGTH(TRIM(v_variant_sku)) = 0 THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variant_sku is required';
          END IF;

          SET v_variant_id = (
            SELECT id
            FROM tbl_product_variations
            WHERE sku = TRIM(v_variant_sku)
            LIMIT 1
          );

          IF v_variant_id IS NULL OR v_variant_id < 1 THEN
            INSERT INTO tbl_product_variations(
              product_id,
              sku,
              size,
              color,
              material,
              cost_price,
              selling_price,
              created_at,
              updated_at
            ) VALUES (
              v_existing_product_id,
              TRIM(v_variant_sku),
              NULLIF(TRIM(v_size), ''),
              NULLIF(TRIM(v_color), ''),
              NULLIF(TRIM(v_material), ''),
              IFNULL(v_unit_cost, 0.00),
              IFNULL(v_unit_price, 0.00),
              NOW(),
              NOW()
            );
            SET v_variant_id = LAST_INSERT_ID();
          END IF;

          CALL sp_grn_add_item(
            v_grn_id,
            NULL,
            v_variant_id,
            IFNULL(v_qty_received, 0),
            IFNULL(v_qty_rejected, 0),
            IFNULL(v_unit_cost, 0.00),
            IFNULL(v_unit_price, 0.00),
            v_remarks
          );
        ELSE
          CALL sp_grn_add_new_item(
            v_grn_id,
            COALESCE(v_item_supplier_id, v_supplier_id),
            v_product_name,
            v_category_id,
            v_product_sku,
            v_product_barcode,
            v_variant_sku,
            v_size,
            v_color,
            v_material,
            IFNULL(v_qty_received, 0),
            IFNULL(v_qty_rejected, 0),
            IFNULL(v_unit_cost, 0.00),
            IFNULL(v_unit_price, 0.00),
            v_remarks
          );
        END IF;
      END IF;
    END IF;
  END LOOP;

  CLOSE cur;

  DELETE FROM tbl_grn_drafts WHERE id = p_draft_id;

  SELECT
    v_grn_id AS grn_id,
    v_grn_number AS grn_number;
END$$

DELIMITER ;



-- ===================================================================
-- ROLE SEED: Insert the three required application roles.
-- Notes:  These are commented-out in 000_users_schema_fresh_db.sql.
--         They are injected here as active statements so the database
--         is ready to use immediately after import.
--         Safe to re-run (uses WHERE NOT EXISTS guards).
-- ===================================================================
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO tbl_user_roles (name, guard_name, created_at, updated_at)
SELECT 'super_admin', 'web', NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM tbl_user_roles
  WHERE name = ('super_admin' COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
);

INSERT INTO tbl_user_roles (name, guard_name, created_at, updated_at)
SELECT 'admin', 'web', NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM tbl_user_roles
  WHERE name = ('admin' COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
);

INSERT INTO tbl_user_roles (name, guard_name, created_at, updated_at)
SELECT 'cashier', 'web', NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM tbl_user_roles
  WHERE name = ('cashier' COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
);

-- Verify roles
SELECT id, name, guard_name FROM tbl_user_roles ORDER BY id;



-- ===================================================================
-- SOURCE: D:\POS\nextjs_pos\sql\settings\001_document_templates.sql
-- Notes:  Document templates table (invoice, quotation, receipt, purchase_order, etc.)
-- ===================================================================
-- Document templates for invoice/quotation/receipt (GrapesJS Studio SDK)
-- Run this on your MySQL/MariaDB database.

CREATE TABLE IF NOT EXISTS tbl_document_templates (
  id BIGINT NOT NULL AUTO_INCREMENT,
  template_type ENUM('invoice','quotation','receipt','purchase_order','supplier_return','proforma_invoice') NOT NULL,
  name VARCHAR(191) NOT NULL,
  slug VARCHAR(191) NOT NULL,
  project_json LONGTEXT NOT NULL,
  exported_html LONGTEXT NULL,
  is_default TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_template_type_slug (template_type, slug),
  KEY idx_template_type (template_type),
  KEY idx_template_default (template_type, is_default)
);



-- ===================================================================
-- SOURCE: D:\POS\nextjs_pos\sql\settings\002_settings_table.sql
-- Notes:  Application settings key-value store
-- ===================================================================
-- Key-value settings table used by app/actions/settings.ts
-- Run this on your MySQL/MariaDB database.

CREATE TABLE IF NOT EXISTS `tbl_settings` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `group` VARCHAR(64) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `payload` LONGTEXT NOT NULL,
  `created_at` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `group_name` (`group`, `name`),
  KEY `idx_settings_group` (`group`),
  KEY `idx_settings_name` (`name`)
);



-- ===================================================================
-- SOURCE: D:\POS\nextjs_pos\sql\warranties\000_warranties_schema_fresh_db.sql
-- Notes:  Warranties schema (fresh DB)
-- ===================================================================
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



-- ===================================================================
-- SOURCE: D:\POS\nextjs_pos\sql\customers\001_customers_stored_procedures.sql
-- Notes:  Customer stored procedures (create, update, delete, list, credit management)
-- ===================================================================
-- 001_customers_stored_procedures.sql
-- Stored procedures for customer CRUD and credit-balance operations.
--
-- Credit semantics in this file:
-- - tbl_customers.credit_balance represents the amount OWED by the customer on credit.
-- - Positive delta increases amount owed (e.g., a credit sale).
-- - Negative delta decreases amount owed (e.g., a payment/settlement).

DROP PROCEDURE IF EXISTS `sp_customer_create`;
DROP PROCEDURE IF EXISTS `sp_customer_update`;
DROP PROCEDURE IF EXISTS `sp_customer_delete`;
DROP PROCEDURE IF EXISTS `sp_customer_get_by_id`;
DROP PROCEDURE IF EXISTS `sp_customer_list`;
DROP PROCEDURE IF EXISTS `sp_customer_set_active_status`;
DROP PROCEDURE IF EXISTS `sp_customer_set_credit_settings`;
DROP PROCEDURE IF EXISTS `sp_customer_adjust_credit_balance`;

DELIMITER $$

CREATE PROCEDURE `sp_customer_create`(
  IN p_name VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_email VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_phone VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_address TEXT,
  IN p_notes TEXT,

  IN p_credit_enabled TINYINT,
  IN p_credit_limit DECIMAL(12,2),

  IN p_latitude DECIMAL(10,7),
  IN p_longitude DECIMAL(10,7),
  IN p_place_id VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_map_url VARCHAR(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,

  IN p_is_active TINYINT
)
BEGIN
  DECLARE v_new_id INT;
  DECLARE v_credit_enabled TINYINT;

  IF p_name IS NULL OR (p_name COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Customer name is required';
  END IF;

  SET v_credit_enabled = IFNULL(p_credit_enabled, 0);

  IF v_credit_enabled = 1 AND p_credit_limit IS NOT NULL AND p_credit_limit < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'credit_limit cannot be negative';
  END IF;

  INSERT INTO tbl_customers(
    name,
    email,
    phone,
    address,
    notes,
    credit_enabled,
    credit_limit,
    credit_balance,
    latitude,
    longitude,
    place_id,
    map_url,
    is_active,
    created_at,
    updated_at
  ) VALUES (
    p_name,
    NULLIF(p_email, ''),
    NULLIF(p_phone, ''),
    p_address,
    p_notes,
    v_credit_enabled,
    CASE WHEN v_credit_enabled = 1 THEN p_credit_limit ELSE NULL END,
    0.00,
    p_latitude,
    p_longitude,
    p_place_id,
    p_map_url,
    IFNULL(p_is_active, 1),
    NOW(),
    NOW()
  );

  SET v_new_id = LAST_INSERT_ID();
  SELECT v_new_id AS customer_id;
END$$

CREATE PROCEDURE `sp_customer_update`(
  IN p_customer_id INT,
  IN p_name VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_email VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_phone VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_address TEXT,
  IN p_notes TEXT,
  IN p_latitude DECIMAL(10,7),
  IN p_longitude DECIMAL(10,7),
  IN p_place_id VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_map_url VARCHAR(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,

  IN p_is_active TINYINT
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_customers WHERE id = p_customer_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Customer not found';
  END IF;

  UPDATE tbl_customers
  SET
    name = COALESCE(p_name, name),
    email = CASE WHEN p_email IS NULL THEN email ELSE NULLIF(p_email, '') END,
    phone = CASE WHEN p_phone IS NULL THEN phone ELSE NULLIF(p_phone, '') END,
    address = COALESCE(p_address, address),
    notes = COALESCE(p_notes, notes),

    latitude = COALESCE(p_latitude, latitude),
    longitude = COALESCE(p_longitude, longitude),
    place_id = COALESCE(p_place_id, place_id),
    map_url = COALESCE(p_map_url, map_url),

    is_active = COALESCE(p_is_active, is_active),
    updated_at = NOW()
  WHERE id = p_customer_id;

  SELECT p_customer_id AS customer_id;
END$$

CREATE PROCEDURE `sp_customer_delete`(
  IN p_customer_id INT
)
BEGIN
  DELETE FROM tbl_customers WHERE id = p_customer_id;
  SELECT ROW_COUNT() AS affected_rows;
END$$

CREATE PROCEDURE `sp_customer_get_by_id`(
  IN p_customer_id INT
)
BEGIN
  SELECT
    c.*
  FROM tbl_customers c
  WHERE c.id = p_customer_id
  LIMIT 1;
END$$

CREATE PROCEDURE `sp_customer_list`(
  IN p_page INT,
  IN p_limit INT,
  IN p_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_is_active TINYINT
)
BEGIN
  DECLARE v_page INT;
  DECLARE v_limit INT;
  DECLARE v_offset INT;
  DECLARE v_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  SET v_page = IFNULL(p_page, 1);
  SET v_limit = IFNULL(p_limit, 10);

  IF v_page < 1 THEN SET v_page = 1; END IF;
  IF v_limit < 1 THEN SET v_limit = 10; END IF;
  IF v_limit > 200 THEN SET v_limit = 200; END IF;

  SET v_offset = (v_page - 1) * v_limit;
  SET v_search = NULLIF(p_search, '');

  -- Data result set
  SELECT
    c.*
  FROM tbl_customers c
  WHERE
    (p_is_active IS NULL OR c.is_active = p_is_active)
    AND (
      v_search IS NULL
      OR c.name LIKE CONCAT('%', v_search, '%')
      OR c.email LIKE CONCAT('%', v_search, '%')
      OR c.phone LIKE CONCAT('%', v_search, '%')
    )
  ORDER BY c.created_at DESC
  LIMIT v_limit OFFSET v_offset;

  -- Total count result set
  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS page_limit,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_customers c
  WHERE
    (p_is_active IS NULL OR c.is_active = p_is_active)
    AND (
      v_search IS NULL
      OR c.name LIKE CONCAT('%', v_search, '%')
      OR c.email LIKE CONCAT('%', v_search, '%')
      OR c.phone LIKE CONCAT('%', v_search, '%')
    );
END$$

CREATE PROCEDURE `sp_customer_set_active_status`(
  IN p_customer_id INT,
  IN p_is_active TINYINT
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_customers WHERE id = p_customer_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Customer not found';
  END IF;

  UPDATE tbl_customers
  SET is_active = IFNULL(p_is_active, 1),
      updated_at = NOW()
  WHERE id = p_customer_id;

  SELECT p_customer_id AS customer_id;
END$$

CREATE PROCEDURE `sp_customer_set_credit_settings`(
  IN p_customer_id INT,
  IN p_credit_enabled TINYINT,
  IN p_credit_limit DECIMAL(12,2)
)
BEGIN
  DECLARE v_enabled TINYINT;

  IF NOT EXISTS (SELECT 1 FROM tbl_customers WHERE id = p_customer_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Customer not found';
  END IF;

  SET v_enabled = IFNULL(p_credit_enabled, 0);

  IF v_enabled = 1 AND p_credit_limit IS NOT NULL AND p_credit_limit < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'credit_limit cannot be negative';
  END IF;

  UPDATE tbl_customers
  SET
    credit_enabled = v_enabled,
    credit_limit = CASE WHEN v_enabled = 1 THEN p_credit_limit ELSE NULL END,
    updated_at = NOW()
  WHERE id = p_customer_id;

  SELECT p_customer_id AS customer_id;
END$$

CREATE PROCEDURE `sp_customer_adjust_credit_balance`(
  IN p_customer_id INT,
  IN p_amount_delta DECIMAL(12,2),
  IN p_action VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reference_type VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reference_id BIGINT,
  IN p_note VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_created_by_user_id INT
)
BEGIN
  DECLARE v_old_balance DECIMAL(12,2);
  DECLARE v_new_balance DECIMAL(12,2);
  DECLARE v_credit_enabled TINYINT;
  DECLARE v_credit_limit DECIMAL(12,2);

  IF p_amount_delta IS NULL OR p_amount_delta = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'amount_delta must be non-zero';
  END IF;

  START TRANSACTION;

  SELECT credit_balance, credit_enabled, credit_limit
  INTO v_old_balance, v_credit_enabled, v_credit_limit
  FROM tbl_customers
  WHERE id = p_customer_id
  FOR UPDATE;

  IF v_old_balance IS NULL THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Customer not found';
  END IF;

  -- Prevent increasing credit (debt) if credit is not enabled
  IF p_amount_delta > 0 AND IFNULL(v_credit_enabled, 0) = 0 THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Credit is disabled for this customer';
  END IF;

  SET v_new_balance = v_old_balance + p_amount_delta;

  IF v_new_balance < 0 THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Credit balance cannot be negative';
  END IF;

  IF p_amount_delta > 0 AND v_credit_limit IS NOT NULL AND v_new_balance > v_credit_limit THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Credit limit exceeded';
  END IF;

  UPDATE tbl_customers
  SET credit_balance = v_new_balance,
      updated_at = NOW()
  WHERE id = p_customer_id;

  INSERT INTO tbl_customer_credit_ledger(
    customer_id,
    amount_delta,
    balance_after,
    action,
    reference_type,
    reference_id,
    note,
    created_by_user_id,
    created_at
  ) VALUES (
    p_customer_id,
    p_amount_delta,
    v_new_balance,
    COALESCE(NULLIF(p_action, ''), 'ADJUST'),
    NULLIF(p_reference_type, ''),
    p_reference_id,
    p_note,
    p_created_by_user_id,
    NOW()
  );

  COMMIT;

  SELECT v_new_balance AS credit_balance;
END$$

DELIMITER ;



-- ===================================================================
-- SOURCE: D:\POS\nextjs_pos\sql\customers\003_customers_drop_structured_address.sql
-- Notes:  Customers: drop deprecated structured address columns (idempotent)
-- ===================================================================
-- 003_customers_drop_structured_address.sql
-- Migration helper for existing databases.
-- Drops deprecated structured address columns from tbl_customers.
--
-- This script is defensive: it checks if each column exists before dropping.

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

SET @db_name = DATABASE();

SET @drop_address_line1 = (
  SELECT IF(
    EXISTS(
      SELECT 1 FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'tbl_customers' AND COLUMN_NAME = 'address_line1'
    ),
    'ALTER TABLE `tbl_customers` DROP COLUMN `address_line1`;',
    'SELECT 1;'
  )
);
PREPARE stmt FROM @drop_address_line1;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @drop_address_line2 = (
  SELECT IF(
    EXISTS(
      SELECT 1 FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'tbl_customers' AND COLUMN_NAME = 'address_line2'
    ),
    'ALTER TABLE `tbl_customers` DROP COLUMN `address_line2`;',
    'SELECT 1;'
  )
);
PREPARE stmt FROM @drop_address_line2;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @drop_postal_code = (
  SELECT IF(
    EXISTS(
      SELECT 1 FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'tbl_customers' AND COLUMN_NAME = 'postal_code'
    ),
    'ALTER TABLE `tbl_customers` DROP COLUMN `postal_code`;',
    'SELECT 1;'
  )
);
PREPARE stmt FROM @drop_postal_code;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;



-- ===================================================================
-- SOURCE: D:\POS\nextjs_pos\sql\offers\001_offers_stored_procedures.sql
-- Notes:  Offers stored procedures (CRUD + product/category/supplier targeting)
-- ===================================================================
-- 001_offers_stored_procedures.sql
-- Stored procedures for offer CRUD and offer targeting (products/categories).

-- Offers
DROP PROCEDURE IF EXISTS `sp_offer_create`;
DROP PROCEDURE IF EXISTS `sp_offer_update`;
DROP PROCEDURE IF EXISTS `sp_offer_delete`;
DROP PROCEDURE IF EXISTS `sp_offer_get_by_id`;
DROP PROCEDURE IF EXISTS `sp_offer_list`;

-- Targeting
DROP PROCEDURE IF EXISTS `sp_offer_add_product`;
DROP PROCEDURE IF EXISTS `sp_offer_remove_product`;
DROP PROCEDURE IF EXISTS `sp_offer_add_category`;
DROP PROCEDURE IF EXISTS `sp_offer_remove_category`;

DELIMITER $$

-- -------------------------
-- Offers
-- -------------------------
CREATE PROCEDURE `sp_offer_create`(
  IN p_title VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_description TEXT,
  IN p_start_date DATETIME,
  IN p_expiration_date DATETIME,
  IN p_offer_type VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_bulk_offer DECIMAL(12,2),
  IN p_is_active TINYINT
)
BEGIN
  DECLARE v_new_id INT;

  IF p_title IS NULL OR (p_title COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Offer title is required';
  END IF;

  IF p_start_date IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Start date is required';
  END IF;

  IF p_expiration_date IS NOT NULL AND p_expiration_date < p_start_date THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'End date must be after start date';
  END IF;

  IF p_offer_type IS NULL OR (p_offer_type COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SET p_offer_type = 'percentage';
  END IF;

  IF p_offer_type NOT IN ('percentage', 'fixed') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid offer type';
  END IF;

  IF p_bulk_offer IS NOT NULL AND p_bulk_offer < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Default discount cannot be negative';
  END IF;

  IF p_offer_type = 'percentage' AND p_bulk_offer IS NOT NULL AND p_bulk_offer > 100 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Percentage discount cannot exceed 100';
  END IF;

  INSERT INTO tbl_offers(
    title,
    description,
    start_date,
    expiration_date,
    offer_type,
    bulk_offer,
    is_active,
    created_at,
    updated_at
  ) VALUES (
    p_title,
    p_description,
    p_start_date,
    p_expiration_date,
    p_offer_type,
    p_bulk_offer,
    IFNULL(p_is_active, 1),
    NOW(),
    NOW()
  );

  SET v_new_id = LAST_INSERT_ID();
  SELECT v_new_id AS offer_id;
END$$

CREATE PROCEDURE `sp_offer_update`(
  IN p_offer_id INT,
  IN p_title VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_description TEXT,
  IN p_start_date DATETIME,
  IN p_expiration_date DATETIME,
  IN p_offer_type VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_bulk_offer DECIMAL(12,2),
  IN p_is_active TINYINT
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_offers WHERE id = p_offer_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Offer not found';
  END IF;

  IF p_offer_type IS NOT NULL AND p_offer_type NOT IN ('percentage', 'fixed') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid offer type';
  END IF;

  IF p_expiration_date IS NOT NULL AND p_start_date IS NOT NULL AND p_expiration_date < p_start_date THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'End date must be after start date';
  END IF;

  IF p_bulk_offer IS NOT NULL AND p_bulk_offer < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Default discount cannot be negative';
  END IF;

  UPDATE tbl_offers
  SET
    title = COALESCE(NULLIF(p_title, ''), title),
    description = COALESCE(p_description, description),
    start_date = COALESCE(p_start_date, start_date),
    expiration_date = p_expiration_date,
    offer_type = COALESCE(NULLIF(p_offer_type, ''), offer_type),
    bulk_offer = p_bulk_offer,
    is_active = COALESCE(p_is_active, is_active),
    updated_at = NOW()
  WHERE id = p_offer_id;

  SELECT p_offer_id AS offer_id;
END$$

CREATE PROCEDURE `sp_offer_delete`(
  IN p_offer_id INT
)
BEGIN
  DELETE FROM tbl_offers WHERE id = p_offer_id;
  SELECT ROW_COUNT() AS affected_rows;
END$$

CREATE PROCEDURE `sp_offer_get_by_id`(
  IN p_offer_id INT
)
BEGIN
  SELECT o.*
  FROM tbl_offers o
  WHERE o.id = p_offer_id
  LIMIT 1;

  SELECT op.*
  FROM tbl_offer_product op
  WHERE op.offer_id = p_offer_id;

  SELECT oc.*
  FROM tbl_offer_product_category oc
  WHERE oc.offer_id = p_offer_id;
END$$

CREATE PROCEDURE `sp_offer_list`(
  IN p_page INT,
  IN p_limit INT,
  IN p_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_is_active TINYINT
)
BEGIN
  DECLARE v_page INT;
  DECLARE v_limit INT;
  DECLARE v_offset INT;
  DECLARE v_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  SET v_page = IFNULL(p_page, 1);
  SET v_limit = IFNULL(p_limit, 10);

  IF v_page < 1 THEN SET v_page = 1; END IF;
  IF v_limit < 1 THEN SET v_limit = 10; END IF;
  IF v_limit > 200 THEN SET v_limit = 200; END IF;

  SET v_offset = (v_page - 1) * v_limit;
  SET v_search = NULLIF(p_search, '');

  SELECT o.*
  FROM tbl_offers o
  WHERE
    (p_is_active IS NULL OR o.is_active = p_is_active)
    AND (
      v_search IS NULL
      OR o.title LIKE CONCAT('%', v_search, '%')
    )
  ORDER BY o.created_at DESC
  LIMIT v_limit OFFSET v_offset;

  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS page_limit,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_offers o
  WHERE
    (p_is_active IS NULL OR o.is_active = p_is_active)
    AND (
      v_search IS NULL
      OR o.title LIKE CONCAT('%', v_search, '%')
    );
END$$

-- -------------------------
-- Targeting: Products
-- -------------------------
CREATE PROCEDURE `sp_offer_add_product`(
  IN p_offer_id INT,
  IN p_product_id INT,
  IN p_offer_amount DECIMAL(12,2)
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_offers WHERE id = p_offer_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Offer not found';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  INSERT INTO tbl_offer_product(
    offer_id,
    product_id,
    offer_amount,
    created_at,
    updated_at
  ) VALUES (
    p_offer_id,
    p_product_id,
    p_offer_amount,
    NOW(),
    NOW()
  )
  ON DUPLICATE KEY UPDATE
    offer_amount = VALUES(offer_amount),
    updated_at = NOW();

  SELECT p_offer_id AS offer_id, p_product_id AS product_id;
END$$

CREATE PROCEDURE `sp_offer_remove_product`(
  IN p_offer_id INT,
  IN p_product_id INT
)
BEGIN
  DELETE FROM tbl_offer_product
  WHERE offer_id = p_offer_id AND product_id = p_product_id;

  SELECT ROW_COUNT() AS affected_rows;
END$$

-- -------------------------
-- Targeting: Categories
-- -------------------------
CREATE PROCEDURE `sp_offer_add_category`(
  IN p_offer_id INT,
  IN p_category_id INT,
  IN p_offer_amount DECIMAL(12,2)
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_offers WHERE id = p_offer_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Offer not found';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_product_categories WHERE id = p_category_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Category not found';
  END IF;

  INSERT INTO tbl_offer_product_category(
    offer_id,
    product_category_id,
    offer_amount,
    created_at,
    updated_at
  ) VALUES (
    p_offer_id,
    p_category_id,
    p_offer_amount,
    NOW(),
    NOW()
  )
  ON DUPLICATE KEY UPDATE
    offer_amount = VALUES(offer_amount),
    updated_at = NOW();

  SELECT p_offer_id AS offer_id, p_category_id AS category_id;
END$$

CREATE PROCEDURE `sp_offer_remove_category`(
  IN p_offer_id INT,
  IN p_category_id INT
)
BEGIN
  DELETE FROM tbl_offer_product_category
  WHERE offer_id = p_offer_id AND product_category_id = p_category_id;

  SELECT ROW_COUNT() AS affected_rows;
END$$

DELIMITER ;



-- ===================================================================
-- SOURCE: D:\POS\nextjs_pos\sql\stocks\002_variation_stocks_stored_procedures.sql
-- Notes:  Variation stock stored procedures (upsert, FIFO batches, movements)
-- ===================================================================
-- 002_variation_stocks_stored_procedures.sql
-- Stored procedures for VARIATION-level inventory management.
-- Covers:
--  - tbl_product_variation_stocks (per-variation aggregate inventory)
--  - tbl_product_variation_stock_batches
--  - tbl_product_variation_stock_movements
--
-- Notes:
-- - These procedures are written for MySQL/MariaDB.
-- - Quantity semantics:
--    - p_delta_qty > 0 = stock IN
--    - p_delta_qty < 0 = stock OUT

-- Stocks (aggregate)
DROP PROCEDURE IF EXISTS `sp_variation_stock_get_by_variation`;
DROP PROCEDURE IF EXISTS `sp_variation_stock_list`;
DROP PROCEDURE IF EXISTS `sp_variation_stock_upsert`;
DROP PROCEDURE IF EXISTS `sp_variation_stock_set_min_stock`;
DROP PROCEDURE IF EXISTS `sp_variation_stock_set_status`;
DROP PROCEDURE IF EXISTS `sp_variation_stock_adjust_quantity`;

-- FIFO / batch allocation helpers
DROP PROCEDURE IF EXISTS `sp_variation_stock_receive_batch`;
DROP PROCEDURE IF EXISTS `sp_variation_stock_consume_fifo`;

-- Batches
DROP PROCEDURE IF EXISTS `sp_variation_stock_batches_list_by_variation`;
DROP PROCEDURE IF EXISTS `sp_variation_stock_batches_get_by_id`;

-- Movements
DROP PROCEDURE IF EXISTS `sp_variation_stock_movements_list_by_variation`;
DROP PROCEDURE IF EXISTS `sp_variation_stock_movements_list_by_batch`;

DELIMITER $$

-- -------------------------
-- Variation Stocks
-- -------------------------

CREATE PROCEDURE `sp_variation_stock_get_by_variation`(
  IN p_variation_id INT
)
BEGIN
  IF p_variation_id IS NULL OR p_variation_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variation_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_product_variations WHERE id = p_variation_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Variation not found';
  END IF;

  SELECT
    vs.*,
    v.sku AS variation_sku,
    v.size AS variation_size,
    v.color AS variation_color,
    v.material AS variation_material,
    p.id AS product_id,
    p.name AS product_name,
    p.sku AS product_sku,
    p.barcode AS product_barcode,
    sup.name AS supplier_name
  FROM tbl_product_variation_stocks vs
  INNER JOIN tbl_product_variations v ON v.id = vs.variation_id
  INNER JOIN tbl_products p ON p.id = v.product_id
  LEFT JOIN tbl_suppliers sup ON sup.id = vs.supplier_id
  WHERE vs.variation_id = p_variation_id
  LIMIT 1;
END$$

CREATE PROCEDURE `sp_variation_stock_list`(
  IN p_page INT,
  IN p_limit INT,
  IN p_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_status VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_low_stock_only TINYINT
)
BEGIN
  DECLARE v_page INT;
  DECLARE v_limit INT;
  DECLARE v_offset INT;
  DECLARE v_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_status VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  SET v_page = IFNULL(p_page, 1);
  SET v_limit = IFNULL(p_limit, 20);

  IF v_page < 1 THEN SET v_page = 1; END IF;
  IF v_limit < 1 THEN SET v_limit = 20; END IF;
  IF v_limit > 200 THEN SET v_limit = 200; END IF;

  SET v_offset = (v_page - 1) * v_limit;
  SET v_search = NULLIF(p_search, '');
  SET v_status = NULLIF(p_status, '');

  -- Data result set
  SELECT
    vs.*,
    v.sku AS variation_sku,
    v.size AS variation_size,
    v.color AS variation_color,
    v.material AS variation_material,
    p.id AS product_id,
    p.name AS product_name,
    p.sku AS product_sku,
    p.barcode AS product_barcode,
    sup.name AS supplier_name
  FROM tbl_product_variation_stocks vs
  INNER JOIN tbl_product_variations v ON v.id = vs.variation_id
  INNER JOIN tbl_products p ON p.id = v.product_id
  LEFT JOIN tbl_suppliers sup ON sup.id = vs.supplier_id
  WHERE
    (v_status IS NULL OR vs.status = v_status)
    AND (p_low_stock_only IS NULL OR p_low_stock_only = 0 OR vs.quantity <= vs.min_stock)
    AND (
      v_search IS NULL
      OR p.name LIKE CONCAT('%', v_search, '%')
      OR p.sku LIKE CONCAT('%', v_search, '%')
      OR p.barcode LIKE CONCAT('%', v_search, '%')
      OR v.sku LIKE CONCAT('%', v_search, '%')
      OR v.size LIKE CONCAT('%', v_search, '%')
      OR v.color LIKE CONCAT('%', v_search, '%')
      OR v.material LIKE CONCAT('%', v_search, '%')
      OR sup.name LIKE CONCAT('%', v_search, '%')
    )
  ORDER BY vs.quantity ASC
  LIMIT v_limit OFFSET v_offset;

  -- Total count result set
  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS page_limit,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_product_variation_stocks vs
  INNER JOIN tbl_product_variations v ON v.id = vs.variation_id
  INNER JOIN tbl_products p ON p.id = v.product_id
  LEFT JOIN tbl_suppliers sup ON sup.id = vs.supplier_id
  WHERE
    (v_status IS NULL OR vs.status = v_status)
    AND (p_low_stock_only IS NULL OR p_low_stock_only = 0 OR vs.quantity <= vs.min_stock)
    AND (
      v_search IS NULL
      OR p.name LIKE CONCAT('%', v_search, '%')
      OR p.sku LIKE CONCAT('%', v_search, '%')
      OR p.barcode LIKE CONCAT('%', v_search, '%')
      OR v.sku LIKE CONCAT('%', v_search, '%')
      OR v.size LIKE CONCAT('%', v_search, '%')
      OR v.color LIKE CONCAT('%', v_search, '%')
      OR v.material LIKE CONCAT('%', v_search, '%')
      OR sup.name LIKE CONCAT('%', v_search, '%')
    );
END$$

CREATE PROCEDURE `sp_variation_stock_upsert`(
  IN p_variation_id INT,
  IN p_supplier_id INT,
  IN p_quantity INT,
  IN p_min_stock INT,
  IN p_status VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_cost DECIMAL(12,2),
  IN p_price DECIMAL(12,2)
)
BEGIN
  IF p_variation_id IS NULL OR p_variation_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variation_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_product_variations WHERE id = p_variation_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Variation not found';
  END IF;

  IF p_supplier_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  IF p_quantity IS NOT NULL AND p_quantity < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity cannot be negative';
  END IF;

  IF p_min_stock IS NOT NULL AND p_min_stock < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'min_stock cannot be negative';
  END IF;

  IF p_cost IS NOT NULL AND p_cost < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'cost cannot be negative';
  END IF;

  IF p_price IS NOT NULL AND p_price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'price cannot be negative';
  END IF;

  INSERT INTO tbl_product_variation_stocks(
    variation_id,
    supplier_id,
    quantity,
    min_stock,
    status,
    cost,
    price,
    created_at,
    updated_at
  ) VALUES (
    p_variation_id,
    p_supplier_id,
    IFNULL(p_quantity, 0),
    IFNULL(p_min_stock, 0),
    COALESCE(NULLIF(p_status, ''), 'in_stock'),
    IFNULL(p_cost, 0.00),
    IFNULL(p_price, 0.00),
    NOW(),
    NOW()
  )
  ON DUPLICATE KEY UPDATE
    supplier_id = CASE WHEN p_supplier_id IS NULL THEN supplier_id ELSE p_supplier_id END,
    quantity = COALESCE(p_quantity, quantity),
    min_stock = COALESCE(p_min_stock, min_stock),
    status = COALESCE(NULLIF(p_status, ''), status),
    cost = COALESCE(p_cost, cost),
    price = COALESCE(p_price, price),
    updated_at = NOW();

  SELECT p_variation_id AS variation_id;
END$$

CREATE PROCEDURE `sp_variation_stock_set_min_stock`(
  IN p_variation_id INT,
  IN p_min_stock INT
)
BEGIN
  IF p_variation_id IS NULL OR p_variation_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variation_id is required';
  END IF;

  IF p_min_stock IS NULL OR p_min_stock < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'min_stock must be >= 0';
  END IF;

  INSERT INTO tbl_product_variation_stocks(variation_id, quantity, min_stock, status, cost, price, created_at, updated_at)
  VALUES (p_variation_id, 0, p_min_stock, 'in_stock', 0.00, 0.00, NOW(), NOW())
  ON DUPLICATE KEY UPDATE
    min_stock = p_min_stock,
    updated_at = NOW();

  SELECT p_variation_id AS variation_id;
END$$

CREATE PROCEDURE `sp_variation_stock_set_status`(
  IN p_variation_id INT,
  IN p_status VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
)
BEGIN
  IF p_variation_id IS NULL OR p_variation_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variation_id is required';
  END IF;

  IF p_status IS NULL OR (p_status COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'status is required';
  END IF;

  INSERT INTO tbl_product_variation_stocks(variation_id, quantity, min_stock, status, cost, price, created_at, updated_at)
  VALUES (p_variation_id, 0, 0, p_status, 0.00, 0.00, NOW(), NOW())
  ON DUPLICATE KEY UPDATE
    status = p_status,
    updated_at = NOW();

  SELECT p_variation_id AS variation_id;
END$$

CREATE PROCEDURE `sp_variation_stock_adjust_quantity`(
  IN p_variation_id INT,
  IN p_delta_qty INT,
  IN p_unit_cost DECIMAL(12,2),
  IN p_movement_type VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reference_type VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reference_id BIGINT,
  IN p_stock_batch_id BIGINT
)
BEGIN
  DECLARE v_current_qty INT;
  DECLARE v_new_qty INT;

  IF p_variation_id IS NULL OR p_variation_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variation_id is required';
  END IF;

  IF p_delta_qty IS NULL OR p_delta_qty = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'delta_qty must be non-zero';
  END IF;

  IF p_movement_type IS NULL OR (p_movement_type COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'movement_type is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_product_variations WHERE id = p_variation_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Variation not found';
  END IF;

  IF p_stock_batch_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_product_variation_stock_batches WHERE id = p_stock_batch_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'stock_batch not found';
  END IF;

  START TRANSACTION;

  INSERT INTO tbl_product_variation_stocks(variation_id, quantity, min_stock, status, cost, price, created_at, updated_at)
  VALUES (p_variation_id, 0, 0, 'in_stock', 0.00, 0.00, NOW(), NOW())
  ON DUPLICATE KEY UPDATE updated_at = NOW();

  SELECT quantity INTO v_current_qty
  FROM tbl_product_variation_stocks
  WHERE variation_id = p_variation_id
  FOR UPDATE;

  SET v_new_qty = v_current_qty + p_delta_qty;

  IF v_new_qty < 0 THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Insufficient stock (would go negative)';
  END IF;

  UPDATE tbl_product_variation_stocks
  SET
    quantity = v_new_qty,
    updated_at = NOW()
  WHERE variation_id = p_variation_id;

  SELECT quantity INTO v_new_qty
  FROM tbl_product_variation_stocks
  WHERE variation_id = p_variation_id
  LIMIT 1;

  INSERT INTO tbl_product_variation_stock_movements(
    variation_id,
    stock_batch_id,
    quantity,
    unit_cost,
    movement_type,
    reference_type,
    reference_id,
    remaining_quantity_after,
    created_at,
    updated_at
  ) VALUES (
    p_variation_id,
    p_stock_batch_id,
    p_delta_qty,
    p_unit_cost,
    p_movement_type,
    NULLIF(p_reference_type, ''),
    p_reference_id,
    v_new_qty,
    NOW(),
    NOW()
  );

  COMMIT;

  SELECT p_variation_id AS variation_id, v_new_qty AS quantity_after;
END$$

-- -------------------------
-- Variation Batches
-- -------------------------

CREATE PROCEDURE `sp_variation_stock_batches_list_by_variation`(
  IN p_variation_id INT,
  IN p_only_with_remaining TINYINT
)
BEGIN
  IF p_variation_id IS NULL OR p_variation_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variation_id is required';
  END IF;

  SELECT
    b.*,
    sup.name AS supplier_name
  FROM tbl_product_variation_stock_batches b
  LEFT JOIN tbl_suppliers sup ON sup.id = b.supplier_id
  WHERE
    b.variation_id = p_variation_id
    AND (p_only_with_remaining IS NULL OR p_only_with_remaining = 0 OR b.remaining_quantity > 0)
  ORDER BY b.received_at DESC, b.id DESC;
END$$

CREATE PROCEDURE `sp_variation_stock_batches_get_by_id`(
  IN p_batch_id BIGINT
)
BEGIN
  IF p_batch_id IS NULL OR p_batch_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'batch_id is required';
  END IF;

  SELECT
    b.*,
    v.sku AS variation_sku,
    v.size AS variation_size,
    v.color AS variation_color,
    v.material AS variation_material,
    p.id AS product_id,
    p.name AS product_name,
    p.sku AS product_sku,
    p.barcode AS product_barcode,
    sup.name AS supplier_name
  FROM tbl_product_variation_stock_batches b
  INNER JOIN tbl_product_variations v ON v.id = b.variation_id
  INNER JOIN tbl_products p ON p.id = v.product_id
  LEFT JOIN tbl_suppliers sup ON sup.id = b.supplier_id
  WHERE b.id = p_batch_id
  LIMIT 1;

  SELECT
    m.*
  FROM tbl_product_variation_stock_movements m
  WHERE m.stock_batch_id = p_batch_id
  ORDER BY m.created_at ASC, m.id ASC;
END$$

-- -------------------------
-- FIFO / Batch Allocation
-- -------------------------

-- Receive stock into a new variation batch and update aggregate quantity.
CREATE PROCEDURE `sp_variation_stock_receive_batch`(
  IN p_variation_id INT,
  IN p_supplier_id INT,
  IN p_quantity_in INT,
  IN p_unit_cost DECIMAL(12,2),
  IN p_unit_price DECIMAL(12,2),
  IN p_received_at DATETIME,
  IN p_source_type VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_batch_reference VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reference_type VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reference_id BIGINT
)
BEGIN
  DECLARE v_current_qty INT;
  DECLARE v_new_qty INT;
  DECLARE v_batch_id BIGINT;

  IF p_variation_id IS NULL OR p_variation_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variation_id is required';
  END IF;

  IF p_quantity_in IS NULL OR p_quantity_in < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity_in must be >= 1';
  END IF;

  IF p_unit_cost IS NULL OR p_unit_cost < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'unit_cost must be >= 0';
  END IF;

  IF p_unit_price IS NOT NULL AND p_unit_price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'unit_price must be >= 0';
  END IF;

  IF p_source_type IS NULL OR (p_source_type COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'source_type is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_product_variations WHERE id = p_variation_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Variation not found';
  END IF;

  IF p_supplier_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  START TRANSACTION;

  INSERT INTO tbl_product_variation_stocks(variation_id, quantity, min_stock, status, cost, price, created_at, updated_at)
  VALUES (p_variation_id, 0, 0, 'in_stock', 0.00, 0.00, NOW(), NOW())
  ON DUPLICATE KEY UPDATE updated_at = NOW();

  SELECT quantity INTO v_current_qty
  FROM tbl_product_variation_stocks
  WHERE variation_id = p_variation_id
  FOR UPDATE;

  SET v_new_qty = v_current_qty + p_quantity_in;

  INSERT INTO tbl_product_variation_stock_batches(
    variation_id,
    supplier_id,
    batch_reference,
    original_quantity,
    remaining_quantity,
    unit_cost,
    unit_price,
    received_at,
    source_type,
    created_at,
    updated_at
  ) VALUES (
    p_variation_id,
    p_supplier_id,
    NULLIF(p_batch_reference, ''),
    p_quantity_in,
    p_quantity_in,
    p_unit_cost,
    IFNULL(p_unit_price, 0.00),
    IFNULL(p_received_at, NOW()),
    p_source_type,
    NOW(),
    NOW()
  );

  SET v_batch_id = LAST_INSERT_ID();

  UPDATE tbl_product_variation_stocks
  SET
    supplier_id = CASE WHEN p_supplier_id IS NULL THEN supplier_id ELSE p_supplier_id END,
    quantity = v_new_qty,
    cost = p_unit_cost,
    price = COALESCE(p_unit_price, price),
    updated_at = NOW()
  WHERE variation_id = p_variation_id;

  INSERT INTO tbl_product_variation_stock_movements(
    variation_id,
    stock_batch_id,
    quantity,
    unit_cost,
    movement_type,
    reference_type,
    reference_id,
    remaining_quantity_after,
    created_at,
    updated_at
  ) VALUES (
    p_variation_id,
    v_batch_id,
    p_quantity_in,
    p_unit_cost,
    p_source_type,
    NULLIF(p_reference_type, ''),
    p_reference_id,
    v_new_qty,
    NOW(),
    NOW()
  );

  COMMIT;

  SELECT v_batch_id AS stock_batch_id, p_variation_id AS variation_id, v_new_qty AS quantity_after;
END$$

-- Consume variation stock OUT using FIFO batches (oldest received_at first).
CREATE PROCEDURE `sp_variation_stock_consume_fifo`(
  IN p_variation_id INT,
  IN p_quantity_out INT,
  IN p_movement_type VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reference_type VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reference_id BIGINT
)
BEGIN
  DECLARE v_current_qty INT;
  DECLARE v_new_qty INT;
  DECLARE v_remaining_to_consume INT;
  DECLARE v_batch_id BIGINT;
  DECLARE v_batch_remaining INT;
  DECLARE v_batch_unit_cost DECIMAL(12,2);
  DECLARE v_consume_now INT;
  DECLARE v_consumed_total INT;

  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_batch_id = NULL;

  IF p_variation_id IS NULL OR p_variation_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variation_id is required';
  END IF;

  IF p_quantity_out IS NULL OR p_quantity_out < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity_out must be >= 1';
  END IF;

  IF p_movement_type IS NULL OR (p_movement_type COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'movement_type is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_product_variations WHERE id = p_variation_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Variation not found';
  END IF;

  START TRANSACTION;

  INSERT INTO tbl_product_variation_stocks(variation_id, quantity, min_stock, status, cost, price, created_at, updated_at)
  VALUES (p_variation_id, 0, 0, 'in_stock', 0.00, 0.00, NOW(), NOW())
  ON DUPLICATE KEY UPDATE updated_at = NOW();

  SELECT quantity INTO v_current_qty
  FROM tbl_product_variation_stocks
  WHERE variation_id = p_variation_id
  FOR UPDATE;

  IF v_current_qty < p_quantity_out THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Insufficient stock';
  END IF;

  SET v_remaining_to_consume = p_quantity_out;
  SET v_consumed_total = 0;

  WHILE v_remaining_to_consume > 0 DO
    SET v_batch_id = NULL;
    SET v_batch_remaining = 0;
    SET v_batch_unit_cost = 0.00;

    SELECT
      b.id,
      b.remaining_quantity,
      b.unit_cost
    INTO
      v_batch_id,
      v_batch_remaining,
      v_batch_unit_cost
    FROM tbl_product_variation_stock_batches b
    WHERE b.variation_id = p_variation_id AND b.remaining_quantity > 0
    ORDER BY b.received_at ASC, b.id ASC
    LIMIT 1
    FOR UPDATE;

    IF v_batch_id IS NULL THEN
      ROLLBACK;
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Not enough batch stock to consume (batch totals mismatch)';
    END IF;

    SET v_consume_now = LEAST(v_batch_remaining, v_remaining_to_consume);

    UPDATE tbl_product_variation_stock_batches
    SET
      remaining_quantity = remaining_quantity - v_consume_now,
      updated_at = NOW()
    WHERE id = v_batch_id;

    SET v_remaining_to_consume = v_remaining_to_consume - v_consume_now;
    SET v_consumed_total = v_consumed_total + v_consume_now;

    SET v_new_qty = v_current_qty - v_consumed_total;

    INSERT INTO tbl_product_variation_stock_movements(
      variation_id,
      stock_batch_id,
      quantity,
      unit_cost,
      movement_type,
      reference_type,
      reference_id,
      remaining_quantity_after,
      created_at,
      updated_at
    ) VALUES (
      p_variation_id,
      v_batch_id,
      -v_consume_now,
      v_batch_unit_cost,
      p_movement_type,
      NULLIF(p_reference_type, ''),
      p_reference_id,
      v_new_qty,
      NOW(),
      NOW()
    );
  END WHILE;

  UPDATE tbl_product_variation_stocks
  SET
    quantity = v_new_qty,
    updated_at = NOW()
  WHERE variation_id = p_variation_id;

  COMMIT;

  SELECT p_variation_id AS variation_id, v_new_qty AS quantity_after;
END$$

-- -------------------------
-- Variation Movements
-- -------------------------

CREATE PROCEDURE `sp_variation_stock_movements_list_by_variation`(
  IN p_variation_id INT,
  IN p_page INT,
  IN p_limit INT
)
BEGIN
  DECLARE v_page INT;
  DECLARE v_limit INT;
  DECLARE v_offset INT;

  IF p_variation_id IS NULL OR p_variation_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variation_id is required';
  END IF;

  SET v_page = IFNULL(p_page, 1);
  SET v_limit = IFNULL(p_limit, 50);

  IF v_page < 1 THEN SET v_page = 1; END IF;
  IF v_limit < 1 THEN SET v_limit = 50; END IF;
  IF v_limit > 500 THEN SET v_limit = 500; END IF;

  SET v_offset = (v_page - 1) * v_limit;

  SELECT
    m.*
  FROM tbl_product_variation_stock_movements m
  WHERE m.variation_id = p_variation_id
  ORDER BY m.created_at DESC, m.id DESC
  LIMIT v_limit OFFSET v_offset;

  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS page_limit,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_product_variation_stock_movements m
  WHERE m.variation_id = p_variation_id;
END$$

CREATE PROCEDURE `sp_variation_stock_movements_list_by_batch`(
  IN p_stock_batch_id BIGINT
)
BEGIN
  IF p_stock_batch_id IS NULL OR p_stock_batch_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'stock_batch_id is required';
  END IF;

  SELECT
    m.*
  FROM tbl_product_variation_stock_movements m
  WHERE m.stock_batch_id = p_stock_batch_id
  ORDER BY m.created_at ASC, m.id ASC;
END$$

DELIMITER ;



-- ===================================================================
-- SOURCE: D:\POS\nextjs_pos\sql\stocks\003_stock_adjustments_stored_procedures.sql
-- Notes:  Stock adjustments table and stored procedures (manual batch adjustments)
-- ===================================================================
-- 003_stock_adjustments_stored_procedures.sql
-- Stored procedures + tables for manual stock adjustments.
--
-- This adds:
--  - tbl_stock_adjustments: stores reason/audit metadata
--  - sp_stock_adjustment_create_for_batch: atomic adjustment against a specific batch + aggregate stock
--  - sp_stock_adjustments_list: list latest adjustments with reason + product/batch context

-- -------------------------
-- Table
-- -------------------------

CREATE TABLE IF NOT EXISTS `tbl_stock_adjustments` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `product_id` INT NOT NULL,
  `stock_batch_id` BIGINT NULL,
  `delta_qty` INT NOT NULL,
  `reason` VARCHAR(255) NULL,
  `created_by_user_id` INT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `stock_adjustments_product_index` (`product_id`),
  KEY `stock_adjustments_batch_index` (`stock_batch_id`),
  KEY `stock_adjustments_created_at_index` (`created_at`),
  KEY `stock_adjustments_created_by_index` (`created_by_user_id`),
  CONSTRAINT `fk_stock_adjustments_product` FOREIGN KEY (`product_id`) REFERENCES `tbl_products` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_stock_adjustments_batch` FOREIGN KEY (`stock_batch_id`) REFERENCES `tbl_stock_batches` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_stock_adjustments_created_by` FOREIGN KEY (`created_by_user_id`) REFERENCES `tbl_user_accounts` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- -------------------------
-- Stored procedures
-- -------------------------

DROP PROCEDURE IF EXISTS `sp_stock_adjustment_create_for_batch`;
DROP PROCEDURE IF EXISTS `sp_stock_adjustments_list`;

DELIMITER $$

-- Create a manual stock adjustment tied to a specific batch.
-- This updates:
--  - tbl_stocks.quantity
--  - tbl_stock_batches.remaining_quantity
--  - tbl_stock_movements (movement_type adjustment_add/remove)
-- And stores reason/audit info in tbl_stock_adjustments.
CREATE PROCEDURE `sp_stock_adjustment_create_for_batch`(
  IN p_product_id INT,
  IN p_stock_batch_id BIGINT,
  IN p_delta_qty INT,
  IN p_reason VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_created_by_user_id INT
)
BEGIN
  DECLARE v_stock_qty INT;
  DECLARE v_stock_new_qty INT;

  DECLARE v_batch_product_id INT;
  DECLARE v_batch_remaining INT;
  DECLARE v_batch_new_remaining INT;
  DECLARE v_batch_unit_cost DECIMAL(12,2);

  DECLARE v_movement_type VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_adjustment_id BIGINT;
  DECLARE v_movement_id BIGINT;

  IF p_product_id IS NULL OR p_product_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'product_id is required';
  END IF;

  IF p_stock_batch_id IS NULL OR p_stock_batch_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'stock_batch_id is required';
  END IF;

  IF p_delta_qty IS NULL OR p_delta_qty = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'delta_qty must be non-zero';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_stock_batches WHERE id = p_stock_batch_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'stock_batch not found';
  END IF;

  IF p_created_by_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_user_accounts WHERE id = p_created_by_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'created_by_user not found';
  END IF;

  SET v_movement_type = IF(p_delta_qty > 0, 'adjustment_add', 'adjustment_remove');

  START TRANSACTION;

  -- Ensure aggregate stock row exists
  INSERT INTO tbl_stocks(product_id, quantity, min_stock, status, cost, price, created_at, updated_at)
  VALUES (p_product_id, 0, 0, 'in_stock', 0.00, 0.00, NOW(), NOW())
  ON DUPLICATE KEY UPDATE updated_at = NOW();

  -- Lock stock row
  SELECT quantity INTO v_stock_qty
  FROM tbl_stocks
  WHERE product_id = p_product_id
  FOR UPDATE;

  -- Lock batch row and validate it belongs to the product
  SELECT
    product_id,
    remaining_quantity,
    unit_cost
  INTO
    v_batch_product_id,
    v_batch_remaining,
    v_batch_unit_cost
  FROM tbl_stock_batches
  WHERE id = p_stock_batch_id
  FOR UPDATE;

  IF v_batch_product_id <> p_product_id THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Batch does not belong to product';
  END IF;

  SET v_stock_new_qty = v_stock_qty + p_delta_qty;
  IF v_stock_new_qty < 0 THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Insufficient stock (would go negative)';
  END IF;

  SET v_batch_new_remaining = v_batch_remaining + p_delta_qty;
  IF v_batch_new_remaining < 0 THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Insufficient stock in batch';
  END IF;

  -- Persist adjustment header for audit/reason
  INSERT INTO tbl_stock_adjustments(
    product_id,
    stock_batch_id,
    delta_qty,
    reason,
    created_by_user_id,
    created_at
  ) VALUES (
    p_product_id,
    p_stock_batch_id,
    p_delta_qty,
    NULLIF(p_reason, ''),
    p_created_by_user_id,
    NOW()
  );

  SET v_adjustment_id = LAST_INSERT_ID();

  UPDATE tbl_stocks
  SET
    quantity = v_stock_new_qty,
    updated_at = NOW()
  WHERE product_id = p_product_id;

  UPDATE tbl_stock_batches
  SET
    remaining_quantity = v_batch_new_remaining,
    updated_at = NOW()
  WHERE id = p_stock_batch_id;

  INSERT INTO tbl_stock_movements(
    product_id,
    stock_batch_id,
    quantity,
    unit_cost,
    movement_type,
    reference_type,
    reference_id,
    remaining_quantity_after,
    created_at,
    updated_at
  ) VALUES (
    p_product_id,
    p_stock_batch_id,
    p_delta_qty,
    v_batch_unit_cost,
    v_movement_type,
    'stock_adjustment',
    v_adjustment_id,
    v_stock_new_qty,
    NOW(),
    NOW()
  );

  SET v_movement_id = LAST_INSERT_ID();

  COMMIT;

  SELECT
    v_adjustment_id AS adjustment_id,
    v_movement_id AS movement_id,
    p_product_id AS product_id,
    p_stock_batch_id AS stock_batch_id,
    p_delta_qty AS delta_qty,
    v_stock_new_qty AS quantity_after,
    v_batch_new_remaining AS batch_remaining_after,
    NULLIF(p_reason, '') AS reason,
    v_movement_type AS movement_type;
END$$

CREATE PROCEDURE `sp_stock_adjustments_list`(
  IN p_limit INT
)
BEGIN
  DECLARE v_limit INT;

  SET v_limit = IFNULL(p_limit, 20);
  IF v_limit < 1 THEN SET v_limit = 20; END IF;
  IF v_limit > 200 THEN SET v_limit = 200; END IF;

  SELECT
    m.id,
    m.created_at,
    m.quantity,
    m.movement_type,
    m.reference_type,
    m.reference_id,
    m.unit_cost,
    a.reason,
    p.name AS product_name,
    b.batch_reference,
    m.stock_batch_id
  FROM tbl_stock_movements m
  INNER JOIN tbl_products p ON p.id = m.product_id
  LEFT JOIN tbl_stock_batches b ON b.id = m.stock_batch_id
  LEFT JOIN tbl_stock_adjustments a ON a.id = m.reference_id AND m.reference_type = 'stock_adjustment'
  WHERE m.movement_type IN ('adjustment_add', 'adjustment_remove')
  ORDER BY m.created_at DESC, m.id DESC
  LIMIT v_limit;
END$$

DELIMITER ;



-- ===================================================================
-- SOURCE: D:\POS\nextjs_pos\sql\users\002_users_stored_procedures.sql
-- Notes:  Users stored procedures (create, roles, active status, password reset)
-- ===================================================================
-- 002_users_stored_procedures.sql
-- Stored procedures for user creation and privileged user changes.
--
-- Important:
-- - MySQL cannot verify bcrypt hashes natively.
-- - These procedures enforce ROLE checks inside MySQL.
-- - Password confirmation must be done in the application BEFORE calling the privileged procedures.

-- Clean re-create
DROP PROCEDURE IF EXISTS `sp_user_issue_superadmin_confirmation`;
DROP PROCEDURE IF EXISTS `sp_user_create_account_with_role`;
DROP PROCEDURE IF EXISTS `sp_user_set_account_active_status`;
DROP PROCEDURE IF EXISTS `sp_user_set_account_role`;
DROP PROCEDURE IF EXISTS `sp_user_reset_account_password`;

-- Back-compat cleanup (old names)
DROP PROCEDURE IF EXISTS `sp_issue_superadmin_confirmation`;
DROP PROCEDURE IF EXISTS `sp_create_user_with_role`;
DROP PROCEDURE IF EXISTS `sp_set_user_active_status`;
DROP PROCEDURE IF EXISTS `sp_set_user_role`;
DROP PROCEDURE IF EXISTS `sp_reset_user_password`;

DELIMITER $$

-- Helper: issue a short-lived token for privileged actions.
-- App flow:
--  1) Verify super-admin password (bcrypt) in app
--  2) CALL sp_user_issue_superadmin_confirmation(superAdminUserId, 300)
--  3) Pass returned token into privileged procedures
CREATE PROCEDURE `sp_user_issue_superadmin_confirmation`(
  IN p_super_admin_user_id INT,
  IN p_expires_in_seconds INT
)
BEGIN
  DECLARE v_role_id INT;
  DECLARE v_token CHAR(36) CHARACTER SET ascii;

  SELECT id INTO v_role_id
  FROM tbl_user_roles
  WHERE name = ('super_admin' COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
  LIMIT 1;

  IF v_role_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'super_admin role not found in tbl_user_roles';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM tbl_user_account_roles ur
    WHERE ur.user_id = p_super_admin_user_id AND ur.role_id = v_role_id
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'User is not super_admin';
  END IF;

  SET v_token = UUID();

  INSERT INTO tbl_user_superadmin_confirmations(token, super_admin_user_id, expires_at)
  VALUES (
    v_token,
    p_super_admin_user_id,
    DATE_ADD(NOW(), INTERVAL IFNULL(p_expires_in_seconds, 300) SECOND)
  );

  SELECT v_token AS token;
END$$

-- Create a new user and assign a role.
-- Actor must be admin or super_admin.
-- Admin can create other admins and regular users, but cannot assign super_admin.
CREATE PROCEDURE `sp_user_create_account_with_role`(
  IN p_actor_user_id INT,
  IN p_username VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_name VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_email VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_password_hash VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_role_name VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_is_active TINYINT
)
BEGIN
  DECLARE v_admin_role_id INT;
  DECLARE v_super_role_id INT;
  DECLARE v_target_role_id INT;
  DECLARE v_new_user_id INT;

  SELECT id INTO v_admin_role_id
  FROM tbl_user_roles
  WHERE name = ('admin' COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
  LIMIT 1;

  SELECT id INTO v_super_role_id
  FROM tbl_user_roles
  WHERE name = ('super_admin' COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
  LIMIT 1;
  SELECT id INTO v_target_role_id
  FROM tbl_user_roles
  WHERE name = (CONVERT(p_role_name USING utf8mb4) COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
  LIMIT 1;

  -- Super admin users must be provisioned manually (outside stored procedures / dashboard).
  IF v_target_role_id = v_super_role_id THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Creating/assigning super_admin is not allowed';
  END IF;

  IF v_target_role_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid role';
  END IF;

  -- must be admin or super_admin
  IF NOT EXISTS (
    SELECT 1 FROM tbl_user_account_roles ur
    WHERE ur.user_id = p_actor_user_id AND ur.role_id IN (v_admin_role_id, v_super_role_id)
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Not authorized to create users';
  END IF;

  -- admins cannot assign super_admin
  IF v_target_role_id = v_super_role_id AND EXISTS (
    SELECT 1 FROM tbl_user_account_roles ur
    WHERE ur.user_id = p_actor_user_id AND ur.role_id = v_admin_role_id
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Admins cannot assign super_admin role';
  END IF;

  -- Create user
  INSERT INTO tbl_user_accounts(name, email, username, password, is_active, created_at, updated_at)
  VALUES (
    p_name,
    p_email,
    p_username,
    p_password_hash,
    IFNULL(p_is_active, 1),
    NOW(),
    NOW()
  );

  SET v_new_user_id = LAST_INSERT_ID();

  -- Assign role
  INSERT INTO tbl_user_account_roles(user_id, role_id, created_by_user_id)
  VALUES (v_new_user_id, v_target_role_id, p_actor_user_id);

  -- Audit
  INSERT INTO tbl_user_change_logs(
    target_user_id,
    changed_by_user_id,
    action,
    old_values,
    new_values,
    changed_at
  ) VALUES (
    v_new_user_id,
    p_actor_user_id,
    'CREATE_USER',
    NULL,
    JSON_OBJECT(
      'name', p_name,
      'email', p_email,
      'username', p_username,
      'is_active', IFNULL(p_is_active, 1),
      'role', p_role_name
    ),
    NOW()
  );

  SELECT v_new_user_id AS user_id;
END$$


-- Privileged: set user active status.
-- Requires a valid, unexpired super-admin confirmation token.
CREATE PROCEDURE `sp_user_set_account_active_status`(
  IN p_super_admin_user_id INT,
  IN p_confirmation_token CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_target_user_id INT,
  IN p_is_active TINYINT,
  IN p_reason VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
)
BEGIN
  DECLARE v_old_active TINYINT;

  IF NOT EXISTS (
    SELECT 1
    FROM tbl_user_superadmin_confirmations c
    WHERE c.token = p_confirmation_token
      AND c.super_admin_user_id = p_super_admin_user_id
      AND c.used_at IS NULL
      AND c.expires_at > NOW()
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid or expired confirmation token';
  END IF;

  SELECT is_active INTO v_old_active
  FROM tbl_user_accounts
  WHERE id = p_target_user_id
  LIMIT 1;

  UPDATE tbl_user_accounts
  SET is_active = IFNULL(p_is_active, 1),
      updated_at = NOW()
  WHERE id = p_target_user_id;

  UPDATE tbl_user_superadmin_confirmations
  SET used_at = NOW()
  WHERE token = p_confirmation_token;

  INSERT INTO tbl_user_change_logs(
    target_user_id,
    changed_by_user_id,
    action,
    old_values,
    new_values,
    change_reason,
    changed_at
  ) VALUES (
    p_target_user_id,
    p_super_admin_user_id,
    'SET_ACTIVE',
    JSON_OBJECT('is_active', v_old_active),
    JSON_OBJECT('is_active', IFNULL(p_is_active, 1)),
    p_reason,
    NOW()
  );
END$$

-- Privileged: set user's role.
-- Requires super-admin confirmation token.
CREATE PROCEDURE `sp_user_set_account_role`(
  IN p_super_admin_user_id INT,
  IN p_confirmation_token CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_target_user_id INT,
  IN p_role_name VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reason VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
)
BEGIN
  DECLARE v_new_role_id INT;

  IF NOT EXISTS (
    SELECT 1
    FROM tbl_user_superadmin_confirmations c
    WHERE c.token = p_confirmation_token
      AND c.super_admin_user_id = p_super_admin_user_id
      AND c.used_at IS NULL
      AND c.expires_at > NOW()
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid or expired confirmation token';
  END IF;

  SELECT id INTO v_new_role_id
  FROM tbl_user_roles
  WHERE name = (CONVERT(p_role_name USING utf8mb4) COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
  LIMIT 1;

  IF v_new_role_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid role';
  END IF;

  -- Replace role(s) with one role for now (keeps UI simple)
  DELETE FROM tbl_user_account_roles WHERE user_id = p_target_user_id;
  INSERT INTO tbl_user_account_roles(user_id, role_id, created_by_user_id)
  VALUES (p_target_user_id, v_new_role_id, p_super_admin_user_id);

  UPDATE tbl_user_superadmin_confirmations
  SET used_at = NOW()
  WHERE token = p_confirmation_token;

  INSERT INTO tbl_user_change_logs(
    target_user_id,
    changed_by_user_id,
    action,
    old_values,
    new_values,
    change_reason,
    changed_at
  ) VALUES (
    p_target_user_id,
    p_super_admin_user_id,
    'SET_ROLE',
    NULL,
    JSON_OBJECT('role', p_role_name),
    p_reason,
    NOW()
  );
END$$

-- Privileged: reset user's password.
-- Requires super-admin confirmation token.
CREATE PROCEDURE `sp_user_reset_account_password`(
  IN p_super_admin_user_id INT,
  IN p_confirmation_token CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_target_user_id INT,
  IN p_new_password_hash VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reason VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
)
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM tbl_user_superadmin_confirmations c
    WHERE c.token = p_confirmation_token
      AND c.super_admin_user_id = p_super_admin_user_id
      AND c.used_at IS NULL
      AND c.expires_at > NOW()
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid or expired confirmation token';
  END IF;

  UPDATE tbl_user_accounts
  SET password = p_new_password_hash,
      updated_at = NOW()
  WHERE id = p_target_user_id;

  UPDATE tbl_user_superadmin_confirmations
  SET used_at = NOW()
  WHERE token = p_confirmation_token;

  INSERT INTO tbl_user_change_logs(
    target_user_id,
    changed_by_user_id,
    action,
    old_values,
    new_values,
    change_reason,
    changed_at
  ) VALUES (
    p_target_user_id,
    p_super_admin_user_id,
    'RESET_PASSWORD',
    NULL,
    JSON_OBJECT('password_reset', TRUE),
    p_reason,
    NOW()
  );
END$$

DELIMITER ;

-- DB-level guardrail (can be applied to existing DBs safely):
-- Prevent creating new super_admin mappings via app flows.
-- Allow only manual provisioning (created_by_user_id IS NULL).
DROP TRIGGER IF EXISTS `trg_user_account_roles_prevent_superadmin_assign`;
-- Back-compat cleanup (old name)
DROP TRIGGER IF EXISTS `trg_user_roles_prevent_superadmin_assign`;

DELIMITER //

CREATE TRIGGER `trg_user_account_roles_prevent_superadmin_assign`
BEFORE INSERT ON `tbl_user_account_roles`
FOR EACH ROW
BEGIN
  DECLARE v_super_role_id INT;

  SELECT id INTO v_super_role_id
  FROM tbl_user_roles
  WHERE name = ('super_admin' COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
  LIMIT 1;

  IF v_super_role_id IS NOT NULL
    AND NEW.role_id = v_super_role_id
    AND NEW.created_by_user_id IS NOT NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'super_admin role can only be assigned via manual provisioning';
  END IF;
END//

DELIMITER ;



-- ===================================================================
-- SOURCE: D:\POS\nextjs_pos\sql\quotations\000_complete_setup.sql
-- Notes:  Quotations: complete setup (tables + stored procedures)
-- ===================================================================
-- 000_complete_setup.sql
-- Quotation system: tables + stored procedures
-- Run this on your MySQL/MariaDB database.

-- -----------------------------
-- Tables
-- -----------------------------

CREATE TABLE IF NOT EXISTS `tbl_quotations` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `quotation_number` VARCHAR(100) NOT NULL,
  `customer_id` INT NULL,

  `quotation_date` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `valid_until` DATE NULL,

  `status` ENUM('DRAFT','SENT','ACCEPTED','REJECTED','EXPIRED','CANCELLED','CONVERTED') NOT NULL DEFAULT 'DRAFT',

  `subtotal` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `discount_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `tax_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `total_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `notes` TEXT NULL,
  `terms` TEXT NULL,

  `created_by_user_id` INT NULL,
  `updated_by_user_id` INT NULL,

  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_quotations_number` (`quotation_number`),

  KEY `idx_quotations_customer` (`customer_id`),
  KEY `idx_quotations_status` (`status`),
  KEY `idx_quotations_date` (`quotation_date`),
  KEY `idx_quotations_created_by` (`created_by_user_id`),

  CONSTRAINT `fk_quotations_customer`
    FOREIGN KEY (`customer_id`) REFERENCES `tbl_customers`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION,
  CONSTRAINT `fk_quotations_created_by`
    FOREIGN KEY (`created_by_user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION,
  CONSTRAINT `fk_quotations_updated_by`
    FOREIGN KEY (`updated_by_user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tbl_quotation_items` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `quotation_id` BIGINT NOT NULL,

  `product_id` INT NULL,
  `variation_id` INT NULL,

  `description` VARCHAR(255) NULL,

  `quantity` DECIMAL(12,2) NOT NULL DEFAULT 1.00,
  `unit_price` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `line_total` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `discount_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `tax_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),

  KEY `idx_quote_items_quote` (`quotation_id`),
  KEY `idx_quote_items_product` (`product_id`),
  KEY `idx_quote_items_variation` (`variation_id`),

  CONSTRAINT `fk_quote_items_quote`
    FOREIGN KEY (`quotation_id`) REFERENCES `tbl_quotations`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `fk_quote_items_product`
    FOREIGN KEY (`product_id`) REFERENCES `tbl_products`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT `fk_quote_items_variation`
    FOREIGN KEY (`variation_id`) REFERENCES `tbl_product_variations`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------
-- Lightweight migration helpers
-- -----------------------------

-- Add missing columns for existing DBs (MariaDB doesn't support ADD COLUMN IF NOT EXISTS)
DROP PROCEDURE IF EXISTS `sp_quote__ensure_item_discount_tax_cols`;

DELIMITER $$

CREATE PROCEDURE `sp_quote__ensure_item_discount_tax_cols`()
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'tbl_quotation_items'
      AND COLUMN_NAME = 'discount_amount'
  ) THEN
    ALTER TABLE tbl_quotation_items
      ADD COLUMN discount_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00 AFTER line_total;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'tbl_quotation_items'
      AND COLUMN_NAME = 'tax_amount'
  ) THEN
    ALTER TABLE tbl_quotation_items
      ADD COLUMN tax_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00 AFTER discount_amount;
  END IF;
END$$

DELIMITER ;

CALL sp_quote__ensure_item_discount_tax_cols();
DROP PROCEDURE IF EXISTS `sp_quote__ensure_item_discount_tax_cols`;

-- -----------------------------
-- Stored procedures
-- -----------------------------

DROP PROCEDURE IF EXISTS `sp_quote_recalc_totals`;
DROP PROCEDURE IF EXISTS `sp_quote_create`;
DROP PROCEDURE IF EXISTS `sp_quote_update_header`;
DROP PROCEDURE IF EXISTS `sp_quote_add_item`;
DROP PROCEDURE IF EXISTS `sp_quote_update_item`;
DROP PROCEDURE IF EXISTS `sp_quote_remove_item`;
DROP PROCEDURE IF EXISTS `sp_quote_get_by_id`;
DROP PROCEDURE IF EXISTS `sp_quote_list`;
DROP PROCEDURE IF EXISTS `sp_quote_set_status`;

DELIMITER $$

CREATE PROCEDURE `sp_quote_recalc_totals`(
  IN p_quotation_id BIGINT
)
BEGIN
  DECLARE v_subtotal DECIMAL(12,2);
  DECLARE v_discount DECIMAL(12,2);
  DECLARE v_tax DECIMAL(12,2);

  IF NOT EXISTS (SELECT 1 FROM tbl_quotations q WHERE q.id = p_quotation_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Quotation not found';
  END IF;

  SELECT IFNULL(SUM(i.line_total), 0.00) INTO v_subtotal
  FROM tbl_quotation_items i
  WHERE i.quotation_id = p_quotation_id;

  SELECT IFNULL(SUM(i.discount_amount), 0.00) INTO v_discount
  FROM tbl_quotation_items i
  WHERE i.quotation_id = p_quotation_id;

  SELECT IFNULL(SUM(i.tax_amount), 0.00) INTO v_tax
  FROM tbl_quotation_items i
  WHERE i.quotation_id = p_quotation_id;

  UPDATE tbl_quotations
  SET
    subtotal = IFNULL(v_subtotal, 0.00),
    discount_amount = IFNULL(v_discount, 0.00),
    tax_amount = IFNULL(v_tax, 0.00),
    total_amount = (IFNULL(v_subtotal, 0.00) - IFNULL(v_discount, 0.00) + IFNULL(v_tax, 0.00)),
    updated_at = NOW()
  WHERE id = p_quotation_id;

  SELECT
    id AS quotation_id,
    quotation_number,
    subtotal,
    discount_amount,
    tax_amount,
    total_amount
  FROM tbl_quotations
  WHERE id = p_quotation_id
  LIMIT 1;
END$$

CREATE PROCEDURE `sp_quote_create`(
  IN p_customer_id INT,
  IN p_valid_until DATE,
  IN p_notes TEXT,
  IN p_terms TEXT,
  IN p_created_by_user_id INT
)
BEGIN
  DECLARE v_new_id BIGINT;
  DECLARE v_number VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_ym VARCHAR(6) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  SET v_ym = DATE_FORMAT(NOW(), '%Y%m');

  INSERT INTO tbl_quotations(
    quotation_number,
    customer_id,
    quotation_date,
    valid_until,
    status,
    subtotal,
    discount_amount,
    tax_amount,
    total_amount,
    notes,
    terms,
    created_by_user_id,
    updated_by_user_id,
    created_at,
    updated_at
  ) VALUES (
    'TMP',
    p_customer_id,
    NOW(),
    p_valid_until,
    'DRAFT',
    0.00,
    0.00,
    0.00,
    0.00,
    p_notes,
    p_terms,
    p_created_by_user_id,
    p_created_by_user_id,
    NOW(),
    NOW()
  );

  SET v_new_id = LAST_INSERT_ID();
  SET v_number = CONCAT('QUO-', v_ym, '-', LPAD(v_new_id, 6, '0'));

  UPDATE tbl_quotations
  SET quotation_number = v_number
  WHERE id = v_new_id;

  SELECT v_new_id AS quotation_id, v_number AS quotation_number;
END$$

CREATE PROCEDURE `sp_quote_update_header`(
  IN p_quotation_id BIGINT,
  IN p_customer_id INT,
  IN p_valid_until DATE,
  IN p_notes TEXT,
  IN p_terms TEXT,
  IN p_discount_amount DECIMAL(12,2),
  IN p_tax_amount DECIMAL(12,2),
  IN p_updated_by_user_id INT
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_quotations q WHERE q.id = p_quotation_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Quotation not found';
  END IF;

  UPDATE tbl_quotations
  SET
    customer_id = CASE WHEN p_customer_id IS NULL THEN customer_id ELSE p_customer_id END,
    valid_until = COALESCE(p_valid_until, valid_until),
    notes = COALESCE(p_notes, notes),
    terms = COALESCE(p_terms, terms),
    -- discount_amount/tax_amount are derived from item lines (tbl_quotation_items)
    discount_amount = discount_amount,
    tax_amount = tax_amount,
    updated_by_user_id = COALESCE(p_updated_by_user_id, updated_by_user_id),
    updated_at = NOW()
  WHERE id = p_quotation_id;

  CALL sp_quote_recalc_totals(p_quotation_id);
END$$

CREATE PROCEDURE `sp_quote_add_item`(
  IN p_quotation_id BIGINT,
  IN p_product_id INT,
  IN p_variation_id INT,
  IN p_description VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_quantity DECIMAL(12,2),
  IN p_unit_price DECIMAL(12,2),
  IN p_discount_amount DECIMAL(12,2),
  IN p_tax_amount DECIMAL(12,2)
)
BEGIN
  DECLARE v_qty DECIMAL(12,2);
  DECLARE v_price DECIMAL(12,2);
  DECLARE v_discount DECIMAL(12,2);
  DECLARE v_tax DECIMAL(12,2);

  IF NOT EXISTS (SELECT 1 FROM tbl_quotations q WHERE q.id = p_quotation_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Quotation not found';
  END IF;

  SET v_qty = IFNULL(p_quantity, 1.00);
  IF v_qty <= 0 THEN SET v_qty = 1.00; END IF;

  SET v_price = IFNULL(p_unit_price, 0.00);

  SET v_discount = IFNULL(p_discount_amount, 0.00);
  IF v_discount < 0 THEN SET v_discount = 0.00; END IF;

  SET v_tax = IFNULL(p_tax_amount, 0.00);
  IF v_tax < 0 THEN SET v_tax = 0.00; END IF;

  IF p_product_id IS NULL AND p_variation_id IS NULL AND (p_description IS NULL OR p_description = '') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Item must have product/variation or description';
  END IF;

  INSERT INTO tbl_quotation_items(
    quotation_id,
    product_id,
    variation_id,
    description,
    quantity,
    unit_price,
    line_total,
    discount_amount,
    tax_amount,
    created_at,
    updated_at
  ) VALUES (
    p_quotation_id,
    p_product_id,
    p_variation_id,
    NULLIF(p_description, ''),
    v_qty,
    v_price,
    (v_qty * v_price),
    v_discount,
    v_tax,
    NOW(),
    NOW()
  );

  CALL sp_quote_recalc_totals(p_quotation_id);
END$$

CREATE PROCEDURE `sp_quote_update_item`(
  IN p_item_id BIGINT,
  IN p_description VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_quantity DECIMAL(12,2),
  IN p_unit_price DECIMAL(12,2),
  IN p_discount_amount DECIMAL(12,2),
  IN p_tax_amount DECIMAL(12,2)
)
BEGIN
  DECLARE v_quote_id BIGINT;
  DECLARE v_qty DECIMAL(12,2);
  DECLARE v_price DECIMAL(12,2);
  DECLARE v_discount DECIMAL(12,2);
  DECLARE v_tax DECIMAL(12,2);

  SELECT quotation_id INTO v_quote_id
  FROM tbl_quotation_items
  WHERE id = p_item_id
  LIMIT 1;

  IF v_quote_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Quotation item not found';
  END IF;

  SET v_qty = COALESCE(p_quantity, (SELECT quantity FROM tbl_quotation_items WHERE id = p_item_id));
  IF v_qty <= 0 THEN SET v_qty = 1.00; END IF;

  SET v_price = COALESCE(p_unit_price, (SELECT unit_price FROM tbl_quotation_items WHERE id = p_item_id));

  SET v_discount = COALESCE(p_discount_amount, (SELECT discount_amount FROM tbl_quotation_items WHERE id = p_item_id));
  IF v_discount < 0 THEN SET v_discount = 0.00; END IF;

  SET v_tax = COALESCE(p_tax_amount, (SELECT tax_amount FROM tbl_quotation_items WHERE id = p_item_id));
  IF v_tax < 0 THEN SET v_tax = 0.00; END IF;

  UPDATE tbl_quotation_items
  SET
    description = CASE WHEN p_description IS NULL THEN description ELSE NULLIF(p_description, '') END,
    quantity = v_qty,
    unit_price = v_price,
    line_total = (v_qty * v_price),
    discount_amount = v_discount,
    tax_amount = v_tax,
    updated_at = NOW()
  WHERE id = p_item_id;

  CALL sp_quote_recalc_totals(v_quote_id);
END$$

CREATE PROCEDURE `sp_quote_remove_item`(
  IN p_item_id BIGINT
)
BEGIN
  DECLARE v_quote_id BIGINT;

  SELECT quotation_id INTO v_quote_id
  FROM tbl_quotation_items
  WHERE id = p_item_id
  LIMIT 1;

  IF v_quote_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Quotation item not found';
  END IF;

  DELETE FROM tbl_quotation_items WHERE id = p_item_id;

  CALL sp_quote_recalc_totals(v_quote_id);
END$$

CREATE PROCEDURE `sp_quote_get_by_id`(
  IN p_quotation_id BIGINT
)
BEGIN
  SELECT
    q.*, 
    c.name AS customer_name,
    c.phone AS customer_phone,
    c.email AS customer_email,
    c.address AS customer_address
  FROM tbl_quotations q
  LEFT JOIN tbl_customers c ON c.id = q.customer_id
  WHERE q.id = p_quotation_id
  LIMIT 1;

  SELECT
    i.*, 
    p.name AS product_name,
    p.sku AS product_sku,
    v.sku AS variation_sku,
    v.size AS variation_size,
    v.color AS variation_color,
    v.material AS variation_material
  FROM tbl_quotation_items i
  LEFT JOIN tbl_products p ON p.id = i.product_id
  LEFT JOIN tbl_product_variations v ON v.id = i.variation_id
  WHERE i.quotation_id = p_quotation_id
  ORDER BY i.id ASC;
END$$

CREATE PROCEDURE `sp_quote_list`(
  IN p_page INT,
  IN p_limit INT,
  IN p_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_status VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
)
BEGIN
  DECLARE v_page INT;
  DECLARE v_limit INT;
  DECLARE v_offset INT;
  DECLARE v_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_status VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  SET v_page = IFNULL(p_page, 1);
  SET v_limit = IFNULL(p_limit, 10);

  IF v_page < 1 THEN SET v_page = 1; END IF;
  IF v_limit < 1 THEN SET v_limit = 10; END IF;
  IF v_limit > 200 THEN SET v_limit = 200; END IF;

  SET v_offset = (v_page - 1) * v_limit;
  SET v_search = NULLIF(p_search, '');
  SET v_status = NULLIF(p_status, '');

  SELECT
    q.id,
    q.quotation_number,
    q.quotation_date,
    q.valid_until,
    q.status,
    q.total_amount,
    q.created_at,
    c.name AS customer_name,
    c.phone AS customer_phone
  FROM tbl_quotations q
  LEFT JOIN tbl_customers c ON c.id = q.customer_id
  WHERE
    (v_status IS NULL OR q.status = v_status)
    AND (
      v_search IS NULL
      OR q.quotation_number LIKE CONCAT('%', v_search, '%')
      OR c.name LIKE CONCAT('%', v_search, '%')
      OR c.phone LIKE CONCAT('%', v_search, '%')
    )
  ORDER BY q.created_at DESC
  LIMIT v_limit OFFSET v_offset;

  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS page_limit,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_quotations q
  LEFT JOIN tbl_customers c ON c.id = q.customer_id
  WHERE
    (v_status IS NULL OR q.status = v_status)
    AND (
      v_search IS NULL
      OR q.quotation_number LIKE CONCAT('%', v_search, '%')
      OR c.name LIKE CONCAT('%', v_search, '%')
      OR c.phone LIKE CONCAT('%', v_search, '%')
    );
END$$

CREATE PROCEDURE `sp_quote_set_status`(
  IN p_quotation_id BIGINT,
  IN p_status VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_updated_by_user_id INT
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_quotations q WHERE q.id = p_quotation_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Quotation not found';
  END IF;

  IF p_status IS NULL OR p_status = '' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Status is required';
  END IF;

  UPDATE tbl_quotations
  SET
    status = p_status,
    updated_by_user_id = COALESCE(p_updated_by_user_id, updated_by_user_id),
    updated_at = NOW()
  WHERE id = p_quotation_id;

  SELECT id AS quotation_id, status FROM tbl_quotations WHERE id = p_quotation_id LIMIT 1;
END$$

DELIMITER ;



-- ===================================================================
-- SOURCE: D:\POS\nextjs_pos\sql\purchase-orders\000_complete_setup.sql
-- Notes:  Purchase Orders: complete setup (also embeds the Supplier Invoices system inline)
-- ===================================================================
-- =====================================================
-- Purchase Order System - Complete Setup Script
-- =====================================================
-- This script sets up the complete purchase order system
-- Run this on your MySQL/MariaDB database
-- =====================================================

-- Step 1: Ensure document templates table + enum supports purchase_order
-- =====================================================

CREATE TABLE IF NOT EXISTS tbl_document_templates (
  id BIGINT NOT NULL AUTO_INCREMENT,
  template_type ENUM('invoice','quotation','receipt','purchase_order','supplier_return','proforma_invoice') NOT NULL,
  name VARCHAR(191) NOT NULL,
  slug VARCHAR(191) NOT NULL,
  project_json LONGTEXT NOT NULL,
  exported_html LONGTEXT NULL,
  is_default TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_template_type_slug (template_type, slug),
  KEY idx_template_type (template_type),
  KEY idx_template_default (template_type, is_default)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP PROCEDURE IF EXISTS `sp_po_ensure_document_templates_enum`;

DELIMITER $$
CREATE PROCEDURE `sp_po_ensure_document_templates_enum`()
BEGIN
  DECLARE v_coltype TEXT;
  DECLARE v_new_coltype TEXT;

  SELECT COLUMN_TYPE INTO v_coltype
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'tbl_document_templates'
    AND COLUMN_NAME = 'template_type'
  LIMIT 1;

  IF v_coltype IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'tbl_document_templates not found';
  END IF;

  IF v_coltype NOT LIKE "%purchase_order%" THEN
    IF v_coltype LIKE 'enum(%' THEN
      SET v_new_coltype = CONCAT(SUBSTRING(v_coltype, 1, LENGTH(v_coltype) - 1), ", 'purchase_order')");
      SET @sql := CONCAT('ALTER TABLE tbl_document_templates MODIFY COLUMN template_type ', v_new_coltype, ' NOT NULL');
    ELSE
      SET @sql := "ALTER TABLE tbl_document_templates MODIFY COLUMN template_type ENUM('invoice','quotation','receipt','purchase_order','supplier_return','proforma_invoice') NOT NULL";
    END IF;
    PREPARE stmt FROM @sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END$$
DELIMITER ;

CALL sp_po_ensure_document_templates_enum();
DROP PROCEDURE IF EXISTS `sp_po_ensure_document_templates_enum`;

-- Step 2: Create Purchase Orders Tables
-- =====================================================

CREATE TABLE IF NOT EXISTS tbl_purchase_orders (
  id BIGINT NOT NULL AUTO_INCREMENT,
  po_number VARCHAR(100) NOT NULL,
  supplier_id INT NOT NULL,
  order_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expected_date DATETIME NULL,
  status ENUM('DRAFT','PENDING','APPROVED','PARTIALLY_RECEIVED','RECEIVED','CANCELLED') NOT NULL DEFAULT 'DRAFT',
  
  subtotal DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  tax_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  
  notes TEXT NULL,
  terms TEXT NULL,
  
  created_by_user_id INT NULL,
  approved_by_user_id INT NULL,
  approved_at DATETIME NULL,
  
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  PRIMARY KEY (id),
  UNIQUE KEY uq_po_number (po_number),
  KEY idx_supplier_id (supplier_id),
  KEY idx_po_number (po_number),
  KEY idx_status (status),
  KEY idx_order_date (order_date),
  KEY idx_created_by_user_id (created_by_user_id),
  
  CONSTRAINT fk_po_supplier FOREIGN KEY (supplier_id) 
    REFERENCES tbl_suppliers(id) ON DELETE RESTRICT ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tbl_purchase_order_items (
  id BIGINT NOT NULL AUTO_INCREMENT,
  purchase_order_id BIGINT NOT NULL,
  product_id INT NULL,
  variation_id INT NULL,
  
  quantity INT NOT NULL,
  unit_cost DECIMAL(12,2) NOT NULL,
  total_cost DECIMAL(12,2) NOT NULL,
  
  notes TEXT NULL,
  
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  PRIMARY KEY (id),
  KEY idx_purchase_order_id (purchase_order_id),
  KEY idx_product_id (product_id),
  KEY idx_variation_id (variation_id),
  
  CONSTRAINT fk_po_item_po FOREIGN KEY (purchase_order_id) 
    REFERENCES tbl_purchase_orders(id) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT fk_po_item_product FOREIGN KEY (product_id) 
    REFERENCES tbl_products(id) ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT fk_po_item_variation FOREIGN KEY (variation_id) 
    REFERENCES tbl_product_variations(id) ON DELETE RESTRICT ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Step 3: Insert Default Purchase Order Template
-- =====================================================

-- Ensure this is the default template for purchase orders
UPDATE tbl_document_templates
SET is_default = 0
WHERE template_type = 'purchase_order';

INSERT INTO tbl_document_templates (template_type, name, slug, project_json, exported_html, is_default, is_active)
VALUES (
  'purchase_order',
  'Default Purchase Order Template',
  'default-purchase-order',
  '{"assets":[],"styles":[{"selectors":["#invoice-container"],"style":{"font-family":"Arial, sans-serif","max-width":"800px","margin":"0 auto","padding":"20px","background":"#fff"}},{"selectors":["#invoice-header"],"style":{"display":"flex","justify-content":"space-between","align-items":"start","margin-bottom":"30px","padding-bottom":"20px","border-bottom":"2px solid #333"}},{"selectors":["#company-info"],"style":{"flex":"1"}},{"selectors":["#company-name"],"style":{"font-size":"24px","font-weight":"bold","margin-bottom":"10px","color":"#333"}},{"selectors":["#company-details"],"style":{"font-size":"12px","color":"#666","line-height":"1.6"}},{"selectors":["#invoice-title"],"style":{"text-align":"right"}},{"selectors":["#invoice-title","h1"],"style":{"font-size":"32px","margin":"0","color":"#333"}},{"selectors":["#invoice-meta"],"style":{"display":"grid","grid-template-columns":"1fr 1fr","gap":"20px","margin-bottom":"30px"}},{"selectors":["#supplier-info"],"style":{"background":"#f8f9fa","padding":"15px","border-radius":"5px"}},{"selectors":["#po-info"],"style":{"background":"#f8f9fa","padding":"15px","border-radius":"5px"}},{"selectors":[".info-label"],"style":{"font-weight":"bold","color":"#333","margin-bottom":"5px"}},{"selectors":[".info-value"],"style":{"color":"#666","margin-bottom":"10px"}},{"selectors":["#items-table"],"style":{"width":"100%","border-collapse":"collapse","margin-bottom":"30px"}},{"selectors":["#items-table","th"],"style":{"background":"#333","color":"#fff","padding":"12px","text-align":"left","font-weight":"bold"}},{"selectors":["#items-table","td"],"style":{"padding":"12px","border-bottom":"1px solid #ddd"}},{"selectors":["#items-table","tbody tr:hover"],"style":{"background":"#f8f9fa"}},{"selectors":[".text-right"],"style":{"text-align":"right"}},{"selectors":[".text-center"],"style":{"text-align":"center"}},{"selectors":["#totals"],"style":{"display":"flex","justify-content":"flex-end","margin-bottom":"30px"}},{"selectors":["#totals-table"],"style":{"width":"300px"}},{"selectors":["#totals-table","tr"],"style":{"border-bottom":"1px solid #ddd"}},{"selectors":["#totals-table","td"],"style":{"padding":"8px"}},{"selectors":["#totals-table","tr:last-child"],"style":{"border-top":"2px solid #333","font-weight":"bold","font-size":"16px"}},{"selectors":["#footer"],"style":{"margin-top":"40px","padding-top":"20px","border-top":"1px solid #ddd"}},{"selectors":["#terms"],"style":{"margin-bottom":"20px"}},{"selectors":["#notes"],"style":{"margin-bottom":"20px"}},{"selectors":[".footer-label"],"style":{"font-weight":"bold","color":"#333","margin-bottom":"5px"}},{"selectors":[".footer-content"],"style":{"color":"#666","font-size":"12px","line-height":"1.6"}}],"pages":[{"frames":[{"component":{"type":"wrapper","stylable":["background","background-color","background-image","background-repeat","background-attachment","background-position","background-size"],"components":[{"tagName":"div","attributes":{"id":"invoice-container"},"components":[{"tagName":"div","attributes":{"id":"invoice-header"},"components":[{"tagName":"div","attributes":{"id":"company-info"},"components":[{"tagName":"div","attributes":{"id":"company-name","data-gjs-type":"text"},"components":[{"type":"textnode","content":"{{company_name}}"}]},{"tagName":"div","attributes":{"id":"company-details","data-gjs-type":"text"},"components":[{"type":"textnode","content":"{{company_address}}<br>{{company_phone}}<br>{{company_email}}"}]}]},{"tagName":"div","attributes":{"id":"invoice-title"},"components":[{"tagName":"h1","components":[{"type":"textnode","content":"PURCHASE ORDER"}]}]}]},{"tagName":"div","attributes":{"id":"invoice-meta"},"components":[{"tagName":"div","attributes":{"id":"supplier-info"},"components":[{"tagName":"div","attributes":{"class":"info-label"},"components":[{"type":"textnode","content":"Supplier:"}]},{"tagName":"div","attributes":{"class":"info-value","data-gjs-type":"text"},"components":[{"type":"textnode","content":"{{supplier_name}}"}]},{"tagName":"div","attributes":{"class":"info-label"},"components":[{"type":"textnode","content":"Address:"}]},{"tagName":"div","attributes":{"class":"info-value","data-gjs-type":"text"},"components":[{"type":"textnode","content":"{{supplier_address}}"}]},{"tagName":"div","attributes":{"class":"info-label"},"components":[{"type":"textnode","content":"Contact:"}]},{"tagName":"div","attributes":{"class":"info-value","data-gjs-type":"text"},"components":[{"type":"textnode","content":"{{supplier_phone}}"}]}]},{"tagName":"div","attributes":{"id":"po-info"},"components":[{"tagName":"div","attributes":{"class":"info-label"},"components":[{"type":"textnode","content":"PO Number:"}]},{"tagName":"div","attributes":{"class":"info-value","data-gjs-type":"text"},"components":[{"type":"textnode","content":"{{po_number}}"}]},{"tagName":"div","attributes":{"class":"info-label"},"components":[{"type":"textnode","content":"Order Date:"}]},{"tagName":"div","attributes":{"class":"info-value","data-gjs-type":"text"},"components":[{"type":"textnode","content":"{{order_date}}"}]},{"tagName":"div","attributes":{"class":"info-label"},"components":[{"type":"textnode","content":"Expected Date:"}]},{"tagName":"div","attributes":{"class":"info-value","data-gjs-type":"text"},"components":[{"type":"textnode","content":"{{expected_date}}"}]},{"tagName":"div","attributes":{"class":"info-label"},"components":[{"type":"textnode","content":"Status:"}]},{"tagName":"div","attributes":{"class":"info-value","data-gjs-type":"text"},"components":[{"type":"textnode","content":"{{status}}"}]}]}]},{"tagName":"table","attributes":{"id":"items-table"},"components":[{"tagName":"thead","components":[{"tagName":"tr","components":[{"tagName":"th","components":[{"type":"textnode","content":"#"}]},{"tagName":"th","components":[{"type":"textnode","content":"Item Description"}]},{"tagName":"th","attributes":{"class":"text-center"},"components":[{"type":"textnode","content":"Quantity"}]},{"tagName":"th","attributes":{"class":"text-right"},"components":[{"type":"textnode","content":"Unit Cost"}]},{"tagName":"th","attributes":{"class":"text-right"},"components":[{"type":"textnode","content":"Total"}]}]}]},{"tagName":"tbody","attributes":{"data-gjs-type":"text"},"components":[{"type":"textnode","content":"{{items}}"}]}]},{"tagName":"div","attributes":{"id":"totals"},"components":[{"tagName":"table","attributes":{"id":"totals-table"},"components":[{"tagName":"tr","components":[{"tagName":"td","components":[{"type":"textnode","content":"Subtotal:"}]},{"tagName":"td","attributes":{"class":"text-right","data-gjs-type":"text"},"components":[{"type":"textnode","content":"{{subtotal}}"}]}]},{"tagName":"tr","components":[{"tagName":"td","components":[{"type":"textnode","content":"Tax:"}]},{"tagName":"td","attributes":{"class":"text-right","data-gjs-type":"text"},"components":[{"type":"textnode","content":"{{tax_amount}}"}]}]},{"tagName":"tr","components":[{"tagName":"td","components":[{"type":"textnode","content":"Total:"}]},{"tagName":"td","attributes":{"class":"text-right","data-gjs-type":"text"},"components":[{"type":"textnode","content":"{{total_amount}}"}]}]}]}]},{"tagName":"div","attributes":{"id":"footer"},"components":[{"tagName":"div","attributes":{"id":"terms"},"components":[{"tagName":"div","attributes":{"class":"footer-label"},"components":[{"type":"textnode","content":"Terms & Conditions:"}]},{"tagName":"div","attributes":{"class":"footer-content","data-gjs-type":"text"},"components":[{"type":"textnode","content":"{{terms}}"}]}]},{"tagName":"div","attributes":{"id":"notes"},"components":[{"tagName":"div","attributes":{"class":"footer-label"},"components":[{"type":"textnode","content":"Notes:"}]},{"tagName":"div","attributes":{"class":"footer-content","data-gjs-type":"text"},"components":[{"type":"textnode","content":"{{notes}}"}]}]}]}]}]}}]}]}',
  '<div id="invoice-container"><div id="invoice-header"><div id="company-info"><div id="company-name" data-gjs-type="text">{{company_name}}</div><div id="company-details" data-gjs-type="text">{{company_address}}<br>{{company_phone}}<br>{{company_email}}</div></div><div id="invoice-title"><h1>PURCHASE ORDER</h1></div></div><div id="invoice-meta"><div id="supplier-info"><div class="info-label">Supplier:</div><div class="info-value" data-gjs-type="text">{{supplier_name}}</div><div class="info-label">Address:</div><div class="info-value" data-gjs-type="text">{{supplier_address}}</div><div class="info-label">Contact:</div><div class="info-value" data-gjs-type="text">{{supplier_phone}}</div></div><div id="po-info"><div class="info-label">PO Number:</div><div class="info-value" data-gjs-type="text">{{po_number}}</div><div class="info-label">Order Date:</div><div class="info-value" data-gjs-type="text">{{order_date}}</div><div class="info-label">Expected Date:</div><div class="info-value" data-gjs-type="text">{{expected_date}}</div><div class="info-label">Status:</div><div class="info-value" data-gjs-type="text">{{status}}</div></div></div><table id="items-table"><thead><tr><th>#</th><th>Item Description</th><th class="text-center">Quantity</th><th class="text-right">Unit Cost</th><th class="text-right">Total</th></tr></thead><tbody data-gjs-type="text">{{items}}</tbody></table><div id="totals"><table id="totals-table"><tr><td>Subtotal:</td><td class="text-right" data-gjs-type="text">{{subtotal}}</td></tr><tr><td>Tax:</td><td class="text-right" data-gjs-type="text">{{tax_amount}}</td></tr><tr><td>Total:</td><td class="text-right" data-gjs-type="text">{{total_amount}}</td></tr></table></div><div id="footer"><div id="terms"><div class="footer-label">Terms & Conditions:</div><div class="footer-content" data-gjs-type="text">{{terms}}</div></div><div id="notes"><div class="footer-label">Notes:</div><div class="footer-content" data-gjs-type="text">{{notes}}</div></div></div></div><style>#invoice-container{font-family:Arial, sans-serif;max-width:800px;margin:0 auto;padding:20px;background:#fff;}#invoice-header{display:flex;justify-content:space-between;align-items:start;margin-bottom:30px;padding-bottom:20px;border-bottom:2px solid #333;}#company-info{flex:1;}#company-name{font-size:24px;font-weight:bold;margin-bottom:10px;color:#333;}#company-details{font-size:12px;color:#666;line-height:1.6;}#invoice-title{text-align:right;}#invoice-title h1{font-size:32px;margin:0;color:#333;}#invoice-meta{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:30px;}#supplier-info{background:#f8f9fa;padding:15px;border-radius:5px;}#po-info{background:#f8f9fa;padding:15px;border-radius:5px;}.info-label{font-weight:bold;color:#333;margin-bottom:5px;}.info-value{color:#666;margin-bottom:10px;}#items-table{width:100%;border-collapse:collapse;margin-bottom:30px;}#items-table th{background:#333;color:#fff;padding:12px;text-align:left;font-weight:bold;}#items-table td{padding:12px;border-bottom:1px solid #ddd;}#items-table tbody tr:hover{background:#f8f9fa;}.text-right{text-align:right;}.text-center{text-align:center;}#totals{display:flex;justify-content:flex-end;margin-bottom:30px;}#totals-table{width:300px;}#totals-table tr{border-bottom:1px solid #ddd;}#totals-table td{padding:8px;}#totals-table tr:last-child{border-top:2px solid #333;font-weight:bold;font-size:16px;}#footer{margin-top:40px;padding-top:20px;border-top:1px solid #ddd;}#terms{margin-bottom:20px;}#notes{margin-bottom:20px;}.footer-label{font-weight:bold;color:#333;margin-bottom:5px;}.footer-content{color:#666;font-size:12px;line-height:1.6;}</style>',
  1,
  1
)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  project_json = VALUES(project_json),
  exported_html = VALUES(exported_html),
  is_default = VALUES(is_default),
  is_active = VALUES(is_active),
  updated_at = NOW();

-- Step 4: Purchase Order stored procedures
-- =====================================================

DROP PROCEDURE IF EXISTS `sp_po_create`;
DROP PROCEDURE IF EXISTS `sp_po_add_item`;
DROP PROCEDURE IF EXISTS `sp_po_clear_items`;
DROP PROCEDURE IF EXISTS `sp_po_recompute_totals`;
DROP PROCEDURE IF EXISTS `sp_po_get`;
DROP PROCEDURE IF EXISTS `sp_po_list`;
DROP PROCEDURE IF EXISTS `sp_po_set_status`;
DROP PROCEDURE IF EXISTS `sp_po_delete`;
DROP PROCEDURE IF EXISTS `sp_po_update_header`;
DROP PROCEDURE IF EXISTS `sp_po_supplier_items_list_by_supplier`;

DELIMITER $$

CREATE PROCEDURE `sp_po_create`(
  IN p_supplier_id INT,
  IN p_order_date DATETIME,
  IN p_expected_date DATETIME,
  IN p_notes TEXT,
  IN p_terms TEXT,
  IN p_created_by_user_id INT
)
BEGIN
  DECLARE v_new_id BIGINT;
  DECLARE v_po_number VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  IF p_supplier_id IS NULL OR p_supplier_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  IF p_created_by_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_user_accounts WHERE id = p_created_by_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Created-by user not found';
  END IF;

  INSERT INTO tbl_purchase_orders(
    po_number,
    supplier_id,
    order_date,
    expected_date,
    status,
    subtotal,
    tax_amount,
    total_amount,
    notes,
    terms,
    created_by_user_id,
    created_at,
    updated_at
  ) VALUES (
    'TEMP',
    p_supplier_id,
    IFNULL(p_order_date, NOW()),
    p_expected_date,
    'DRAFT',
    0.00,
    0.00,
    0.00,
    NULLIF(p_notes, ''),
    NULLIF(p_terms, ''),
    p_created_by_user_id,
    NOW(),
    NOW()
  );

  SET v_new_id = LAST_INSERT_ID();
  SET v_po_number = CONCAT('PO-', DATE_FORMAT(NOW(), '%Y'), '-', LPAD(v_new_id, 4, '0'));

  UPDATE tbl_purchase_orders
  SET po_number = v_po_number, updated_at = NOW()
  WHERE id = v_new_id;

  SELECT v_new_id AS po_id, v_po_number AS po_number;
END$$

CREATE PROCEDURE `sp_po_add_item`(
  IN p_purchase_order_id BIGINT,
  IN p_product_id INT,
  IN p_variation_id INT,
  IN p_quantity INT,
  IN p_unit_cost DECIMAL(12,2),
  IN p_notes TEXT
)
BEGIN
  DECLARE v_status VARCHAR(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_product_id INT;
  DECLARE v_total_cost DECIMAL(12,2);
  DECLARE v_existing_item_id BIGINT;
  DECLARE v_existing_qty INT;
  DECLARE v_new_qty INT;

  IF p_purchase_order_id IS NULL OR p_purchase_order_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'purchase_order_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_purchase_orders WHERE id = p_purchase_order_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Purchase order not found';
  END IF;

  SELECT status INTO v_status FROM tbl_purchase_orders WHERE id = p_purchase_order_id LIMIT 1;
  IF (v_status COLLATE utf8mb4_unicode_ci) NOT IN (
    ('DRAFT' COLLATE utf8mb4_unicode_ci),
    ('APPROVED' COLLATE utf8mb4_unicode_ci)
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Can only add items to DRAFT or APPROVED purchase orders';
  END IF;

  IF (p_product_id IS NULL OR p_product_id < 1) AND (p_variation_id IS NULL OR p_variation_id < 1) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'product_id or variation_id is required';
  END IF;

  IF p_variation_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM tbl_product_variations WHERE id = p_variation_id) THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Variation not found';
    END IF;
    SELECT product_id INTO v_product_id FROM tbl_product_variations WHERE id = p_variation_id LIMIT 1;
  ELSE
    SET v_product_id = p_product_id;
  END IF;

  IF v_product_id IS NULL OR v_product_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Resolved product_id is invalid';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = v_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  IF p_quantity IS NULL OR p_quantity < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity must be >= 1';
  END IF;

  IF p_unit_cost IS NULL OR p_unit_cost < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'unit_cost must be >= 0';
  END IF;

  -- Upsert behavior: if the same item already exists on this PO, increment quantity.
  SET v_existing_item_id = NULL;
  SET v_existing_qty = 0;

  SELECT id, quantity
  INTO v_existing_item_id, v_existing_qty
  FROM tbl_purchase_order_items
  WHERE purchase_order_id = p_purchase_order_id
    AND product_id = v_product_id
    AND (
      (variation_id IS NULL AND p_variation_id IS NULL)
      OR (variation_id = p_variation_id)
    )
  LIMIT 1;

  IF v_existing_item_id IS NOT NULL THEN
    SET v_new_qty = v_existing_qty + p_quantity;
    SET v_total_cost = ROUND(v_new_qty * p_unit_cost, 2);

    UPDATE tbl_purchase_order_items
    SET
      quantity = v_new_qty,
      unit_cost = p_unit_cost,
      total_cost = v_total_cost,
      notes = COALESCE(NULLIF(p_notes, ''), notes),
      updated_at = NOW()
    WHERE id = v_existing_item_id;

    SELECT v_existing_item_id AS purchase_order_item_id;
  ELSE
    SET v_total_cost = ROUND(p_quantity * p_unit_cost, 2);

    INSERT INTO tbl_purchase_order_items(
      purchase_order_id,
      product_id,
      variation_id,
      quantity,
      unit_cost,
      total_cost,
      notes,
      created_at,
      updated_at
    ) VALUES (
      p_purchase_order_id,
      v_product_id,
      p_variation_id,
      p_quantity,
      p_unit_cost,
      v_total_cost,
      NULLIF(p_notes, ''),
      NOW(),
      NOW()
    );

    SELECT LAST_INSERT_ID() AS purchase_order_item_id;
  END IF;
END$$

CREATE PROCEDURE `sp_po_clear_items`(
  IN p_purchase_order_id BIGINT
)
BEGIN
  DECLARE v_status VARCHAR(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  IF p_purchase_order_id IS NULL OR p_purchase_order_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'purchase_order_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_purchase_orders WHERE id = p_purchase_order_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Purchase order not found';
  END IF;

  SELECT status INTO v_status FROM tbl_purchase_orders WHERE id = p_purchase_order_id LIMIT 1;
  IF (v_status COLLATE utf8mb4_unicode_ci) NOT IN (
    ('DRAFT' COLLATE utf8mb4_unicode_ci),
    ('APPROVED' COLLATE utf8mb4_unicode_ci)
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Can only clear items on DRAFT or APPROVED purchase orders';
  END IF;

  DELETE FROM tbl_purchase_order_items WHERE purchase_order_id = p_purchase_order_id;

  SELECT p_purchase_order_id AS purchase_order_id;
END$$

CREATE PROCEDURE `sp_po_recompute_totals`(
  IN p_purchase_order_id BIGINT
)
BEGIN
  DECLARE v_subtotal DECIMAL(12,2);
  DECLARE v_tax DECIMAL(12,2);
  DECLARE v_total DECIMAL(12,2);

  IF p_purchase_order_id IS NULL OR p_purchase_order_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'purchase_order_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_purchase_orders WHERE id = p_purchase_order_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Purchase order not found';
  END IF;

  SELECT IFNULL(SUM(total_cost), 0.00) INTO v_subtotal
  FROM tbl_purchase_order_items
  WHERE purchase_order_id = p_purchase_order_id;

  SET v_tax = 0.00;
  SET v_total = v_subtotal + v_tax;

  UPDATE tbl_purchase_orders
  SET subtotal = v_subtotal,
      tax_amount = v_tax,
      total_amount = v_total,
      updated_at = NOW()
  WHERE id = p_purchase_order_id;

  SELECT p_purchase_order_id AS purchase_order_id, v_subtotal AS subtotal, v_tax AS tax_amount, v_total AS total_amount;
END$$

CREATE PROCEDURE `sp_po_update_header`(
  IN p_purchase_order_id BIGINT,
  IN p_expected_date DATETIME,
  IN p_notes TEXT,
  IN p_terms TEXT
)
BEGIN
  DECLARE v_status VARCHAR(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  IF p_purchase_order_id IS NULL OR p_purchase_order_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'purchase_order_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_purchase_orders WHERE id = p_purchase_order_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Purchase order not found';
  END IF;

  SELECT status INTO v_status FROM tbl_purchase_orders WHERE id = p_purchase_order_id LIMIT 1;
  IF (v_status COLLATE utf8mb4_unicode_ci) <> ('DRAFT' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Can only update header on DRAFT purchase orders';
  END IF;

  UPDATE tbl_purchase_orders
  SET expected_date = p_expected_date,
      notes = NULLIF(p_notes, ''),
      terms = NULLIF(p_terms, ''),
      updated_at = NOW()
  WHERE id = p_purchase_order_id;

  SELECT p_purchase_order_id AS purchase_order_id;
END$$

CREATE PROCEDURE `sp_po_set_status`(
  IN p_purchase_order_id BIGINT,
  IN p_status VARCHAR(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
)
BEGIN
  IF p_purchase_order_id IS NULL OR p_purchase_order_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'purchase_order_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_purchase_orders WHERE id = p_purchase_order_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Purchase order not found';
  END IF;

  IF p_status IS NULL OR (p_status COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'status is required';
  END IF;

  IF (p_status COLLATE utf8mb4_unicode_ci) NOT IN (
    ('DRAFT' COLLATE utf8mb4_unicode_ci),
    ('PENDING' COLLATE utf8mb4_unicode_ci),
    ('APPROVED' COLLATE utf8mb4_unicode_ci),
    ('PARTIALLY_RECEIVED' COLLATE utf8mb4_unicode_ci),
    ('RECEIVED' COLLATE utf8mb4_unicode_ci),
    ('CANCELLED' COLLATE utf8mb4_unicode_ci)
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid status';
  END IF;

  -- Block cancellation if there is any POSTED supplier invoice linked to this PO
  IF (p_status COLLATE utf8mb4_unicode_ci) = ('CANCELLED' COLLATE utf8mb4_unicode_ci) THEN
    IF EXISTS (
      SELECT 1
      FROM tbl_supplier_invoice_purchase_orders sipo
      INNER JOIN tbl_supplier_invoices si ON si.id = sipo.supplier_invoice_id
      WHERE sipo.purchase_order_id = p_purchase_order_id
        AND si.status = 'POSTED'
      LIMIT 1
    ) THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cannot cancel purchase order: a POSTED supplier invoice exists for this PO';
    END IF;
  END IF;

  UPDATE tbl_purchase_orders
  SET status = p_status, updated_at = NOW()
  WHERE id = p_purchase_order_id;

  SELECT p_purchase_order_id AS purchase_order_id;
END$$

DROP TRIGGER IF EXISTS `trg_po_block_cancel_if_posted_invoice`$$
CREATE TRIGGER `trg_po_block_cancel_if_posted_invoice`
BEFORE UPDATE ON `tbl_purchase_orders`
FOR EACH ROW
BEGIN
  IF (NEW.status COLLATE utf8mb4_unicode_ci) = ('CANCELLED' COLLATE utf8mb4_unicode_ci)
     AND (OLD.status COLLATE utf8mb4_unicode_ci) <> ('CANCELLED' COLLATE utf8mb4_unicode_ci) THEN
    IF EXISTS (
      SELECT 1
      FROM tbl_supplier_invoice_purchase_orders sipo
      INNER JOIN tbl_supplier_invoices si ON si.id = sipo.supplier_invoice_id
      WHERE sipo.purchase_order_id = NEW.id
        AND si.status = 'POSTED'
      LIMIT 1
    ) THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cannot cancel purchase order: a POSTED supplier invoice exists for this PO';
    END IF;
  END IF;
END$$

CREATE PROCEDURE `sp_po_delete`(
  IN p_purchase_order_id BIGINT
)
BEGIN
  DECLARE v_status VARCHAR(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  IF p_purchase_order_id IS NULL OR p_purchase_order_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'purchase_order_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_purchase_orders WHERE id = p_purchase_order_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Purchase order not found';
  END IF;

  SELECT status INTO v_status FROM tbl_purchase_orders WHERE id = p_purchase_order_id LIMIT 1;
  IF (v_status COLLATE utf8mb4_unicode_ci) <> ('DRAFT' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Can only delete DRAFT purchase orders';
  END IF;

  DELETE FROM tbl_purchase_orders WHERE id = p_purchase_order_id;

  SELECT p_purchase_order_id AS purchase_order_id;
END$$

CREATE PROCEDURE `sp_po_get`(
  IN p_purchase_order_id BIGINT
)
BEGIN
  IF p_purchase_order_id IS NULL OR p_purchase_order_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'purchase_order_id is required';
  END IF;

  -- Header result set
  SELECT
    po.id,
    po.po_number,
    po.supplier_id,
    s.name AS supplier_name,
    s.email AS supplier_email,
    s.phone AS supplier_phone,
    s.address AS supplier_address,
    po.order_date,
    po.expected_date,
    po.status,
    po.subtotal,
    po.tax_amount,
    po.total_amount,
    po.notes,
    po.terms,
    po.created_by_user_id,
    po.approved_by_user_id,
    po.approved_at,
    po.created_at,
    po.updated_at
  FROM tbl_purchase_orders po
  INNER JOIN tbl_suppliers s ON s.id = po.supplier_id
  WHERE po.id = p_purchase_order_id
  LIMIT 1;

  -- Items result set
  SELECT
    poi.id,
    poi.purchase_order_id,
    poi.product_id,
    poi.variation_id,
    poi.quantity,
    poi.unit_cost,
    poi.total_cost,
    poi.notes,
    p.name AS product_name,
    p.sku AS product_sku,
    pv.sku AS variation_sku,
    pv.size AS variation_size,
    pv.color AS variation_color,
    pv.material AS variation_material
  FROM tbl_purchase_order_items poi
  LEFT JOIN tbl_products p ON p.id = poi.product_id
  LEFT JOIN tbl_product_variations pv ON pv.id = poi.variation_id
  WHERE poi.purchase_order_id = p_purchase_order_id
  ORDER BY poi.id ASC;
END$$

CREATE PROCEDURE `sp_po_list`(
  IN p_page INT,
  IN p_limit INT,
  IN p_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_supplier_id INT,
  IN p_status VARCHAR(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
)
BEGIN
  DECLARE v_page INT;
  DECLARE v_limit INT;
  DECLARE v_offset INT;
  DECLARE v_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  SET v_page = IFNULL(p_page, 1);
  SET v_limit = IFNULL(p_limit, 20);
  IF v_page < 1 THEN SET v_page = 1; END IF;
  IF v_limit < 1 THEN SET v_limit = 20; END IF;
  IF v_limit > 200 THEN SET v_limit = 200; END IF;

  SET v_offset = (v_page - 1) * v_limit;
  SET v_search = NULLIF(p_search, '');

  -- Data result set
  SELECT
    po.id,
    po.po_number,
    po.supplier_id,
    s.name AS supplier_name,
    po.order_date,
    po.expected_date,
    po.status,
    po.total_amount,
    po.created_at
  FROM tbl_purchase_orders po
  INNER JOIN tbl_suppliers s ON s.id = po.supplier_id
  WHERE
    (p_supplier_id IS NULL OR po.supplier_id = p_supplier_id)
    AND (p_status IS NULL OR p_status = '' OR po.status = p_status)
    AND (
      v_search IS NULL
      OR po.po_number LIKE CONCAT('%', v_search, '%')
      OR s.name LIKE CONCAT('%', v_search, '%')
    )
  ORDER BY po.created_at DESC
  LIMIT v_limit OFFSET v_offset;

  -- Total count result set
  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS page_limit,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_purchase_orders po
  INNER JOIN tbl_suppliers s ON s.id = po.supplier_id
  WHERE
    (p_supplier_id IS NULL OR po.supplier_id = p_supplier_id)
    AND (p_status IS NULL OR p_status = '' OR po.status = p_status)
    AND (
      v_search IS NULL
      OR po.po_number LIKE CONCAT('%', v_search, '%')
      OR s.name LIKE CONCAT('%', v_search, '%')
    );
END$$

CREATE PROCEDURE `sp_po_supplier_items_list_by_supplier`(
  IN p_supplier_id INT
)
BEGIN
  IF p_supplier_id IS NULL OR p_supplier_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  SELECT
    'product' AS type,
    p.id AS id,
    p.id AS product_id,
    p.name AS product_name,
    p.sku AS product_sku,
    NULL AS variation_id,
    NULL AS variation_sku,
    NULL AS size,
    NULL AS color,
    NULL AS material,
    COALESCE(sp.default_cost, p.base_cost) AS cost,
    sp.supplier_sku
  FROM tbl_supplier_products sp
  INNER JOIN tbl_products p ON p.id = sp.product_id
  WHERE sp.supplier_id = p_supplier_id AND p.is_active = 1

  UNION ALL

  SELECT
    'variation' AS type,
    pv.id AS id,
    p.id AS product_id,
    p.name AS product_name,
    p.sku AS product_sku,
    pv.id AS variation_id,
    pv.sku AS variation_sku,
    pv.size,
    pv.color,
    pv.material,
    pv.cost_price AS cost,
    sp.supplier_sku
  FROM tbl_supplier_products sp
  INNER JOIN tbl_products p ON p.id = sp.product_id
  INNER JOIN tbl_product_variations pv ON pv.product_id = p.id
  WHERE sp.supplier_id = p_supplier_id AND p.is_active = 1

  ORDER BY product_name, size, color, material;
END$$

DELIMITER ;

-- =====================================================
-- Setup Complete!
-- =====================================================

-- Step 5: Supplier Invoice System - Embedded Setup
-- =====================================================
-- This section embeds: sql/supplier-invoices/000_complete_setup.sql

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

-- -----------------------------
-- Tables
-- -----------------------------

CREATE TABLE IF NOT EXISTS `tbl_supplier_invoices` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `supplier_id` INT NOT NULL,
  `invoice_number` VARCHAR(100) NOT NULL,
  `invoice_date` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `due_date` DATETIME NULL,

  `status` ENUM('DRAFT','POSTED','VOID') NOT NULL DEFAULT 'DRAFT',

  `currency_code` CHAR(3) NOT NULL DEFAULT 'USD',
  `exchange_rate_to_base` DECIMAL(18,6) NOT NULL DEFAULT 1.000000,

  `subtotal_net` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `tax_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `charges_net` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `charges_tax` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `total_gross` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  -- Payment tracking (base currency)
  `paid_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `credit_applied` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `balance_due` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `payment_status` ENUM('UNPAID','PARTIAL','PAID','OVERPAID') NOT NULL DEFAULT 'UNPAID',

  `notes` TEXT NULL,

  `created_by_user_id` INT NULL,
  `posted_by_user_id` INT NULL,
  `posted_at` DATETIME NULL,

  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_supplier_invoice_number` (`supplier_id`, `invoice_number`),

  KEY `idx_si_supplier` (`supplier_id`),
  KEY `idx_si_invoice_date` (`invoice_date`),
  KEY `idx_si_status` (`status`),
  KEY `idx_si_invoice_number` (`invoice_number`),

  CONSTRAINT `fk_si_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `tbl_suppliers`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT `fk_si_created_by_user` FOREIGN KEY (`created_by_user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION,
  CONSTRAINT `fk_si_posted_by_user` FOREIGN KEY (`posted_by_user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add payment-tracking columns on existing databases.
DROP PROCEDURE IF EXISTS `sp_si_try_add_payment_columns`;

DELIMITER $$
CREATE PROCEDURE `sp_si_try_add_payment_columns`()
BEGIN
  DECLARE v_exists INT DEFAULT 0;

  SELECT COUNT(*) INTO v_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'tbl_supplier_invoices' AND COLUMN_NAME = 'paid_amount';
  IF v_exists = 0 THEN
    SET @sql := 'ALTER TABLE tbl_supplier_invoices ADD COLUMN paid_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00';
    PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
  END IF;

  SELECT COUNT(*) INTO v_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'tbl_supplier_invoices' AND COLUMN_NAME = 'credit_applied';
  IF v_exists = 0 THEN
    SET @sql := 'ALTER TABLE tbl_supplier_invoices ADD COLUMN credit_applied DECIMAL(12,2) NOT NULL DEFAULT 0.00';
    PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
  END IF;

  SELECT COUNT(*) INTO v_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'tbl_supplier_invoices' AND COLUMN_NAME = 'balance_due';
  IF v_exists = 0 THEN
    SET @sql := 'ALTER TABLE tbl_supplier_invoices ADD COLUMN balance_due DECIMAL(12,2) NOT NULL DEFAULT 0.00';
    PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
  END IF;

  SELECT COUNT(*) INTO v_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'tbl_supplier_invoices' AND COLUMN_NAME = 'payment_status';
  IF v_exists = 0 THEN
    SET @sql := "ALTER TABLE tbl_supplier_invoices ADD COLUMN payment_status ENUM('UNPAID','PARTIAL','PAID','OVERPAID') NOT NULL DEFAULT 'UNPAID'";
    PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
  END IF;
END$$
DELIMITER ;

CALL sp_si_try_add_payment_columns();
DROP PROCEDURE IF EXISTS `sp_si_try_add_payment_columns`;

-- Supplier A/P balance (positive = we owe supplier, negative = supplier credit)
DROP PROCEDURE IF EXISTS `sp_suppliers_try_add_ap_balance`;

DELIMITER $$
CREATE PROCEDURE `sp_suppliers_try_add_ap_balance`()
sp: BEGIN
  DECLARE v_table_exists INT DEFAULT 0;
  DECLARE v_exists INT DEFAULT 0;

  SELECT COUNT(*) INTO v_table_exists
  FROM information_schema.TABLES
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'tbl_suppliers';

  IF v_table_exists = 0 THEN
    LEAVE sp;
  END IF;

  SELECT COUNT(*) INTO v_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'tbl_suppliers' AND COLUMN_NAME = 'ap_balance';

  IF v_exists = 0 THEN
    SET @sql := 'ALTER TABLE tbl_suppliers ADD COLUMN ap_balance DECIMAL(12,2) NOT NULL DEFAULT 0.00';
    PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
  END IF;
END$$
DELIMITER ;

CALL sp_suppliers_try_add_ap_balance();
DROP PROCEDURE IF EXISTS `sp_suppliers_try_add_ap_balance`;

CREATE TABLE IF NOT EXISTS `tbl_supplier_invoice_items` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `supplier_invoice_id` BIGINT NOT NULL,

  `product_id` INT NULL,
  `variation_id` INT NULL,
  `description` VARCHAR(191) NULL,

  `quantity` INT NOT NULL,
  `unit_price_net` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `vat_rate` DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  `vat_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `line_total_net` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `line_total_gross` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),

  KEY `idx_sii_invoice` (`supplier_invoice_id`),
  KEY `idx_sii_product` (`product_id`),
  KEY `idx_sii_variation` (`variation_id`),

  CONSTRAINT `fk_sii_invoice` FOREIGN KEY (`supplier_invoice_id`) REFERENCES `tbl_supplier_invoices`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `fk_sii_product` FOREIGN KEY (`product_id`) REFERENCES `tbl_products`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT `fk_sii_variation` FOREIGN KEY (`variation_id`) REFERENCES `tbl_product_variations`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tbl_supplier_invoice_charges` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `supplier_invoice_id` BIGINT NOT NULL,

  `name` VARCHAR(191) NOT NULL,
  `amount_net` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `vat_rate` DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  `vat_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `allocation_method` ENUM('BY_VALUE','BY_QTY') NOT NULL DEFAULT 'BY_VALUE',

  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),

  KEY `idx_sic_invoice` (`supplier_invoice_id`),

  CONSTRAINT `fk_sic_invoice` FOREIGN KEY (`supplier_invoice_id`) REFERENCES `tbl_supplier_invoices`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tbl_supplier_invoice_purchase_orders` (
  `supplier_invoice_id` BIGINT NOT NULL,
  `purchase_order_id` BIGINT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (`supplier_invoice_id`, `purchase_order_id`),

  KEY `idx_sipo_po` (`purchase_order_id`),

  CONSTRAINT `fk_sipo_invoice` FOREIGN KEY (`supplier_invoice_id`) REFERENCES `tbl_supplier_invoices`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `fk_sipo_po` FOREIGN KEY (`purchase_order_id`) REFERENCES `tbl_purchase_orders`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tbl_supplier_invoice_grns` (
  `supplier_invoice_id` BIGINT NOT NULL,
  `grn_id` BIGINT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (`supplier_invoice_id`, `grn_id`),

  -- Enforce: one GRN per supplier invoice, and a GRN can only belong to one supplier invoice.
  UNIQUE KEY `uq_sig_invoice` (`supplier_invoice_id`),
  UNIQUE KEY `uq_sig_grn` (`grn_id`),

  KEY `idx_sig_grn` (`grn_id`),

  CONSTRAINT `fk_sig_invoice` FOREIGN KEY (`supplier_invoice_id`) REFERENCES `tbl_supplier_invoices`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION
  -- fk_sig_grn is added conditionally below (only if tbl_grns exists)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Supplier Payments + Credits
CREATE TABLE IF NOT EXISTS `tbl_supplier_payments` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `supplier_id` INT NOT NULL,
  `supplier_invoice_id` BIGINT NULL,

  `payment_date` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `method` ENUM('CASH','BANK','CHEQUE','CARD','OTHER') NOT NULL DEFAULT 'OTHER',
  `reference` VARCHAR(191) NULL,
  `notes` TEXT NULL,

  `created_by_user_id` INT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),

  KEY `idx_sp_supplier` (`supplier_id`),
  KEY `idx_sp_invoice` (`supplier_invoice_id`),
  KEY `idx_sp_payment_date` (`payment_date`),

  CONSTRAINT `fk_sp_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `tbl_suppliers`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT `fk_sp_invoice` FOREIGN KEY (`supplier_invoice_id`) REFERENCES `tbl_supplier_invoices`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION,
  CONSTRAINT `fk_sp_created_by_user` FOREIGN KEY (`created_by_user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tbl_supplier_credits` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `supplier_id` INT NOT NULL,
  `source_type` ENUM('supplier_return','manual','prepayment') NOT NULL,
  `source_id` BIGINT NULL,

  `credit_date` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `amount_remaining` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `notes` TEXT NULL,
  `created_by_user_id` INT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),

  UNIQUE KEY `uq_sc_source` (`source_type`, `source_id`),
  KEY `idx_sc_supplier` (`supplier_id`),
  KEY `idx_sc_credit_date` (`credit_date`),
  KEY `idx_sc_remaining` (`amount_remaining`),

  CONSTRAINT `fk_sc_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `tbl_suppliers`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT `fk_sc_created_by_user` FOREIGN KEY (`created_by_user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tbl_supplier_credit_applications` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `supplier_credit_id` BIGINT NOT NULL,
  `supplier_invoice_id` BIGINT NOT NULL,
  `amount_applied` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `applied_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),

  KEY `idx_sca_credit` (`supplier_credit_id`),
  KEY `idx_sca_invoice` (`supplier_invoice_id`),

  CONSTRAINT `fk_sca_credit` FOREIGN KEY (`supplier_credit_id`) REFERENCES `tbl_supplier_credits`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `fk_sca_invoice` FOREIGN KEY (`supplier_invoice_id`) REFERENCES `tbl_supplier_invoices`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP PROCEDURE IF EXISTS `sp_si_try_add_fk_grn`;

DELIMITER $$
CREATE PROCEDURE `sp_si_try_add_fk_grn`()
BEGIN
  DECLARE v_table_exists INT DEFAULT 0;
  DECLARE v_fk_exists INT DEFAULT 0;

  SELECT COUNT(*) INTO v_table_exists
  FROM information_schema.TABLES
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'tbl_grns';

  SELECT COUNT(*) INTO v_fk_exists
  FROM information_schema.TABLE_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE()
    AND TABLE_NAME = 'tbl_supplier_invoice_grns'
    AND CONSTRAINT_NAME = 'fk_sig_grn';

  IF v_table_exists > 0 AND v_fk_exists = 0 THEN
    SET @sql := 'ALTER TABLE tbl_supplier_invoice_grns ADD CONSTRAINT fk_sig_grn FOREIGN KEY (grn_id) REFERENCES tbl_grns(id) ON DELETE CASCADE ON UPDATE NO ACTION';
    PREPARE stmt FROM @sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END$$
DELIMITER ;

CALL sp_si_try_add_fk_grn();
DROP PROCEDURE IF EXISTS `sp_si_try_add_fk_grn`;

-- Ensure unique keys exist even on pre-existing databases.
DROP PROCEDURE IF EXISTS `sp_si_try_add_unique_sig_keys`;

DELIMITER $$
CREATE PROCEDURE `sp_si_try_add_unique_sig_keys`()
BEGIN
  DECLARE v_exists INT DEFAULT 0;

  SELECT COUNT(*) INTO v_exists
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'tbl_supplier_invoice_grns'
    AND INDEX_NAME = 'uq_sig_invoice';

  IF v_exists = 0 THEN
    SET @sql := 'ALTER TABLE tbl_supplier_invoice_grns ADD UNIQUE KEY uq_sig_invoice (supplier_invoice_id)';
    PREPARE stmt FROM @sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;

  SELECT COUNT(*) INTO v_exists
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'tbl_supplier_invoice_grns'
    AND INDEX_NAME = 'uq_sig_grn';

  IF v_exists = 0 THEN
    SET @sql := 'ALTER TABLE tbl_supplier_invoice_grns ADD UNIQUE KEY uq_sig_grn (grn_id)';
    PREPARE stmt FROM @sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END$$
DELIMITER ;

CALL sp_si_try_add_unique_sig_keys();
DROP PROCEDURE IF EXISTS `sp_si_try_add_unique_sig_keys`;

-- DB-level conversion guards.
-- 1) Prevent linking a PO to any invoice if there is already a POSTED invoice linked to that PO.
DROP TRIGGER IF EXISTS `trg_sipo_block_po_if_posted_invoice_exists`;
DELIMITER $$
CREATE TRIGGER `trg_sipo_block_po_if_posted_invoice_exists`
BEFORE INSERT ON `tbl_supplier_invoice_purchase_orders`
FOR EACH ROW
BEGIN
  IF EXISTS (
    SELECT 1
    FROM tbl_supplier_invoice_purchase_orders sipo
    INNER JOIN tbl_supplier_invoices si ON si.id = sipo.supplier_invoice_id
    WHERE sipo.purchase_order_id = NEW.purchase_order_id
      AND si.status = 'POSTED'
    LIMIT 1
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Purchase order already has a POSTED supplier invoice';
  END IF;
END$$
DELIMITER ;

-- 2) Prevent linking more than one GRN to a supplier invoice.
DROP TRIGGER IF EXISTS `trg_sig_one_grn_per_invoice`;
DELIMITER $$
CREATE TRIGGER `trg_sig_one_grn_per_invoice`
BEFORE INSERT ON `tbl_supplier_invoice_grns`
FOR EACH ROW
BEGIN
  IF EXISTS (
    SELECT 1
    FROM tbl_supplier_invoice_grns sig
    WHERE sig.supplier_invoice_id = NEW.supplier_invoice_id
    LIMIT 1
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier invoice already has a GRN';
  END IF;
END$$
DELIMITER ;

-- -----------------------------
-- Stored procedures
-- -----------------------------

DROP PROCEDURE IF EXISTS `sp_si_create`;
DROP PROCEDURE IF EXISTS `sp_si_add_item`;
DROP PROCEDURE IF EXISTS `sp_si_add_charge`;
DROP PROCEDURE IF EXISTS `sp_si_link_po`;
DROP PROCEDURE IF EXISTS `sp_si_recompute_totals`;
DROP PROCEDURE IF EXISTS `sp_si_refresh_balance`;
DROP PROCEDURE IF EXISTS `sp_si_apply_available_credits`;
DROP PROCEDURE IF EXISTS `sp_supplier_credit_create_manual`;
DROP PROCEDURE IF EXISTS `sp_supplier_payment_create`;
DROP PROCEDURE IF EXISTS `sp_si_get`;
DROP PROCEDURE IF EXISTS `sp_si_list`;
DROP PROCEDURE IF EXISTS `sp_si_post`;
DROP PROCEDURE IF EXISTS `sp_si_void`;
DROP PROCEDURE IF EXISTS `sp_si_delete`;

DELIMITER $$

CREATE PROCEDURE `sp_si_create`(
  IN p_supplier_id INT,
  IN p_invoice_number VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_invoice_date DATETIME,
  IN p_due_date DATETIME,
  IN p_currency_code CHAR(3),
  IN p_exchange_rate_to_base DECIMAL(18,6),
  IN p_notes TEXT,
  IN p_created_by_user_id INT
)
BEGIN
  DECLARE v_new_id BIGINT;

  IF p_supplier_id IS NULL OR p_supplier_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  IF p_invoice_number IS NULL OR LENGTH(TRIM(p_invoice_number)) = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'invoice_number is required';
  END IF;

  IF p_currency_code IS NULL OR LENGTH(TRIM(p_currency_code)) <> 3 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'currency_code must be 3 letters';
  END IF;

  IF p_exchange_rate_to_base IS NULL OR p_exchange_rate_to_base <= 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'exchange_rate_to_base must be > 0';
  END IF;

  IF p_created_by_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_user_accounts WHERE id = p_created_by_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Created-by user not found';
  END IF;

  INSERT INTO tbl_supplier_invoices(
    supplier_id,
    invoice_number,
    invoice_date,
    due_date,
    status,
    currency_code,
    exchange_rate_to_base,
    subtotal_net,
    tax_amount,
    charges_net,
    charges_tax,
    total_gross,
    notes,
    created_by_user_id,
    created_at,
    updated_at
  ) VALUES (
    p_supplier_id,
    TRIM(p_invoice_number),
    IFNULL(p_invoice_date, NOW()),
    p_due_date,
    'DRAFT',
    UPPER(TRIM(p_currency_code)),
    p_exchange_rate_to_base,
    0.00,
    0.00,
    0.00,
    0.00,
    0.00,
    NULLIF(p_notes, ''),
    p_created_by_user_id,
    NOW(),
    NOW()
  );

  SET v_new_id = LAST_INSERT_ID();

  SELECT v_new_id AS supplier_invoice_id;
END$$

CREATE PROCEDURE `sp_si_add_item`(
  IN p_supplier_invoice_id BIGINT,
  IN p_product_id INT,
  IN p_variation_id INT,
  IN p_description VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_quantity INT,
  IN p_unit_price_net DECIMAL(12,2),
  IN p_vat_rate DECIMAL(6,2)
)
BEGIN
  DECLARE v_status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_net DECIMAL(12,2);
  DECLARE v_vat DECIMAL(12,2);
  DECLARE v_gross DECIMAL(12,2);
  DECLARE v_existing_id BIGINT;
  DECLARE v_existing_qty INT;
  DECLARE v_new_qty INT;

  IF p_supplier_invoice_id IS NULL OR p_supplier_invoice_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_invoice_id is required';
  END IF;

  SELECT status INTO v_status
  FROM tbl_supplier_invoices
  WHERE id = p_supplier_invoice_id
  LIMIT 1;

  IF v_status IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier invoice not found';
  END IF;

  IF v_status <> 'DRAFT' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only DRAFT supplier invoices can be linked to purchase orders';
  END IF;

  IF p_quantity IS NULL OR p_quantity < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity must be >= 1';
  END IF;

  IF p_unit_price_net IS NULL OR p_unit_price_net < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'unit_price_net must be >= 0';
  END IF;

  IF p_vat_rate IS NULL OR p_vat_rate < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'vat_rate must be >= 0';
  END IF;

  SET v_net = ROUND(p_quantity * p_unit_price_net, 2);
  SET v_vat = ROUND(v_net * (p_vat_rate / 100), 2);
  SET v_gross = ROUND(v_net + v_vat, 2);

  SELECT id, quantity INTO v_existing_id, v_existing_qty
  FROM tbl_supplier_invoice_items
  WHERE supplier_invoice_id = p_supplier_invoice_id
    AND ((p_product_id IS NULL AND product_id IS NULL) OR product_id = p_product_id)
    AND ((p_variation_id IS NULL AND variation_id IS NULL) OR variation_id = p_variation_id)
    AND ((p_description IS NULL AND description IS NULL) OR description = p_description)
  LIMIT 1;

  IF v_existing_id IS NOT NULL THEN
    SET v_new_qty = v_existing_qty + p_quantity;
    SET v_net = ROUND(v_new_qty * p_unit_price_net, 2);
    SET v_vat = ROUND(v_net * (p_vat_rate / 100), 2);
    SET v_gross = ROUND(v_net + v_vat, 2);

    UPDATE tbl_supplier_invoice_items
    SET
      quantity = v_new_qty,
      unit_price_net = p_unit_price_net,
      vat_rate = p_vat_rate,
      vat_amount = v_vat,
      line_total_net = v_net,
      line_total_gross = v_gross,
      updated_at = NOW()
    WHERE id = v_existing_id;
  ELSE
    INSERT INTO tbl_supplier_invoice_items(
      supplier_invoice_id,
      product_id,
      variation_id,
      description,
      quantity,
      unit_price_net,
      vat_rate,
      vat_amount,
      line_total_net,
      line_total_gross,
      created_at,
      updated_at
    ) VALUES (
      p_supplier_invoice_id,
      p_product_id,
      p_variation_id,
      NULLIF(p_description, ''),
      p_quantity,
      p_unit_price_net,
      p_vat_rate,
      v_vat,
      v_net,
      v_gross,
      NOW(),
      NOW()
    );
  END IF;

  CALL sp_si_recompute_totals(p_supplier_invoice_id);

  SELECT p_supplier_invoice_id AS supplier_invoice_id;
END$$

CREATE PROCEDURE `sp_si_add_charge`(
  IN p_supplier_invoice_id BIGINT,
  IN p_name VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_amount_net DECIMAL(12,2),
  IN p_vat_rate DECIMAL(6,2),
  IN p_allocation_method VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
)
BEGIN
  DECLARE v_status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_vat DECIMAL(12,2);

  IF p_supplier_invoice_id IS NULL OR p_supplier_invoice_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_invoice_id is required';
  END IF;

  SELECT status INTO v_status
  FROM tbl_supplier_invoices
  WHERE id = p_supplier_invoice_id
  LIMIT 1;

  IF v_status IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier invoice not found';
  END IF;

  IF v_status <> 'DRAFT' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only DRAFT supplier invoices can be edited';
  END IF;

  IF p_name IS NULL OR LENGTH(TRIM(p_name)) = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'charge name is required';
  END IF;

  IF p_amount_net IS NULL OR p_amount_net < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'amount_net must be >= 0';
  END IF;

  IF p_vat_rate IS NULL OR p_vat_rate < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'vat_rate must be >= 0';
  END IF;

  SET v_vat = ROUND(p_amount_net * (p_vat_rate / 100), 2);

  INSERT INTO tbl_supplier_invoice_charges(
    supplier_invoice_id,
    name,
    amount_net,
    vat_rate,
    vat_amount,
    allocation_method,
    created_at,
    updated_at
  ) VALUES (
    p_supplier_invoice_id,
    TRIM(p_name),
    p_amount_net,
    p_vat_rate,
    v_vat,
    IF(UPPER(TRIM(p_allocation_method)) = 'BY_QTY', 'BY_QTY', 'BY_VALUE'),
    NOW(),
    NOW()
  );

  CALL sp_si_recompute_totals(p_supplier_invoice_id);

  SELECT p_supplier_invoice_id AS supplier_invoice_id;
END$$

CREATE PROCEDURE `sp_si_link_po`(
  IN p_supplier_invoice_id BIGINT,
  IN p_purchase_order_id BIGINT
)
BEGIN
  DECLARE v_status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  IF p_supplier_invoice_id IS NULL OR p_supplier_invoice_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_invoice_id is required';
  END IF;

  IF p_purchase_order_id IS NULL OR p_purchase_order_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'purchase_order_id is required';
  END IF;

  SELECT status INTO v_status
  FROM tbl_supplier_invoices
  WHERE id = p_supplier_invoice_id
  LIMIT 1;

  IF v_status IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier invoice not found';
  END IF;

  IF v_status <> 'DRAFT' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only DRAFT supplier invoices can be edited';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_purchase_orders WHERE id = p_purchase_order_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Purchase order not found';
  END IF;

  -- Guard: Once a PO has a POSTED supplier invoice, it must not be converted again.
  IF EXISTS (
    SELECT 1
    FROM tbl_supplier_invoice_purchase_orders sipo
    INNER JOIN tbl_supplier_invoices si ON si.id = sipo.supplier_invoice_id
    WHERE sipo.purchase_order_id = p_purchase_order_id
      AND si.status = 'POSTED'
    LIMIT 1
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Purchase order already has a POSTED supplier invoice';
  END IF;

  INSERT IGNORE INTO tbl_supplier_invoice_purchase_orders(supplier_invoice_id, purchase_order_id, created_at)
  VALUES (p_supplier_invoice_id, p_purchase_order_id, NOW());

  SELECT p_supplier_invoice_id AS supplier_invoice_id;
END$$

CREATE PROCEDURE `sp_si_recompute_totals`(
  IN p_supplier_invoice_id BIGINT
)
BEGIN
  DECLARE v_subtotal_net DECIMAL(12,2);
  DECLARE v_items_vat DECIMAL(12,2);
  DECLARE v_charges_net DECIMAL(12,2);
  DECLARE v_charges_vat DECIMAL(12,2);
  DECLARE v_tax DECIMAL(12,2);
  DECLARE v_total_gross DECIMAL(12,2);

  SELECT
    IFNULL(SUM(line_total_net), 0.00),
    IFNULL(SUM(vat_amount), 0.00)
  INTO v_subtotal_net, v_items_vat
  FROM tbl_supplier_invoice_items
  WHERE supplier_invoice_id = p_supplier_invoice_id;

  SELECT
    IFNULL(SUM(amount_net), 0.00),
    IFNULL(SUM(vat_amount), 0.00)
  INTO v_charges_net, v_charges_vat
  FROM tbl_supplier_invoice_charges
  WHERE supplier_invoice_id = p_supplier_invoice_id;

  SET v_tax = ROUND(v_items_vat + v_charges_vat, 2);
  SET v_total_gross = ROUND(v_subtotal_net + v_charges_net + v_tax, 2);

  UPDATE tbl_supplier_invoices
  SET
    subtotal_net = ROUND(v_subtotal_net, 2),
    charges_net = ROUND(v_charges_net, 2),
    charges_tax = ROUND(v_charges_vat, 2),
    tax_amount = v_tax,
    total_gross = v_total_gross,
    updated_at = NOW()
  WHERE id = p_supplier_invoice_id;
END$$

CREATE PROCEDURE `sp_si_refresh_balance`(
  IN p_supplier_invoice_id BIGINT
)
BEGIN
  DECLARE v_total DECIMAL(12,2);
  DECLARE v_paid DECIMAL(12,2);
  DECLARE v_credit DECIMAL(12,2);
  DECLARE v_balance DECIMAL(12,2);

  SELECT
    COALESCE(total_gross, 0.00),
    COALESCE(paid_amount, 0.00),
    COALESCE(credit_applied, 0.00)
  INTO v_total, v_paid, v_credit
  FROM tbl_supplier_invoices
  WHERE id = p_supplier_invoice_id
  LIMIT 1;

  SET v_balance = ROUND(v_total - v_paid - v_credit, 2);

  UPDATE tbl_supplier_invoices
  SET
    balance_due = v_balance,
    payment_status = CASE
      WHEN v_balance < 0 THEN 'OVERPAID'
      WHEN v_balance = 0 THEN 'PAID'
      WHEN (v_paid + v_credit) > 0 THEN 'PARTIAL'
      ELSE 'UNPAID'
    END,
    updated_at = NOW()
  WHERE id = p_supplier_invoice_id;
END$$

CREATE PROCEDURE `sp_si_apply_available_credits`(
  IN p_supplier_invoice_id BIGINT
)
proc: BEGIN
  DECLARE v_status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_supplier_id INT;
  DECLARE v_balance DECIMAL(12,2);

  DECLARE v_credit_id BIGINT;
  DECLARE v_remaining DECIMAL(12,2);
  DECLARE v_apply DECIMAL(12,2);
  DECLARE done INT DEFAULT 0;

  DECLARE cur CURSOR FOR
    SELECT id, amount_remaining
    FROM tbl_supplier_credits
    WHERE supplier_id = v_supplier_id
      AND amount_remaining > 0
    ORDER BY credit_date ASC, id ASC;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = 1;

  IF p_supplier_invoice_id IS NULL OR p_supplier_invoice_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_invoice_id is required';
  END IF;

  SELECT status, supplier_id, balance_due INTO v_status, v_supplier_id, v_balance
  FROM tbl_supplier_invoices
  WHERE id = p_supplier_invoice_id
  LIMIT 1;

  IF v_status IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier invoice not found';
  END IF;

  IF v_status <> 'POSTED' THEN
    LEAVE proc;
  END IF;

  IF v_balance IS NULL OR v_balance <= 0 THEN
    LEAVE proc;
  END IF;

  OPEN cur;
  read_loop: LOOP
    FETCH cur INTO v_credit_id, v_remaining;
    IF done = 1 THEN
      LEAVE read_loop;
    END IF;

    IF v_balance <= 0 THEN
      LEAVE read_loop;
    END IF;

    SET v_apply = LEAST(v_remaining, v_balance);
    IF v_apply <= 0 THEN
      ITERATE read_loop;
    END IF;

    INSERT INTO tbl_supplier_credit_applications(
      supplier_credit_id,
      supplier_invoice_id,
      amount_applied,
      applied_at
    ) VALUES (
      v_credit_id,
      p_supplier_invoice_id,
      v_apply,
      NOW()
    );

    UPDATE tbl_supplier_credits
    SET amount_remaining = ROUND(amount_remaining - v_apply, 2)
    WHERE id = v_credit_id;

    UPDATE tbl_supplier_invoices
    SET credit_applied = ROUND(credit_applied + v_apply, 2)
    WHERE id = p_supplier_invoice_id;

    SET v_balance = ROUND(v_balance - v_apply, 2);
  END LOOP;
  CLOSE cur;

  CALL sp_si_refresh_balance(p_supplier_invoice_id);
END$$

CREATE PROCEDURE `sp_supplier_credit_create_manual`(
  IN p_supplier_id INT,
  IN p_amount DECIMAL(12,2),
  IN p_credit_date DATETIME,
  IN p_notes TEXT,
  IN p_created_by_user_id INT
)
BEGIN
  DECLARE v_new_id BIGINT;

  IF p_supplier_id IS NULL OR p_supplier_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'amount must be > 0';
  END IF;

  IF p_created_by_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_user_accounts WHERE id = p_created_by_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'User not found';
  END IF;

  INSERT INTO tbl_supplier_credits(
    supplier_id,
    source_type,
    source_id,
    credit_date,
    amount,
    amount_remaining,
    notes,
    created_by_user_id,
    created_at
  ) VALUES (
    p_supplier_id,
    'manual',
    NULL,
    IFNULL(p_credit_date, NOW()),
    ROUND(p_amount, 2),
    ROUND(p_amount, 2),
    NULLIF(p_notes, ''),
    p_created_by_user_id,
    NOW()
  );

  SET v_new_id = LAST_INSERT_ID();

  UPDATE tbl_suppliers
  SET ap_balance = ROUND(ap_balance - ROUND(p_amount, 2), 2)
  WHERE id = p_supplier_id;

  SELECT v_new_id AS supplier_credit_id;
END$$

CREATE PROCEDURE `sp_supplier_payment_create`(
  IN p_supplier_id INT,
  IN p_supplier_invoice_id BIGINT,
  IN p_payment_date DATETIME,
  IN p_amount DECIMAL(12,2),
  IN p_method VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reference VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_notes TEXT,
  IN p_created_by_user_id INT
)
proc: BEGIN
  DECLARE v_new_payment_id BIGINT;
  DECLARE v_status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  IF p_supplier_id IS NULL OR p_supplier_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'amount must be > 0';
  END IF;

  IF p_created_by_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_user_accounts WHERE id = p_created_by_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'User not found';
  END IF;

  IF p_supplier_invoice_id IS NOT NULL AND p_supplier_invoice_id > 0 THEN
    SELECT status INTO v_status
    FROM tbl_supplier_invoices
    WHERE id = p_supplier_invoice_id AND supplier_id = p_supplier_id
    LIMIT 1;

    IF v_status IS NULL THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier invoice not found for supplier';
    END IF;

    IF v_status <> 'POSTED' THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Payments can only be recorded for POSTED supplier invoices';
    END IF;
  END IF;

  INSERT INTO tbl_supplier_payments(
    supplier_id,
    supplier_invoice_id,
    payment_date,
    amount,
    method,
    reference,
    notes,
    created_by_user_id,
    created_at
  ) VALUES (
    p_supplier_id,
    NULLIF(p_supplier_invoice_id, 0),
    IFNULL(p_payment_date, NOW()),
    ROUND(p_amount, 2),
    CASE
      WHEN UPPER(IFNULL(p_method, 'OTHER')) IN ('CASH','BANK','CHEQUE','CARD','OTHER') THEN UPPER(IFNULL(p_method, 'OTHER'))
      ELSE 'OTHER'
    END,
    NULLIF(p_reference, ''),
    NULLIF(p_notes, ''),
    p_created_by_user_id,
    NOW()
  );

  SET v_new_payment_id = LAST_INSERT_ID();

  UPDATE tbl_suppliers
  SET ap_balance = ROUND(ap_balance - ROUND(p_amount, 2), 2)
  WHERE id = p_supplier_id;

  IF p_supplier_invoice_id IS NOT NULL AND p_supplier_invoice_id > 0 THEN
    UPDATE tbl_supplier_invoices
    SET paid_amount = ROUND(paid_amount + ROUND(p_amount, 2), 2)
    WHERE id = p_supplier_invoice_id;

    CALL sp_si_refresh_balance(p_supplier_invoice_id);
  ELSE
    INSERT INTO tbl_supplier_credits(
      supplier_id,
      source_type,
      source_id,
      credit_date,
      amount,
      amount_remaining,
      notes,
      created_by_user_id,
      created_at
    ) VALUES (
      p_supplier_id,
      'prepayment',
      v_new_payment_id,
      IFNULL(p_payment_date, NOW()),
      ROUND(p_amount, 2),
      ROUND(p_amount, 2),
      CONCAT('Prepayment from payment #', v_new_payment_id),
      p_created_by_user_id,
      NOW()
    );
  END IF;

  SELECT v_new_payment_id AS supplier_payment_id;
END$$

CREATE PROCEDURE `sp_si_get`(
  IN p_supplier_invoice_id BIGINT
)
BEGIN
  SELECT
    si.id,
    si.supplier_id,
    s.name AS supplier_name,
    si.invoice_number,
    DATE_FORMAT(si.invoice_date, '%Y-%m-%d %H:%i:%s') AS invoice_date,
    DATE_FORMAT(si.due_date, '%Y-%m-%d %H:%i:%s') AS due_date,
    si.status,
    si.currency_code,
    si.exchange_rate_to_base,
    si.subtotal_net,
    si.charges_net,
    si.tax_amount,
    si.total_gross,
    si.paid_amount,
    si.credit_applied,
    si.balance_due,
    si.payment_status,
    si.notes,
    si.created_by_user_id,
    si.posted_by_user_id,
    DATE_FORMAT(si.posted_at, '%Y-%m-%d %H:%i:%s') AS posted_at,
    DATE_FORMAT(si.created_at, '%Y-%m-%d %H:%i:%s') AS created_at,
    DATE_FORMAT(si.updated_at, '%Y-%m-%d %H:%i:%s') AS updated_at
  FROM tbl_supplier_invoices si
  INNER JOIN tbl_suppliers s ON s.id = si.supplier_id
  WHERE si.id = p_supplier_invoice_id;

  SELECT
    sii.id,
    sii.supplier_invoice_id,
    sii.product_id,
    p.name AS product_name,
    sii.variation_id,
    pv.sku AS variation_sku,
    sii.description,
    sii.quantity,
    sii.unit_price_net,
    sii.vat_rate,
    sii.vat_amount,
    sii.line_total_net,
    sii.line_total_gross
  FROM tbl_supplier_invoice_items sii
  LEFT JOIN tbl_products p ON p.id = sii.product_id
  LEFT JOIN tbl_product_variations pv ON pv.id = sii.variation_id
  WHERE sii.supplier_invoice_id = p_supplier_invoice_id
  ORDER BY sii.id;

  SELECT
    sic.id,
    sic.supplier_invoice_id,
    sic.name,
    sic.amount_net,
    sic.vat_rate,
    sic.vat_amount,
    sic.allocation_method
  FROM tbl_supplier_invoice_charges sic
  WHERE sic.supplier_invoice_id = p_supplier_invoice_id
  ORDER BY sic.id;

  SELECT
    sipo.purchase_order_id,
    po.po_number,
    po.status AS po_status,
    DATE_FORMAT(po.order_date, '%Y-%m-%d %H:%i:%s') AS order_date
  FROM tbl_supplier_invoice_purchase_orders sipo
  INNER JOIN tbl_purchase_orders po ON po.id = sipo.purchase_order_id
  WHERE sipo.supplier_invoice_id = p_supplier_invoice_id
  ORDER BY sipo.created_at;
END$$

CREATE PROCEDURE `sp_si_list`(
  IN p_page INT,
  IN p_limit INT,
  IN p_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
)
BEGIN
  DECLARE v_offset INT;
  DECLARE v_total BIGINT;
  DECLARE v_total_pages INT;

  SET p_page = IFNULL(p_page, 1);
  SET p_limit = IFNULL(p_limit, 10);
  IF p_page < 1 THEN SET p_page = 1; END IF;
  IF p_limit < 1 THEN SET p_limit = 10; END IF;

  SET v_offset = (p_page - 1) * p_limit;

  SELECT COUNT(*) INTO v_total
  FROM tbl_supplier_invoices si
  INNER JOIN tbl_suppliers s ON s.id = si.supplier_id
  WHERE (p_search IS NULL OR p_search = '' OR si.invoice_number LIKE CONCAT('%', p_search, '%') OR s.name LIKE CONCAT('%', p_search, '%'));

  SET v_total_pages = CEIL(v_total / p_limit);
  IF v_total_pages < 1 THEN SET v_total_pages = 1; END IF;

  SELECT
    si.id,
    si.invoice_number,
    DATE_FORMAT(si.invoice_date, '%Y-%m-%d %H:%i:%s') AS invoice_date,
    si.status,
    si.supplier_id,
    s.name AS supplier_name,
    si.currency_code,
    si.exchange_rate_to_base,
    si.total_gross,
    DATE_FORMAT(si.created_at, '%Y-%m-%d %H:%i:%s') AS created_at
  FROM tbl_supplier_invoices si
  INNER JOIN tbl_suppliers s ON s.id = si.supplier_id
  WHERE (p_search IS NULL OR p_search = '' OR si.invoice_number LIKE CONCAT('%', p_search, '%') OR s.name LIKE CONCAT('%', p_search, '%'))
  ORDER BY si.id DESC
  LIMIT p_limit OFFSET v_offset;

  SELECT
    v_total AS total,
    p_page AS page,
    p_limit AS page_limit,
    v_total_pages AS total_pages;
END$$

CREATE PROCEDURE `sp_si_post`(
  IN p_supplier_invoice_id BIGINT,
  IN p_posted_by_user_id INT
)
BEGIN
  DECLARE v_status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_supplier_id INT;
  DECLARE v_total_gross DECIMAL(12,2);

  IF p_supplier_invoice_id IS NULL OR p_supplier_invoice_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_invoice_id is required';
  END IF;

  SELECT status INTO v_status
  FROM tbl_supplier_invoices
  WHERE id = p_supplier_invoice_id
  LIMIT 1;

  IF v_status IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier invoice not found';
  END IF;

  IF v_status <> 'DRAFT' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only DRAFT supplier invoices can be posted';
  END IF;

  IF p_posted_by_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_user_accounts WHERE id = p_posted_by_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'User not found';
  END IF;

  -- Guard: prevent posting if any linked PO is already tied to a different POSTED supplier invoice.
  IF EXISTS (
    SELECT 1
    FROM tbl_supplier_invoice_purchase_orders l
    INNER JOIN tbl_supplier_invoice_purchase_orders l2 ON l2.purchase_order_id = l.purchase_order_id
    INNER JOIN tbl_supplier_invoices si2 ON si2.id = l2.supplier_invoice_id
    WHERE l.supplier_invoice_id = p_supplier_invoice_id
      AND si2.status = 'POSTED'
      AND si2.id <> p_supplier_invoice_id
    LIMIT 1
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cannot post: a linked purchase order already has a POSTED supplier invoice';
  END IF;

  UPDATE tbl_supplier_invoices
  SET
    status = 'POSTED',
    posted_by_user_id = p_posted_by_user_id,
    posted_at = NOW(),
    updated_at = NOW()
  WHERE id = p_supplier_invoice_id;

  SELECT supplier_id, total_gross INTO v_supplier_id, v_total_gross
  FROM tbl_supplier_invoices
  WHERE id = p_supplier_invoice_id
  LIMIT 1;

  CALL sp_si_refresh_balance(p_supplier_invoice_id);

  UPDATE tbl_suppliers
  SET ap_balance = ROUND(ap_balance + COALESCE(v_total_gross, 0.00), 2)
  WHERE id = v_supplier_id;

  CALL sp_si_apply_available_credits(p_supplier_invoice_id);

  SELECT p_supplier_invoice_id AS supplier_invoice_id;
END$$

CREATE PROCEDURE `sp_si_void`(
  IN p_supplier_invoice_id BIGINT,
  IN p_voided_by_user_id INT
)
BEGIN
  DECLARE v_status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  IF p_supplier_invoice_id IS NULL OR p_supplier_invoice_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_invoice_id is required';
  END IF;

  SELECT status INTO v_status
  FROM tbl_supplier_invoices
  WHERE id = p_supplier_invoice_id
  LIMIT 1;

  IF v_status IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier invoice not found';
  END IF;

  IF v_status <> 'DRAFT' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only DRAFT supplier invoices can be voided (for now)';
  END IF;

  IF p_voided_by_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_user_accounts WHERE id = p_voided_by_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'User not found';
  END IF;

  UPDATE tbl_supplier_invoices
  SET
    status = 'VOID',
    updated_at = NOW()
  WHERE id = p_supplier_invoice_id;

  SELECT p_supplier_invoice_id AS supplier_invoice_id;
END$$

CREATE PROCEDURE `sp_si_delete`(
  IN p_supplier_invoice_id BIGINT
)
BEGIN
  DECLARE v_status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  IF p_supplier_invoice_id IS NULL OR p_supplier_invoice_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_invoice_id is required';
  END IF;

  SELECT status INTO v_status
  FROM tbl_supplier_invoices
  WHERE id = p_supplier_invoice_id
  LIMIT 1;

  IF v_status IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier invoice not found';
  END IF;

  IF v_status <> 'DRAFT' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Can only delete DRAFT supplier invoices';
  END IF;

  DELETE FROM tbl_supplier_invoices WHERE id = p_supplier_invoice_id;

  SELECT p_supplier_invoice_id AS supplier_invoice_id;
END$$

DELIMITER ;

-- =====================================================
-- Supplier Returns System
-- =====================================================

CREATE TABLE IF NOT EXISTS `tbl_supplier_returns` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `return_number` VARCHAR(100) NOT NULL,
  `supplier_id` INT NOT NULL,
  `return_date` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  `status` ENUM('DRAFT','POSTED','VOID') NOT NULL DEFAULT 'DRAFT',

  `total_cost` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `notes` TEXT NULL,

  `created_by_user_id` INT NULL,
  `posted_by_user_id` INT NULL,
  `posted_at` DATETIME NULL,

  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_sr_return_number` (`return_number`),

  KEY `idx_sr_supplier` (`supplier_id`),
  KEY `idx_sr_return_date` (`return_date`),
  KEY `idx_sr_status` (`status`),

  CONSTRAINT `fk_sr_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `tbl_suppliers`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT `fk_sr_created_by_user` FOREIGN KEY (`created_by_user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION,
  CONSTRAINT `fk_sr_posted_by_user` FOREIGN KEY (`posted_by_user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tbl_supplier_return_items` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `supplier_return_id` BIGINT NOT NULL,

  `product_id` INT NULL,
  `variation_id` INT NULL,

  `quantity` INT NOT NULL,
  `unit_cost` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `total_cost` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `reason` VARCHAR(191) NULL,

  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),

  KEY `idx_sri_return` (`supplier_return_id`),
  KEY `idx_sri_product` (`product_id`),
  KEY `idx_sri_variation` (`variation_id`),

  CONSTRAINT `fk_sri_return` FOREIGN KEY (`supplier_return_id`) REFERENCES `tbl_supplier_returns`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `fk_sri_product` FOREIGN KEY (`product_id`) REFERENCES `tbl_products`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT `fk_sri_variation` FOREIGN KEY (`variation_id`) REFERENCES `tbl_product_variations`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP PROCEDURE IF EXISTS `sp_sr_create`;
DROP PROCEDURE IF EXISTS `sp_sr_add_item`;
DROP PROCEDURE IF EXISTS `sp_sr_clear_items`;
DROP PROCEDURE IF EXISTS `sp_sr_recompute_totals`;
DROP PROCEDURE IF EXISTS `sp_sr_get`;
DROP PROCEDURE IF EXISTS `sp_sr_list`;
DROP PROCEDURE IF EXISTS `sp_sr_post`;
DROP PROCEDURE IF EXISTS `sp_sr_post_no_stock`;
DROP PROCEDURE IF EXISTS `sp_sr_void`;
DROP PROCEDURE IF EXISTS `sp_sr_delete`;

DELIMITER $$

CREATE PROCEDURE `sp_sr_create`(
  IN p_supplier_id INT,
  IN p_return_date DATETIME,
  IN p_notes TEXT,
  IN p_created_by_user_id INT
)
BEGIN
  DECLARE v_new_id BIGINT;
  DECLARE v_return_number VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  IF p_supplier_id IS NULL OR p_supplier_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  IF p_created_by_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_user_accounts WHERE id = p_created_by_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Created-by user not found';
  END IF;

  INSERT INTO tbl_supplier_returns(
    return_number,
    supplier_id,
    return_date,
    status,
    total_cost,
    notes,
    created_by_user_id,
    created_at,
    updated_at
  ) VALUES (
    'TEMP',
    p_supplier_id,
    IFNULL(p_return_date, NOW()),
    'DRAFT',
    0.00,
    NULLIF(p_notes, ''),
    p_created_by_user_id,
    NOW(),
    NOW()
  );

  SET v_new_id = LAST_INSERT_ID();
  SET v_return_number = CONCAT('SR-', DATE_FORMAT(NOW(), '%Y'), '-', LPAD(v_new_id, 4, '0'));

  UPDATE tbl_supplier_returns
  SET return_number = v_return_number, updated_at = NOW()
  WHERE id = v_new_id;

  SELECT v_new_id AS supplier_return_id, v_return_number AS return_number;
END$$

CREATE PROCEDURE `sp_sr_add_item`(
  IN p_supplier_return_id BIGINT,
  IN p_product_id INT,
  IN p_variation_id INT,
  IN p_quantity INT,
  IN p_unit_cost DECIMAL(12,2),
  IN p_reason VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
)
BEGIN
  DECLARE v_status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_existing_id BIGINT;
  DECLARE v_existing_qty INT;
  DECLARE v_new_qty INT;
  DECLARE v_total_cost DECIMAL(12,2);

  IF p_supplier_return_id IS NULL OR p_supplier_return_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_return_id is required';
  END IF;

  SELECT status INTO v_status
  FROM tbl_supplier_returns
  WHERE id = p_supplier_return_id
  LIMIT 1;

  IF v_status IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier return not found';
  END IF;

  IF v_status <> 'DRAFT' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only DRAFT supplier returns can be edited';
  END IF;

  IF (p_product_id IS NULL OR p_product_id < 1) AND (p_variation_id IS NULL OR p_variation_id < 1) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'product_id or variation_id is required';
  END IF;

  IF p_product_id IS NOT NULL AND p_product_id > 0 AND NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  IF p_variation_id IS NOT NULL AND p_variation_id > 0 AND NOT EXISTS (SELECT 1 FROM tbl_product_variations WHERE id = p_variation_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Variation not found';
  END IF;

  IF p_quantity IS NULL OR p_quantity < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity must be >= 1';
  END IF;

  IF p_unit_cost IS NULL OR p_unit_cost < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'unit_cost must be >= 0';
  END IF;

  SET v_existing_id = NULL;
  SET v_existing_qty = 0;

  SELECT id, quantity
  INTO v_existing_id, v_existing_qty
  FROM tbl_supplier_return_items
  WHERE supplier_return_id = p_supplier_return_id
    AND ((p_product_id IS NULL AND product_id IS NULL) OR product_id = p_product_id)
    AND ((p_variation_id IS NULL AND variation_id IS NULL) OR variation_id = p_variation_id)
    AND ((p_reason IS NULL AND reason IS NULL) OR reason = p_reason)
  LIMIT 1;

  IF v_existing_id IS NOT NULL THEN
    SET v_new_qty = v_existing_qty + p_quantity;
    SET v_total_cost = ROUND(v_new_qty * p_unit_cost, 2);

    UPDATE tbl_supplier_return_items
    SET
      quantity = v_new_qty,
      unit_cost = p_unit_cost,
      total_cost = v_total_cost,
      reason = NULLIF(p_reason, ''),
      updated_at = NOW()
    WHERE id = v_existing_id;
  ELSE
    SET v_total_cost = ROUND(p_quantity * p_unit_cost, 2);

    INSERT INTO tbl_supplier_return_items(
      supplier_return_id,
      product_id,
      variation_id,
      quantity,
      unit_cost,
      total_cost,
      reason,
      created_at,
      updated_at
    ) VALUES (
      p_supplier_return_id,
      p_product_id,
      p_variation_id,
      p_quantity,
      p_unit_cost,
      v_total_cost,
      NULLIF(p_reason, ''),
      NOW(),
      NOW()
    );
  END IF;

  CALL sp_sr_recompute_totals(p_supplier_return_id);

  SELECT p_supplier_return_id AS supplier_return_id;
END$$

CREATE PROCEDURE `sp_sr_clear_items`(
  IN p_supplier_return_id BIGINT
)
BEGIN
  DECLARE v_status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  IF p_supplier_return_id IS NULL OR p_supplier_return_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_return_id is required';
  END IF;

  SELECT status INTO v_status
  FROM tbl_supplier_returns
  WHERE id = p_supplier_return_id
  LIMIT 1;

  IF v_status IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier return not found';
  END IF;

  IF v_status <> 'DRAFT' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only DRAFT supplier returns can be edited';
  END IF;

  DELETE FROM tbl_supplier_return_items WHERE supplier_return_id = p_supplier_return_id;
  CALL sp_sr_recompute_totals(p_supplier_return_id);

  SELECT p_supplier_return_id AS supplier_return_id;
END$$

CREATE PROCEDURE `sp_sr_recompute_totals`(
  IN p_supplier_return_id BIGINT
)
BEGIN
  DECLARE v_total_cost DECIMAL(12,2);

  SELECT IFNULL(SUM(total_cost), 0.00)
  INTO v_total_cost
  FROM tbl_supplier_return_items
  WHERE supplier_return_id = p_supplier_return_id;

  UPDATE tbl_supplier_returns
  SET
    total_cost = ROUND(v_total_cost, 2),
    updated_at = NOW()
  WHERE id = p_supplier_return_id;
END$$

CREATE PROCEDURE `sp_sr_get`(
  IN p_supplier_return_id BIGINT
)
BEGIN
  SELECT
    sr.id,
    sr.return_number,
    sr.supplier_id,
    s.name AS supplier_name,
    DATE_FORMAT(sr.return_date, '%Y-%m-%d %H:%i:%s') AS return_date,
    sr.status,
    sr.total_cost,
    sr.notes,
    sr.created_by_user_id,
    sr.posted_by_user_id,
    DATE_FORMAT(sr.posted_at, '%Y-%m-%d %H:%i:%s') AS posted_at,
    DATE_FORMAT(sr.created_at, '%Y-%m-%d %H:%i:%s') AS created_at,
    DATE_FORMAT(sr.updated_at, '%Y-%m-%d %H:%i:%s') AS updated_at
  FROM tbl_supplier_returns sr
  INNER JOIN tbl_suppliers s ON s.id = sr.supplier_id
  WHERE sr.id = p_supplier_return_id;

  SELECT
    sri.id,
    sri.supplier_return_id,
    sri.product_id,
    p.name AS product_name,
    sri.variation_id,
    pv.sku AS variation_sku,
    sri.quantity,
    sri.unit_cost,
    sri.total_cost,
    sri.reason
  FROM tbl_supplier_return_items sri
  LEFT JOIN tbl_products p ON p.id = sri.product_id
  LEFT JOIN tbl_product_variations pv ON pv.id = sri.variation_id
  WHERE sri.supplier_return_id = p_supplier_return_id
  ORDER BY sri.id;
END$$

CREATE PROCEDURE `sp_sr_list`(
  IN p_page INT,
  IN p_limit INT,
  IN p_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_supplier_id INT,
  IN p_status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
)
BEGIN
  DECLARE v_offset INT;

  IF p_page IS NULL OR p_page < 1 THEN SET p_page = 1; END IF;
  IF p_limit IS NULL OR p_limit < 1 THEN SET p_limit = 20; END IF;
  SET v_offset = (p_page - 1) * p_limit;

  SELECT
    sr.id,
    sr.return_number,
    DATE_FORMAT(sr.return_date, '%Y-%m-%d %H:%i:%s') AS return_date,
    sr.status,
    sr.supplier_id,
    s.name AS supplier_name,
    sr.total_cost,
    DATE_FORMAT(sr.created_at, '%Y-%m-%d %H:%i:%s') AS created_at
  FROM tbl_supplier_returns sr
  INNER JOIN tbl_suppliers s ON s.id = sr.supplier_id
  WHERE
    (p_search IS NULL OR p_search = '' OR sr.return_number LIKE CONCAT('%', p_search, '%') OR s.name LIKE CONCAT('%', p_search, '%'))
    AND (p_supplier_id IS NULL OR p_supplier_id < 1 OR sr.supplier_id = p_supplier_id)
    AND (p_status IS NULL OR p_status = '' OR (sr.status COLLATE utf8mb4_unicode_ci) = (p_status COLLATE utf8mb4_unicode_ci))
  ORDER BY sr.id DESC
  LIMIT p_limit OFFSET v_offset;

  SELECT COUNT(*) AS total
  FROM tbl_supplier_returns sr
  INNER JOIN tbl_suppliers s ON s.id = sr.supplier_id
  WHERE
    (p_search IS NULL OR p_search = '' OR sr.return_number LIKE CONCAT('%', p_search, '%') OR s.name LIKE CONCAT('%', p_search, '%'))
    AND (p_supplier_id IS NULL OR p_supplier_id < 1 OR sr.supplier_id = p_supplier_id)
    AND (p_status IS NULL OR p_status = '' OR (sr.status COLLATE utf8mb4_unicode_ci) = (p_status COLLATE utf8mb4_unicode_ci));
END$$

CREATE PROCEDURE `sp_sr_post`(
  IN p_supplier_return_id BIGINT,
  IN p_posted_by_user_id INT
)
BEGIN
  DECLARE v_status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_supplier_id INT;
  DECLARE v_total_cost DECIMAL(12,2);
  DECLARE v_item_id BIGINT;
  DECLARE v_product_id INT;
  DECLARE v_variation_id INT;
  DECLARE v_qty INT;
  DECLARE v_available INT;
  DECLARE v_received_at DATETIME;
  DECLARE done INT DEFAULT 0;

  DECLARE cur CURSOR FOR
    SELECT id, product_id, variation_id, quantity
    FROM tbl_supplier_return_items
    WHERE supplier_return_id = p_supplier_return_id
    ORDER BY id;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = 1;

  IF p_supplier_return_id IS NULL OR p_supplier_return_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_return_id is required';
  END IF;

  SELECT status, supplier_id, return_date, total_cost INTO v_status, v_supplier_id, v_received_at, v_total_cost
  FROM tbl_supplier_returns
  WHERE id = p_supplier_return_id
  LIMIT 1;

  IF v_status IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier return not found';
  END IF;

  IF v_status <> 'DRAFT' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only DRAFT supplier returns can be posted';
  END IF;

  IF p_posted_by_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_user_accounts WHERE id = p_posted_by_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'User not found';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_supplier_return_items WHERE supplier_return_id = p_supplier_return_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cannot post a supplier return with no items';
  END IF;

  -- Pre-check: ensure sufficient stock exists for all items.
  -- Prefer variation stock when variation_id is set.
  BEGIN
    DECLARE v_check_done INT DEFAULT 0;
    DECLARE v_check_product_id INT;
    DECLARE v_check_variation_id INT;
    DECLARE v_check_qty INT;
    DECLARE cur2 CURSOR FOR
      SELECT product_id, variation_id, SUM(quantity)
      FROM tbl_supplier_return_items
      WHERE supplier_return_id = p_supplier_return_id
      GROUP BY product_id, variation_id;
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_check_done = 1;

    OPEN cur2;
    read_loop2: LOOP
      FETCH cur2 INTO v_check_product_id, v_check_variation_id, v_check_qty;
      IF v_check_done = 1 THEN
        LEAVE read_loop2;
      END IF;

      IF v_check_variation_id IS NOT NULL AND v_check_variation_id > 0 THEN
        SELECT COALESCE(quantity, 0) INTO v_available
        FROM tbl_product_variation_stocks
        WHERE variation_id = v_check_variation_id
        LIMIT 1;
      ELSE
        SELECT COALESCE(quantity, 0) INTO v_available
        FROM tbl_stocks
        WHERE product_id = v_check_product_id
        LIMIT 1;
      END IF;

      IF v_available < v_check_qty THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Insufficient stock to post supplier return';
      END IF;
    END LOOP;
    CLOSE cur2;
  END;

  -- Consume FIFO stock for each item.
  OPEN cur;
  read_loop: LOOP
    FETCH cur INTO v_item_id, v_product_id, v_variation_id, v_qty;
    IF done = 1 THEN
      LEAVE read_loop;
    END IF;

    IF v_variation_id IS NOT NULL AND v_variation_id > 0 THEN
      CALL sp_variation_stock_consume_fifo(v_variation_id, v_qty, 'return', 'supplier_return', p_supplier_return_id);
    ELSE
      CALL sp_stock_consume_fifo(v_product_id, v_qty, 'return', 'supplier_return', p_supplier_return_id);
    END IF;
  END LOOP;
  CLOSE cur;

  UPDATE tbl_supplier_returns
  SET
    status = 'POSTED',
    posted_by_user_id = p_posted_by_user_id,
    posted_at = NOW(),
    updated_at = NOW()
  WHERE id = p_supplier_return_id;

  IF COALESCE(v_total_cost, 0.00) > 0 THEN
    IF NOT EXISTS (
      SELECT 1 FROM tbl_supplier_credits
      WHERE source_type = 'supplier_return' AND source_id = p_supplier_return_id
      LIMIT 1
    ) THEN
      INSERT INTO tbl_supplier_credits(
        supplier_id,
        source_type,
        source_id,
        credit_date,
        amount,
        amount_remaining,
        notes,
        created_by_user_id,
        created_at
      ) VALUES (
        v_supplier_id,
        'supplier_return',
        p_supplier_return_id,
        IFNULL(v_received_at, NOW()),
        ROUND(v_total_cost, 2),
        ROUND(v_total_cost, 2),
        CONCAT('Credit from supplier return #', p_supplier_return_id),
        p_posted_by_user_id,
        NOW()
      );
    END IF;

    UPDATE tbl_suppliers
    SET ap_balance = ROUND(ap_balance - ROUND(v_total_cost, 2), 2)
    WHERE id = v_supplier_id;
  END IF;

  SELECT p_supplier_return_id AS supplier_return_id;
END$$

CREATE PROCEDURE `sp_sr_post_no_stock`(
  IN p_supplier_return_id BIGINT,
  IN p_posted_by_user_id INT
)
BEGIN
  DECLARE v_status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_supplier_id INT;
  DECLARE v_total_cost DECIMAL(12,2);
  DECLARE v_return_date DATETIME;

  IF p_supplier_return_id IS NULL OR p_supplier_return_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_return_id is required';
  END IF;

  SELECT status, supplier_id, return_date, total_cost
  INTO v_status, v_supplier_id, v_return_date, v_total_cost
  FROM tbl_supplier_returns
  WHERE id = p_supplier_return_id
  LIMIT 1;

  IF v_status IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier return not found';
  END IF;

  IF v_status <> 'DRAFT' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only DRAFT supplier returns can be posted';
  END IF;

  IF p_posted_by_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_user_accounts WHERE id = p_posted_by_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'User not found';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_supplier_return_items WHERE supplier_return_id = p_supplier_return_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cannot post a supplier return with no items';
  END IF;

  UPDATE tbl_supplier_returns
  SET
    status = 'POSTED',
    posted_by_user_id = p_posted_by_user_id,
    posted_at = NOW(),
    updated_at = NOW()
  WHERE id = p_supplier_return_id;

  IF COALESCE(v_total_cost, 0.00) > 0 THEN
    IF NOT EXISTS (
      SELECT 1 FROM tbl_supplier_credits
      WHERE source_type = 'supplier_return' AND source_id = p_supplier_return_id
      LIMIT 1
    ) THEN
      INSERT INTO tbl_supplier_credits(
        supplier_id,
        source_type,
        source_id,
        credit_date,
        amount,
        amount_remaining,
        notes,
        created_by_user_id,
        created_at
      ) VALUES (
        v_supplier_id,
        'supplier_return',
        p_supplier_return_id,
        IFNULL(v_return_date, NOW()),
        ROUND(v_total_cost, 2),
        ROUND(v_total_cost, 2),
        CONCAT('Credit from supplier return #', p_supplier_return_id),
        p_posted_by_user_id,
        NOW()
      );
    END IF;

    UPDATE tbl_suppliers
    SET ap_balance = ROUND(ap_balance - ROUND(v_total_cost, 2), 2)
    WHERE id = v_supplier_id;
  END IF;

  SELECT p_supplier_return_id AS supplier_return_id;
END$$

CREATE PROCEDURE `sp_sr_void`(
  IN p_supplier_return_id BIGINT,
  IN p_voided_by_user_id INT
)
BEGIN
  DECLARE v_status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  IF p_supplier_return_id IS NULL OR p_supplier_return_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_return_id is required';
  END IF;

  SELECT status INTO v_status
  FROM tbl_supplier_returns
  WHERE id = p_supplier_return_id
  LIMIT 1;

  IF v_status IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier return not found';
  END IF;

  IF v_status <> 'DRAFT' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only DRAFT supplier returns can be voided (for now)';
  END IF;

  IF p_voided_by_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_user_accounts WHERE id = p_voided_by_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'User not found';
  END IF;

  UPDATE tbl_supplier_returns
  SET
    status = 'VOID',
    updated_at = NOW()
  WHERE id = p_supplier_return_id;

  SELECT p_supplier_return_id AS supplier_return_id;
END$$

CREATE PROCEDURE `sp_sr_delete`(
  IN p_supplier_return_id BIGINT
)
BEGIN
  DECLARE v_status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  IF p_supplier_return_id IS NULL OR p_supplier_return_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_return_id is required';
  END IF;

  SELECT status INTO v_status
  FROM tbl_supplier_returns
  WHERE id = p_supplier_return_id
  LIMIT 1;

  IF v_status IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier return not found';
  END IF;

  IF v_status <> 'DRAFT' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Can only delete DRAFT supplier returns';
  END IF;

  DELETE FROM tbl_supplier_returns WHERE id = p_supplier_return_id;

  SELECT p_supplier_return_id AS supplier_return_id;
END$$

DELIMITER ;

-- =====================================================
-- Setup Complete!
-- =====================================================
-- Verify installation:
SELECT 'Purchase order tables created' AS status, COUNT(*) AS row_count FROM tbl_purchase_orders
UNION ALL
SELECT 'Supplier invoices table created' AS status, COUNT(*) AS row_count FROM tbl_supplier_invoices
UNION ALL
SELECT 'Supplier returns table created' AS status, COUNT(*) AS row_count FROM tbl_supplier_returns
UNION ALL
SELECT 'PO template installed' AS status, COUNT(*) AS row_count FROM tbl_document_templates WHERE template_type = 'purchase_order';

-- Verify stored procedures exist:
SHOW PROCEDURE STATUS
WHERE Db = DATABASE()
  AND (Name LIKE 'sp_po_%' OR Name LIKE 'sp_si_%' OR Name LIKE 'sp_sr_%');



-- ===================================================================
-- SOURCE: D:\POS\nextjs_pos\sql\supplier-returns\000_complete_setup.sql
-- Notes:  Supplier Returns: complete setup (tables + stored procedures)
-- ===================================================================
-- =====================================================
-- Supplier Returns System - Complete Setup Script
-- =====================================================
-- Creates:
--  - tbl_supplier_returns
--  - tbl_supplier_return_items
--
-- And stored procedures:
--  - sp_sr_create
--  - sp_sr_add_item
--  - sp_sr_clear_items
--  - sp_sr_recompute_totals
--  - sp_sr_get
--  - sp_sr_list
--  - sp_sr_post
--  - sp_sr_void
--  - sp_sr_delete
-- =====================================================

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Ensure Supplier A/P balance and credit tables exist (used by supplier returns).
DROP PROCEDURE IF EXISTS `sp_suppliers_try_add_ap_balance`;

DELIMITER $$
CREATE PROCEDURE `sp_suppliers_try_add_ap_balance`()
sp: BEGIN
  DECLARE v_table_exists INT DEFAULT 0;
  DECLARE v_exists INT DEFAULT 0;

  SELECT COUNT(*) INTO v_table_exists
  FROM information_schema.TABLES
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'tbl_suppliers';

  IF v_table_exists = 0 THEN
    LEAVE sp;
  END IF;

  SELECT COUNT(*) INTO v_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'tbl_suppliers' AND COLUMN_NAME = 'ap_balance';

  IF v_exists = 0 THEN
    SET @sql := 'ALTER TABLE tbl_suppliers ADD COLUMN ap_balance DECIMAL(12,2) NOT NULL DEFAULT 0.00';
    PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
  END IF;
END$$
DELIMITER ;

CALL sp_suppliers_try_add_ap_balance();
DROP PROCEDURE IF EXISTS `sp_suppliers_try_add_ap_balance`;

CREATE TABLE IF NOT EXISTS `tbl_supplier_credits` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `supplier_id` INT NOT NULL,
  `source_type` ENUM('supplier_return','manual','prepayment') NOT NULL,
  `source_id` BIGINT NULL,

  `credit_date` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `amount_remaining` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `notes` TEXT NULL,
  `created_by_user_id` INT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),

  UNIQUE KEY `uq_sc_source` (`source_type`, `source_id`),
  KEY `idx_sc_supplier` (`supplier_id`),
  KEY `idx_sc_credit_date` (`credit_date`),
  KEY `idx_sc_remaining` (`amount_remaining`),

  CONSTRAINT `fk_sc_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `tbl_suppliers`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT `fk_sc_created_by_user` FOREIGN KEY (`created_by_user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tbl_supplier_credit_applications` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `supplier_credit_id` BIGINT NOT NULL,
  `supplier_invoice_id` BIGINT NOT NULL,
  `amount_applied` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `applied_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),

  KEY `idx_sca_credit` (`supplier_credit_id`),
  KEY `idx_sca_invoice` (`supplier_invoice_id`),

  CONSTRAINT `fk_sca_credit` FOREIGN KEY (`supplier_credit_id`) REFERENCES `tbl_supplier_credits`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `fk_sca_invoice` FOREIGN KEY (`supplier_invoice_id`) REFERENCES `tbl_supplier_invoices`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------
-- Document templates (ensure enum supports supplier_return)
-- -----------------------------

CREATE TABLE IF NOT EXISTS tbl_document_templates (
  id BIGINT NOT NULL AUTO_INCREMENT,
  template_type ENUM('invoice','quotation','receipt','purchase_order','supplier_return','proforma_invoice') NOT NULL,
  name VARCHAR(191) NOT NULL,
  slug VARCHAR(191) NOT NULL,
  project_json LONGTEXT NOT NULL,
  exported_html LONGTEXT NULL,
  is_default TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_template_type_slug (template_type, slug),
  KEY idx_template_type (template_type),
  KEY idx_template_default (template_type, is_default)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP PROCEDURE IF EXISTS `sp_sr_ensure_document_templates_enum`;

DELIMITER $$
CREATE PROCEDURE `sp_sr_ensure_document_templates_enum`()
BEGIN
  DECLARE v_coltype TEXT;
  DECLARE v_new_coltype TEXT;

  SELECT COLUMN_TYPE INTO v_coltype
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'tbl_document_templates'
    AND COLUMN_NAME = 'template_type'
  LIMIT 1;

  IF v_coltype IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'tbl_document_templates not found';
  END IF;

  IF v_coltype NOT LIKE "%supplier_return%" THEN
    IF v_coltype LIKE 'enum(%' THEN
      SET v_new_coltype = CONCAT(SUBSTRING(v_coltype, 1, LENGTH(v_coltype) - 1), ", 'supplier_return')");
      SET @sql := CONCAT('ALTER TABLE tbl_document_templates MODIFY COLUMN template_type ', v_new_coltype, ' NOT NULL');
    ELSE
      SET @sql := "ALTER TABLE tbl_document_templates MODIFY COLUMN template_type ENUM('invoice','quotation','receipt','purchase_order','supplier_return','proforma_invoice') NOT NULL";
    END IF;
    PREPARE stmt FROM @sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END$$
DELIMITER ;

CALL sp_sr_ensure_document_templates_enum();
DROP PROCEDURE IF EXISTS `sp_sr_ensure_document_templates_enum`;

-- -----------------------------
-- Tables
-- -----------------------------

CREATE TABLE IF NOT EXISTS `tbl_supplier_returns` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `return_number` VARCHAR(100) NOT NULL,
  `supplier_id` INT NOT NULL,
  `return_date` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  `status` ENUM('DRAFT','POSTED','VOID') NOT NULL DEFAULT 'DRAFT',

  `total_cost` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `notes` TEXT NULL,

  `created_by_user_id` INT NULL,
  `posted_by_user_id` INT NULL,
  `posted_at` DATETIME NULL,

  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_sr_return_number` (`return_number`),

  KEY `idx_sr_supplier` (`supplier_id`),
  KEY `idx_sr_return_date` (`return_date`),
  KEY `idx_sr_status` (`status`),

  CONSTRAINT `fk_sr_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `tbl_suppliers`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT `fk_sr_created_by_user` FOREIGN KEY (`created_by_user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION,
  CONSTRAINT `fk_sr_posted_by_user` FOREIGN KEY (`posted_by_user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------
-- Seed default Supplier Return print template
-- -----------------------------

INSERT INTO tbl_document_templates (template_type, name, slug, project_json, exported_html, is_default, is_active)
VALUES (
  'supplier_return',
  'Default Supplier Return Template',
  'default-supplier-return',
  '{"assets":[],"styles":[],"pages":[]}',
  '<div style="font-family: Arial, sans-serif; max-width: 900px; margin: 0 auto; padding: 20px; background: #fff; color:#111;">\n  <div style="display:flex; justify-content: space-between; align-items:flex-start; border-bottom:2px solid #333; padding-bottom:16px; margin-bottom:20px;">\n    <div>\n      <div style="font-size:24px; font-weight:800;">{{company_name}}</div>\n      <div style="font-size:12px; color:#666; line-height:1.5;">{{company_address}}<br/>{{company_phone}}<br/>{{company_email}}</div>\n    </div>\n    <div style="text-align:right;">\n      <div style="font-size:28px; font-weight:900;">SUPPLIER RETURN</div>\n      <div style="font-size:12px; color:#666; margin-top:6px;">{{return_number}}</div>\n      <div style="font-size:12px; color:#666;">{{return_date}}</div>\n    </div>\n  </div>\n\n  <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-bottom:20px;">\n    <div style="background:#f8f9fa; padding:12px; border-radius:6px;">\n      <div style="font-weight:700; margin-bottom:6px;">Supplier</div>\n      <div>{{supplier_name}}</div>\n    </div>\n    <div style="background:#f8f9fa; padding:12px; border-radius:6px;">\n      <div style="font-weight:700; margin-bottom:6px;">Return Info</div>\n      <div style="font-size:12px;"><b>Status:</b> {{status}}</div>\n      <div style="font-size:12px;"><b>Total:</b> {{total_cost}}</div>\n    </div>\n  </div>\n\n  <table style="width:100%; border-collapse: collapse;">\n    <thead>\n      <tr>\n        <th style="text-align:left; background:#333; color:#fff; padding:10px;">#</th>\n        <th style="text-align:left; background:#333; color:#fff; padding:10px;">Item</th>\n        <th style="text-align:left; background:#333; color:#fff; padding:10px;">SKU</th>\n        <th style="text-align:left; background:#333; color:#fff; padding:10px;">Reason</th>\n        <th style="text-align:center; background:#333; color:#fff; padding:10px;">Qty</th>\n        <th style="text-align:right; background:#333; color:#fff; padding:10px;">Unit Cost</th>\n        <th style="text-align:right; background:#333; color:#fff; padding:10px;">Total</th>\n      </tr>\n    </thead>\n    <tbody>\n      {{items}}\n    </tbody>\n  </table>\n\n  <div style="display:flex; justify-content:flex-end; margin-top:16px;">\n    <table style="width: 320px; border-collapse: collapse;">\n      <tr>\n        <td style="padding:6px; font-weight:800; border-top:2px solid #333;">Total</td>\n        <td style="padding:6px; text-align:right; font-weight:800; border-top:2px solid #333;">{{total_cost}}</td>\n      </tr>\n    </table>\n  </div>\n\n  <div style="margin-top:20px; border-top:1px solid #ddd; padding-top:12px;">\n    <div style="font-weight:700;">Notes</div>\n    <div style="font-size:12px; color:#666; white-space:pre-wrap;">{{notes}}</div>\n  </div>\n</div>',
  1,
  1
)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  project_json = VALUES(project_json),
  exported_html = VALUES(exported_html),
  is_default = VALUES(is_default),
  is_active = VALUES(is_active);

CREATE TABLE IF NOT EXISTS `tbl_supplier_return_items` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `supplier_return_id` BIGINT NOT NULL,

  `product_id` INT NULL,
  `variation_id` INT NULL,

  `quantity` INT NOT NULL,
  `unit_cost` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `total_cost` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `reason` VARCHAR(191) NULL,

  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),

  KEY `idx_sri_return` (`supplier_return_id`),
  KEY `idx_sri_product` (`product_id`),
  KEY `idx_sri_variation` (`variation_id`),

  CONSTRAINT `fk_sri_return` FOREIGN KEY (`supplier_return_id`) REFERENCES `tbl_supplier_returns`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `fk_sri_product` FOREIGN KEY (`product_id`) REFERENCES `tbl_products`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT `fk_sri_variation` FOREIGN KEY (`variation_id`) REFERENCES `tbl_product_variations`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------
-- Stored procedures
-- -----------------------------

DROP PROCEDURE IF EXISTS `sp_sr_create`;
DROP PROCEDURE IF EXISTS `sp_sr_add_item`;
DROP PROCEDURE IF EXISTS `sp_sr_clear_items`;
DROP PROCEDURE IF EXISTS `sp_sr_recompute_totals`;
DROP PROCEDURE IF EXISTS `sp_sr_get`;
DROP PROCEDURE IF EXISTS `sp_sr_list`;
DROP PROCEDURE IF EXISTS `sp_sr_post`;
DROP PROCEDURE IF EXISTS `sp_sr_post_no_stock`;
DROP PROCEDURE IF EXISTS `sp_sr_void`;
DROP PROCEDURE IF EXISTS `sp_sr_delete`;

DELIMITER $$

CREATE PROCEDURE `sp_sr_create`(
  IN p_supplier_id INT,
  IN p_return_date DATETIME,
  IN p_notes TEXT,
  IN p_created_by_user_id INT
)
BEGIN
  DECLARE v_new_id BIGINT;
  DECLARE v_return_number VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  IF p_supplier_id IS NULL OR p_supplier_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  IF p_created_by_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_user_accounts WHERE id = p_created_by_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Created-by user not found';
  END IF;

  INSERT INTO tbl_supplier_returns(
    return_number,
    supplier_id,
    return_date,
    status,
    total_cost,
    notes,
    created_by_user_id,
    created_at,
    updated_at
  ) VALUES (
    'TEMP',
    p_supplier_id,
    IFNULL(p_return_date, NOW()),
    'DRAFT',
    0.00,
    NULLIF(p_notes, ''),
    p_created_by_user_id,
    NOW(),
    NOW()
  );

  SET v_new_id = LAST_INSERT_ID();
  SET v_return_number = CONCAT('SR-', DATE_FORMAT(NOW(), '%Y'), '-', LPAD(v_new_id, 4, '0'));

  UPDATE tbl_supplier_returns
  SET return_number = v_return_number, updated_at = NOW()
  WHERE id = v_new_id;

  SELECT v_new_id AS supplier_return_id, v_return_number AS return_number;
END$$

CREATE PROCEDURE `sp_sr_add_item`(
  IN p_supplier_return_id BIGINT,
  IN p_product_id INT,
  IN p_variation_id INT,
  IN p_quantity INT,
  IN p_unit_cost DECIMAL(12,2),
  IN p_reason VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
)
BEGIN
  DECLARE v_status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_existing_id BIGINT;
  DECLARE v_existing_qty INT;
  DECLARE v_new_qty INT;
  DECLARE v_total_cost DECIMAL(12,2);

  IF p_supplier_return_id IS NULL OR p_supplier_return_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_return_id is required';
  END IF;

  SELECT status INTO v_status
  FROM tbl_supplier_returns
  WHERE id = p_supplier_return_id
  LIMIT 1;

  IF v_status IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier return not found';
  END IF;

  IF v_status <> 'DRAFT' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only DRAFT supplier returns can be edited';
  END IF;

  IF (p_product_id IS NULL OR p_product_id < 1) AND (p_variation_id IS NULL OR p_variation_id < 1) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'product_id or variation_id is required';
  END IF;

  IF p_product_id IS NOT NULL AND p_product_id > 0 AND NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  IF p_variation_id IS NOT NULL AND p_variation_id > 0 AND NOT EXISTS (SELECT 1 FROM tbl_product_variations WHERE id = p_variation_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Variation not found';
  END IF;

  IF p_quantity IS NULL OR p_quantity < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity must be >= 1';
  END IF;

  IF p_unit_cost IS NULL OR p_unit_cost < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'unit_cost must be >= 0';
  END IF;

  SET v_existing_id = NULL;
  SET v_existing_qty = 0;

  SELECT id, quantity
  INTO v_existing_id, v_existing_qty
  FROM tbl_supplier_return_items
  WHERE supplier_return_id = p_supplier_return_id
    AND ((p_product_id IS NULL AND product_id IS NULL) OR product_id = p_product_id)
    AND ((p_variation_id IS NULL AND variation_id IS NULL) OR variation_id = p_variation_id)
    AND ((p_reason IS NULL AND reason IS NULL) OR reason = p_reason)
  LIMIT 1;

  IF v_existing_id IS NOT NULL THEN
    SET v_new_qty = v_existing_qty + p_quantity;
    SET v_total_cost = ROUND(v_new_qty * p_unit_cost, 2);

    UPDATE tbl_supplier_return_items
    SET
      quantity = v_new_qty,
      unit_cost = p_unit_cost,
      total_cost = v_total_cost,
      reason = NULLIF(p_reason, ''),
      updated_at = NOW()
    WHERE id = v_existing_id;
  ELSE
    SET v_total_cost = ROUND(p_quantity * p_unit_cost, 2);

    INSERT INTO tbl_supplier_return_items(
      supplier_return_id,
      product_id,
      variation_id,
      quantity,
      unit_cost,
      total_cost,
      reason,
      created_at,
      updated_at
    ) VALUES (
      p_supplier_return_id,
      p_product_id,
      p_variation_id,
      p_quantity,
      p_unit_cost,
      v_total_cost,
      NULLIF(p_reason, ''),
      NOW(),
      NOW()
    );
  END IF;

  CALL sp_sr_recompute_totals(p_supplier_return_id);

  SELECT p_supplier_return_id AS supplier_return_id;
END$$

CREATE PROCEDURE `sp_sr_clear_items`(
  IN p_supplier_return_id BIGINT
)
BEGIN
  DECLARE v_status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  IF p_supplier_return_id IS NULL OR p_supplier_return_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_return_id is required';
  END IF;

  SELECT status INTO v_status
  FROM tbl_supplier_returns
  WHERE id = p_supplier_return_id
  LIMIT 1;

  IF v_status IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier return not found';
  END IF;

  IF v_status <> 'DRAFT' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only DRAFT supplier returns can be edited';
  END IF;

  DELETE FROM tbl_supplier_return_items WHERE supplier_return_id = p_supplier_return_id;
  CALL sp_sr_recompute_totals(p_supplier_return_id);

  SELECT p_supplier_return_id AS supplier_return_id;
END$$

CREATE PROCEDURE `sp_sr_recompute_totals`(
  IN p_supplier_return_id BIGINT
)
BEGIN
  DECLARE v_total_cost DECIMAL(12,2);

  SELECT IFNULL(SUM(total_cost), 0.00)
  INTO v_total_cost
  FROM tbl_supplier_return_items
  WHERE supplier_return_id = p_supplier_return_id;

  UPDATE tbl_supplier_returns
  SET
    total_cost = ROUND(v_total_cost, 2),
    updated_at = NOW()
  WHERE id = p_supplier_return_id;
END$$

CREATE PROCEDURE `sp_sr_get`(
  IN p_supplier_return_id BIGINT
)
BEGIN
  SELECT
    sr.id,
    sr.return_number,
    sr.supplier_id,
    s.name AS supplier_name,
    DATE_FORMAT(sr.return_date, '%Y-%m-%d %H:%i:%s') AS return_date,
    sr.status,
    sr.total_cost,
    sr.notes,
    sr.created_by_user_id,
    sr.posted_by_user_id,
    DATE_FORMAT(sr.posted_at, '%Y-%m-%d %H:%i:%s') AS posted_at,
    DATE_FORMAT(sr.created_at, '%Y-%m-%d %H:%i:%s') AS created_at,
    DATE_FORMAT(sr.updated_at, '%Y-%m-%d %H:%i:%s') AS updated_at
  FROM tbl_supplier_returns sr
  INNER JOIN tbl_suppliers s ON s.id = sr.supplier_id
  WHERE sr.id = p_supplier_return_id;

  SELECT
    sri.id,
    sri.supplier_return_id,
    sri.product_id,
    p.name AS product_name,
    sri.variation_id,
    pv.sku AS variation_sku,
    sri.quantity,
    sri.unit_cost,
    sri.total_cost,
    sri.reason
  FROM tbl_supplier_return_items sri
  LEFT JOIN tbl_products p ON p.id = sri.product_id
  LEFT JOIN tbl_product_variations pv ON pv.id = sri.variation_id
  WHERE sri.supplier_return_id = p_supplier_return_id
  ORDER BY sri.id;
END$$

CREATE PROCEDURE `sp_sr_list`(
  IN p_page INT,
  IN p_limit INT,
  IN p_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_supplier_id INT,
  IN p_status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
)
BEGIN
  DECLARE v_offset INT;

  IF p_page IS NULL OR p_page < 1 THEN SET p_page = 1; END IF;
  IF p_limit IS NULL OR p_limit < 1 THEN SET p_limit = 20; END IF;
  SET v_offset = (p_page - 1) * p_limit;

  SELECT
    sr.id,
    sr.return_number,
    DATE_FORMAT(sr.return_date, '%Y-%m-%d %H:%i:%s') AS return_date,
    sr.status,
    sr.supplier_id,
    s.name AS supplier_name,
    sr.total_cost,
    DATE_FORMAT(sr.created_at, '%Y-%m-%d %H:%i:%s') AS created_at
  FROM tbl_supplier_returns sr
  INNER JOIN tbl_suppliers s ON s.id = sr.supplier_id
  WHERE
    (p_search IS NULL OR p_search = '' OR sr.return_number LIKE CONCAT('%', p_search, '%') OR s.name LIKE CONCAT('%', p_search, '%'))
    AND (p_supplier_id IS NULL OR p_supplier_id < 1 OR sr.supplier_id = p_supplier_id)
    AND (p_status IS NULL OR p_status = '' OR (sr.status COLLATE utf8mb4_unicode_ci) = (p_status COLLATE utf8mb4_unicode_ci))
  ORDER BY sr.id DESC
  LIMIT p_limit OFFSET v_offset;

  SELECT COUNT(*) AS total
  FROM tbl_supplier_returns sr
  INNER JOIN tbl_suppliers s ON s.id = sr.supplier_id
  WHERE
    (p_search IS NULL OR p_search = '' OR sr.return_number LIKE CONCAT('%', p_search, '%') OR s.name LIKE CONCAT('%', p_search, '%'))
    AND (p_supplier_id IS NULL OR p_supplier_id < 1 OR sr.supplier_id = p_supplier_id)
    AND (p_status IS NULL OR p_status = '' OR (sr.status COLLATE utf8mb4_unicode_ci) = (p_status COLLATE utf8mb4_unicode_ci));
END$$

CREATE PROCEDURE `sp_sr_post`(
  IN p_supplier_return_id BIGINT,
  IN p_posted_by_user_id INT
)
BEGIN
  DECLARE v_status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_supplier_id INT;
  DECLARE v_total_cost DECIMAL(12,2);
  DECLARE v_item_id BIGINT;
  DECLARE v_product_id INT;
  DECLARE v_variation_id INT;
  DECLARE v_qty INT;
  DECLARE v_available INT;
  DECLARE v_received_at DATETIME;
  DECLARE done INT DEFAULT 0;

  DECLARE cur CURSOR FOR
    SELECT id, product_id, variation_id, quantity
    FROM tbl_supplier_return_items
    WHERE supplier_return_id = p_supplier_return_id
    ORDER BY id;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = 1;

  IF p_supplier_return_id IS NULL OR p_supplier_return_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_return_id is required';
  END IF;

  SELECT status, supplier_id, return_date, total_cost INTO v_status, v_supplier_id, v_received_at, v_total_cost
  FROM tbl_supplier_returns
  WHERE id = p_supplier_return_id
  LIMIT 1;

  IF v_status IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier return not found';
  END IF;

  IF v_status <> 'DRAFT' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only DRAFT supplier returns can be posted';
  END IF;

  IF p_posted_by_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_user_accounts WHERE id = p_posted_by_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'User not found';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_supplier_return_items WHERE supplier_return_id = p_supplier_return_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cannot post a supplier return with no items';
  END IF;

  -- Pre-check: ensure sufficient stock exists for all items.
  -- Prefer variation stock when variation_id is set.
  BEGIN
    DECLARE v_check_done INT DEFAULT 0;
    DECLARE v_check_product_id INT;
    DECLARE v_check_variation_id INT;
    DECLARE v_check_qty INT;
    DECLARE cur2 CURSOR FOR
      SELECT product_id, variation_id, SUM(quantity)
      FROM tbl_supplier_return_items
      WHERE supplier_return_id = p_supplier_return_id
      GROUP BY product_id, variation_id;
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_check_done = 1;

    OPEN cur2;
    read_loop2: LOOP
      FETCH cur2 INTO v_check_product_id, v_check_variation_id, v_check_qty;
      IF v_check_done = 1 THEN
        LEAVE read_loop2;
      END IF;

      IF v_check_variation_id IS NOT NULL AND v_check_variation_id > 0 THEN
        SELECT COALESCE(quantity, 0) INTO v_available
        FROM tbl_product_variation_stocks
        WHERE variation_id = v_check_variation_id
        LIMIT 1;
      ELSE
        SELECT COALESCE(quantity, 0) INTO v_available
        FROM tbl_stocks
        WHERE product_id = v_check_product_id
        LIMIT 1;
      END IF;

      IF v_available < v_check_qty THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Insufficient stock to post supplier return';
      END IF;
    END LOOP;
    CLOSE cur2;
  END;

  -- Consume FIFO stock for each item.
  OPEN cur;
  read_loop: LOOP
    FETCH cur INTO v_item_id, v_product_id, v_variation_id, v_qty;
    IF done = 1 THEN
      LEAVE read_loop;
    END IF;

    IF v_variation_id IS NOT NULL AND v_variation_id > 0 THEN
      CALL sp_variation_stock_consume_fifo(v_variation_id, v_qty, 'return', 'supplier_return', p_supplier_return_id);
    ELSE
      CALL sp_stock_consume_fifo(v_product_id, v_qty, 'return', 'supplier_return', p_supplier_return_id);
    END IF;
  END LOOP;
  CLOSE cur;

  UPDATE tbl_supplier_returns
  SET
    status = 'POSTED',
    posted_by_user_id = p_posted_by_user_id,
    posted_at = NOW(),
    updated_at = NOW()
  WHERE id = p_supplier_return_id;

  -- Create supplier credit for this return (base currency) and reduce supplier A/P.
  IF v_total_cost IS NOT NULL AND v_total_cost > 0 THEN
    IF NOT EXISTS (
      SELECT 1
      FROM tbl_supplier_credits
      WHERE source_type = 'supplier_return' AND source_id = p_supplier_return_id
      LIMIT 1
    ) THEN
      INSERT INTO tbl_supplier_credits(
        supplier_id,
        source_type,
        source_id,
        credit_date,
        amount,
        amount_remaining,
        notes,
        created_by_user_id,
        created_at
      ) VALUES (
        v_supplier_id,
        'supplier_return',
        p_supplier_return_id,
        IFNULL(v_received_at, NOW()),
        ROUND(v_total_cost, 2),
        ROUND(v_total_cost, 2),
        CONCAT('Credit from Supplier Return #', p_supplier_return_id),
        p_posted_by_user_id,
        NOW()
      );

      UPDATE tbl_suppliers
      SET ap_balance = ROUND(ap_balance - v_total_cost, 2)
      WHERE id = v_supplier_id;
    END IF;
  END IF;

  SELECT p_supplier_return_id AS supplier_return_id;
END$$

-- Post a supplier return without consuming stock (useful for rejected-at-receiving returns).
CREATE PROCEDURE `sp_sr_post_no_stock`(
  IN p_supplier_return_id BIGINT,
  IN p_posted_by_user_id INT
)
BEGIN
  DECLARE v_status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_supplier_id INT;
  DECLARE v_total_cost DECIMAL(12,2);
  DECLARE v_received_at DATETIME;

  IF p_supplier_return_id IS NULL OR p_supplier_return_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_return_id is required';
  END IF;

  SELECT status, supplier_id, return_date, total_cost INTO v_status, v_supplier_id, v_received_at, v_total_cost
  FROM tbl_supplier_returns
  WHERE id = p_supplier_return_id
  LIMIT 1;

  IF v_status IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier return not found';
  END IF;

  IF v_status <> 'DRAFT' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only DRAFT supplier returns can be posted';
  END IF;

  IF p_posted_by_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_user_accounts WHERE id = p_posted_by_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'User not found';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_supplier_return_items WHERE supplier_return_id = p_supplier_return_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cannot post a supplier return with no items';
  END IF;

  UPDATE tbl_supplier_returns
  SET
    status = 'POSTED',
    posted_by_user_id = p_posted_by_user_id,
    posted_at = NOW(),
    updated_at = NOW()
  WHERE id = p_supplier_return_id;

  IF v_total_cost IS NOT NULL AND v_total_cost > 0 THEN
    IF NOT EXISTS (
      SELECT 1
      FROM tbl_supplier_credits
      WHERE source_type = 'supplier_return' AND source_id = p_supplier_return_id
      LIMIT 1
    ) THEN
      INSERT INTO tbl_supplier_credits(
        supplier_id,
        source_type,
        source_id,
        credit_date,
        amount,
        amount_remaining,
        notes,
        created_by_user_id,
        created_at
      ) VALUES (
        v_supplier_id,
        'supplier_return',
        p_supplier_return_id,
        IFNULL(v_received_at, NOW()),
        ROUND(v_total_cost, 2),
        ROUND(v_total_cost, 2),
        CONCAT('Credit from Supplier Return #', p_supplier_return_id),
        p_posted_by_user_id,
        NOW()
      );

      UPDATE tbl_suppliers
      SET ap_balance = ROUND(ap_balance - v_total_cost, 2)
      WHERE id = v_supplier_id;
    END IF;
  END IF;

  SELECT p_supplier_return_id AS supplier_return_id;
END$$

CREATE PROCEDURE `sp_sr_void`(
  IN p_supplier_return_id BIGINT,
  IN p_voided_by_user_id INT
)
BEGIN
  DECLARE v_status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  IF p_supplier_return_id IS NULL OR p_supplier_return_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_return_id is required';
  END IF;

  SELECT status INTO v_status
  FROM tbl_supplier_returns
  WHERE id = p_supplier_return_id
  LIMIT 1;

  IF v_status IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier return not found';
  END IF;

  IF v_status <> 'DRAFT' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only DRAFT supplier returns can be voided (for now)';
  END IF;

  IF p_voided_by_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_user_accounts WHERE id = p_voided_by_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'User not found';
  END IF;

  UPDATE tbl_supplier_returns
  SET
    status = 'VOID',
    updated_at = NOW()
  WHERE id = p_supplier_return_id;

  SELECT p_supplier_return_id AS supplier_return_id;
END$$

CREATE PROCEDURE `sp_sr_delete`(
  IN p_supplier_return_id BIGINT
)
BEGIN
  DECLARE v_status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  IF p_supplier_return_id IS NULL OR p_supplier_return_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_return_id is required';
  END IF;

  SELECT status INTO v_status
  FROM tbl_supplier_returns
  WHERE id = p_supplier_return_id
  LIMIT 1;

  IF v_status IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier return not found';
  END IF;

  IF v_status <> 'DRAFT' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Can only delete DRAFT supplier returns';
  END IF;

  DELETE FROM tbl_supplier_returns WHERE id = p_supplier_return_id;

  SELECT p_supplier_return_id AS supplier_return_id;
END$$

DELIMITER ;

-- Verify stored procedures exist:
SHOW PROCEDURE STATUS WHERE Db = DATABASE() AND Name LIKE 'sp_sr_%';



-- ===================================================================
-- SOURCE: D:\POS\nextjs_pos\sql\proforma-invoices\000_complete_setup.sql
-- Notes:  Proforma Invoices: complete setup (tables + stored procedures + default template)
-- ===================================================================
-- 000_complete_setup.sql
-- Proforma invoice generator: tables + stored procedures + template enum support
-- Run this on your MySQL/MariaDB database.

-- -----------------------------
-- Document templates (ensure enum supports proforma_invoice)
-- -----------------------------

CREATE TABLE IF NOT EXISTS tbl_document_templates (
  id BIGINT NOT NULL AUTO_INCREMENT,
  template_type ENUM('invoice','quotation','receipt','purchase_order','supplier_return','proforma_invoice') NOT NULL,
  name VARCHAR(191) NOT NULL,
  slug VARCHAR(191) NOT NULL,
  project_json LONGTEXT NOT NULL,
  exported_html LONGTEXT NULL,
  is_default TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_template_type_slug (template_type, slug),
  KEY idx_template_type (template_type),
  KEY idx_template_default (template_type, is_default)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP PROCEDURE IF EXISTS `sp_pi_ensure_document_templates_enum`;

DELIMITER $$
CREATE PROCEDURE `sp_pi_ensure_document_templates_enum`()
BEGIN
  DECLARE v_coltype TEXT;
  DECLARE v_new_coltype TEXT;

  SELECT COLUMN_TYPE INTO v_coltype
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'tbl_document_templates'
    AND COLUMN_NAME = 'template_type'
  LIMIT 1;

  IF v_coltype IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'tbl_document_templates not found';
  END IF;

  IF v_coltype NOT LIKE "%proforma_invoice%" THEN
    IF v_coltype LIKE 'enum(%' THEN
      SET v_new_coltype = CONCAT(SUBSTRING(v_coltype, 1, LENGTH(v_coltype) - 1), ", 'proforma_invoice')");
      SET @sql := CONCAT('ALTER TABLE tbl_document_templates MODIFY COLUMN template_type ', v_new_coltype, ' NOT NULL');
    ELSE
      SET @sql := "ALTER TABLE tbl_document_templates MODIFY COLUMN template_type ENUM('invoice','quotation','receipt','purchase_order','supplier_return','proforma_invoice') NOT NULL";
    END IF;
    PREPARE stmt FROM @sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END$$
DELIMITER ;

CALL sp_pi_ensure_document_templates_enum();
DROP PROCEDURE IF EXISTS `sp_pi_ensure_document_templates_enum`;

-- -----------------------------
-- Tables
-- -----------------------------

CREATE TABLE IF NOT EXISTS `tbl_proforma_invoices` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `proforma_number` VARCHAR(100) NOT NULL,
  `customer_id` INT NULL,
  `source_quotation_id` BIGINT NULL,

  `issue_date` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `valid_until` DATE NULL,

  `status` ENUM('DRAFT','ISSUED','CANCELLED') NOT NULL DEFAULT 'DRAFT',

  `subtotal` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `discount_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `tax_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `total_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `notes` TEXT NULL,
  `terms` TEXT NULL,

  `created_by_user_id` INT NULL,
  `updated_by_user_id` INT NULL,

  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_proforma_number` (`proforma_number`),
  UNIQUE KEY `uq_proforma_source_quote` (`source_quotation_id`),

  KEY `idx_pi_customer` (`customer_id`),
  KEY `idx_pi_status` (`status`),
  KEY `idx_pi_issue_date` (`issue_date`),

  CONSTRAINT `fk_pi_customer`
    FOREIGN KEY (`customer_id`) REFERENCES `tbl_customers`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION,
  CONSTRAINT `fk_pi_created_by`
    FOREIGN KEY (`created_by_user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION,
  CONSTRAINT `fk_pi_updated_by`
    FOREIGN KEY (`updated_by_user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION,
  CONSTRAINT `fk_pi_source_quote`
    FOREIGN KEY (`source_quotation_id`) REFERENCES `tbl_quotations`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tbl_proforma_invoice_items` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `proforma_invoice_id` BIGINT NOT NULL,

  `product_id` INT NULL,
  `variation_id` INT NULL,

  `description` VARCHAR(255) NULL,

  `quantity` DECIMAL(12,2) NOT NULL DEFAULT 1.00,
  `unit_price` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `line_total` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),

  KEY `idx_pi_items_pi` (`proforma_invoice_id`),
  KEY `idx_pi_items_product` (`product_id`),
  KEY `idx_pi_items_variation` (`variation_id`),

  CONSTRAINT `fk_pi_items_pi`
    FOREIGN KEY (`proforma_invoice_id`) REFERENCES `tbl_proforma_invoices`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `fk_pi_items_product`
    FOREIGN KEY (`product_id`) REFERENCES `tbl_products`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT `fk_pi_items_variation`
    FOREIGN KEY (`variation_id`) REFERENCES `tbl_product_variations`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------
-- Stored procedures
-- -----------------------------

DROP PROCEDURE IF EXISTS `sp_pi_recalc_totals`;
DROP PROCEDURE IF EXISTS `sp_pi_create`;
DROP PROCEDURE IF EXISTS `sp_pi_update_header`;
DROP PROCEDURE IF EXISTS `sp_pi_add_item`;
DROP PROCEDURE IF EXISTS `sp_pi_update_item`;
DROP PROCEDURE IF EXISTS `sp_pi_remove_item`;
DROP PROCEDURE IF EXISTS `sp_pi_get_by_id`;
DROP PROCEDURE IF EXISTS `sp_pi_list`;
DROP PROCEDURE IF EXISTS `sp_pi_set_status`;
DROP PROCEDURE IF EXISTS `sp_quote_convert_to_proforma`;

DELIMITER $$

CREATE PROCEDURE `sp_pi_recalc_totals`(
  IN p_proforma_invoice_id BIGINT
)
BEGIN
  DECLARE v_subtotal DECIMAL(12,2);
  DECLARE v_discount DECIMAL(12,2);
  DECLARE v_tax DECIMAL(12,2);

  IF NOT EXISTS (SELECT 1 FROM tbl_proforma_invoices h WHERE h.id = p_proforma_invoice_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Proforma invoice not found';
  END IF;

  SELECT IFNULL(SUM(i.line_total), 0.00) INTO v_subtotal
  FROM tbl_proforma_invoice_items i
  WHERE i.proforma_invoice_id = p_proforma_invoice_id;

  SELECT discount_amount, tax_amount INTO v_discount, v_tax
  FROM tbl_proforma_invoices
  WHERE id = p_proforma_invoice_id;

  UPDATE tbl_proforma_invoices
  SET
    subtotal = IFNULL(v_subtotal, 0.00),
    total_amount = (IFNULL(v_subtotal, 0.00) - IFNULL(v_discount, 0.00) + IFNULL(v_tax, 0.00)),
    updated_at = NOW()
  WHERE id = p_proforma_invoice_id;

  SELECT
    id AS proforma_invoice_id,
    proforma_number,
    subtotal,
    discount_amount,
    tax_amount,
    total_amount
  FROM tbl_proforma_invoices
  WHERE id = p_proforma_invoice_id
  LIMIT 1;
END$$

CREATE PROCEDURE `sp_pi_create`(
  IN p_customer_id INT,
  IN p_valid_until DATE,
  IN p_notes TEXT,
  IN p_terms TEXT,
  IN p_created_by_user_id INT
)
BEGIN
  DECLARE v_new_id BIGINT;
  DECLARE v_number VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_ym VARCHAR(6) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  SET v_ym = DATE_FORMAT(NOW(), '%Y%m');

  INSERT INTO tbl_proforma_invoices(
    proforma_number,
    customer_id,
    source_quotation_id,
    issue_date,
    valid_until,
    status,
    subtotal,
    discount_amount,
    tax_amount,
    total_amount,
    notes,
    terms,
    created_by_user_id,
    updated_by_user_id,
    created_at,
    updated_at
  ) VALUES (
    'TMP',
    p_customer_id,
    NULL,
    NOW(),
    p_valid_until,
    'DRAFT',
    0.00,
    0.00,
    0.00,
    0.00,
    p_notes,
    p_terms,
    p_created_by_user_id,
    p_created_by_user_id,
    NOW(),
    NOW()
  );

  SET v_new_id = LAST_INSERT_ID();
  SET v_number = CONCAT('PI-', v_ym, '-', LPAD(v_new_id, 6, '0'));

  UPDATE tbl_proforma_invoices
  SET proforma_number = v_number
  WHERE id = v_new_id;

  SELECT v_new_id AS proforma_invoice_id, v_number AS proforma_number;
END$$

CREATE PROCEDURE `sp_pi_update_header`(
  IN p_proforma_invoice_id BIGINT,
  IN p_customer_id INT,
  IN p_valid_until DATE,
  IN p_notes TEXT,
  IN p_terms TEXT,
  IN p_discount_amount DECIMAL(12,2),
  IN p_tax_amount DECIMAL(12,2),
  IN p_updated_by_user_id INT
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_proforma_invoices h WHERE h.id = p_proforma_invoice_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Proforma invoice not found';
  END IF;

  UPDATE tbl_proforma_invoices
  SET
    customer_id = CASE WHEN p_customer_id IS NULL THEN customer_id ELSE p_customer_id END,
    valid_until = COALESCE(p_valid_until, valid_until),
    notes = COALESCE(p_notes, notes),
    terms = COALESCE(p_terms, terms),
    discount_amount = COALESCE(p_discount_amount, discount_amount),
    tax_amount = COALESCE(p_tax_amount, tax_amount),
    updated_by_user_id = COALESCE(p_updated_by_user_id, updated_by_user_id),
    updated_at = NOW()
  WHERE id = p_proforma_invoice_id;

  CALL sp_pi_recalc_totals(p_proforma_invoice_id);
END$$

CREATE PROCEDURE `sp_pi_add_item`(
  IN p_proforma_invoice_id BIGINT,
  IN p_product_id INT,
  IN p_variation_id INT,
  IN p_description VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_quantity DECIMAL(12,2),
  IN p_unit_price DECIMAL(12,2)
)
BEGIN
  DECLARE v_qty DECIMAL(12,2);
  DECLARE v_price DECIMAL(12,2);

  IF NOT EXISTS (SELECT 1 FROM tbl_proforma_invoices h WHERE h.id = p_proforma_invoice_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Proforma invoice not found';
  END IF;

  SET v_qty = IFNULL(p_quantity, 1.00);
  IF v_qty <= 0 THEN SET v_qty = 1.00; END IF;

  SET v_price = IFNULL(p_unit_price, 0.00);

  IF p_product_id IS NULL AND p_variation_id IS NULL AND (p_description IS NULL OR p_description = '') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Item must have product/variation or description';
  END IF;

  INSERT INTO tbl_proforma_invoice_items(
    proforma_invoice_id,
    product_id,
    variation_id,
    description,
    quantity,
    unit_price,
    line_total,
    created_at,
    updated_at
  ) VALUES (
    p_proforma_invoice_id,
    p_product_id,
    p_variation_id,
    NULLIF(p_description, ''),
    v_qty,
    v_price,
    (v_qty * v_price),
    NOW(),
    NOW()
  );

  CALL sp_pi_recalc_totals(p_proforma_invoice_id);
END$$

CREATE PROCEDURE `sp_pi_update_item`(
  IN p_item_id BIGINT,
  IN p_description VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_quantity DECIMAL(12,2),
  IN p_unit_price DECIMAL(12,2)
)
BEGIN
  DECLARE v_pi_id BIGINT;
  DECLARE v_qty DECIMAL(12,2);
  DECLARE v_price DECIMAL(12,2);

  SELECT proforma_invoice_id INTO v_pi_id
  FROM tbl_proforma_invoice_items
  WHERE id = p_item_id
  LIMIT 1;

  IF v_pi_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Proforma invoice item not found';
  END IF;

  SET v_qty = COALESCE(p_quantity, (SELECT quantity FROM tbl_proforma_invoice_items WHERE id = p_item_id));
  IF v_qty <= 0 THEN SET v_qty = 1.00; END IF;

  SET v_price = COALESCE(p_unit_price, (SELECT unit_price FROM tbl_proforma_invoice_items WHERE id = p_item_id));

  UPDATE tbl_proforma_invoice_items
  SET
    description = CASE WHEN p_description IS NULL THEN description ELSE NULLIF(p_description, '') END,
    quantity = v_qty,
    unit_price = v_price,
    line_total = (v_qty * v_price),
    updated_at = NOW()
  WHERE id = p_item_id;

  CALL sp_pi_recalc_totals(v_pi_id);
END$$

CREATE PROCEDURE `sp_pi_remove_item`(
  IN p_item_id BIGINT
)
BEGIN
  DECLARE v_pi_id BIGINT;

  SELECT proforma_invoice_id INTO v_pi_id
  FROM tbl_proforma_invoice_items
  WHERE id = p_item_id
  LIMIT 1;

  IF v_pi_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Proforma invoice item not found';
  END IF;

  DELETE FROM tbl_proforma_invoice_items WHERE id = p_item_id;

  CALL sp_pi_recalc_totals(v_pi_id);
END$$

CREATE PROCEDURE `sp_pi_get_by_id`(
  IN p_proforma_invoice_id BIGINT
)
BEGIN
  SELECT
    h.*,
    c.name AS customer_name,
    c.phone AS customer_phone,
    c.email AS customer_email,
    c.address AS customer_address
  FROM tbl_proforma_invoices h
  LEFT JOIN tbl_customers c ON c.id = h.customer_id
  WHERE h.id = p_proforma_invoice_id
  LIMIT 1;

  SELECT
    i.*,
    p.name AS product_name,
    p.sku AS product_sku,
    v.sku AS variation_sku,
    v.size AS variation_size,
    v.color AS variation_color,
    v.material AS variation_material
  FROM tbl_proforma_invoice_items i
  LEFT JOIN tbl_products p ON p.id = i.product_id
  LEFT JOIN tbl_product_variations v ON v.id = i.variation_id
  WHERE i.proforma_invoice_id = p_proforma_invoice_id
  ORDER BY i.id ASC;
END$$

CREATE PROCEDURE `sp_pi_list`(
  IN p_page INT,
  IN p_limit INT,
  IN p_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_status VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
)
BEGIN
  DECLARE v_page INT;
  DECLARE v_limit INT;
  DECLARE v_offset INT;
  DECLARE v_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_status VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

  SET v_page = IFNULL(p_page, 1);
  SET v_limit = IFNULL(p_limit, 10);

  IF v_page < 1 THEN SET v_page = 1; END IF;
  IF v_limit < 1 THEN SET v_limit = 10; END IF;
  IF v_limit > 200 THEN SET v_limit = 200; END IF;

  SET v_offset = (v_page - 1) * v_limit;
  SET v_search = NULLIF(p_search, '');
  SET v_status = NULLIF(p_status, '');

  SELECT
    h.id,
    h.proforma_number,
    h.issue_date,
    h.valid_until,
    h.status,
    h.total_amount,
    h.created_at,
    c.name AS customer_name,
    c.phone AS customer_phone
  FROM tbl_proforma_invoices h
  LEFT JOIN tbl_customers c ON c.id = h.customer_id
  WHERE
    (v_status IS NULL OR h.status = v_status)
    AND (
      v_search IS NULL
      OR h.proforma_number LIKE CONCAT('%', v_search, '%')
      OR c.name LIKE CONCAT('%', v_search, '%')
      OR c.phone LIKE CONCAT('%', v_search, '%')
    )
  ORDER BY h.created_at DESC
  LIMIT v_limit OFFSET v_offset;

  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS page_limit,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_proforma_invoices h
  LEFT JOIN tbl_customers c ON c.id = h.customer_id
  WHERE
    (v_status IS NULL OR h.status = v_status)
    AND (
      v_search IS NULL
      OR h.proforma_number LIKE CONCAT('%', v_search, '%')
      OR c.name LIKE CONCAT('%', v_search, '%')
      OR c.phone LIKE CONCAT('%', v_search, '%')
    );
END$$

CREATE PROCEDURE `sp_pi_set_status`(
  IN p_proforma_invoice_id BIGINT,
  IN p_status VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_updated_by_user_id INT
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_proforma_invoices h WHERE h.id = p_proforma_invoice_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Proforma invoice not found';
  END IF;

  IF p_status IS NULL OR p_status = '' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Status is required';
  END IF;

  UPDATE tbl_proforma_invoices
  SET
    status = p_status,
    updated_by_user_id = COALESCE(p_updated_by_user_id, updated_by_user_id),
    updated_at = NOW()
  WHERE id = p_proforma_invoice_id;

  SELECT id AS proforma_invoice_id, status FROM tbl_proforma_invoices WHERE id = p_proforma_invoice_id LIMIT 1;
END$$

-- Converts an existing quotation into a proforma invoice (1:1)
CREATE PROCEDURE `sp_quote_convert_to_proforma`(
  IN p_quotation_id BIGINT,
  IN p_created_by_user_id INT
)
BEGIN
  DECLARE v_customer_id INT;
  DECLARE v_notes TEXT;
  DECLARE v_terms TEXT;
  DECLARE v_valid_until DATE;
  DECLARE v_discount DECIMAL(12,2);
  DECLARE v_tax DECIMAL(12,2);

  DECLARE v_pi_id BIGINT;

  IF NOT EXISTS (SELECT 1 FROM tbl_quotations q WHERE q.id = p_quotation_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Quotation not found';
  END IF;

  IF EXISTS (SELECT 1 FROM tbl_proforma_invoices h WHERE h.source_quotation_id = p_quotation_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Quotation already converted to proforma invoice';
  END IF;

  SELECT customer_id, notes, terms, valid_until, discount_amount, tax_amount
  INTO v_customer_id, v_notes, v_terms, v_valid_until, v_discount, v_tax
  FROM tbl_quotations
  WHERE id = p_quotation_id
  LIMIT 1;

  -- Create header
  CALL sp_pi_create(v_customer_id, v_valid_until, v_notes, v_terms, p_created_by_user_id);

  -- Use connection-scoped last insert id
  SET v_pi_id = LAST_INSERT_ID();

  UPDATE tbl_proforma_invoices
  SET
    source_quotation_id = p_quotation_id,
    discount_amount = IFNULL(v_discount, 0.00),
    tax_amount = IFNULL(v_tax, 0.00),
    updated_at = NOW()
  WHERE id = v_pi_id;

  -- Copy items
  INSERT INTO tbl_proforma_invoice_items(
    proforma_invoice_id,
    product_id,
    variation_id,
    description,
    quantity,
    unit_price,
    line_total,
    created_at,
    updated_at
  )
  SELECT
    v_pi_id,
    i.product_id,
    i.variation_id,
    i.description,
    i.quantity,
    i.unit_price,
    i.line_total,
    NOW(),
    NOW()
  FROM tbl_quotation_items i
  WHERE i.quotation_id = p_quotation_id;

  CALL sp_pi_recalc_totals(v_pi_id);

  UPDATE tbl_quotations
  SET status = 'CONVERTED', updated_by_user_id = p_created_by_user_id, updated_at = NOW()
  WHERE id = p_quotation_id;

  SELECT v_pi_id AS proforma_invoice_id;
END$$

DELIMITER ;

-- -----------------------------
-- Seed a simple default template (exported_html)
-- -----------------------------

INSERT INTO tbl_document_templates (template_type, name, slug, project_json, exported_html, is_default, is_active)
SELECT
  'proforma_invoice',
  'Proforma Invoice - Classic',
  'classic',
  '{"pages":[{"name":"Proforma Invoice","component":"<div style=\"font-family: Arial, sans-serif; padding: 24px;\">\n  <div style=\"display:flex; justify-content: space-between; align-items:flex-start;\">\n    <div>\n      <h1 style=\"margin:0;\">PROFORMA INVOICE</h1>\n      <div style=\"color:#666;\">No: {{proforma_number}}</div>\n      <div style=\"color:#666;\">Date: {{issue_date}}</div>\n      <div style=\"color:#666;\">Valid Until: {{valid_until}}</div>\n    </div>\n    <div style=\"text-align:right;\">\n      <div style=\"font-weight:700;\">{{company_name}}</div>\n      <div style=\"color:#666;\">{{company_address}}</div>\n      <div style=\"color:#666;\">{{company_phone}}</div>\n    </div>\n  </div>\n\n  <hr style=\"margin:16px 0;\"/>\n\n  <div style=\"font-weight:700;\">Bill To</div>\n  <div>{{customer_name}}</div>\n  <div style=\"color:#666;\">{{customer_phone}}</div>\n  <div style=\"color:#666;\">{{customer_address}}</div>\n\n  <table style=\"width:100%; border-collapse: collapse; margin-top:16px;\">\n    <thead>\n      <tr>\n        <th style=\"text-align:left; border-bottom:1px solid #ddd; padding:8px;\">Item</th>\n        <th style=\"text-align:right; border-bottom:1px solid #ddd; padding:8px;\">Qty</th>\n        <th style=\"text-align:right; border-bottom:1px solid #ddd; padding:8px;\">Price</th>\n        <th style=\"text-align:right; border-bottom:1px solid #ddd; padding:8px;\">Total</th>\n      </tr>\n    </thead>\n    <tbody>\n      {{items}}\n    </tbody>\n  </table>\n\n  <div style=\"display:flex; justify-content:flex-end; margin-top:16px;\">\n    <div style=\"min-width: 260px;\">\n      <div style=\"display:flex; justify-content:space-between; padding:4px 0;\"><span>Subtotal</span><span>{{subtotal}}</span></div>\n      <div style=\"display:flex; justify-content:space-between; padding:4px 0;\"><span>Discount</span><span>{{discount_amount}}</span></div>\n      <div style=\"display:flex; justify-content:space-between; padding:4px 0;\"><span>Tax</span><span>{{tax_amount}}</span></div>\n      <div style=\"display:flex; justify-content:space-between; padding:4px 0; font-weight:700;\"><span>Grand Total</span><span>{{total_amount}}</span></div>\n    </div>\n  </div>\n\n  <div style=\"margin-top:18px; color:#666; font-size:12px; white-space:pre-wrap;\">{{notes}}</div>\n</div>"}]}' ,
  '<div style="font-family: Arial, sans-serif; padding: 24px;">\n  <div style="display:flex; justify-content: space-between; align-items:flex-start;">\n    <div>\n      <h1 style="margin:0;">PROFORMA INVOICE</h1>\n      <div style="color:#666;">No: {{proforma_number}}</div>\n      <div style="color:#666;">Date: {{issue_date}}</div>\n      <div style="color:#666;">Valid Until: {{valid_until}}</div>\n    </div>\n    <div style="text-align:right;">\n      <div style="font-weight:700;">{{company_name}}</div>\n      <div style="color:#666;">{{company_address}}</div>\n      <div style="color:#666;">{{company_phone}}</div>\n    </div>\n  </div>\n\n  <hr style="margin:16px 0;"/>\n\n  <div style="font-weight:700;">Bill To</div>\n  <div>{{customer_name}}</div>\n  <div style="color:#666;">{{customer_phone}}</div>\n  <div style="color:#666;">{{customer_address}}</div>\n\n  <table style="width:100%; border-collapse: collapse; margin-top:16px;">\n    <thead>\n      <tr>\n        <th style="text-align:left; border-bottom:1px solid #ddd; padding:8px;">Item</th>\n        <th style="text-align:right; border-bottom:1px solid #ddd; padding:8px;">Qty</th>\n        <th style="text-align:right; border-bottom:1px solid #ddd; padding:8px;">Price</th>\n        <th style="text-align:right; border-bottom:1px solid #ddd; padding:8px;">Total</th>\n      </tr>\n    </thead>\n    <tbody>\n      {{items}}\n    </tbody>\n  </table>\n\n  <div style="display:flex; justify-content:flex-end; margin-top:16px;">\n    <div style="min-width: 260px;">\n      <div style="display:flex; justify-content:space-between; padding:4px 0;"><span>Subtotal</span><span>{{subtotal}}</span></div>\n      <div style="display:flex; justify-content:space-between; padding:4px 0;"><span>Discount</span><span>{{discount_amount}}</span></div>\n      <div style="display:flex; justify-content:space-between; padding:4px 0;"><span>Tax</span><span>{{tax_amount}}</span></div>\n      <div style="display:flex; justify-content:space-between; padding:4px 0; font-weight:700;"><span>Grand Total</span><span>{{total_amount}}</span></div>\n    </div>\n  </div>\n\n  <div style="margin-top:18px; color:#666; font-size:12px; white-space:pre-wrap;">{{notes}}</div>\n</div>',
  1,
  1
WHERE NOT EXISTS (
  SELECT 1 FROM tbl_document_templates
  WHERE template_type = 'proforma_invoice' AND slug = 'classic'
);



-- ===================================================================
-- MANUAL / REFERENCE SCRIPTS  (NOT auto-executed by this import file)
-- ===================================================================
--
-- users/003_super_admin_manual_insert_template.sql
--   Template for inserting the FIRST super_admin user account.
--   Run manually after import to bootstrap the admin login.
--   Roles are already seeded above; only the user INSERT is needed.
--
-- fixes/2026-02-18_fix_stock_batches_zero_received_at.sql
--   One-time fix for zero received_at values in tbl_stock_batches.
--   Only needed on existing databases that have this data issue.
--
-- users/001_users_rename_to_user_prefix.sql
--   Old-database migration: renames legacy user tables.
--   NOT needed for fresh installs (tables already use new naming).
--
-- customers/002_customers_drop_city_state_country_code.sql
-- customers/003_customers_drop_address_lines_postal_code.sql
--   Legacy migration helpers superseded by the idempotent
--   customers/003_customers_drop_structured_address.sql (included above).
-- ===================================================================

SET FOREIGN_KEY_CHECKS = 1;

-- ===================================================================
-- Import complete. Database is ready.
-- Generated: 2026-02-24
-- ===================================================================
