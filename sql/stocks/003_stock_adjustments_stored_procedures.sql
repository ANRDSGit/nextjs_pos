-- 003_stock_adjustments_stored_procedures.sql
-- Stored procedures + tables for manual stock adjustments.
--
-- This adds:
--  - tbl_stock_adjustments: stores reason/audit metadata
--  - sp_stock_adjustment_create_for_batch: atomic adjustment against a specific batch + aggregate stock
--  - sp_stock_adjustments_list: list latest adjustments with reason + product/batch context

-- -------------------------
-- Table
-- -------------------------

CREATE TABLE IF NOT EXISTS `tbl_stock_adjustments` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `product_id` INT NOT NULL,
  `stock_batch_id` BIGINT NULL,
  `delta_qty` INT NOT NULL,
  `reason` VARCHAR(255) NULL,
  `created_by_user_id` INT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `stock_adjustments_product_index` (`product_id`),
  KEY `stock_adjustments_batch_index` (`stock_batch_id`),
  KEY `stock_adjustments_created_at_index` (`created_at`),
  KEY `stock_adjustments_created_by_index` (`created_by_user_id`),
  CONSTRAINT `fk_stock_adjustments_product` FOREIGN KEY (`product_id`) REFERENCES `tbl_products` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_stock_adjustments_batch` FOREIGN KEY (`stock_batch_id`) REFERENCES `tbl_stock_batches` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_stock_adjustments_created_by` FOREIGN KEY (`created_by_user_id`) REFERENCES `tbl_user_accounts` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- -------------------------
-- Stored procedures
-- -------------------------

DROP PROCEDURE IF EXISTS `sp_stock_adjustment_create_for_batch`;
DROP PROCEDURE IF EXISTS `sp_stock_adjustments_list`;

DELIMITER $$

-- Create a manual stock adjustment tied to a specific batch.
-- This updates:
--  - tbl_stocks.quantity
--  - tbl_stock_batches.remaining_quantity
--  - tbl_stock_movements (movement_type adjustment_add/remove)
-- And stores reason/audit info in tbl_stock_adjustments.
CREATE PROCEDURE `sp_stock_adjustment_create_for_batch`(
  IN p_product_id INT,
  IN p_stock_batch_id BIGINT,
  IN p_delta_qty INT,
  IN p_reason VARCHAR(255),
  IN p_created_by_user_id INT
)
BEGIN
  DECLARE v_stock_qty INT;
  DECLARE v_stock_new_qty INT;

  DECLARE v_batch_product_id INT;
  DECLARE v_batch_remaining INT;
  DECLARE v_batch_new_remaining INT;
  DECLARE v_batch_unit_cost DECIMAL(12,2);

  DECLARE v_movement_type VARCHAR(50);
  DECLARE v_adjustment_id BIGINT;
  DECLARE v_movement_id BIGINT;

  IF p_product_id IS NULL OR p_product_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'product_id is required';
  END IF;

  IF p_stock_batch_id IS NULL OR p_stock_batch_id < 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'stock_batch_id is required';
  END IF;

  IF p_delta_qty IS NULL OR p_delta_qty = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'delta_qty must be non-zero';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_products WHERE id = p_product_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tbl_stock_batches WHERE id = p_stock_batch_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'stock_batch not found';
  END IF;

  IF p_created_by_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tbl_user_accounts WHERE id = p_created_by_user_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'created_by_user not found';
  END IF;

  SET v_movement_type = IF(p_delta_qty > 0, 'adjustment_add', 'adjustment_remove');

  START TRANSACTION;

  -- Ensure aggregate stock row exists
  INSERT INTO tbl_stocks(product_id, quantity, min_stock, status, cost, price, created_at, updated_at)
  VALUES (p_product_id, 0, 0, 'in_stock', 0.00, 0.00, NOW(), NOW())
  ON DUPLICATE KEY UPDATE updated_at = NOW();

  -- Lock stock row
  SELECT quantity INTO v_stock_qty
  FROM tbl_stocks
  WHERE product_id = p_product_id
  FOR UPDATE;

  -- Lock batch row and validate it belongs to the product
  SELECT
    product_id,
    remaining_quantity,
    unit_cost
  INTO
    v_batch_product_id,
    v_batch_remaining,
    v_batch_unit_cost
  FROM tbl_stock_batches
  WHERE id = p_stock_batch_id
  FOR UPDATE;

  IF v_batch_product_id <> p_product_id THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Batch does not belong to product';
  END IF;

  SET v_stock_new_qty = v_stock_qty + p_delta_qty;
  IF v_stock_new_qty < 0 THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Insufficient stock (would go negative)';
  END IF;

  SET v_batch_new_remaining = v_batch_remaining + p_delta_qty;
  IF v_batch_new_remaining < 0 THEN
    ROLLBACK;
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Insufficient stock in batch';
  END IF;

  -- Persist adjustment header for audit/reason
  INSERT INTO tbl_stock_adjustments(
    product_id,
    stock_batch_id,
    delta_qty,
    reason,
    created_by_user_id,
    created_at
  ) VALUES (
    p_product_id,
    p_stock_batch_id,
    p_delta_qty,
    NULLIF(p_reason, ''),
    p_created_by_user_id,
    NOW()
  );

  SET v_adjustment_id = LAST_INSERT_ID();

  UPDATE tbl_stocks
  SET
    quantity = v_stock_new_qty,
    updated_at = NOW()
  WHERE product_id = p_product_id;

  UPDATE tbl_stock_batches
  SET
    remaining_quantity = v_batch_new_remaining,
    updated_at = NOW()
  WHERE id = p_stock_batch_id;

  INSERT INTO tbl_stock_movements(
    product_id,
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
    p_product_id,
    p_stock_batch_id,
    p_delta_qty,
    v_batch_unit_cost,
    v_movement_type,
    'stock_adjustment',
    v_adjustment_id,
    v_stock_new_qty,
    NOW(),
    NOW()
  );

  SET v_movement_id = LAST_INSERT_ID();

  COMMIT;

  SELECT
    v_adjustment_id AS adjustment_id,
    v_movement_id AS movement_id,
    p_product_id AS product_id,
    p_stock_batch_id AS stock_batch_id,
    p_delta_qty AS delta_qty,
    v_stock_new_qty AS quantity_after,
    v_batch_new_remaining AS batch_remaining_after,
    NULLIF(p_reason, '') AS reason,
    v_movement_type AS movement_type;
END$$

CREATE PROCEDURE `sp_stock_adjustments_list`(
  IN p_limit INT
)
BEGIN
  DECLARE v_limit INT;

  SET v_limit = IFNULL(p_limit, 20);
  IF v_limit < 1 THEN SET v_limit = 20; END IF;
  IF v_limit > 200 THEN SET v_limit = 200; END IF;

  SELECT
    m.id,
    m.created_at,
    m.quantity,
    m.movement_type,
    m.reference_type,
    m.reference_id,
    m.unit_cost,
    a.reason,
    p.name AS product_name,
    b.batch_reference,
    m.stock_batch_id
  FROM tbl_stock_movements m
  INNER JOIN tbl_products p ON p.id = m.product_id
  LEFT JOIN tbl_stock_batches b ON b.id = m.stock_batch_id
  LEFT JOIN tbl_stock_adjustments a ON a.id = m.reference_id AND m.reference_type = 'stock_adjustment'
  WHERE m.movement_type IN ('adjustment_add', 'adjustment_remove')
  ORDER BY m.created_at DESC, m.id DESC
  LIMIT v_limit;
END$$

DELIMITER ;
