-- 001_products_stored_procedures.sql
-- Stored procedures for product category/product/variation/image CRUD.

-- Categories
DROP PROCEDURE IF EXISTS `sp_product_category_create`;
DROP PROCEDURE IF EXISTS `sp_product_category_update`;
DROP PROCEDURE IF EXISTS `sp_product_category_delete`;
DROP PROCEDURE IF EXISTS `sp_product_category_get_by_id`;
DROP PROCEDURE IF EXISTS `sp_product_category_list`;

-- Products
DROP PROCEDURE IF EXISTS `sp_product_create`;
DROP PROCEDURE IF EXISTS `sp_product_update`;
DROP PROCEDURE IF EXISTS `sp_product_delete`;
DROP PROCEDURE IF EXISTS `sp_product_get_by_id`;
DROP PROCEDURE IF EXISTS `sp_product_list`;

-- Variations
DROP PROCEDURE IF EXISTS `sp_product_variation_create`;
DROP PROCEDURE IF EXISTS `sp_product_variation_update`;
DROP PROCEDURE IF EXISTS `sp_product_variation_delete`;
DROP PROCEDURE IF EXISTS `sp_product_variation_list_by_product`;
DROP PROCEDURE IF EXISTS `sp_product_variations_meta`;

-- Images
DROP PROCEDURE IF EXISTS `sp_product_image_add`;
DROP PROCEDURE IF EXISTS `sp_product_image_delete`;
DROP PROCEDURE IF EXISTS `sp_product_variation_image_add`;
DROP PROCEDURE IF EXISTS `sp_product_variation_image_delete`;

DELIMITER $$

