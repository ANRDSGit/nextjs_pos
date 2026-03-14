-- 000_grn_schema.sql
-- GRN (Goods Received Note) tables.
--
-- Creates:
--  - tbl_grns
--  - tbl_grn_items
--
-- Notes:
-- - purchase_order_id / purchase_order_item_id are kept as INT NULL placeholders.
--   (FKs can be added later once PO tables exist.)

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

  -- Cost & selling price captured at receipt time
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
