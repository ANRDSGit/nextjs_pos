-- =====================================================
-- FIX: sp_po_list collation mismatch
-- Error: Illegal mix of collations (utf8mb4_unicode_ci,IMPLICIT)
--        and (utf8mb4_0900_ai_ci,IMPLICIT) for operation '='
-- =====================================================
-- MySQL 8.0 defaults VARCHAR params to utf8mb4_0900_ai_ci but the
-- tables use utf8mb4_unicode_ci. Adding explicit COLLATE to all
-- VARCHAR parameters and local variables resolves the conflict.
-- =====================================================

DROP PROCEDURE IF EXISTS `sp_po_list`;

DELIMITER $$

CREATE PROCEDURE `sp_po_list`(
  IN p_page INT,
  IN p_limit INT,
  IN p_search VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_supplier_id INT,
  IN p_status VARCHAR(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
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

  -- Data result set
  SELECT
    po.id,
    po.po_number,
    po.supplier_id,
    s.name AS supplier_name,
    po.order_date,
    po.expected_date,
    po.status,
    po.total_amount,
    po.created_at
  FROM tbl_purchase_orders po
  INNER JOIN tbl_suppliers s ON s.id = po.supplier_id
  WHERE
    (p_supplier_id IS NULL OR po.supplier_id = p_supplier_id)
    AND (p_status IS NULL OR p_status = '' OR po.status = p_status)
    AND (
      v_search IS NULL
      OR po.po_number LIKE CONCAT('%', v_search, '%')
      OR s.name LIKE CONCAT('%', v_search, '%')
    )
  ORDER BY po.created_at DESC
  LIMIT v_limit OFFSET v_offset;

  -- Total count result set
  SELECT
    COUNT(*) AS total,
    v_page AS page,
    v_limit AS page_limit,
    CEIL(COUNT(*) / v_limit) AS total_pages
  FROM tbl_purchase_orders po
  INNER JOIN tbl_suppliers s ON s.id = po.supplier_id
  WHERE
    (p_supplier_id IS NULL OR po.supplier_id = p_supplier_id)
    AND (p_status IS NULL OR p_status = '' OR po.status = p_status)
    AND (
      v_search IS NULL
      OR po.po_number LIKE CONCAT('%', v_search, '%')
      OR s.name LIKE CONCAT('%', v_search, '%')
    );
END$$

DELIMITER ;
