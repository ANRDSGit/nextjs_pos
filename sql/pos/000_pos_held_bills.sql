-- 000_pos_held_bills.sql
-- POS: Held/Suspended bills (parked carts) + split-bill support.
--
-- IMPORTANT (execution):
-- - Stored procedures contain internal `;` statements, so your SQL client MUST support
--   running scripts with a custom delimiter (the `DELIMITER $$` lines below).
-- - Run this file as a SCRIPT (not as a single statement, and not just a highlighted
--   snippet that omits the `DELIMITER` lines).
--   Examples:
--   - MySQL Workbench: use "Run SQL Script" (or Ctrl+Shift+Enter), not Ctrl+Enter.
--   - DBeaver: use "Execute Script".
--   - CLI: `mysql < 000_pos_held_bills.sql` or `mariadb < 000_pos_held_bills.sql`.
-- Creates:
--  - tbl_pos_held_bills
--  - tbl_pos_held_bill_items
--  - sp_pos_held_bill_create
--  - sp_pos_held_bill_add_item
--  - sp_pos_held_bill_list
--  - sp_pos_held_bill_get_by_id
--  - sp_pos_held_bill_delete
--  - sp_pos_held_bill_split_create
--  - sp_pos_held_bill_split_move_item

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

START TRANSACTION;

