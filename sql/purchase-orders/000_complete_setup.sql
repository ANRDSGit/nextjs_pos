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
