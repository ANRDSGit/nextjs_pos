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
