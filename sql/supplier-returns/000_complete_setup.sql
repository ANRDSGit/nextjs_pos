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
