-- 003_customers_drop_address_lines_postal_code.sql
-- Migration helper for existing databases.
-- Drops deprecated structured address columns from tbl_customers.
--
-- Run this only if your tbl_customers table was created with these columns.

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `tbl_customers`
  DROP COLUMN `address_line1`,
  DROP COLUMN `address_line2`,
  DROP COLUMN `postal_code`;