-- -------------------------
-- Categories
-- -------------------------
CREATE PROCEDURE `sp_product_category_create`(
  IN p_name VARCHAR(191),
  IN p_slug VARCHAR(191),
  IN p_description TEXT,
  IN p_is_active TINYINT
)
BEGIN
  DECLARE v_new_id INT;
  DECLARE v_slug VARCHAR(191);

  IF p_name IS NULL OR (p_name COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Category name is required';
  END IF;

  -- If slug not provided, generate a simple one.
  SET v_slug = NULLIF(p_slug, '');
  IF v_slug IS NULL THEN
    SET v_slug = LOWER(REPLACE(p_name, ' ', '-'));
  END IF;

  INSERT INTO tbl_product_categories(
    name,
    slug,
    description,
    is_active,
    created_at,
    updated_at
  ) VALUES (
    p_name,
    v_slug,
    p_description,
    IFNULL(p_is_active, 1),
    NOW(),
    NOW()
  );

  SET v_new_id = LAST_INSERT_ID();
  SELECT v_new_id AS category_id;
END$$

CREATE PROCEDURE `sp_product_category_update`(
  IN p_category_id INT,
  IN p_name VARCHAR(191),
  IN p_slug VARCHAR(191),
  IN p_description TEXT,
  IN p_is_active TINYINT
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_product_categories WHERE id = p_category_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Category not found';
  END IF;

  UPDATE tbl_product_categories
  SET
    name = COALESCE(p_name, name),
    slug = CASE WHEN p_slug IS NULL THEN slug ELSE NULLIF(p_slug, '') END,
    description = COALESCE(p_description, description),
    is_active = COALESCE(p_is_active, is_active),
    updated_at = NOW()
  WHERE id = p_category_id;

  SELECT p_category_id AS category_id;
END$$

CREATE PROCEDURE `sp_product_category_delete`(
  IN p_category_id INT
)
BEGIN
  -- Products will be set to NULL category due to FK ON DELETE SET NULL.
  DELETE FROM tbl_product_categories WHERE id = p_category_id;
  SELECT ROW_COUNT() AS affected_rows;
END$$

CREATE PROCEDURE `sp_product_category_get_by_id`(
  IN p_category_id INT
)
BEGIN
  SELECT c.*
  FROM tbl_product_categories c
  WHERE c.id = p_category_id
  LIMIT 1;
END$$

CREATE PROCEDURE `sp_product_category_list`(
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

  SELECT c.*
  FROM tbl_product_categories c
  WHERE
    (p_is_active IS NULL OR c.is_active = p_is_active)
    AND (
      v_search IS NULL
      OR c.name LIKE CONCAT('%', v_search, '%')
      OR c.slug LIKE CONCAT('%', v_search, '%')
    )
  ORDER BY c.name ASC
  LIMIT v_limit OFFSET v_offset;

  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS page_limit,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_product_categories c
  WHERE
    (p_is_active IS NULL OR c.is_active = p_is_active)
    AND (
      v_search IS NULL
      OR c.name LIKE CONCAT('%', v_search, '%')
      OR c.slug LIKE CONCAT('%', v_search, '%')
    );
END$$

-- -------------------------
-- Products
-- -------------------------
CREATE PROCEDURE `sp_product_create`(
  IN p_name VARCHAR(191),
  IN p_category_id INT,
  IN p_base_cost DECIMAL(12,2),
  IN p_base_price DECIMAL(12,2),
  IN p_sku VARCHAR(100),
  IN p_barcode VARCHAR(100),
  IN p_description TEXT,
  IN p_url VARCHAR(500),
  IN p_tags TEXT,
  IN p_is_active TINYINT,
  IN p_is_featured TINYINT
)
BEGIN
  DECLARE v_new_id INT;

  IF p_name IS NULL OR (p_name COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product name is required';
  END IF;

  IF p_category_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_product_categories WHERE id = p_category_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid category';
  END IF;

  IF p_base_cost IS NOT NULL AND p_base_cost < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'base_cost cannot be negative';
  END IF;

  IF p_base_price IS NOT NULL AND p_base_price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'base_price cannot be negative';
  END IF;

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
    p_name,
    NULLIF(p_sku, ''),
    NULLIF(p_barcode, ''),
    p_category_id,
    IFNULL(p_base_cost, 0.00),
    IFNULL(p_base_price, 0.00),
    IFNULL(p_is_active, 1),
    IFNULL(p_is_featured, 0),
    p_description,
    p_url,
    p_tags,
    NOW(),
    NOW()
  );

  SET v_new_id = LAST_INSERT_ID();
  SELECT v_new_id AS product_id;
END$$

CREATE PROCEDURE `sp_product_update`(
  IN p_product_id INT,
  IN p_name VARCHAR(191),
  IN p_category_id INT,
  IN p_base_cost DECIMAL(12,2),
  IN p_base_price DECIMAL(12,2),
  IN p_sku VARCHAR(100),
  IN p_barcode VARCHAR(100),
  IN p_description TEXT,
  IN p_url VARCHAR(500),
  IN p_tags TEXT,
  IN p_is_active TINYINT,
  IN p_is_featured TINYINT
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  IF p_category_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_product_categories WHERE id = p_category_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid category';
  END IF;

  IF p_base_cost IS NOT NULL AND p_base_cost < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'base_cost cannot be negative';
  END IF;

  IF p_base_price IS NOT NULL AND p_base_price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'base_price cannot be negative';
  END IF;

  UPDATE tbl_products
  SET
    name = COALESCE(p_name, name),
    sku = CASE WHEN p_sku IS NULL THEN sku ELSE NULLIF(p_sku, '') END,
    barcode = CASE WHEN p_barcode IS NULL THEN barcode ELSE NULLIF(p_barcode, '') END,
    category = COALESCE(p_category_id, category),
    base_cost = COALESCE(p_base_cost, base_cost),
    base_price = COALESCE(p_base_price, base_price),
    is_active = COALESCE(p_is_active, is_active),
    is_featured = COALESCE(p_is_featured, is_featured),
    description = COALESCE(p_description, description),
    url = COALESCE(p_url, url),
    tags = COALESCE(p_tags, tags),
    updated_at = NOW()
  WHERE id = p_product_id;

  SELECT p_product_id AS product_id;
END$$

CREATE PROCEDURE `sp_product_delete`(
  IN p_product_id INT
)
BEGIN
  DELETE FROM tbl_products WHERE id = p_product_id;
  SELECT ROW_COUNT() AS affected_rows;
END$$

CREATE PROCEDURE `sp_product_get_by_id`(
  IN p_product_id INT
)
BEGIN
  -- Result set 1: product + category
  SELECT
    p.*, 
    c.name AS category_name,
    c.slug AS category_slug
  FROM tbl_products p
  LEFT JOIN tbl_product_categories c ON c.id = p.category
  WHERE p.id = p_product_id
  LIMIT 1;

  -- Result set 2: product images
  SELECT i.*
  FROM tbl_product_images i
  WHERE i.product_id = p_product_id
  ORDER BY i.sort_order ASC, i.id ASC;

  -- Result set 3: variations
  SELECT v.*
  FROM tbl_product_variations v
  WHERE v.product_id = p_product_id
  ORDER BY v.id ASC;

  -- Result set 4: variation images
  SELECT vi.*
  FROM tbl_product_variation_images vi
  INNER JOIN tbl_product_variations v ON v.id = vi.variation_id
  WHERE v.product_id = p_product_id
  ORDER BY vi.variation_id ASC, vi.sort_order ASC, vi.id ASC;
END$$

CREATE PROCEDURE `sp_product_list`(
  IN p_page INT,
  IN p_limit INT,
  IN p_search VARCHAR(191),
  IN p_category_id INT,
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

  SELECT
    p.*,
    c.name AS category_name
  FROM tbl_products p
  LEFT JOIN tbl_product_categories c ON c.id = p.category
  WHERE
    (p_is_active IS NULL OR p.is_active = p_is_active)
    AND (p_category_id IS NULL OR p.category = p_category_id)
    AND (
      v_search IS NULL
      OR p.name LIKE CONCAT('%', v_search, '%')
      OR p.sku LIKE CONCAT('%', v_search, '%')
      OR p.barcode LIKE CONCAT('%', v_search, '%')
    )
  ORDER BY p.created_at DESC
  LIMIT v_limit OFFSET v_offset;

  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS page_limit,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_products p
  WHERE
    (p_is_active IS NULL OR p.is_active = p_is_active)
    AND (p_category_id IS NULL OR p.category = p_category_id)
    AND (
      v_search IS NULL
      OR p.name LIKE CONCAT('%', v_search, '%')
      OR p.sku LIKE CONCAT('%', v_search, '%')
      OR p.barcode LIKE CONCAT('%', v_search, '%')
    );
END$$

-- -------------------------
-- Variations
-- -------------------------
CREATE PROCEDURE `sp_product_variation_create`(
  IN p_product_id INT,
  IN p_sku VARCHAR(100),
  IN p_size VARCHAR(100),
  IN p_color VARCHAR(100),
  IN p_material VARCHAR(100),
  IN p_cost_price DECIMAL(12,2),
  IN p_selling_price DECIMAL(12,2)
)
BEGIN
  DECLARE v_new_id INT;

  IF NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  IF p_sku IS NULL OR (p_sku COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Variation sku is required';
  END IF;

  IF p_cost_price IS NOT NULL AND p_cost_price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'cost_price cannot be negative';
  END IF;

  IF p_selling_price IS NOT NULL AND p_selling_price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'selling_price cannot be negative';
  END IF;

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
    p_product_id,
    p_sku,
    NULLIF(p_size, ''),
    NULLIF(p_color, ''),
    NULLIF(p_material, ''),
    IFNULL(p_cost_price, 0.00),
    IFNULL(p_selling_price, 0.00),
    NOW(),
    NOW()
  );

  SET v_new_id = LAST_INSERT_ID();
  SELECT v_new_id AS variation_id;
END$$

CREATE PROCEDURE `sp_product_variation_update`(
  IN p_variation_id INT,
  IN p_sku VARCHAR(100),
  IN p_size VARCHAR(100),
  IN p_color VARCHAR(100),
  IN p_material VARCHAR(100),
  IN p_cost_price DECIMAL(12,2),
  IN p_selling_price DECIMAL(12,2)
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_product_variations WHERE id = p_variation_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Variation not found';
  END IF;

  IF p_cost_price IS NOT NULL AND p_cost_price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'cost_price cannot be negative';
  END IF;

  IF p_selling_price IS NOT NULL AND p_selling_price < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'selling_price cannot be negative';
  END IF;

  UPDATE tbl_product_variations
  SET
    sku = COALESCE(NULLIF(p_sku, ''), sku),
    size = CASE WHEN p_size IS NULL THEN size ELSE NULLIF(p_size, '') END,
    color = CASE WHEN p_color IS NULL THEN color ELSE NULLIF(p_color, '') END,
    material = CASE WHEN p_material IS NULL THEN material ELSE NULLIF(p_material, '') END,
    cost_price = COALESCE(p_cost_price, cost_price),
    selling_price = COALESCE(p_selling_price, selling_price),
    updated_at = NOW()
  WHERE id = p_variation_id;

  SELECT p_variation_id AS variation_id;
END$$

CREATE PROCEDURE `sp_product_variation_delete`(
  IN p_variation_id INT
)
BEGIN
  DELETE FROM tbl_product_variations WHERE id = p_variation_id;
  SELECT ROW_COUNT() AS affected_rows;
END$$

CREATE PROCEDURE `sp_product_variation_list_by_product`(
  IN p_product_id INT
)
BEGIN
  SELECT v.*
  FROM tbl_product_variations v
  WHERE v.product_id = p_product_id
  ORDER BY v.id ASC;
END$$

-- Returns a single row with variation existence + count.
CREATE PROCEDURE `sp_product_variations_meta`(
  IN p_product_id INT
)
BEGIN
  SELECT
    COUNT(*) AS variations_count,
    CASE WHEN COUNT(*) > 0 THEN 1 ELSE 0 END AS has_variations
  FROM tbl_product_variations v
  WHERE v.product_id = p_product_id;
END$$

-- -------------------------
-- Images
-- -------------------------
CREATE PROCEDURE `sp_product_image_add`(
  IN p_product_id INT,
  IN p_image_url VARCHAR(500),
  IN p_max_images INT
)
BEGIN
  DECLARE v_new_id INT;
  DECLARE v_next_sort INT;
  DECLARE v_max INT;

  IF NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  IF p_image_url IS NULL OR (p_image_url COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'image_url is required';
  END IF;

  SET v_max = IFNULL(p_max_images, 5);
  IF v_max < 1 THEN SET v_max = 1; END IF;

  IF (SELECT COUNT(*) FROM tbl_product_images WHERE product_id = p_product_id) >= v_max THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Max product images reached';
  END IF;

  SELECT IFNULL(MAX(sort_order), -1) + 1 INTO v_next_sort
  FROM tbl_product_images
  WHERE product_id = p_product_id;

  INSERT INTO tbl_product_images(product_id, image_url, sort_order, created_at)
  VALUES (p_product_id, p_image_url, v_next_sort, NOW());

  SET v_new_id = LAST_INSERT_ID();
  SELECT v_new_id AS image_id, v_next_sort AS sort_order;
END$$

CREATE PROCEDURE `sp_product_image_delete`(
  IN p_image_id INT
)
BEGIN
  DELETE FROM tbl_product_images WHERE id = p_image_id;
  SELECT ROW_COUNT() AS affected_rows;
END$$

CREATE PROCEDURE `sp_product_variation_image_add`(
  IN p_variation_id INT,
  IN p_image_url VARCHAR(500),
  IN p_max_images INT
)
BEGIN
  DECLARE v_new_id INT;
  DECLARE v_next_sort INT;
  DECLARE v_max INT;

  IF NOT EXISTS (SELECT 1 FROM tbl_product_variations WHERE id = p_variation_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Variation not found';
  END IF;

  IF p_image_url IS NULL OR (p_image_url COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'image_url is required';
  END IF;

  SET v_max = IFNULL(p_max_images, 5);
  IF v_max < 1 THEN SET v_max = 1; END IF;

  IF (SELECT COUNT(*) FROM tbl_product_variation_images WHERE variation_id = p_variation_id) >= v_max THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Max variation images reached';
  END IF;

  SELECT IFNULL(MAX(sort_order), -1) + 1 INTO v_next_sort
  FROM tbl_product_variation_images
  WHERE variation_id = p_variation_id;

  INSERT INTO tbl_product_variation_images(variation_id, image_url, sort_order, created_at)
  VALUES (p_variation_id, p_image_url, v_next_sort, NOW());

  SET v_new_id = LAST_INSERT_ID();
  SELECT v_new_id AS image_id, v_next_sort AS sort_order;
END$$

CREATE PROCEDURE `sp_product_variation_image_delete`(
  IN p_image_id INT
)
BEGIN
  DELETE FROM tbl_product_variation_images WHERE id = p_image_id;
  SELECT ROW_COUNT() AS affected_rows;
END$$

DELIMITER ;
