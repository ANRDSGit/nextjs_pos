-- 003_grn_drafts_stored_procedures.sql
-- Stored procedures for GRN drafts.

DROP PROCEDURE IF EXISTS `sp_grn_draft_upsert`;
DROP PROCEDURE IF EXISTS `sp_grn_draft_clear_items`;
DROP PROCEDURE IF EXISTS `sp_grn_draft_add_item_existing`;
DROP PROCEDURE IF EXISTS `sp_grn_draft_add_item_existing_product`;
DROP PROCEDURE IF EXISTS `sp_grn_draft_add_item_new`;
DROP PROCEDURE IF EXISTS `sp_grn_draft_get`;
DROP PROCEDURE IF EXISTS `sp_grn_draft_list`;
DROP PROCEDURE IF EXISTS `sp_grn_draft_delete`;
DROP PROCEDURE IF EXISTS `sp_grn_create_from_draft`;

DELIMITER $$

CREATE PROCEDURE `sp_grn_draft_upsert`(
  IN p_draft_id BIGINT,
  IN p_user_id INT,
  IN p_supplier_id INT,
  IN p_received_date DATETIME,
  IN p_default_discount_percent DECIMAL(6,2),
  IN p_default_profit_margin_percent DECIMAL(6,2),
  IN p_default_category_id INT
)
BEGIN
  DECLARE v_new_id BIGINT;
  DECLARE v_draft_number VARCHAR(50);

  IF p_user_id IS NULL OR p_user_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'user_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_user_accounts WHERE id = p_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'User not found';
  END IF;

  IF p_supplier_id IS NOT NULL AND p_supplier_id > 0 AND NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  IF p_default_category_id IS NOT NULL AND p_default_category_id > 0 AND NOT EXISTS (SELECT 1 FROM tbl_product_categories WHERE id = p_default_category_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Category not found';
  END IF;

  IF p_draft_id IS NULL OR p_draft_id < 1 THEN
    -- Insert with a temporary unique draft_number and then replace with a friendly one.
    SET v_draft_number = CONCAT('TMP-', UUID());

    INSERT INTO tbl_grn_drafts(
      draft_number,
      user_id,
      supplier_id,
      received_date,
      default_discount_percent,
      default_profit_margin_percent,
      default_category_id,
      created_at,
      updated_at,
      last_saved_at
    ) VALUES (
      v_draft_number,
      p_user_id,
      NULLIF(p_supplier_id, 0),
      p_received_date,
      IFNULL(p_default_discount_percent, 0.00),
      IFNULL(p_default_profit_margin_percent, 0.00),
      NULLIF(p_default_category_id, 0),
      NOW(),
      NOW(),
      NOW()
    );

    SET v_new_id = LAST_INSERT_ID();

    SET v_draft_number = CONCAT('GRND-', DATE_FORMAT(NOW(), '%Y%m%d'), '-', LPAD(v_new_id, 6, '0'));
    UPDATE tbl_grn_drafts
    SET draft_number = v_draft_number
    WHERE id = v_new_id;
  ELSE
    IF NOT EXISTS (SELECT 1 FROM tbl_grn_drafts WHERE id = p_draft_id AND user_id = p_user_id) THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Draft not found';
    END IF;

    UPDATE tbl_grn_drafts
    SET
      supplier_id = NULLIF(p_supplier_id, 0),
      received_date = p_received_date,
      default_discount_percent = IFNULL(p_default_discount_percent, 0.00),
      default_profit_margin_percent = IFNULL(p_default_profit_margin_percent, 0.00),
      default_category_id = NULLIF(p_default_category_id, 0),
      updated_at = NOW(),
      last_saved_at = NOW()
    WHERE id = p_draft_id;

    SET v_new_id = p_draft_id;
    SELECT draft_number INTO v_draft_number FROM tbl_grn_drafts WHERE id = v_new_id;
  END IF;

  SELECT
    v_new_id AS draft_id,
    v_draft_number AS draft_number;
END$$

CREATE PROCEDURE `sp_grn_draft_clear_items`(
  IN p_draft_id BIGINT,
  IN p_user_id INT
)
BEGIN
  IF p_draft_id IS NULL OR p_draft_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'draft_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_grn_drafts WHERE id = p_draft_id AND user_id = p_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Draft not found';
  END IF;

  DELETE FROM tbl_grn_draft_items WHERE draft_id = p_draft_id;

  UPDATE tbl_grn_drafts
  SET updated_at = NOW(), last_saved_at = NOW()
  WHERE id = p_draft_id;
END$$

CREATE PROCEDURE `sp_grn_draft_add_item_existing`(
  IN p_draft_id BIGINT,
  IN p_user_id INT,
  IN p_variant_id INT,
  IN p_quantity_received INT,
  IN p_quantity_rejected INT,
  IN p_unit_cost DECIMAL(12,2),
  IN p_unit_price DECIMAL(12,2),
  IN p_remarks TEXT,
  IN p_sort_order INT
)
BEGIN
  IF p_draft_id IS NULL OR p_draft_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'draft_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_grn_drafts WHERE id = p_draft_id AND user_id = p_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Draft not found';
  END IF;

  IF p_variant_id IS NULL OR p_variant_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variant_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_product_variations WHERE id = p_variant_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product variation not found';
  END IF;

  INSERT INTO tbl_grn_draft_items(
    draft_id,
    item_type,
    variant_id,
    quantity_received,
    quantity_rejected,
    unit_cost,
    unit_price,
    remarks,
    sort_order,
    created_at
  ) VALUES (
    p_draft_id,
    'EXISTING',
    p_variant_id,
    IFNULL(p_quantity_received, 0),
    IFNULL(p_quantity_rejected, 0),
    IFNULL(p_unit_cost, 0.00),
    IFNULL(p_unit_price, 0.00),
    p_remarks,
    IFNULL(p_sort_order, 0),
    NOW()
  );

  UPDATE tbl_grn_drafts
  SET updated_at = NOW(), last_saved_at = NOW()
  WHERE id = p_draft_id;
END$$

CREATE PROCEDURE `sp_grn_draft_add_item_existing_product`(
  IN p_draft_id BIGINT,
  IN p_user_id INT,
  IN p_product_id INT,
  IN p_quantity_received INT,
  IN p_quantity_rejected INT,
  IN p_unit_cost DECIMAL(12,2),
  IN p_unit_price DECIMAL(12,2),
  IN p_remarks TEXT,
  IN p_sort_order INT
)
BEGIN
  IF p_draft_id IS NULL OR p_draft_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'draft_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_grn_drafts WHERE id = p_draft_id AND user_id = p_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Draft not found';
  END IF;

  IF p_product_id IS NULL OR p_product_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'product_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  INSERT INTO tbl_grn_draft_items(
    draft_id,
    item_type,
    product_id,
    quantity_received,
    quantity_rejected,
    unit_cost,
    unit_price,
    remarks,
    sort_order,
    created_at
  ) VALUES (
    p_draft_id,
    'EXISTING_PRODUCT',
    p_product_id,
    IFNULL(p_quantity_received, 0),
    IFNULL(p_quantity_rejected, 0),
    IFNULL(p_unit_cost, 0.00),
    IFNULL(p_unit_price, 0.00),
    p_remarks,
    IFNULL(p_sort_order, 0),
    NOW()
  );

  UPDATE tbl_grn_drafts
  SET updated_at = NOW(), last_saved_at = NOW()
  WHERE id = p_draft_id;
