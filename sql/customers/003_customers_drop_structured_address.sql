-- 003_customers_drop_structured_address.sql
-- Migration helper for existing databases.
-- Drops deprecated structured address columns from tbl_customers.
--
-- This script is defensive: it checks if each column exists before dropping.

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

SET @db_name = DATABASE();

SET @drop_address_line1 = (
  SELECT IF(
    EXISTS(
      SELECT 1 FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'tbl_customers' AND COLUMN_NAME = 'address_line1'
    ),
    'ALTER TABLE `tbl_customers` DROP COLUMN `address_line1`;',
    'SELECT 1;'
  )
);
PREPARE stmt FROM @drop_address_line1;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @drop_address_line2 = (
  SELECT IF(
    EXISTS(
      SELECT 1 FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'tbl_customers' AND COLUMN_NAME = 'address_line2'
    ),
    'ALTER TABLE `tbl_customers` DROP COLUMN `address_line2`;',
    'SELECT 1;'
  )
);
PREPARE stmt FROM @drop_address_line2;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @drop_postal_code = (
  SELECT IF(
    EXISTS(
      SELECT 1 FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'tbl_customers' AND COLUMN_NAME = 'postal_code'
    ),
    'ALTER TABLE `tbl_customers` DROP COLUMN `postal_code`;',
    'SELECT 1;'
  )
);
PREPARE stmt FROM @drop_postal_code;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
