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
  IN p_search VARCHAR(191),
  IN p_status VARCHAR(50),
  IN p_low_stock_only TINYINT
)
BEGIN
  DECLARE v_page INT;
  DECLARE v_limit INT;
  DECLARE v_offset INT;
  DECLARE v_search VARCHAR(191);
  DECLARE v_status VARCHAR(50);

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
  IN p_status VARCHAR(50),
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
  IN p_status VARCHAR(50)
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
  IN p_movement_type VARCHAR(50),
  IN p_reference_type VARCHAR(191),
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
  IN p_source_type VARCHAR(50),
  IN p_batch_reference VARCHAR(191),
  IN p_reference_type VARCHAR(191),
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
  IN p_movement_type VARCHAR(50),
  IN p_reference_type VARCHAR(191),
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