END$$

CREATE PROCEDURE `sp_grn_draft_add_item_new`(
  IN p_draft_id BIGINT,
  IN p_user_id INT,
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
  IN p_remarks TEXT,
  IN p_sort_order INT
)
BEGIN
  IF p_draft_id IS NULL OR p_draft_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'draft_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_grn_drafts WHERE id = p_draft_id AND user_id = p_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Draft not found';
  END IF;

  IF p_supplier_id IS NULL OR p_supplier_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_id is required for new items';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_suppliers WHERE id = p_supplier_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Supplier not found';
  END IF;

  IF p_product_name IS NULL OR LENGTH(TRIM(p_product_name)) = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'product_name is required';
  END IF;

  IF p_variant_sku IS NULL OR LENGTH(TRIM(p_variant_sku)) = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variant_sku is required';
  END IF;

  IF p_category_id IS NOT NULL AND p_category_id > 0 AND NOT EXISTS (SELECT 1 FROM tbl_product_categories WHERE id = p_category_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Category not found';
  END IF;

  INSERT INTO tbl_grn_draft_items(
    draft_id,
    item_type,
    supplier_id,
    product_name,
    category_id,
    product_sku,
    product_barcode,
    variant_sku,
    size,
    color,
    material,
    quantity_received,
    quantity_rejected,
    unit_cost,
    unit_price,
    remarks,
    sort_order,
    created_at
  ) VALUES (
    p_draft_id,
    'NEW',
    p_supplier_id,
    TRIM(p_product_name),
    NULLIF(p_category_id, 0),
    NULLIF(TRIM(p_product_sku), ''),
    NULLIF(TRIM(p_product_barcode), ''),
    TRIM(p_variant_sku),
    NULLIF(TRIM(p_size), ''),
    NULLIF(TRIM(p_color), ''),
    NULLIF(TRIM(p_material), ''),
    IFNULL(p_quantity_received, 0),
    IFNULL(p_quantity_rejected, 0),
    IFNULL(p_unit_cost, 0.00),
    IFNULL(p_unit_price, 0.00),
    p_remarks,
    IFNULL(p_sort_order, 0),
    NOW()
  );

  UPDATE tbl_grn_drafts
  SET updated_at = NOW(), last_saved_at = NOW()
  WHERE id = p_draft_id;
END$$

CREATE PROCEDURE `sp_grn_draft_get`(
  IN p_draft_id BIGINT,
  IN p_user_id INT
)
BEGIN
  IF p_draft_id IS NULL OR p_draft_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'draft_id is required';
  END IF;

  -- Header
  SELECT
    d.id AS id,
    d.draft_number AS draft_number,
    d.user_id AS user_id,
    d.supplier_id AS supplier_id,
    s.name AS supplier_name,
    d.received_date AS received_date,
    d.default_discount_percent AS default_discount_percent,
    d.default_profit_margin_percent AS default_profit_margin_percent,
    d.default_category_id AS default_category_id,
    d.created_at AS created_at,
    d.updated_at AS updated_at,
    d.last_saved_at AS last_saved_at
  FROM tbl_grn_drafts d
  LEFT JOIN tbl_suppliers s ON s.id = d.supplier_id
  WHERE d.id = p_draft_id AND d.user_id = p_user_id
  LIMIT 1;

  -- Items
  SELECT
    i.id AS id,
    i.draft_id AS draft_id,
    i.item_type AS item_type,
    i.variant_id AS variant_id,

    i.product_id AS product_id,

    -- resolved display fields (existing)
    p.name AS existing_product_name,
    v.sku AS existing_variant_sku,
    v.size AS existing_size,
    v.color AS existing_color,
    v.material AS existing_material,

    -- captured fields (new)
    i.supplier_id AS supplier_id,
    i.product_name AS product_name,
    i.category_id AS category_id,
    c.name AS category_name,
    i.product_sku AS product_sku,
    i.product_barcode AS product_barcode,
    i.variant_sku AS variant_sku,
    i.size AS size,
    i.color AS color,
    i.material AS material,

    i.quantity_received AS quantity_received,
    i.quantity_rejected AS quantity_rejected,
    i.unit_cost AS unit_cost,
    i.unit_price AS unit_price,
    i.remarks AS remarks,
    i.sort_order AS sort_order,
    i.created_at AS created_at
  FROM tbl_grn_draft_items i
  LEFT JOIN tbl_product_variations v ON v.id = i.variant_id
  LEFT JOIN tbl_products p ON p.id = COALESCE(v.product_id, i.product_id)
  LEFT JOIN tbl_product_categories c ON c.id = i.category_id
  WHERE i.draft_id = p_draft_id
  ORDER BY i.sort_order ASC, i.id ASC;
END$$

CREATE PROCEDURE `sp_grn_draft_list`(
  IN p_user_id INT,
  IN p_page INT,
  IN p_limit INT,
  IN p_search VARCHAR(100)
)
BEGIN
  DECLARE v_offset INT;
  DECLARE v_page INT;
  DECLARE v_limit INT;
  DECLARE v_search VARCHAR(100);

  SET v_page = IFNULL(p_page, 1);
  IF v_page < 1 THEN SET v_page = 1; END IF;

  SET v_limit = IFNULL(p_limit, 10);
  IF v_limit < 1 THEN SET v_limit = 10; END IF;
  IF v_limit > 100 THEN SET v_limit = 100; END IF;

  SET v_offset = (v_page - 1) * v_limit;
  SET v_search = TRIM(IFNULL(p_search, ''));

  SELECT
    d.id AS id,
    d.draft_number AS draft_number,
    d.supplier_id AS supplier_id,
    s.name AS supplier_name,
    d.received_date AS received_date,
    (SELECT COUNT(*) FROM tbl_grn_draft_items i WHERE i.draft_id = d.id) AS item_count,
    d.created_at AS created_at,
    d.updated_at AS updated_at,
    d.last_saved_at AS last_saved_at
  FROM tbl_grn_drafts d
  LEFT JOIN tbl_suppliers s ON s.id = d.supplier_id
  WHERE d.user_id = p_user_id
    AND (
      v_search = ''
      OR d.draft_number LIKE CONCAT('%', v_search, '%')
      OR s.name LIKE CONCAT('%', v_search, '%')
    )
  ORDER BY COALESCE(d.last_saved_at, d.updated_at, d.created_at) DESC
  LIMIT v_limit OFFSET v_offset;

  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS `limit`,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_grn_drafts d
  LEFT JOIN tbl_suppliers s ON s.id = d.supplier_id
  WHERE d.user_id = p_user_id
    AND (
      v_search = ''
      OR d.draft_number LIKE CONCAT('%', v_search, '%')
      OR s.name LIKE CONCAT('%', v_search, '%')
    );
END$$

CREATE PROCEDURE `sp_grn_draft_delete`(
  IN p_draft_id BIGINT,
  IN p_user_id INT
)
BEGIN
  IF p_draft_id IS NULL OR p_draft_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'draft_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_grn_drafts WHERE id = p_draft_id AND user_id = p_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Draft not found';
  END IF;

  DELETE FROM tbl_grn_drafts WHERE id = p_draft_id;
END$$

CREATE PROCEDURE `sp_grn_create_from_draft`(
  IN p_draft_id BIGINT,
  IN p_user_id INT
)
BEGIN
  DECLARE v_grn_id BIGINT;
  DECLARE v_grn_number VARCHAR(50);
  DECLARE v_supplier_id INT;
  DECLARE v_received_date DATETIME;
  DECLARE v_item_type VARCHAR(10);
  DECLARE v_variant_id INT;
  DECLARE v_product_id INT;
  DECLARE v_item_supplier_id INT;
  DECLARE v_product_name VARCHAR(191);
  DECLARE v_category_id INT;
  DECLARE v_product_sku VARCHAR(100);
  DECLARE v_product_barcode VARCHAR(100);
  DECLARE v_variant_sku VARCHAR(100);
  DECLARE v_size VARCHAR(100);
  DECLARE v_color VARCHAR(100);
  DECLARE v_material VARCHAR(100);
  DECLARE v_qty_received INT;
  DECLARE v_qty_rejected INT;
  DECLARE v_unit_cost DECIMAL(12,2);
  DECLARE v_unit_price DECIMAL(12,2);
  DECLARE v_remarks TEXT;
  DECLARE done INT DEFAULT 0;
  DECLARE v_existing_product_id INT;

  DECLARE cur CURSOR FOR
    SELECT
      item_type,
      variant_id,
      product_id,
      supplier_id,
      product_name,
      category_id,
      product_sku,
      product_barcode,
      variant_sku,
      size,
      color,
      material,
      quantity_received,
      quantity_rejected,
      unit_cost,
      unit_price,
      remarks
    FROM tbl_grn_draft_items
    WHERE draft_id = p_draft_id
    ORDER BY sort_order ASC, id ASC;

  DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = 1;

  IF p_draft_id IS NULL OR p_draft_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'draft_id is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_grn_drafts WHERE id = p_draft_id AND user_id = p_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Draft not found';
  END IF;

  SELECT supplier_id, received_date
  INTO v_supplier_id, v_received_date
  FROM tbl_grn_drafts
  WHERE id = p_draft_id AND user_id = p_user_id
  LIMIT 1;

  IF v_supplier_id IS NULL OR v_supplier_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier_id is required to create GRN';
  END IF;

  IF v_received_date IS NULL THEN
    SET v_received_date = NOW();
  END IF;

  -- Create GRN (inline, to capture ID)
  SET v_grn_number = CONCAT('TMP-', UUID());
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
    NULL,
    v_supplier_id,
    v_grn_number,
    v_received_date,
    'COMPLETE',
    p_user_id,
    NOW(),
    NOW()
  );

  SET v_grn_id = LAST_INSERT_ID();
  SET v_grn_number = CONCAT('GRN-', DATE_FORMAT(NOW(), '%Y%m%d'), '-', LPAD(v_grn_id, 6, '0'));
  UPDATE tbl_grns SET grn_number = v_grn_number WHERE id = v_grn_id;

  OPEN cur;

  read_loop: LOOP
    FETCH cur INTO
      v_item_type,
      v_variant_id,
      v_product_id,
      v_item_supplier_id,
      v_product_name,
      v_category_id,
      v_product_sku,
      v_product_barcode,
      v_variant_sku,
      v_size,
      v_color,
      v_material,
      v_qty_received,
      v_qty_rejected,
      v_unit_cost,
      v_unit_price,
      v_remarks;

    IF done = 1 THEN
      LEAVE read_loop;
    END IF;

    IF v_item_type = 'EXISTING' THEN
      CALL sp_grn_add_item(
        v_grn_id,
        NULL,
        v_variant_id,
        IFNULL(v_qty_received, 0),
        IFNULL(v_qty_rejected, 0),
        IFNULL(v_unit_cost, 0.00),
        IFNULL(v_unit_price, 0.00),
        v_remarks
      );
    ELSEIF v_item_type = 'EXISTING_PRODUCT' THEN
      CALL sp_grn_add_product_item(
        v_grn_id,
        NULL,
        v_product_id,
        IFNULL(v_qty_received, 0),
        IFNULL(v_qty_rejected, 0),
        IFNULL(v_unit_cost, 0.00),
        IFNULL(v_unit_price, 0.00),
        v_remarks
      );
    ELSE
      -- If the SKU already exists, treat this as an existing variant to avoid unique constraint failures.
      -- NOTE: Using a scalar subquery avoids triggering the NOT FOUND handler used by the cursor.
      SET v_variant_id = NULL;
      IF v_variant_sku IS NOT NULL AND LENGTH(TRIM(v_variant_sku)) > 0 THEN
        SET v_variant_id = (
          SELECT id
          FROM tbl_product_variations
          WHERE sku = TRIM(v_variant_sku)
          LIMIT 1
        );
      END IF;

      IF v_variant_id IS NOT NULL AND v_variant_id > 0 THEN
        CALL sp_grn_add_item(
          v_grn_id,
          NULL,
          v_variant_id,
          IFNULL(v_qty_received, 0),
          IFNULL(v_qty_rejected, 0),
          IFNULL(v_unit_cost, 0.00),
          IFNULL(v_unit_price, 0.00),
          v_remarks
        );
      ELSE
        -- If product SKU/barcode already exists, attach to existing product instead of inserting a duplicate.
        SET v_existing_product_id = NULL;
        IF v_product_sku IS NOT NULL AND LENGTH(TRIM(v_product_sku)) > 0 THEN
          SET v_existing_product_id = (
            SELECT id
            FROM tbl_products
            WHERE sku = TRIM(v_product_sku)
            LIMIT 1
          );
        END IF;

        IF v_existing_product_id IS NULL AND v_product_barcode IS NOT NULL AND LENGTH(TRIM(v_product_barcode)) > 0 THEN
          SET v_existing_product_id = (
            SELECT id
            FROM tbl_products
            WHERE barcode = TRIM(v_product_barcode)
            LIMIT 1
          );
        END IF;

        IF v_existing_product_id IS NOT NULL AND v_existing_product_id > 0 THEN
          -- Ensure supplier-product mapping exists
          INSERT INTO tbl_supplier_products(supplier_id, product_id, supplier_sku, default_cost, created_at, updated_at)
          VALUES (COALESCE(v_item_supplier_id, v_supplier_id), v_existing_product_id, NULL, v_unit_cost, NOW(), NOW())
          ON DUPLICATE KEY UPDATE
            default_cost = COALESCE(v_unit_cost, default_cost),
            updated_at = NOW();

          -- Ensure a variation exists for receiving (create if missing)
          IF v_variant_sku IS NULL OR LENGTH(TRIM(v_variant_sku)) = 0 THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'variant_sku is required';
          END IF;

          SET v_variant_id = (
            SELECT id
            FROM tbl_product_variations
            WHERE sku = TRIM(v_variant_sku)
            LIMIT 1
          );

          IF v_variant_id IS NULL OR v_variant_id < 1 THEN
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
              v_existing_product_id,
              TRIM(v_variant_sku),
              NULLIF(TRIM(v_size), ''),
              NULLIF(TRIM(v_color), ''),
              NULLIF(TRIM(v_material), ''),
              IFNULL(v_unit_cost, 0.00),
              IFNULL(v_unit_price, 0.00),
              NOW(),
              NOW()
            );
            SET v_variant_id = LAST_INSERT_ID();
          END IF;

          CALL sp_grn_add_item(
            v_grn_id,
            NULL,
            v_variant_id,
            IFNULL(v_qty_received, 0),
            IFNULL(v_qty_rejected, 0),
            IFNULL(v_unit_cost, 0.00),
            IFNULL(v_unit_price, 0.00),
            v_remarks
          );
        ELSE
          CALL sp_grn_add_new_item(
            v_grn_id,
            COALESCE(v_item_supplier_id, v_supplier_id),
            v_product_name,
            v_category_id,
            v_product_sku,
            v_product_barcode,
            v_variant_sku,
            v_size,
            v_color,
            v_material,
            IFNULL(v_qty_received, 0),
            IFNULL(v_qty_rejected, 0),
            IFNULL(v_unit_cost, 0.00),
            IFNULL(v_unit_price, 0.00),
            v_remarks
          );
        END IF;
      END IF;
    END IF;
  END LOOP;

  CLOSE cur;

  -- Delete draft after successful creation
  DELETE FROM tbl_grn_drafts WHERE id = p_draft_id;

  SELECT
    v_grn_id AS grn_id,
    v_grn_number AS grn_number;
END$$

DELIMITER ;
