-- =====================================================
-- Supplier Invoice System - Complete Setup Script
-- =====================================================
-- Creates:
--  - tbl_supplier_invoices
--  - tbl_supplier_invoice_items
--  - tbl_supplier_invoice_charges
--  - tbl_supplier_invoice_purchase_orders
--  - tbl_supplier_invoice_grns
--
-- And stored procedures:
--  - sp_si_create
--  - sp_si_add_item
--  - sp_si_add_charge
--  - sp_si_link_po
--  - sp_si_recompute_totals
--  - sp_si_get
--  - sp_si_list
--  - sp_si_post
--  - sp_si_void
--  - sp_si_delete
-- =====================================================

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

  -- Optional override for costing VAT treatment when converting invoice -> GRN
  -- NULL = use global business default
  `vat_reclaimable_override` TINYINT(1) NULL DEFAULT NULL,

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

-- Add payment-tracking columns on existing databases (CREATE TABLE IF NOT EXISTS won't add them).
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

-- Add VAT override column on existing databases
DROP PROCEDURE IF EXISTS `sp_si_try_add_vat_override_column`;

DELIMITER $$
CREATE PROCEDURE `sp_si_try_add_vat_override_column`()
BEGIN
  DECLARE v_exists INT DEFAULT 0;

  SELECT COUNT(*) INTO v_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'tbl_supplier_invoices' AND COLUMN_NAME = 'vat_reclaimable_override';

  IF v_exists = 0 THEN
    SET @sql := 'ALTER TABLE tbl_supplier_invoices ADD COLUMN vat_reclaimable_override TINYINT(1) NULL DEFAULT NULL';
    PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
  END IF;
END$$
DELIMITER ;

CALL sp_si_try_add_vat_override_column();
DROP PROCEDURE IF EXISTS `sp_si_try_add_vat_override_column`;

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
    -- Nothing to do if suppliers table is missing.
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
DROP PROCEDURE IF EXISTS `sp_supplier_payment_create`;
DROP PROCEDURE IF EXISTS `sp_supplier_credit_create_manual`;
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
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Can only add items to DRAFT supplier invoices';
  END IF;

  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity must be > 0';
  END IF;

  IF p_unit_price_net IS NULL OR p_unit_price_net < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'unit_price_net must be >= 0';
  END IF;

  IF p_vat_rate IS NULL OR p_vat_rate < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'vat_rate must be >= 0';
  END IF;

  -- Optional FK validations
  IF p_product_id IS NOT NULL AND p_product_id > 0 AND NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  IF p_variation_id IS NOT NULL AND p_variation_id > 0 AND NOT EXISTS (SELECT 1 FROM tbl_product_variations WHERE id = p_variation_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Variation not found';
  END IF;

  SET v_net = ROUND(p_quantity * p_unit_price_net, 2);
  SET v_vat = ROUND(v_net * (IFNULL(p_vat_rate, 0) / 100), 2);
  SET v_gross = ROUND(v_net + v_vat, 2);

  -- Merge duplicates (same item & pricing)
  SELECT id, quantity INTO v_existing_id, v_existing_qty
  FROM tbl_supplier_invoice_items
  WHERE supplier_invoice_id = p_supplier_invoice_id
    AND ((variation_id IS NULL AND p_variation_id IS NULL) OR variation_id = p_variation_id)
    AND ((product_id IS NULL AND p_product_id IS NULL) OR product_id = p_product_id)
    AND unit_price_net = p_unit_price_net
    AND vat_rate = IFNULL(p_vat_rate, 0)
    AND ((description IS NULL AND p_description IS NULL) OR description = p_description)
  ORDER BY id ASC
  LIMIT 1;

  IF v_existing_id IS NOT NULL THEN
    SET v_existing_qty = IFNULL(v_existing_qty, 0) + p_quantity;
    SET v_net = ROUND(v_existing_qty * p_unit_price_net, 2);
    SET v_vat = ROUND(v_net * (IFNULL(p_vat_rate, 0) / 100), 2);
    SET v_gross = ROUND(v_net + v_vat, 2);

    UPDATE tbl_supplier_invoice_items
    SET
      quantity = v_existing_qty,
      vat_amount = v_vat,
      line_total_net = v_net,
      line_total_gross = v_gross,
      updated_at = NOW()
    WHERE id = v_existing_id;

    SELECT v_existing_id AS supplier_invoice_item_id;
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
      NULLIF(p_product_id, 0),
      NULLIF(p_variation_id, 0),
      NULLIF(TRIM(p_description), ''),
      p_quantity,
      p_unit_price_net,
      IFNULL(p_vat_rate, 0.00),
      v_vat,
      v_net,
      v_gross,
      NOW(),
      NOW()
    );

    SELECT LAST_INSERT_ID() AS supplier_invoice_item_id;
  END IF;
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
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Can only add charges to DRAFT supplier invoices';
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

  IF p_allocation_method IS NULL OR (p_allocation_method COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SET p_allocation_method = 'BY_VALUE';
  END IF;

  IF (p_allocation_method COLLATE utf8mb4_unicode_ci) NOT IN (('BY_VALUE' COLLATE utf8mb4_unicode_ci), ('BY_QTY' COLLATE utf8mb4_unicode_ci)) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid allocation_method';
  END IF;

  SET v_vat = ROUND(p_amount_net * (IFNULL(p_vat_rate, 0) / 100), 2);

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
    IFNULL(p_vat_rate, 0.00),
    v_vat,
    p_allocation_method,
    NOW(),
    NOW()
  );

  SELECT LAST_INSERT_ID() AS supplier_invoice_charge_id;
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
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only DRAFT supplier invoices can be linked to purchase orders';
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

  INSERT IGNORE INTO tbl_supplier_invoice_purchase_orders(
    supplier_invoice_id,
    purchase_order_id,
    created_at
  ) VALUES (
    p_supplier_invoice_id,
    p_purchase_order_id,
    NOW()
  );

  SELECT p_supplier_invoice_id AS supplier_invoice_id, p_purchase_order_id AS purchase_order_id;
END$$

CREATE PROCEDURE `sp_si_recompute_totals`(
  IN p_supplier_invoice_id BIGINT
)
BEGIN
  DECLARE v_items_net DECIMAL(12,2);
  DECLARE v_items_tax DECIMAL(12,2);
  DECLARE v_chg_net DECIMAL(12,2);
  DECLARE v_chg_tax DECIMAL(12,2);

  IF p_supplier_invoice_id IS NULL OR p_supplier_invoice_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_invoice_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_supplier_invoices WHERE id = p_supplier_invoice_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier invoice not found';
  END IF;

  SELECT
    IFNULL(SUM(line_total_net), 0.00),
    IFNULL(SUM(vat_amount), 0.00)
  INTO v_items_net, v_items_tax
  FROM tbl_supplier_invoice_items
  WHERE supplier_invoice_id = p_supplier_invoice_id;

  SELECT
    IFNULL(SUM(amount_net), 0.00),
    IFNULL(SUM(vat_amount), 0.00)
  INTO v_chg_net, v_chg_tax
  FROM tbl_supplier_invoice_charges
  WHERE supplier_invoice_id = p_supplier_invoice_id;

  UPDATE tbl_supplier_invoices
  SET
    subtotal_net = v_items_net,
    tax_amount = ROUND(v_items_tax + v_chg_tax, 2),
    charges_net = v_chg_net,
    charges_tax = v_chg_tax,
    total_gross = ROUND(v_items_net + v_chg_net + v_items_tax + v_chg_tax, 2),
    updated_at = NOW()
  WHERE id = p_supplier_invoice_id;

  SELECT p_supplier_invoice_id AS supplier_invoice_id;
END$$

CREATE PROCEDURE `sp_si_refresh_balance`(
  IN p_supplier_invoice_id BIGINT
)
BEGIN
  DECLARE v_total DECIMAL(12,2);
  DECLARE v_paid DECIMAL(12,2);
  DECLARE v_credit DECIMAL(12,2);
  DECLARE v_due_raw DECIMAL(12,2);

  SELECT total_gross, paid_amount, credit_applied
  INTO v_total, v_paid, v_credit
  FROM tbl_supplier_invoices
  WHERE id = p_supplier_invoice_id
  LIMIT 1;

  IF v_total IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier invoice not found';
  END IF;

  SET v_due_raw = ROUND(IFNULL(v_total, 0.00) - IFNULL(v_paid, 0.00) - IFNULL(v_credit, 0.00), 2);

  UPDATE tbl_supplier_invoices
  SET
    balance_due = CASE WHEN v_due_raw < 0 THEN 0.00 ELSE v_due_raw END,
    payment_status = CASE
      WHEN v_due_raw < 0 THEN 'OVERPAID'
      WHEN v_due_raw = 0 THEN 'PAID'
      WHEN (IFNULL(v_paid, 0.00) + IFNULL(v_credit, 0.00)) = 0 THEN 'UNPAID'
      ELSE 'PARTIAL'
    END,
    updated_at = NOW()
  WHERE id = p_supplier_invoice_id;
END$$

CREATE PROCEDURE `sp_si_apply_available_credits`(
  IN p_supplier_invoice_id BIGINT
)
proc: BEGIN
  DECLARE v_supplier_id INT;
  DECLARE v_status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_due DECIMAL(12,2);
  DECLARE v_credit_id BIGINT;
  DECLARE v_credit_remaining DECIMAL(12,2);
  DECLARE v_apply DECIMAL(12,2);
  DECLARE done INT DEFAULT 0;

  DECLARE cur CURSOR FOR
    SELECT id, amount_remaining
    FROM tbl_supplier_credits
    WHERE supplier_id = v_supplier_id AND amount_remaining > 0
    ORDER BY credit_date ASC, id ASC;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = 1;

  SELECT supplier_id, status, balance_due
  INTO v_supplier_id, v_status, v_due
  FROM tbl_supplier_invoices
  WHERE id = p_supplier_invoice_id
  LIMIT 1;

  IF v_supplier_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier invoice not found';
  END IF;

  IF v_status <> 'POSTED' THEN
    -- Only apply credits to posted invoices
    LEAVE proc;
  END IF;

  IF v_due IS NULL OR v_due <= 0 THEN
    LEAVE proc;
  END IF;

  OPEN cur;
  read_loop: LOOP
    FETCH cur INTO v_credit_id, v_credit_remaining;
    IF done = 1 THEN
      LEAVE read_loop;
    END IF;

    IF v_due <= 0 THEN
      LEAVE read_loop;
    END IF;

    SET v_apply = LEAST(v_due, IFNULL(v_credit_remaining, 0.00));
    IF v_apply <= 0 THEN
      ITERATE read_loop;
    END IF;

    UPDATE tbl_supplier_credits
    SET amount_remaining = ROUND(amount_remaining - v_apply, 2)
    WHERE id = v_credit_id;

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

    UPDATE tbl_supplier_invoices
    SET credit_applied = ROUND(credit_applied + v_apply, 2)
    WHERE id = p_supplier_invoice_id;

    SET v_due = ROUND(v_due - v_apply, 2);
  END LOOP;
  CLOSE cur;

  CALL sp_si_refresh_balance(p_supplier_invoice_id);
END$$

CREATE PROCEDURE `sp_supplier_credit_create_manual`(
  IN p_supplier_id INT,
  IN p_credit_date DATETIME,
  IN p_amount DECIMAL(12,2),
  IN p_notes TEXT,
  IN p_created_by_user_id INT
)
BEGIN
  IF p_supplier_id IS NULL OR p_supplier_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_id is required';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'amount must be > 0';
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
    p_notes,
    p_created_by_user_id,
    NOW()
  );

  UPDATE tbl_suppliers
  SET ap_balance = ROUND(ap_balance - p_amount, 2)
  WHERE id = p_supplier_id;

  SELECT LAST_INSERT_ID() AS supplier_credit_id;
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
BEGIN
  DECLARE v_supplier_id INT;
  DECLARE v_invoice_status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_payment_id BIGINT;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'amount must be > 0';
  END IF;

  SET v_supplier_id = p_supplier_id;

  IF p_supplier_invoice_id IS NOT NULL AND p_supplier_invoice_id > 0 THEN
    SELECT supplier_id, status INTO v_supplier_id, v_invoice_status
    FROM tbl_supplier_invoices
    WHERE id = p_supplier_invoice_id
    LIMIT 1;

    IF v_supplier_id IS NULL THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier invoice not found';
    END IF;

    IF v_invoice_status <> 'POSTED' THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Can only record payments for POSTED invoices';
    END IF;
  END IF;

  IF v_supplier_id IS NULL OR v_supplier_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = v_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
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
    v_supplier_id,
    CASE WHEN p_supplier_invoice_id IS NOT NULL AND p_supplier_invoice_id > 0 THEN p_supplier_invoice_id ELSE NULL END,
    IFNULL(p_payment_date, NOW()),
    ROUND(p_amount, 2),
    CASE
      WHEN p_method IS NULL OR p_method = '' THEN 'OTHER'
      WHEN UPPER(p_method) IN ('CASH','BANK','CHEQUE','CARD','OTHER') THEN UPPER(p_method)
      ELSE 'OTHER'
    END,
    NULLIF(p_reference, ''),
    p_notes,
    p_created_by_user_id,
    NOW()
  );

  SET v_payment_id = LAST_INSERT_ID();

  -- Reduce A/P balance (cash out)
  UPDATE tbl_suppliers
  SET ap_balance = ROUND(ap_balance - p_amount, 2)
  WHERE id = v_supplier_id;

  -- If linked to an invoice, mark it as paid/partial.
  IF p_supplier_invoice_id IS NOT NULL AND p_supplier_invoice_id > 0 THEN
    UPDATE tbl_supplier_invoices
    SET paid_amount = ROUND(paid_amount + p_amount, 2)
    WHERE id = p_supplier_invoice_id;

    CALL sp_si_refresh_balance(p_supplier_invoice_id);
  ELSE
    -- Treat unallocated payment as a prepayment credit for future invoices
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
      'prepayment',
      v_payment_id,
      IFNULL(p_payment_date, NOW()),
      ROUND(p_amount, 2),
      ROUND(p_amount, 2),
      p_notes,
      p_created_by_user_id,
      NOW()
    );
  END IF;

  SELECT v_payment_id AS supplier_payment_id;
