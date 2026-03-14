-- 001_grn_stored_procedures.sql
-- Stored procedures for GRN management.
--
-- Covers:
--  - tbl_grns
--  - tbl_grn_items
--  - integration with existing stock procedures (product + variation)
--  - creation of new product + variation when receiving a previously unknown item

DROP PROCEDURE IF EXISTS `sp_grn_create`;
DROP PROCEDURE IF EXISTS `sp_grn_set_status`;
DROP PROCEDURE IF EXISTS `sp_grn_add_item`;
DROP PROCEDURE IF EXISTS `sp_grn_add_product_item`;
DROP PROCEDURE IF EXISTS `sp_grn_add_new_item`;
DROP PROCEDURE IF EXISTS `sp_grn_get`;
DROP PROCEDURE IF EXISTS `sp_grn_list`;
DROP PROCEDURE IF EXISTS `sp_supplier_variations_list_by_supplier`;

DELIMITER $$

CREATE PROCEDURE `sp_grn_create`(
  IN p_purchase_order_id BIGINT,
  IN p_supplier_id INT,
  IN p_received_date DATETIME,
  IN p_received_by_user_id INT
)
BEGIN
  DECLARE v_new_id BIGINT;
  DECLARE v_grn_number VARCHAR(50);

  IF p_supplier_id IS NULL OR p_supplier_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  IF p_received_by_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_user_accounts WHERE id = p_received_by_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Received-by user not found';
  END IF;

  INSERT INTO tbl_grns(
    purchase_order_id,
    supplier_id,
    grn_number,
    received_date,
    status,
    received_by_user_id,
    created_at,
    updated_at
  ) VALUES (
    p_purchase_order_id,
    p_supplier_id,
    'TEMP',
    IFNULL(p_received_date, NOW()),
    'COMPLETE',
    p_received_by_user_id,
    NOW(),
    NOW()
  );

  SET v_new_id = LAST_INSERT_ID();
  SET v_grn_number = CONCAT('GRN-', DATE_FORMAT(NOW(), '%Y'), '-', LPAD(v_new_id, 6, '0'));

  UPDATE tbl_grns
  SET grn_number = v_grn_number, updated_at = NOW()
  WHERE id = v_new_id;

  SELECT v_new_id AS grn_id, v_grn_number AS grn_number;
END$$