CREATE TABLE IF NOT EXISTS `tbl_pos_held_bills` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `bill_number` VARCHAR(100) NOT NULL,
  `label` VARCHAR(191) NULL,

  `customer_id` INT NULL,
  `user_id` INT NULL,

  `status` VARCHAR(30) NOT NULL DEFAULT 'held',

  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,
  `last_loaded_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  UNIQUE KEY `pos_held_bills_bill_number_unique` (`bill_number`),
  KEY `pos_held_bills_customer_index` (`customer_id`),
  KEY `pos_held_bills_user_index` (`user_id`),
  KEY `pos_held_bills_status_index` (`status`),
  KEY `pos_held_bills_created_at_index` (`created_at`),

  CONSTRAINT `fk_pos_held_bills_customer` FOREIGN KEY (`customer_id`) REFERENCES `tbl_customers`(`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_pos_held_bills_user` FOREIGN KEY (`user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tbl_pos_held_bill_items` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,

  `held_bill_id` BIGINT NOT NULL,

  `product_id` INT NOT NULL,
  `variation_id` INT NULL,

  `name` VARCHAR(191) NOT NULL,
  `barcode` VARCHAR(191) NULL,
  `variation_sku` VARCHAR(191) NULL,
  `variation_label` VARCHAR(191) NULL,

  `price` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `original_price` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `cost` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `quantity` INT NOT NULL DEFAULT 1,

  `discount_type` VARCHAR(20) NOT NULL DEFAULT 'fixed',
  `discount_value` DECIMAL(12,2) NOT NULL DEFAULT 0.00,

  `warranty_ids` LONGTEXT NULL,

  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  KEY `pos_held_bill_items_held_bill_index` (`held_bill_id`),
  KEY `pos_held_bill_items_product_index` (`product_id`),
  KEY `pos_held_bill_items_variation_index` (`variation_id`),

  CONSTRAINT `fk_pos_held_bill_items_held_bill` FOREIGN KEY (`held_bill_id`) REFERENCES `tbl_pos_held_bills`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

COMMIT;

DROP PROCEDURE IF EXISTS `sp_pos_held_bill_create`;
DROP PROCEDURE IF EXISTS `sp_pos_held_bill_add_item`;
DROP PROCEDURE IF EXISTS `sp_pos_held_bill_list`;
DROP PROCEDURE IF EXISTS `sp_pos_held_bill_get_by_id`;
DROP PROCEDURE IF EXISTS `sp_pos_held_bill_delete`;
DROP PROCEDURE IF EXISTS `sp_pos_held_bill_split_create`;
DROP PROCEDURE IF EXISTS `sp_pos_held_bill_split_move_item`;

-- Switch the statement delimiter for routine definitions.
DELIMITER $$

CREATE PROCEDURE `sp_pos_held_bill_create`(
  IN p_label VARCHAR(191),
  IN p_customer_id INT,
  IN p_user_id INT
)
BEGIN
  DECLARE v_new_id BIGINT;
  DECLARE v_bill_number VARCHAR(100);

  INSERT INTO tbl_pos_held_bills(
    bill_number,
    label,
    customer_id,
    user_id,
    status,
    created_at,
    updated_at
  ) VALUES (
    -- temporary unique placeholder, updated after insert
    CONCAT('HLD-TMP-', UUID()),
    NULLIF(p_label, ''),
    p_customer_id,
    p_user_id,
    'held',
    NOW(),
    NOW()
  );

  SET v_new_id = LAST_INSERT_ID();
  SET v_bill_number = CONCAT('HLD-', DATE_FORMAT(NOW(), '%Y%m%d'), '-', LPAD(v_new_id, 6, '0'));

  UPDATE tbl_pos_held_bills
  SET bill_number = v_bill_number,
      updated_at = NOW()
  WHERE id = v_new_id;

  SELECT v_new_id AS held_bill_id, v_bill_number AS bill_number;
END$$

CREATE PROCEDURE `sp_pos_held_bill_add_item`(
  IN p_held_bill_id BIGINT,
  IN p_product_id INT,
  IN p_variation_id INT,
  IN p_name VARCHAR(191),
  IN p_barcode VARCHAR(191),
  IN p_variation_sku VARCHAR(191),
  IN p_variation_label VARCHAR(191),
  IN p_price DECIMAL(12,2),
  IN p_original_price DECIMAL(12,2),
  IN p_cost DECIMAL(12,2),
  IN p_quantity INT,
  IN p_discount_type VARCHAR(20),
  IN p_discount_value DECIMAL(12,2),
  IN p_warranty_ids LONGTEXT
)
BEGIN
  IF p_quantity IS NULL OR p_quantity < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity must be >= 1';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_pos_held_bills WHERE id = p_held_bill_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'held bill not found';
  END IF;

  INSERT INTO tbl_pos_held_bill_items(
    held_bill_id,
    product_id,
    variation_id,
    name,
    barcode,
    variation_sku,
    variation_label,
    price,
    original_price,
    cost,
    quantity,
    discount_type,
    discount_value,
    warranty_ids,
    created_at,
    updated_at
  ) VALUES (
    p_held_bill_id,
    p_product_id,
    p_variation_id,
    p_name,
    NULLIF(p_barcode, ''),
    NULLIF(p_variation_sku, ''),
    NULLIF(p_variation_label, ''),
    IFNULL(p_price, 0.00),
    IFNULL(p_original_price, 0.00),
    IFNULL(p_cost, 0.00),
    p_quantity,
    CASE
      WHEN p_discount_type IS NULL OR p_discount_type = '' THEN 'fixed'
      WHEN p_discount_type IN ('fixed', 'percentage') THEN p_discount_type
      ELSE 'fixed'
    END,
    IFNULL(p_discount_value, 0.00),
    p_warranty_ids,
    NOW(),
    NOW()
  );

  UPDATE tbl_pos_held_bills SET updated_at = NOW() WHERE id = p_held_bill_id;

  SELECT LAST_INSERT_ID() AS held_bill_item_id;
END$$

CREATE PROCEDURE `sp_pos_held_bill_list`(
  IN p_limit INT,
  IN p_offset INT
)
BEGIN
  DECLARE v_limit INT;
  DECLARE v_offset INT;

  SET v_limit = IFNULL(p_limit, 50);
  SET v_offset = IFNULL(p_offset, 0);

  SELECT
    b.id,
    b.bill_number,
    b.label,
    b.customer_id,
    c.name AS customer_name,
    b.user_id,
    u.name AS user_name,
    b.status,
    b.created_at,
    b.updated_at,
    b.last_loaded_at,
    COUNT(i.id) AS items_count,
    IFNULL(SUM(i.quantity), 0) AS total_qty,
    IFNULL(SUM(
      (i.price - (
        CASE
          WHEN i.discount_type = 'percentage' THEN (i.price * (i.discount_value / 100))
          ELSE i.discount_value
        END
      )) * i.quantity
    ), 0.00) AS total_amount
  FROM tbl_pos_held_bills b
  LEFT JOIN tbl_pos_held_bill_items i ON i.held_bill_id = b.id
  LEFT JOIN tbl_customers c ON c.id = b.customer_id
  LEFT JOIN tbl_user_accounts u ON u.id = b.user_id
  WHERE b.status = 'held'
  GROUP BY b.id
  ORDER BY b.created_at DESC
  LIMIT v_limit OFFSET v_offset;
END$$

CREATE PROCEDURE `sp_pos_held_bill_get_by_id`(
  IN p_held_bill_id BIGINT
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_pos_held_bills WHERE id = p_held_bill_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'held bill not found';
  END IF;

  SELECT
    b.id,
    b.bill_number,
    b.label,
    b.customer_id,
    c.name AS customer_name,
    c.phone AS customer_phone,
    b.user_id,
    u.name AS user_name,
    b.status,
    b.created_at,
    b.updated_at,
    b.last_loaded_at
  FROM tbl_pos_held_bills b
  LEFT JOIN tbl_customers c ON c.id = b.customer_id
  LEFT JOIN tbl_user_accounts u ON u.id = b.user_id
  WHERE b.id = p_held_bill_id
  LIMIT 1;

  SELECT
    i.id,
    i.held_bill_id,
    i.product_id,
    i.variation_id,
    i.name,
    i.barcode,
    i.variation_sku,
    i.variation_label,
    i.price,
    i.original_price,
    i.cost,
    i.quantity,
    i.discount_type,
    i.discount_value,
    i.warranty_ids,
    i.created_at,
    i.updated_at
  FROM tbl_pos_held_bill_items i
  WHERE i.held_bill_id = p_held_bill_id
  ORDER BY i.id ASC;

  UPDATE tbl_pos_held_bills SET last_loaded_at = NOW(), updated_at = NOW() WHERE id = p_held_bill_id;
END$$

CREATE PROCEDURE `sp_pos_held_bill_delete`(
  IN p_held_bill_id BIGINT
)
BEGIN
  DELETE FROM tbl_pos_held_bills WHERE id = p_held_bill_id;
  SELECT ROW_COUNT() AS affected_rows;
END$$

CREATE PROCEDURE `sp_pos_held_bill_split_create`(
  IN p_source_held_bill_id BIGINT,
  IN p_label VARCHAR(191),
  IN p_user_id INT
)
BEGIN
  DECLARE v_customer_id INT;
  DECLARE v_new_id BIGINT;
  DECLARE v_bill_number VARCHAR(100);

  IF NOT EXISTS (SELECT 1 FROM tbl_pos_held_bills WHERE id = p_source_held_bill_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'source held bill not found';
  END IF;

  SELECT customer_id INTO v_customer_id
  FROM tbl_pos_held_bills
  WHERE id = p_source_held_bill_id
  LIMIT 1;

  INSERT INTO tbl_pos_held_bills(
    bill_number,
    label,
    customer_id,
    user_id,
    status,
    created_at,
    updated_at
  ) VALUES (
    CONCAT('HLD-TMP-', UUID()),
    NULLIF(p_label, ''),
    v_customer_id,
    p_user_id,
    'held',
    NOW(),
    NOW()
  );

  SET v_new_id = LAST_INSERT_ID();
  SET v_bill_number = CONCAT('HLD-', DATE_FORMAT(NOW(), '%Y%m%d'), '-', LPAD(v_new_id, 6, '0'));

  UPDATE tbl_pos_held_bills
  SET bill_number = v_bill_number,
      updated_at = NOW()
  WHERE id = v_new_id;

  SELECT v_new_id AS held_bill_id, v_bill_number AS bill_number;
END$$

CREATE PROCEDURE `sp_pos_held_bill_split_move_item`(
  IN p_source_held_bill_id BIGINT,
  IN p_new_held_bill_id BIGINT,
  IN p_source_item_id BIGINT,
  IN p_move_qty INT
)
BEGIN
  DECLARE v_qty INT;

  IF p_move_qty IS NULL OR p_move_qty < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'move_qty must be >= 1';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_pos_held_bills WHERE id = p_source_held_bill_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'source held bill not found';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_pos_held_bills WHERE id = p_new_held_bill_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'new held bill not found';
  END IF;

  SELECT quantity INTO v_qty
  FROM tbl_pos_held_bill_items
  WHERE id = p_source_item_id AND held_bill_id = p_source_held_bill_id
  LIMIT 1;

  IF v_qty IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'source item not found';
  END IF;

  IF p_move_qty > v_qty THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'move_qty exceeds source quantity';
  END IF;

  IF p_move_qty = v_qty THEN
    UPDATE tbl_pos_held_bill_items
    SET held_bill_id = p_new_held_bill_id,
        updated_at = NOW()
    WHERE id = p_source_item_id;
  ELSE
    UPDATE tbl_pos_held_bill_items
    SET quantity = quantity - p_move_qty,
        updated_at = NOW()
    WHERE id = p_source_item_id;

    INSERT INTO tbl_pos_held_bill_items(
      held_bill_id,
      product_id,
      variation_id,
      name,
      barcode,
      variation_sku,
      variation_label,
      price,
      original_price,
      cost,
      quantity,
      discount_type,
      discount_value,
      warranty_ids,
      created_at,
      updated_at
    )
    SELECT
      p_new_held_bill_id,
      product_id,
      variation_id,
      name,
      barcode,
      variation_sku,
      variation_label,
      price,
      original_price,
      cost,
      p_move_qty,
      discount_type,
      discount_value,
      warranty_ids,
      NOW(),
      NOW()
    FROM tbl_pos_held_bill_items
    WHERE id = p_source_item_id;
  END IF;

  UPDATE tbl_pos_held_bills SET updated_at = NOW() WHERE id IN (p_source_held_bill_id, p_new_held_bill_id);

  SELECT 1 AS ok;
END$$

DELIMITER ;
