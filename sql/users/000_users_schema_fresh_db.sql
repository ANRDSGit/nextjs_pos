-- 000_users_schema_fresh_db.sql
-- Fresh DB bootstrap for the "users" domain only.
-- Creates: tbl_user_accounts, tbl_user_roles, tbl_user_account_roles, tbl_user_change_logs, tbl_user_superadmin_confirmations
--
-- Notes:
-- - This is intended for an EMPTY database.
-- - If you already have legacy tables, do not run this; use migrations/ALTER scripts instead.

-- Ensure consistent connection character set/collation during import.
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

START TRANSACTION;

-- 0) Core users table
DROP TABLE IF EXISTS `tbl_user_superadmin_confirmations`;
DROP TABLE IF EXISTS `tbl_user_change_logs`;
DROP TABLE IF EXISTS `tbl_user_account_roles`;
DROP TABLE IF EXISTS `tbl_user_accounts`;
DROP TABLE IF EXISTS `tbl_user_roles`;

CREATE TABLE `tbl_user_accounts` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(191) NOT NULL,
  `email` VARCHAR(191) NULL,
  `username` VARCHAR(50) NOT NULL,
  `password` VARCHAR(255) NOT NULL,

  `email_verified_at` DATETIME NULL,
  `last_login_at` DATETIME NULL,
  `last_login_ip` VARCHAR(45) NULL,
  `failed_login_attempts` INT NOT NULL DEFAULT 0,
  `locked_until` DATETIME NULL,

  `is_active` TINYINT(1) NOT NULL DEFAULT 1,

  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  UNIQUE KEY `users_username_unique` (`username`),
  UNIQUE KEY `users_email_unique` (`email`),
  KEY `users_is_active_index` (`is_active`),
  KEY `users_locked_until_index` (`locked_until`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 1) Roles table (only names are required for this app)
CREATE TABLE `tbl_user_roles` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(191) NOT NULL,
  `guard_name` VARCHAR(191) NOT NULL DEFAULT 'web',
  `created_at` DATETIME NULL,
  `updated_at` DATETIME NULL,

  PRIMARY KEY (`id`),
  UNIQUE KEY `roles_name_guard_name_unique` (`name`, `guard_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2) Dedicated user-role mapping (single-role-per-user enforced by UNIQUE(user_id))
CREATE TABLE `tbl_user_account_roles` (
  `user_id` INT NOT NULL,
  `role_id` INT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_by_user_id` INT NULL,

  PRIMARY KEY (`user_id`, `role_id`),
  UNIQUE KEY `user_roles_user_unique` (`user_id`),
  KEY `user_roles_role_id_index` (`role_id`),
  KEY `user_roles_created_by_index` (`created_by_user_id`),

  CONSTRAINT `fk_user_roles_user` FOREIGN KEY (`user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_user_roles_role` FOREIGN KEY (`role_id`) REFERENCES `tbl_user_roles`(`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_user_roles_created_by` FOREIGN KEY (`created_by_user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3) Audit log table for user changes
CREATE TABLE `tbl_user_change_logs` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `target_user_id` INT NOT NULL,
  `changed_by_user_id` INT NOT NULL,
  `action` VARCHAR(50) NOT NULL,
  `old_values` JSON NULL,
  `new_values` JSON NULL,
  `change_reason` VARCHAR(255) NULL,
  `changed_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),
  KEY `user_change_logs_target_index` (`target_user_id`),
  KEY `user_change_logs_changed_by_index` (`changed_by_user_id`),
  KEY `user_change_logs_changed_at_index` (`changed_at`),

  CONSTRAINT `fk_user_change_logs_target_user` FOREIGN KEY (`target_user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_user_change_logs_changed_by_user` FOREIGN KEY (`changed_by_user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4) Confirmation tokens to gate privileged changes
CREATE TABLE `tbl_user_superadmin_confirmations` (
  `token` CHAR(36) NOT NULL,
  `super_admin_user_id` INT NOT NULL,
  `issued_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `expires_at` DATETIME NOT NULL,
  `used_at` DATETIME NULL,

  PRIMARY KEY (`token`),
  KEY `superadmin_confirmations_user_index` (`super_admin_user_id`),
  KEY `superadmin_confirmations_expires_index` (`expires_at`),

  CONSTRAINT `fk_superadmin_confirmations_user` FOREIGN KEY (`super_admin_user_id`) REFERENCES `tbl_user_accounts`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

COMMIT;

-- 5) DB-level enforcement: restrict roles to the fixed set.
-- This prevents the app (or any client) from creating/renaming/deleting roles.
--
-- After running this file, insert the roles manually (example below).
-- NOTE: Triggers cannot be created inside a transaction; they are defined after COMMIT.

DROP TRIGGER IF EXISTS `trg_user_roles_validate_insert`;
DROP TRIGGER IF EXISTS `trg_user_roles_validate_update`;
DROP TRIGGER IF EXISTS `trg_user_roles_prevent_delete`;
DROP TRIGGER IF EXISTS `trg_user_account_roles_prevent_superadmin_assign`;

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

-- Prevent creating new super_admin mappings via app flows.
-- Allow only manual provisioning (created_by_user_id IS NULL).
CREATE TRIGGER `trg_user_account_roles_prevent_superadmin_assign`
BEFORE INSERT ON `tbl_user_account_roles`
FOR EACH ROW
BEGIN
  DECLARE v_super_role_id INT;

  SELECT id INTO v_super_role_id
  FROM tbl_user_roles
  WHERE name = ('super_admin' COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
  LIMIT 1;

  IF v_super_role_id IS NOT NULL
    AND NEW.role_id = v_super_role_id
    AND NEW.created_by_user_id IS NOT NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'super_admin role can only be assigned via manual provisioning';
  END IF;
END//

DELIMITER ;

-- Manual role inserts (run once):
-- INSERT INTO tbl_user_roles (name, guard_name, created_at, updated_at)
-- VALUES
--   ('super_admin', 'web', NOW(), NOW()),
--   ('admin', 'web', NOW(), NOW()),
--   ('cashier', 'web', NOW(), NOW());
