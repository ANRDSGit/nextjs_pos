-- 001_customers_stored_procedures.sql
-- Stored procedures for customer CRUD and credit-balance operations.
--
-- Credit semantics in this file:
-- - tbl_customers.credit_balance represents the amount OWED by the customer on credit.
-- - Positive delta increases amount owed (e.g., a credit sale).
-- - Negative delta decreases amount owed (e.g., a payment/settlement).

DROP PROCEDURE IF EXISTS `sp_customer_create`;
DROP PROCEDURE IF EXISTS `sp_customer_update`;
DROP PROCEDURE IF EXISTS `sp_customer_delete`;
DROP PROCEDURE IF EXISTS `sp_customer_get_by_id`;
DROP PROCEDURE IF EXISTS `sp_customer_list`;
DROP PROCEDURE IF EXISTS `sp_customer_set_active_status`;
DROP PROCEDURE IF EXISTS `sp_customer_set_credit_settings`;
DROP PROCEDURE IF EXISTS `sp_customer_adjust_credit_balance`;

DELIMITER $$

CREATE PROCEDURE `sp_customer_create`(
  IN p_name VARCHAR(191),
  IN p_email VARCHAR(191),
  IN p_phone VARCHAR(50),
  IN p_address TEXT,
  IN p_notes TEXT,

  IN p_credit_enabled TINYINT,
  IN p_credit_limit DECIMAL(12,2),

  IN p_latitude DECIMAL(10,7),
  IN p_longitude DECIMAL(10,7),
  IN p_place_id VARCHAR(191),
  IN p_map_url VARCHAR(500),

  IN p_is_active TINYINT
)
BEGIN
  DECLARE v_new_id INT;
  DECLARE v_credit_enabled TINYINT;

  IF p_name IS NULL OR (p_name COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Customer name is required';
  END IF;

  SET v_credit_enabled = IFNULL(p_credit_enabled, 0);

  IF v_credit_enabled = 1 AND p_credit_limit IS NOT NULL AND p_credit_limit < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'credit_limit cannot be negative';
  END IF;

  INSERT INTO tbl_customers(
    name,
    email,
    phone,
    address,
    notes,
    credit_enabled,
    credit_limit,
    credit_balance,
    latitude,
    longitude,
    place_id,
    map_url,
    is_active,
    created_at,
    updated_at
  ) VALUES (
    p_name,
    NULLIF(p_email, ''),
    NULLIF(p_phone, ''),
    p_address,
    p_notes,
    v_credit_enabled,
    CASE WHEN v_credit_enabled = 1 THEN p_credit_limit ELSE NULL END,
    0.00,
    p_latitude,
    p_longitude,
    p_place_id,
    p_map_url,
    IFNULL(p_is_active, 1),
    NOW(),
    NOW()
  );

  SET v_new_id = LAST_INSERT_ID();
  SELECT v_new_id AS customer_id;
END$$

CREATE PROCEDURE `sp_customer_update`(
  IN p_customer_id INT,
  IN p_name VARCHAR(191),
  IN p_email VARCHAR(191),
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
  IF NOT EXISTS (SELECT 1 FROM tbl_customers WHERE id = p_customer_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Customer not found';
  END IF;

  UPDATE tbl_customers
  SET
    name = COALESCE(p_name, name),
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
  WHERE id = p_customer_id;

  SELECT p_customer_id AS customer_id;
END$$

CREATE PROCEDURE `sp_customer_delete`(
  IN p_customer_id INT
)
BEGIN
  DELETE FROM tbl_customers WHERE id = p_customer_id;
  SELECT ROW_COUNT() AS affected_rows;
END$$

CREATE PROCEDURE `sp_customer_get_by_id`(
  IN p_customer_id INT
)
BEGIN
  SELECT
    c.*
  FROM tbl_customers c
  WHERE c.id = p_customer_id
  LIMIT 1;
END$$

CREATE PROCEDURE `sp_customer_list`(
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
  SELECT
    c.*
  FROM tbl_customers c
  WHERE
    (p_is_active IS NULL OR c.is_active = p_is_active)
    AND (
      v_search IS NULL
      OR c.name LIKE CONCAT('%', v_search, '%')
      OR c.email LIKE CONCAT('%', v_search, '%')
      OR c.phone LIKE CONCAT('%', v_search, '%')
    )
  ORDER BY c.created_at DESC
  LIMIT v_limit OFFSET v_offset;

  -- Total count result set
  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS page_limit,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_customers c
  WHERE
    (p_is_active IS NULL OR c.is_active = p_is_active)
    AND (
      v_search IS NULL
      OR c.name LIKE CONCAT('%', v_search, '%')
      OR c.email LIKE CONCAT('%', v_search, '%')
      OR c.phone LIKE CONCAT('%', v_search, '%')
    );
END$$

CREATE PROCEDURE `sp_customer_set_active_status`(
  IN p_customer_id INT,
  IN p_is_active TINYINT
)
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tbl_customers WHERE id = p_customer_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Customer not found';
  END IF;

  UPDATE tbl_customers
  SET is_active = IFNULL(p_is_active, 1),
      updated_at = NOW()
  WHERE id = p_customer_id;

  SELECT p_customer_id AS customer_id;
END$$

CREATE PROCEDURE `sp_customer_set_credit_settings`(
  IN p_customer_id INT,
  IN p_credit_enabled TINYINT,
  IN p_credit_limit DECIMAL(12,2)
)
BEGIN
  DECLARE v_enabled TINYINT;

  IF NOT EXISTS (SELECT 1 FROM tbl_customers WHERE id = p_customer_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Customer not found';
  END IF;

  SET v_enabled = IFNULL(p_credit_enabled, 0);

  IF v_enabled = 1 AND p_credit_limit IS NOT NULL AND p_credit_limit < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'credit_limit cannot be negative';
  END IF;

  UPDATE tbl_customers
  SET
    credit_enabled = v_enabled,
    credit_limit = CASE WHEN v_enabled = 1 THEN p_credit_limit ELSE NULL END,
    updated_at = NOW()
  WHERE id = p_customer_id;

  SELECT p_customer_id AS customer_id;
END$$

CREATE PROCEDURE `sp_customer_adjust_credit_balance`(
  IN p_customer_id INT,
  IN p_amount_delta DECIMAL(12,2),
  IN p_action VARCHAR(50),
  IN p_reference_type VARCHAR(50),
  IN p_reference_id BIGINT,
  IN p_note VARCHAR(255),
  IN p_created_by_user_id INT
)
BEGIN
  DECLARE v_old_balance DECIMAL(12,2);
  DECLARE v_new_balance DECIMAL(12,2);
  DECLARE v_credit_enabled TINYINT;
  DECLARE v_credit_limit DECIMAL(12,2);

  IF p_amount_delta IS NULL OR p_amount_delta = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'amount_delta must be non-zero';
  END IF;

  START TRANSACTION;

  SELECT credit_balance, credit_enabled, credit_limit
  INTO v_old_balance, v_credit_enabled, v_credit_limit
  FROM tbl_customers
  WHERE id = p_customer_id
  FOR UPDATE;

  IF v_old_balance IS NULL THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Customer not found';
  END IF;

  -- Prevent increasing credit (debt) if credit is not enabled
  IF p_amount_delta > 0 AND IFNULL(v_credit_enabled, 0) = 0 THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Credit is disabled for this customer';
  END IF;

  SET v_new_balance = v_old_balance + p_amount_delta;

  IF v_new_balance < 0 THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Credit balance cannot be negative';
  END IF;

  IF p_amount_delta > 0 AND v_credit_limit IS NOT NULL AND v_new_balance > v_credit_limit THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Credit limit exceeded';
  END IF;

  UPDATE tbl_customers
  SET credit_balance = v_new_balance,
      updated_at = NOW()
  WHERE id = p_customer_id;

  INSERT INTO tbl_customer_credit_ledger(
    customer_id,
    amount_delta,
    balance_after,
    action,
    reference_type,
    reference_id,
    note,
    created_by_user_id,
    created_at
  ) VALUES (
    p_customer_id,
    p_amount_delta,
    v_new_balance,
    COALESCE(NULLIF(p_action, ''), 'ADJUST'),
    NULLIF(p_reference_type, ''),
    p_reference_id,
    p_note,
    p_created_by_user_id,
    NOW()
  );

  COMMIT;

  SELECT v_new_balance AS credit_balance;
END$$

DELIMITER ;
