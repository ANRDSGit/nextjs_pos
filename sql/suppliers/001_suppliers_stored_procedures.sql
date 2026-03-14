-- 001_suppliers_stored_procedures.sql
-- Stored procedures for supplier CRUD and supplier↔product mapping.

-- Suppliers
DROP PROCEDURE IF EXISTS `sp_supplier_create`;
DROP PROCEDURE IF EXISTS `sp_supplier_update`;
DROP PROCEDURE IF EXISTS `sp_supplier_delete`;
DROP PROCEDURE IF EXISTS `sp_supplier_get_by_id`;
DROP PROCEDURE IF EXISTS `sp_supplier_list`;
DROP PROCEDURE IF EXISTS `sp_supplier_set_active_status`;

-- Supplier products (junction)
DROP PROCEDURE IF EXISTS `sp_supplier_products_list_by_supplier`;
DROP PROCEDURE IF EXISTS `sp_supplier_products_set`;
DROP PROCEDURE IF EXISTS `sp_supplier_products_upsert`;
DROP PROCEDURE IF EXISTS `sp_supplier_products_remove`;

DELIMITER $$

-- -------------------------
-- Suppliers
-- -------------------------
CREATE PROCEDURE `sp_supplier_create`(
  IN p_name VARCHAR(255),
  IN p_email VARCHAR(255),
  IN p_phone VARCHAR(50),
  IN p_address TEXT,
  IN p_notes TEXT,

  IN p_latitude DECIMAL(10,7),
  IN p_longitude DECIMAL(10,7),
  IN p_place_id VARCHAR(191),
  IN p_map_url VARCHAR(500),

  IN p_is_active TINYINT
)
BEGIN
  DECLARE v_new_id INT;

  IF p_name IS NULL OR (p_name COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier name is required';
  END IF;

  INSERT INTO tbl_suppliers(
    name,
    email,
    phone,
    address,
    latitude,
    longitude,
    place_id,
    map_url,
    notes,
    is_active,
    created_at,
    updated_at
  ) VALUES (
    p_name,
    NULLIF(p_email, ''),
    NULLIF(p_phone, ''),
    p_address,
    p_latitude,
    p_longitude,
    p_place_id,
    p_map_url,
    p_notes,
    IFNULL(p_is_active, 1),
    NOW(),
    NOW()
  );

  SET v_new_id = LAST_INSERT_ID();
  SELECT v_new_id AS supplier_id;
END$$

CREATE PROCEDURE `sp_supplier_update`(
  IN p_supplier_id INT,
  IN p_name VARCHAR(255),
  IN p_email VARCHAR(255),
  IN p_phone VARCHAR(50),
  IN p_address TEXT,
  IN p_notes TEXT,

  IN p_latitude DECIMAL(10,7),
  IN p_longitude DECIMAL(10,7),
  IN p_place_id VARCHAR(191),
  IN p_map_url VARCHAR(500),

  IN p_is_active TINYINT
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  UPDATE tbl_suppliers
  SET
    name = COALESCE(NULLIF(p_name, ''), name),
    email = CASE WHEN p_email IS NULL THEN email ELSE NULLIF(p_email, '') END,
    phone = CASE WHEN p_phone IS NULL THEN phone ELSE NULLIF(p_phone, '') END,
    address = COALESCE(p_address, address),
    notes = COALESCE(p_notes, notes),

    latitude = COALESCE(p_latitude, latitude),
    longitude = COALESCE(p_longitude, longitude),
    place_id = COALESCE(p_place_id, place_id),
    map_url = COALESCE(p_map_url, map_url),

    is_active = COALESCE(p_is_active, is_active),
    updated_at = NOW()
  WHERE id = p_supplier_id;

  SELECT p_supplier_id AS supplier_id;
END$$

CREATE PROCEDURE `sp_supplier_delete`(
  IN p_supplier_id INT
)
BEGIN
  DELETE FROM tbl_suppliers WHERE id = p_supplier_id;
  SELECT ROW_COUNT() AS affected_rows;
END$$

CREATE PROCEDURE `sp_supplier_get_by_id`(
  IN p_supplier_id INT
)
BEGIN
  SELECT s.*
  FROM tbl_suppliers s
  WHERE s.id = p_supplier_id
  LIMIT 1;

  -- Mapped products for this supplier
  SELECT
    sp.id AS supplier_product_id,
    sp.supplier_id,
    sp.product_id,
    sp.supplier_sku,
    sp.default_cost,
    sp.created_at,
    sp.updated_at,
    p.name AS product_name,
    p.sku AS product_sku,
    p.barcode AS product_barcode
  FROM tbl_supplier_products sp
  INNER JOIN tbl_products p ON p.id = sp.product_id
  WHERE sp.supplier_id = p_supplier_id
  ORDER BY p.name ASC;
END$$

CREATE PROCEDURE `sp_supplier_list`(
  IN p_page INT,
  IN p_limit INT,
  IN p_search VARCHAR(191),
  IN p_is_active TINYINT
)
BEGIN
  DECLARE v_page INT;
  DECLARE v_limit INT;
  DECLARE v_offset INT;
  DECLARE v_search VARCHAR(191);

  SET v_page = IFNULL(p_page, 1);
  SET v_limit = IFNULL(p_limit, 10);

  IF v_page < 1 THEN SET v_page = 1; END IF;
  IF v_limit < 1 THEN SET v_limit = 10; END IF;
  IF v_limit > 200 THEN SET v_limit = 200; END IF;

  SET v_offset = (v_page - 1) * v_limit;
  SET v_search = NULLIF(p_search, '');

  -- Data result set
  SELECT s.*
  FROM tbl_suppliers s
  WHERE
    (p_is_active IS NULL OR s.is_active = p_is_active)
    AND (
      v_search IS NULL
      OR s.name LIKE CONCAT('%', v_search, '%')
      OR s.email LIKE CONCAT('%', v_search, '%')
      OR s.phone LIKE CONCAT('%', v_search, '%')
      OR s.address LIKE CONCAT('%', v_search, '%')
      OR s.notes LIKE CONCAT('%', v_search, '%')
    )
  ORDER BY s.created_at DESC
  LIMIT v_limit OFFSET v_offset;

  -- Total count result set
  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS page_limit,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_suppliers s
  WHERE
    (p_is_active IS NULL OR s.is_active = p_is_active)
    AND (
      v_search IS NULL
      OR s.name LIKE CONCAT('%', v_search, '%')
      OR s.email LIKE CONCAT('%', v_search, '%')
      OR s.phone LIKE CONCAT('%', v_search, '%')
      OR s.address LIKE CONCAT('%', v_search, '%')
      OR s.notes LIKE CONCAT('%', v_search, '%')
    );
END$$

CREATE PROCEDURE `sp_supplier_set_active_status`(
  IN p_supplier_id INT,
  IN p_is_active TINYINT
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  UPDATE tbl_suppliers
  SET is_active = IFNULL(p_is_active, 1),
      updated_at = NOW()
  WHERE id = p_supplier_id;

  SELECT p_supplier_id AS supplier_id;
END$$

-- -------------------------
-- Supplier products
-- -------------------------
CREATE PROCEDURE `sp_supplier_products_list_by_supplier`(
  IN p_supplier_id INT
)
BEGIN
  SELECT
    sp.id AS supplier_product_id,
    sp.supplier_id,
    sp.product_id,
    sp.supplier_sku,
    sp.default_cost,
    sp.created_at,
    sp.updated_at,
    p.name AS product_name,
    p.sku AS product_sku,
    p.barcode AS product_barcode
  FROM tbl_supplier_products sp
  INNER JOIN tbl_products p ON p.id = sp.product_id
  WHERE sp.supplier_id = p_supplier_id
  ORDER BY p.name ASC;
END$$

-- Upsert a single supplier-product row (allows editing supplier_sku/default_cost)
CREATE PROCEDURE `sp_supplier_products_upsert`(
  IN p_supplier_id INT,
  IN p_product_id INT,
  IN p_supplier_sku VARCHAR(100),
  IN p_default_cost DECIMAL(12,2)
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  IF p_default_cost IS NOT NULL AND p_default_cost < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'default_cost cannot be negative';
  END IF;

  INSERT INTO tbl_supplier_products(
    supplier_id,
    product_id,
    supplier_sku,
    default_cost,
    created_at,
    updated_at
  ) VALUES (
    p_supplier_id,
    p_product_id,
    NULLIF(p_supplier_sku, ''),
    p_default_cost,
    NOW(),
    NOW()
  )
  ON DUPLICATE KEY UPDATE
    supplier_sku = NULLIF(p_supplier_sku, ''),
    default_cost = p_default_cost,
    updated_at = NOW();

  SELECT p_supplier_id AS supplier_id, p_product_id AS product_id;
END$$

CREATE PROCEDURE `sp_supplier_products_remove`(
  IN p_supplier_id INT,
  IN p_product_id INT
)
BEGIN
  DELETE FROM tbl_supplier_products
  WHERE supplier_id = p_supplier_id AND product_id = p_product_id;

  SELECT ROW_COUNT() AS affected_rows;
END$$

-- Replace all supplier-product mappings for a supplier using a JSON array of objects:
--   [{"product_id":1,"supplier_sku":"ABC","default_cost":123.45}, ...]
-- This is designed for "save all" forms.
CREATE PROCEDURE `sp_supplier_products_set`(
  IN p_supplier_id INT,
  IN p_items_json JSON
)
BEGIN
  DECLARE v_len INT DEFAULT 0;
  DECLARE v_i INT DEFAULT 0;

  IF NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  IF p_items_json IS NULL OR JSON_TYPE(p_items_json) != 'ARRAY' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'items_json must be a JSON array';
  END IF;

  -- Start with a clean slate
  DELETE FROM tbl_supplier_products WHERE supplier_id = p_supplier_id;

  SET v_len = JSON_LENGTH(p_items_json);

  WHILE v_i < v_len DO
    SET @v_product_id = JSON_EXTRACT(p_items_json, CONCAT('$[', v_i, '].product_id'));
    SET @v_supplier_sku = JSON_UNQUOTE(JSON_EXTRACT(p_items_json, CONCAT('$[', v_i, '].supplier_sku')));
    SET @v_default_cost = JSON_EXTRACT(p_items_json, CONCAT('$[', v_i, '].default_cost'));

    IF @v_product_id IS NOT NULL THEN
      -- Validate product exists
      IF NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = CAST(@v_product_id AS UNSIGNED)) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found in items_json';
      END IF;

      INSERT INTO tbl_supplier_products(
        supplier_id,
        product_id,
        supplier_sku,
        default_cost,
        created_at,
        updated_at
      ) VALUES (
        p_supplier_id,
        CAST(@v_product_id AS UNSIGNED),
        NULLIF(@v_supplier_sku, ''),
        CAST(@v_default_cost AS DECIMAL(12,2)),
        NOW(),
        NOW()
      );
    END IF;

    SET v_i = v_i + 1;
  END WHILE;

  SELECT p_supplier_id AS supplier_id, v_len AS items_received;
END$$

DELIMITER ;