CREATE PROCEDURE `sp_grn_set_status`(
  IN p_grn_id BIGINT,
  IN p_status VARCHAR(20)
)
BEGIN
  IF p_grn_id IS NULL OR p_grn_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'grn_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_grns WHERE id = p_grn_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'GRN not found';
  END IF;

  IF p_status IS NULL OR (p_status COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'status is required';
  END IF;

  IF (p_status COLLATE utf8mb4_unicode_ci) NOT IN (('PARTIAL' COLLATE utf8mb4_unicode_ci), ('COMPLETE' COLLATE utf8mb4_unicode_ci)) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid status';
  END IF;

  UPDATE tbl_grns
  SET status = p_status, updated_at = NOW()
  WHERE id = p_grn_id;

  SELECT p_grn_id AS grn_id;
END$$

CREATE PROCEDURE `sp_grn_add_item`(
  IN p_grn_id BIGINT,
  IN p_purchase_order_item_id BIGINT,
  IN p_variant_id INT,
  IN p_quantity_received INT,
  IN p_quantity_rejected INT,
  IN p_unit_cost DECIMAL(12,2),
  IN p_unit_price DECIMAL(12,2),
  IN p_remarks TEXT
)
BEGIN
  DECLARE v_net_qty INT;
  DECLARE v_supplier_id INT;
  DECLARE v_received_date DATETIME;
  DECLARE v_grn_number VARCHAR(50);
  DECLARE v_product_id INT;
  DECLARE v_item_id BIGINT;

  IF p_grn_id IS NULL OR p_grn_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'grn_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_grns WHERE id = p_grn_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'GRN not found';
  END IF;

  IF p_variant_id IS NULL OR p_variant_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variant_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_product_variations WHERE id = p_variant_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Variation not found';
  END IF;

  IF p_quantity_received IS NULL OR p_quantity_received < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity_received must be >= 0';
  END IF;

  IF p_quantity_rejected IS NULL OR p_quantity_rejected < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity_rejected must be >= 0';
  END IF;

  IF p_quantity_rejected > p_quantity_received THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity_rejected cannot exceed quantity_received';
  END IF;

  IF p_unit_cost IS NULL OR p_unit_cost < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'unit_cost must be >= 0';
  END IF;

  IF p_unit_price IS NOT NULL AND p_unit_price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'unit_price must be >= 0';
  END IF;

  SELECT supplier_id, received_date, grn_number
  INTO v_supplier_id, v_received_date, v_grn_number
  FROM tbl_grns
  WHERE id = p_grn_id
  LIMIT 1;

  SELECT product_id INTO v_product_id
  FROM tbl_product_variations
  WHERE id = p_variant_id
  LIMIT 1;

  SET v_net_qty = p_quantity_received - p_quantity_rejected;

  INSERT INTO tbl_grn_items(
    grn_id,
    purchase_order_item_id,
    product_id,
    variant_id,
    quantity_received,
    quantity_rejected,
    unit_cost,
    unit_price,
    remarks,
    created_at
  ) VALUES (
    p_grn_id,
    p_purchase_order_item_id,
    v_product_id,
    p_variant_id,
    p_quantity_received,
    p_quantity_rejected,
    IFNULL(p_unit_cost, 0.00),
    IFNULL(p_unit_price, 0.00),
    p_remarks,
    NOW()
  );

  SET v_item_id = LAST_INSERT_ID();

  -- Update master prices on the variation.
  UPDATE tbl_product_variations
  SET
    cost_price = COALESCE(p_unit_cost, cost_price),
    selling_price = COALESCE(p_unit_price, selling_price),
    updated_at = NOW()
  WHERE id = p_variant_id;

  -- Receive stock (both product-aggregate and variation-aggregate).
  IF v_net_qty > 0 THEN
    CALL sp_stock_receive_batch(
      v_product_id,
      v_supplier_id,
      v_net_qty,
      p_unit_cost,
      p_unit_price,
      v_received_date,
      'purchase',
      v_grn_number,
      'grn_item',
      v_item_id
    );

    CALL sp_variation_stock_receive_batch(
      p_variant_id,
      v_supplier_id,
      v_net_qty,
      p_unit_cost,
      p_unit_price,
      v_received_date,
      'purchase',
      v_grn_number,
      'grn_item',
      v_item_id
    );
  END IF;

  SELECT v_item_id AS grn_item_id, p_variant_id AS variant_id, v_net_qty AS quantity_in;
END$$

-- Add an item for a non-variation product (no tbl_product_variations row).
-- Receives stock at the product aggregate level only.
CREATE PROCEDURE `sp_grn_add_product_item`(
  IN p_grn_id BIGINT,
  IN p_purchase_order_item_id BIGINT,
  IN p_product_id INT,
  IN p_quantity_received INT,
  IN p_quantity_rejected INT,
  IN p_unit_cost DECIMAL(12,2),
  IN p_unit_price DECIMAL(12,2),
  IN p_remarks TEXT
)
BEGIN
  DECLARE v_net_qty INT;
  DECLARE v_supplier_id INT;
  DECLARE v_received_date DATETIME;
  DECLARE v_grn_number VARCHAR(50);
  DECLARE v_item_id BIGINT;

  IF p_grn_id IS NULL OR p_grn_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'grn_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_grns WHERE id = p_grn_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'GRN not found';
  END IF;

  IF p_product_id IS NULL OR p_product_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'product_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  IF p_quantity_received IS NULL OR p_quantity_received < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity_received must be >= 0';
  END IF;

  IF p_quantity_rejected IS NULL OR p_quantity_rejected < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity_rejected must be >= 0';
  END IF;

  IF p_quantity_rejected > p_quantity_received THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'quantity_rejected cannot exceed quantity_received';
  END IF;

  IF p_unit_cost IS NULL OR p_unit_cost < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'unit_cost must be >= 0';
  END IF;

  IF p_unit_price IS NOT NULL AND p_unit_price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'unit_price must be >= 0';
  END IF;

  SELECT supplier_id, received_date, grn_number
  INTO v_supplier_id, v_received_date, v_grn_number
  FROM tbl_grns
  WHERE id = p_grn_id
  LIMIT 1;

  SET v_net_qty = p_quantity_received - p_quantity_rejected;

  INSERT INTO tbl_grn_items(
    grn_id,
    purchase_order_item_id,
    product_id,
    variant_id,
    quantity_received,
    quantity_rejected,
    unit_cost,
    unit_price,
    remarks,
    created_at
  ) VALUES (
    p_grn_id,
    p_purchase_order_item_id,
    p_product_id,
    NULL,
    p_quantity_received,
    p_quantity_rejected,
    IFNULL(p_unit_cost, 0.00),
    IFNULL(p_unit_price, 0.00),
    p_remarks,
    NOW()
  );

  SET v_item_id = LAST_INSERT_ID();

  IF v_net_qty > 0 THEN
    CALL sp_stock_receive_batch(
      p_product_id,
      v_supplier_id,
      v_net_qty,
      p_unit_cost,
      p_unit_price,
      v_received_date,
      'purchase',
      v_grn_number,
      'grn_item',
      v_item_id
    );
  END IF;

  SELECT v_item_id AS grn_item_id, p_product_id AS product_id, v_net_qty AS quantity_in;
END$$

-- Create a new product + variation, map to supplier, then add as a GRN item.
CREATE PROCEDURE `sp_grn_add_new_item`(
  IN p_grn_id BIGINT,
  IN p_supplier_id INT,

  IN p_product_name VARCHAR(191),
  IN p_category_id INT,
  IN p_product_sku VARCHAR(100),
  IN p_product_barcode VARCHAR(100),

  IN p_variant_sku VARCHAR(100),
  IN p_size VARCHAR(100),
  IN p_color VARCHAR(100),
  IN p_material VARCHAR(100),

  IN p_quantity_received INT,
  IN p_quantity_rejected INT,

  IN p_unit_cost DECIMAL(12,2),
  IN p_unit_price DECIMAL(12,2),

  IN p_remarks TEXT
)
BEGIN
  DECLARE v_product_id INT;
  DECLARE v_variant_id INT;
  DECLARE v_grn_supplier_id INT;

  IF p_grn_id IS NULL OR p_grn_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'grn_id is required';
  END IF;

  IF p_supplier_id IS NULL OR p_supplier_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  IF p_product_name IS NULL OR (p_product_name COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'product_name is required';
  END IF;

  IF p_variant_sku IS NULL OR (p_variant_sku COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variant_sku is required';
  END IF;

  IF p_unit_cost IS NULL OR p_unit_cost < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'unit_cost must be >= 0';
  END IF;

  IF p_unit_price IS NOT NULL AND p_unit_price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'unit_price must be >= 0';
  END IF;

  SELECT supplier_id INTO v_grn_supplier_id
  FROM tbl_grns
  WHERE id = p_grn_id
  LIMIT 1;

  IF v_grn_supplier_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'GRN not found';
  END IF;

  IF v_grn_supplier_id <> p_supplier_id THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_id does not match GRN supplier';
  END IF;

  -- Product
  INSERT INTO tbl_products(
    name,
    sku,
    barcode,
    category,
    base_cost,
    base_price,
    is_active,
    is_featured,
    description,
    url,
    tags,
    created_at,
    updated_at
  ) VALUES (
    p_product_name,
    NULLIF(p_product_sku, ''),
    NULLIF(p_product_barcode, ''),
    p_category_id,
    IFNULL(p_unit_cost, 0.00),
    IFNULL(p_unit_price, 0.00),
    1,
    0,
    NULL,
    NULL,
    NULL,
    NOW(),
    NOW()
  );

  SET v_product_id = LAST_INSERT_ID();

  INSERT INTO tbl_supplier_products(supplier_id, product_id, supplier_sku, default_cost, created_at, updated_at)
  VALUES (p_supplier_id, v_product_id, NULL, p_unit_cost, NOW(), NOW())
  ON DUPLICATE KEY UPDATE
    default_cost = COALESCE(p_unit_cost, default_cost),
    updated_at = NOW();

  -- Variation
  INSERT INTO tbl_product_variations(
    product_id,
    sku,
    size,
    color,
    material,
    cost_price,
    selling_price,
    created_at,
    updated_at
  ) VALUES (
    v_product_id,
    p_variant_sku,
    NULLIF(p_size, ''),
    NULLIF(p_color, ''),
    NULLIF(p_material, ''),
    IFNULL(p_unit_cost, 0.00),
    IFNULL(p_unit_price, 0.00),
    NOW(),
    NOW()
  );

  SET v_variant_id = LAST_INSERT_ID();

  CALL sp_grn_add_item(
    p_grn_id,
    NULL,
    v_variant_id,
    p_quantity_received,
    p_quantity_rejected,
    p_unit_cost,
    p_unit_price,
    p_remarks
  );

  SELECT v_product_id AS product_id, v_variant_id AS variant_id;
END$$

CREATE PROCEDURE `sp_grn_get`(
  IN p_grn_id BIGINT
)
BEGIN
  IF p_grn_id IS NULL OR p_grn_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'grn_id is required';
  END IF;

  SELECT
    g.id,
    g.purchase_order_id,
    g.supplier_id,
    g.grn_number,
    g.received_date,
    g.status,
    g.received_by_user_id,
    g.created_at,
    g.updated_at,
    s.name AS supplier_name,
    u.name AS received_by_name
  FROM tbl_grns g
  INNER JOIN tbl_suppliers s ON s.id = g.supplier_id
  LEFT JOIN tbl_user_accounts u ON u.id = g.received_by_user_id
  WHERE g.id = p_grn_id
  LIMIT 1;

  SELECT
    gi.id,
    gi.grn_id,
    gi.purchase_order_item_id,
    gi.product_id,
    gi.variant_id,
    gi.quantity_received,
    gi.quantity_rejected,
    gi.unit_cost,
    gi.unit_price,
    gi.remarks,
    gi.created_at,
    v.sku AS variant_sku,
    v.size AS variant_size,
    v.color AS variant_color,
    v.material AS variant_material,
    p.name AS product_name
  FROM tbl_grn_items gi
  INNER JOIN tbl_products p ON p.id = gi.product_id
  LEFT JOIN tbl_product_variations v ON v.id = gi.variant_id
  WHERE gi.grn_id = p_grn_id
  ORDER BY gi.id ASC;
END$$

CREATE PROCEDURE `sp_grn_list`(
  IN p_page INT,
  IN p_limit INT,
  IN p_search VARCHAR(191)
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

  SELECT
    g.id,
    g.grn_number,
    g.received_date,
    g.status,
    g.supplier_id,
    s.name AS supplier_name,
    g.created_at
  FROM tbl_grns g
  INNER JOIN tbl_suppliers s ON s.id = g.supplier_id
  WHERE
    v_search IS NULL
    OR g.grn_number LIKE CONCAT('%', v_search, '%')
    OR s.name LIKE CONCAT('%', v_search, '%')
  ORDER BY g.created_at DESC
  LIMIT v_limit OFFSET v_offset;

  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS page_limit,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_grns g
  INNER JOIN tbl_suppliers s ON s.id = g.supplier_id
  WHERE
    v_search IS NULL
    OR g.grn_number LIKE CONCAT('%', v_search, '%')
    OR s.name LIKE CONCAT('%', v_search, '%');
END$$

-- Helper: list variations available for a supplier (through supplier_products -> products -> variations).
CREATE PROCEDURE `sp_supplier_variations_list_by_supplier`(
  IN p_supplier_id INT,
  IN p_search VARCHAR(191)
)
BEGIN
  DECLARE v_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  SET v_search = NULLIF(p_search, '');

  IF p_supplier_id IS NULL OR p_supplier_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_id is required';
  END IF;

  SELECT
    v.id AS variant_id,
    v.sku AS variant_sku,
    v.size,
    v.color,
    v.material,
    v.cost_price,
    v.selling_price,
    p.id AS product_id,
    p.name AS product_name,
    p.sku AS product_sku,
    p.barcode AS product_barcode
  FROM tbl_supplier_products sp
  INNER JOIN tbl_products p ON p.id = sp.product_id
  INNER JOIN tbl_product_variations v ON v.product_id = p.id
  WHERE sp.supplier_id = p_supplier_id
    AND (
      v_search IS NULL
      OR p.name LIKE CONCAT('%', v_search, '%')
      OR v.sku LIKE CONCAT('%', v_search, '%')
      OR v.size LIKE CONCAT('%', v_search, '%')
      OR v.color LIKE CONCAT('%', v_search, '%')
      OR v.material LIKE CONCAT('%', v_search, '%')
    )
  ORDER BY p.name ASC, v.sku ASC;
END$$

DELIMITER ;
