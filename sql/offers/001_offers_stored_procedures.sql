-- 001_offers_stored_procedures.sql
-- Stored procedures for offer CRUD and offer targeting (products/categories).

-- Offers
DROP PROCEDURE IF EXISTS `sp_offer_create`;
DROP PROCEDURE IF EXISTS `sp_offer_update`;
DROP PROCEDURE IF EXISTS `sp_offer_delete`;
DROP PROCEDURE IF EXISTS `sp_offer_get_by_id`;
DROP PROCEDURE IF EXISTS `sp_offer_list`;

-- Targeting
DROP PROCEDURE IF EXISTS `sp_offer_add_product`;
DROP PROCEDURE IF EXISTS `sp_offer_remove_product`;
DROP PROCEDURE IF EXISTS `sp_offer_add_category`;
DROP PROCEDURE IF EXISTS `sp_offer_remove_category`;

DELIMITER $$

-- -------------------------
-- Offers
-- -------------------------
CREATE PROCEDURE `sp_offer_create`(
  IN p_title VARCHAR(191),
  IN p_description TEXT,
  IN p_start_date DATETIME,
  IN p_expiration_date DATETIME,
  IN p_offer_type VARCHAR(20),
  IN p_bulk_offer DECIMAL(12,2),
  IN p_is_active TINYINT
)
BEGIN
  DECLARE v_new_id INT;

  IF p_title IS NULL OR (p_title COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Offer title is required';
  END IF;

  IF p_start_date IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Start date is required';
  END IF;

  IF p_expiration_date IS NOT NULL AND p_expiration_date < p_start_date THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'End date must be after start date';
  END IF;

  IF p_offer_type IS NULL OR (p_offer_type COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SET p_offer_type = 'percentage';
  END IF;

  IF p_offer_type NOT IN ('percentage', 'fixed') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid offer type';
  END IF;

  IF p_bulk_offer IS NOT NULL AND p_bulk_offer < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Default discount cannot be negative';
  END IF;

  IF p_offer_type = 'percentage' AND p_bulk_offer IS NOT NULL AND p_bulk_offer > 100 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Percentage discount cannot exceed 100';
  END IF;

  INSERT INTO tbl_offers(
    title,
    description,
    start_date,
    expiration_date,
    offer_type,
    bulk_offer,
    is_active,
    created_at,
    updated_at
  ) VALUES (
    p_title,
    p_description,
    p_start_date,
    p_expiration_date,
    p_offer_type,
    p_bulk_offer,
    IFNULL(p_is_active, 1),
    NOW(),
    NOW()
  );

  SET v_new_id = LAST_INSERT_ID();
  SELECT v_new_id AS offer_id;
END$$

CREATE PROCEDURE `sp_offer_update`(
  IN p_offer_id INT,
  IN p_title VARCHAR(191),
  IN p_description TEXT,
  IN p_start_date DATETIME,
  IN p_expiration_date DATETIME,
  IN p_offer_type VARCHAR(20),
  IN p_bulk_offer DECIMAL(12,2),
  IN p_is_active TINYINT
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_offers WHERE id = p_offer_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Offer not found';
  END IF;

  IF p_offer_type IS NOT NULL AND p_offer_type NOT IN ('percentage', 'fixed') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid offer type';
  END IF;

  IF p_expiration_date IS NOT NULL AND p_start_date IS NOT NULL AND p_expiration_date < p_start_date THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'End date must be after start date';
  END IF;

  IF p_bulk_offer IS NOT NULL AND p_bulk_offer < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Default discount cannot be negative';
  END IF;

  UPDATE tbl_offers
  SET
    title = COALESCE(NULLIF(p_title, ''), title),
    description = COALESCE(p_description, description),
    start_date = COALESCE(p_start_date, start_date),
    expiration_date = p_expiration_date,
    offer_type = COALESCE(NULLIF(p_offer_type, ''), offer_type),
    bulk_offer = p_bulk_offer,
    is_active = COALESCE(p_is_active, is_active),
    updated_at = NOW()
  WHERE id = p_offer_id;

  SELECT p_offer_id AS offer_id;
END$$

CREATE PROCEDURE `sp_offer_delete`(
  IN p_offer_id INT
)
BEGIN
  DELETE FROM tbl_offers WHERE id = p_offer_id;
  SELECT ROW_COUNT() AS affected_rows;
END$$

CREATE PROCEDURE `sp_offer_get_by_id`(
  IN p_offer_id INT
)
BEGIN
  SELECT o.*
  FROM tbl_offers o
  WHERE o.id = p_offer_id
  LIMIT 1;

  SELECT op.*
  FROM tbl_offer_product op
  WHERE op.offer_id = p_offer_id;

  SELECT oc.*
  FROM tbl_offer_product_category oc
  WHERE oc.offer_id = p_offer_id;
END$$

CREATE PROCEDURE `sp_offer_list`(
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

  SELECT o.*
  FROM tbl_offers o
  WHERE
    (p_is_active IS NULL OR o.is_active = p_is_active)
    AND (
      v_search IS NULL
      OR o.title LIKE CONCAT('%', v_search, '%')
    )
  ORDER BY o.created_at DESC
  LIMIT v_limit OFFSET v_offset;

  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS page_limit,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_offers o
  WHERE
    (p_is_active IS NULL OR o.is_active = p_is_active)
    AND (
      v_search IS NULL
      OR o.title LIKE CONCAT('%', v_search, '%')
    );
END$$

-- -------------------------
-- Targeting: Products
-- -------------------------
CREATE PROCEDURE `sp_offer_add_product`(
  IN p_offer_id INT,
  IN p_product_id INT,
  IN p_offer_amount DECIMAL(12,2)
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_offers WHERE id = p_offer_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Offer not found';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  INSERT INTO tbl_offer_product(
    offer_id,
    product_id,
    offer_amount,
    created_at,
    updated_at
  ) VALUES (
    p_offer_id,
    p_product_id,
    p_offer_amount,
    NOW(),
    NOW()
  )
  ON DUPLICATE KEY UPDATE
    offer_amount = VALUES(offer_amount),
    updated_at = NOW();

  SELECT p_offer_id AS offer_id, p_product_id AS product_id;
END$$

CREATE PROCEDURE `sp_offer_remove_product`(
  IN p_offer_id INT,
  IN p_product_id INT
)
BEGIN
  DELETE FROM tbl_offer_product
  WHERE offer_id = p_offer_id AND product_id = p_product_id;

  SELECT ROW_COUNT() AS affected_rows;
END$$

-- -------------------------
-- Targeting: Categories
-- -------------------------
CREATE PROCEDURE `sp_offer_add_category`(
  IN p_offer_id INT,
  IN p_category_id INT,
  IN p_offer_amount DECIMAL(12,2)
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_offers WHERE id = p_offer_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Offer not found';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_product_categories WHERE id = p_category_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Category not found';
  END IF;

  INSERT INTO tbl_offer_product_category(
    offer_id,
    product_category_id,
    offer_amount,
    created_at,
    updated_at
  ) VALUES (
    p_offer_id,
    p_category_id,
    p_offer_amount,
    NOW(),
    NOW()
  )
  ON DUPLICATE KEY UPDATE
    offer_amount = VALUES(offer_amount),
    updated_at = NOW();

  SELECT p_offer_id AS offer_id, p_category_id AS category_id;
END$$

CREATE PROCEDURE `sp_offer_remove_category`(
  IN p_offer_id INT,
  IN p_category_id INT
)
BEGIN
  DELETE FROM tbl_offer_product_category
  WHERE offer_id = p_offer_id AND product_category_id = p_category_id;

  SELECT ROW_COUNT() AS affected_rows;
END$$

DELIMITER ;
