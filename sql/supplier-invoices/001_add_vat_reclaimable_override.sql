-- =====================================================
-- Supplier Invoice: VAT reclaimable override column
-- =====================================================
-- Purpose:
--   Adds tbl_supplier_invoices.vat_reclaimable_override (nullable)
--   NULL = use global business default
--   1 = VAT reclaimable (cost uses NET)
--   0 = VAT not reclaimable (cost uses GROSS)
--
-- Safe to run multiple times.

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

DROP PROCEDURE IF EXISTS `sp_si_try_add_vat_override_column`;

DELIMITER $$
CREATE PROCEDURE `sp_si_try_add_vat_override_column`()
BEGIN
  DECLARE v_exists INT DEFAULT 0;

  SELECT COUNT(*) INTO v_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'tbl_supplier_invoices'
    AND COLUMN_NAME = 'vat_reclaimable_override';

  IF v_exists = 0 THEN
    SET @sql := 'ALTER TABLE tbl_supplier_invoices ADD COLUMN vat_reclaimable_override TINYINT(1) NULL DEFAULT NULL';
    PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
  END IF;
END$$
DELIMITER ;

CALL sp_si_try_add_vat_override_column();
DROP PROCEDURE IF EXISTS `sp_si_try_add_vat_override_column`;
