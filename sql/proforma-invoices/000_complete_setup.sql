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
