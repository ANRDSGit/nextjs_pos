-- 002_grn_drafts_schema.sql
-- GRN Draft tables.
--
-- Creates:
--  - tbl_grn_drafts
--  - tbl_grn_draft_items
--
-- Notes:
-- - Drafts are per-user and autosaved from the UI.
-- - supplier_id can be NULL until selected.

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

  -- Existing item
  `variant_id` INT NULL,
  `product_id` INT NULL,

  -- New item fields (captured until finalization)
  `supplier_id` INT NULL,
  `product_name` VARCHAR(191) NULL,
  `category_id` INT NULL,
  `product_sku` VARCHAR(100) NULL,
  `product_barcode` VARCHAR(100) NULL,
  `variant_sku` VARCHAR(100) NULL,
  `size` VARCHAR(100) NULL,
  `color` VARCHAR(100) NULL,
  `material` VARCHAR(100) NULL,

  -- Quantities & pricing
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
