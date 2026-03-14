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
