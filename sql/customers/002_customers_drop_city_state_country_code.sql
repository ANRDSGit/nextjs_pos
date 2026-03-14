-- 002_customers_drop_city_state_country_code.sql
-- Migration helper for existing databases.
-- Drops deprecated location columns from tbl_customers.
--
-- Run this only if your tbl_customers table was created with these columns.

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `tbl_customers`
  DROP COLUMN `city`,
  DROP COLUMN `state`,
  DROP COLUMN `country_code`;
