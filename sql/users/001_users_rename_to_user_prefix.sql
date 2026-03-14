-- 001_users_rename_to_user_prefix.sql
-- Migration helper: rename existing users-domain tables into the domain-grouped naming scheme.
--
-- FROM:
--   tbl_users                    -> tbl_user_accounts
--   tbl_roles                    -> tbl_user_roles
--   tbl_user_roles               -> tbl_user_account_roles
--   tbl_superadmin_confirmations -> tbl_user_superadmin_confirmations
--
-- Notes:
-- - This script is intended for an EXISTING database already using the old names.
-- - It does NOT drop/recreate data tables; it renames them in-place.
-- - It drops old triggers/procs and recreates ONLY the role-enforcement triggers.
-- - After running this file, run:
--     002_users_stored_procedures.sql
--   to recreate the stored procedures + super_admin assignment guardrail trigger.

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Disable FK checks for the rename operation.
SET FOREIGN_KEY_CHECKS = 0;

-- Drop triggers that are bound to the old table names.
DROP TRIGGER IF EXISTS `trg_roles_validate_insert`;
DROP TRIGGER IF EXISTS `trg_roles_validate_update`;
DROP TRIGGER IF EXISTS `trg_roles_prevent_delete`;
DROP TRIGGER IF EXISTS `trg_user_roles_prevent_superadmin_assign`;

-- Drop triggers that might already exist under the new names (safe).
DROP TRIGGER IF EXISTS `trg_user_roles_validate_insert`;
DROP TRIGGER IF EXISTS `trg_user_roles_validate_update`;
DROP TRIGGER IF EXISTS `trg_user_roles_prevent_delete`;
DROP TRIGGER IF EXISTS `trg_user_account_roles_prevent_superadmin_assign`;

-- Drop old stored procedures (they reference old table/proc names).
DROP PROCEDURE IF EXISTS `sp_issue_superadmin_confirmation`;
DROP PROCEDURE IF EXISTS `sp_create_user_with_role`;
DROP PROCEDURE IF EXISTS `sp_set_user_active_status`;
DROP PROCEDURE IF EXISTS `sp_set_user_role`;
DROP PROCEDURE IF EXISTS `sp_reset_user_password`;

-- Drop new stored procedures too (if re-running).
DROP PROCEDURE IF EXISTS `sp_user_issue_superadmin_confirmation`;
DROP PROCEDURE IF EXISTS `sp_user_create_account_with_role`;
DROP PROCEDURE IF EXISTS `sp_user_set_account_active_status`;
DROP PROCEDURE IF EXISTS `sp_user_set_account_role`;
DROP PROCEDURE IF EXISTS `sp_user_reset_account_password`;

-- Rename tables (single atomic statement prevents name collisions).
RENAME TABLE
  `tbl_roles` TO `tbl_user_roles`,
  `tbl_user_roles` TO `tbl_user_account_roles`,
  `tbl_users` TO `tbl_user_accounts`,
  `tbl_superadmin_confirmations` TO `tbl_user_superadmin_confirmations`;

SET FOREIGN_KEY_CHECKS = 1;

-- Recreate role enforcement triggers on the renamed roles table.
-- (The super_admin assignment guardrail is recreated by 002_users_stored_procedures.sql.)

DELIMITER //

CREATE TRIGGER `trg_user_roles_validate_insert`
BEFORE INSERT ON `tbl_user_roles`
FOR EACH ROW
BEGIN
  -- normalize guard_name
  IF NEW.guard_name IS NULL OR (NEW.guard_name COLLATE utf8mb4_unicode_ci) = ('' COLLATE utf8mb4_unicode_ci) THEN
    SET NEW.guard_name = 'web';
  END IF;

  IF (NEW.guard_name COLLATE utf8mb4_unicode_ci) <> ('web' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid guard_name. Only web is allowed.';
  END IF;

  IF (NEW.name COLLATE utf8mb4_unicode_ci) NOT IN (
    ('super_admin' COLLATE utf8mb4_unicode_ci),
    ('admin' COLLATE utf8mb4_unicode_ci),
    ('cashier' COLLATE utf8mb4_unicode_ci)
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid role. Only super_admin, admin, cashier are allowed.';
  END IF;
END//

CREATE TRIGGER `trg_user_roles_validate_update`
BEFORE UPDATE ON `tbl_user_roles`
FOR EACH ROW
BEGIN
  -- prevent renaming / changing guard
  IF (NEW.guard_name COLLATE utf8mb4_unicode_ci) <> (OLD.guard_name COLLATE utf8mb4_unicode_ci)
     OR (NEW.name COLLATE utf8mb4_unicode_ci) <> (OLD.name COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Roles are fixed and cannot be renamed or moved to another guard.';
  END IF;

  IF (NEW.guard_name COLLATE utf8mb4_unicode_ci) <> ('web' COLLATE utf8mb4_unicode_ci) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid guard_name. Only web is allowed.';
  END IF;

  IF (NEW.name COLLATE utf8mb4_unicode_ci) NOT IN (
    ('super_admin' COLLATE utf8mb4_unicode_ci),
    ('admin' COLLATE utf8mb4_unicode_ci),
    ('cashier' COLLATE utf8mb4_unicode_ci)
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid role. Only super_admin, admin, cashier are allowed.';
  END IF;
END//

CREATE TRIGGER `trg_user_roles_prevent_delete`
BEFORE DELETE ON `tbl_user_roles`
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Roles are fixed and cannot be deleted.';
END//

DELIMITER ;