END$$

CREATE PROCEDURE `sp_si_get`(
  IN p_supplier_invoice_id BIGINT
)
BEGIN
  IF p_supplier_invoice_id IS NULL OR p_supplier_invoice_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_invoice_id is required';
  END IF;

  -- Header
  SELECT
    si.id,
    si.supplier_id,
    s.name AS supplier_name,
    si.invoice_number,
    si.invoice_date,
    si.due_date,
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
    si.posted_at,
    si.created_at,
    si.updated_at
  FROM tbl_supplier_invoices si
  INNER JOIN tbl_suppliers s ON s.id = si.supplier_id
  WHERE si.id = p_supplier_invoice_id
  LIMIT 1;

  -- Items
  SELECT
    i.id,
    i.supplier_invoice_id,
    i.product_id,
    p.name AS product_name,
    i.variation_id,
    v.sku AS variation_sku,
    i.description,
    i.quantity,
    i.unit_price_net,
    i.vat_rate,
    i.vat_amount,
    i.line_total_net,
    i.line_total_gross,
    i.created_at,
    i.updated_at
  FROM tbl_supplier_invoice_items i
  LEFT JOIN tbl_products p ON p.id = i.product_id
  LEFT JOIN tbl_product_variations v ON v.id = i.variation_id
  WHERE i.supplier_invoice_id = p_supplier_invoice_id
  ORDER BY i.id ASC;

  -- Charges
  SELECT
    c.id,
    c.supplier_invoice_id,
    c.name,
    c.amount_net,
    c.vat_rate,
    c.vat_amount,
    c.allocation_method,
    c.created_at,
    c.updated_at
  FROM tbl_supplier_invoice_charges c
  WHERE c.supplier_invoice_id = p_supplier_invoice_id
  ORDER BY c.id ASC;

  -- Linked POs
  SELECT
    l.purchase_order_id,
    po.po_number,
    po.status AS po_status,
    po.order_date
  FROM tbl_supplier_invoice_purchase_orders l
  INNER JOIN tbl_purchase_orders po ON po.id = l.purchase_order_id
  WHERE l.supplier_invoice_id = p_supplier_invoice_id
  ORDER BY l.purchase_order_id ASC;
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
  WHERE
    p_search IS NULL
    OR (si.invoice_number LIKE CONCAT('%', p_search, '%'))
    OR (s.name LIKE CONCAT('%', p_search, '%'));

  SET v_total_pages = CEIL(v_total / p_limit);
  IF v_total_pages < 1 THEN SET v_total_pages = 1; END IF;

  SELECT
    si.id,
    si.invoice_number,
    si.invoice_date,
    si.status,
    si.supplier_id,
    s.name AS supplier_name,
    si.currency_code,
    si.exchange_rate_to_base,
    si.total_gross,
    si.created_at
  FROM tbl_supplier_invoices si
  INNER JOIN tbl_suppliers s ON s.id = si.supplier_id
  WHERE
    p_search IS NULL
    OR (si.invoice_number LIKE CONCAT('%', p_search, '%'))
    OR (s.name LIKE CONCAT('%', p_search, '%'))
  ORDER BY si.created_at DESC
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
  DECLARE v_total DECIMAL(12,2);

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
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Posted-by user not found';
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

  -- Initialize balance fields
  CALL sp_si_refresh_balance(p_supplier_invoice_id);

  -- Increase supplier A/P by invoice total (base currency)
  SELECT supplier_id, total_gross INTO v_supplier_id, v_total
  FROM tbl_supplier_invoices
  WHERE id = p_supplier_invoice_id
  LIMIT 1;

  IF v_supplier_id IS NOT NULL THEN
    UPDATE tbl_suppliers
    SET ap_balance = ROUND(ap_balance + IFNULL(v_total, 0.00), 2)
    WHERE id = v_supplier_id;
  END IF;

  -- Auto-apply any existing supplier credits/prepayments to this invoice.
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
