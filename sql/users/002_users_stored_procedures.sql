-- 002_users_stored_procedures.sql
-- Stored procedures for user creation and privileged user changes.
--
-- Important:
-- - MySQL cannot verify bcrypt hashes natively.
-- - These procedures enforce ROLE checks inside MySQL.
-- - Password confirmation must be done in the application BEFORE calling the privileged procedures.

-- Clean re-create
DROP PROCEDURE IF EXISTS `sp_user_issue_superadmin_confirmation`;
DROP PROCEDURE IF EXISTS `sp_user_create_account_with_role`;
DROP PROCEDURE IF EXISTS `sp_user_set_account_active_status`;
DROP PROCEDURE IF EXISTS `sp_user_set_account_role`;
DROP PROCEDURE IF EXISTS `sp_user_reset_account_password`;

-- Back-compat cleanup (old names)
DROP PROCEDURE IF EXISTS `sp_issue_superadmin_confirmation`;
DROP PROCEDURE IF EXISTS `sp_create_user_with_role`;
DROP PROCEDURE IF EXISTS `sp_set_user_active_status`;
DROP PROCEDURE IF EXISTS `sp_set_user_role`;
DROP PROCEDURE IF EXISTS `sp_reset_user_password`;

DELIMITER $$

-- Helper: issue a short-lived token for privileged actions.
-- App flow:
--  1) Verify super-admin password (bcrypt) in app
--  2) CALL sp_user_issue_superadmin_confirmation(superAdminUserId, 300)
--  3) Pass returned token into privileged procedures
CREATE PROCEDURE `sp_user_issue_superadmin_confirmation`(
  IN p_super_admin_user_id INT,
  IN p_expires_in_seconds INT
)
BEGIN
  DECLARE v_role_id INT;
  DECLARE v_token CHAR(36) CHARACTER SET ascii;

  SELECT id INTO v_role_id
  FROM tbl_user_roles
  WHERE name = ('super_admin' COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
  LIMIT 1;

  IF v_role_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'super_admin role not found in tbl_user_roles';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM tbl_user_account_roles ur
    WHERE ur.user_id = p_super_admin_user_id AND ur.role_id = v_role_id
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'User is not super_admin';
  END IF;

  SET v_token = UUID();

  INSERT INTO tbl_user_superadmin_confirmations(token, super_admin_user_id, expires_at)
  VALUES (
    v_token,
    p_super_admin_user_id,
    DATE_ADD(NOW(), INTERVAL IFNULL(p_expires_in_seconds, 300) SECOND)
  );

  SELECT v_token AS token;
END$$

-- Create a new user and assign a role.
-- Actor must be admin or super_admin.
-- Admin can create other admins and regular users, but cannot assign super_admin.
CREATE PROCEDURE `sp_user_create_account_with_role`(
  IN p_actor_user_id INT,
  IN p_username VARCHAR(50),
  IN p_name VARCHAR(191),
  IN p_email VARCHAR(191),
  IN p_password_hash VARCHAR(255),
  IN p_role_name VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_is_active TINYINT
)
BEGIN
  DECLARE v_admin_role_id INT;
  DECLARE v_super_role_id INT;
  DECLARE v_target_role_id INT;
  DECLARE v_new_user_id INT;

  SELECT id INTO v_admin_role_id
  FROM tbl_user_roles
  WHERE name = ('admin' COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
  LIMIT 1;

  SELECT id INTO v_super_role_id
  FROM tbl_user_roles
  WHERE name = ('super_admin' COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
  LIMIT 1;
  SELECT id INTO v_target_role_id
  FROM tbl_user_roles
  WHERE name = (CONVERT(p_role_name USING utf8mb4) COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
  LIMIT 1;

  -- Super admin users must be provisioned manually (outside stored procedures / dashboard).
  IF v_target_role_id = v_super_role_id THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Creating/assigning super_admin is not allowed';
  END IF;

  IF v_target_role_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid role';
  END IF;

  -- must be admin or super_admin
  IF NOT EXISTS (
    SELECT 1 FROM tbl_user_account_roles ur
    WHERE ur.user_id = p_actor_user_id AND ur.role_id IN (v_admin_role_id, v_super_role_id)
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Not authorized to create users';
  END IF;

  -- admins cannot assign super_admin
  IF v_target_role_id = v_super_role_id AND EXISTS (
    SELECT 1 FROM tbl_user_account_roles ur
    WHERE ur.user_id = p_actor_user_id AND ur.role_id = v_admin_role_id
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Admins cannot assign super_admin role';
  END IF;

  -- Create user
  INSERT INTO tbl_user_accounts(name, email, username, password, is_active, created_at, updated_at)
  VALUES (
    p_name,
    p_email,
    p_username,
    p_password_hash,
    IFNULL(p_is_active, 1),
    NOW(),
    NOW()
  );

  SET v_new_user_id = LAST_INSERT_ID();

  -- Assign role
  INSERT INTO tbl_user_account_roles(user_id, role_id, created_by_user_id)
  VALUES (v_new_user_id, v_target_role_id, p_actor_user_id);

  -- Audit
  INSERT INTO tbl_user_change_logs(
    target_user_id,
    changed_by_user_id,
    action,
    old_values,
    new_values,
    changed_at
  ) VALUES (
    v_new_user_id,
    p_actor_user_id,
    'CREATE_USER',
    NULL,
    JSON_OBJECT(
      'name', p_name,
      'email', p_email,
      'username', p_username,
      'is_active', IFNULL(p_is_active, 1),
      'role', p_role_name
    ),
    NOW()
  );

  SELECT v_new_user_id AS user_id;
END$$


-- Privileged: set user active status.
-- Requires a valid, unexpired super-admin confirmation token.
CREATE PROCEDURE `sp_user_set_account_active_status`(
  IN p_super_admin_user_id INT,
  IN p_confirmation_token CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_target_user_id INT,
  IN p_is_active TINYINT,
  IN p_reason VARCHAR(255)
)
BEGIN
  DECLARE v_old_active TINYINT;

  IF NOT EXISTS (
    SELECT 1
    FROM tbl_user_superadmin_confirmations c
    WHERE c.token = p_confirmation_token
      AND c.super_admin_user_id = p_super_admin_user_id
      AND c.used_at IS NULL
      AND c.expires_at > NOW()
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid or expired confirmation token';
  END IF;

  SELECT is_active INTO v_old_active
  FROM tbl_user_accounts
  WHERE id = p_target_user_id
  LIMIT 1;

  UPDATE tbl_user_accounts
  SET is_active = IFNULL(p_is_active, 1),
      updated_at = NOW()
  WHERE id = p_target_user_id;

  UPDATE tbl_user_superadmin_confirmations
  SET used_at = NOW()
  WHERE token = p_confirmation_token;

  INSERT INTO tbl_user_change_logs(
    target_user_id,
    changed_by_user_id,
    action,
    old_values,
    new_values,
    change_reason,
    changed_at
  ) VALUES (
    p_target_user_id,
    p_super_admin_user_id,
    'SET_ACTIVE',
    JSON_OBJECT('is_active', v_old_active),
    JSON_OBJECT('is_active', IFNULL(p_is_active, 1)),
    p_reason,
    NOW()
  );
END$$

-- Privileged: set user's role.
-- Requires super-admin confirmation token.
CREATE PROCEDURE `sp_user_set_account_role`(
  IN p_super_admin_user_id INT,
  IN p_confirmation_token CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_target_user_id INT,
  IN p_role_name VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_reason VARCHAR(255)
)
BEGIN
  DECLARE v_new_role_id INT;

  IF NOT EXISTS (
    SELECT 1
    FROM tbl_user_superadmin_confirmations c
    WHERE c.token = p_confirmation_token
      AND c.super_admin_user_id = p_super_admin_user_id
      AND c.used_at IS NULL
      AND c.expires_at > NOW()
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid or expired confirmation token';
  END IF;

  SELECT id INTO v_new_role_id
  FROM tbl_user_roles
  WHERE name = (CONVERT(p_role_name USING utf8mb4) COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
  LIMIT 1;

  IF v_new_role_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid role';
  END IF;

  -- Replace role(s) with one role for now (keeps UI simple)
  DELETE FROM tbl_user_account_roles WHERE user_id = p_target_user_id;
  INSERT INTO tbl_user_account_roles(user_id, role_id, created_by_user_id)
  VALUES (p_target_user_id, v_new_role_id, p_super_admin_user_id);

  UPDATE tbl_user_superadmin_confirmations
  SET used_at = NOW()
  WHERE token = p_confirmation_token;

  INSERT INTO tbl_user_change_logs(
    target_user_id,
    changed_by_user_id,
    action,
    old_values,
    new_values,
    change_reason,
    changed_at
  ) VALUES (
    p_target_user_id,
    p_super_admin_user_id,
    'SET_ROLE',
    NULL,
    JSON_OBJECT('role', p_role_name),
    p_reason,
    NOW()
  );
END$$

-- Privileged: reset user's password.
-- Requires super-admin confirmation token.
CREATE PROCEDURE `sp_user_reset_account_password`(
  IN p_super_admin_user_id INT,
  IN p_confirmation_token CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_target_user_id INT,
  IN p_new_password_hash VARCHAR(255),
  IN p_reason VARCHAR(255)
)
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM tbl_user_superadmin_confirmations c
    WHERE c.token = p_confirmation_token
      AND c.super_admin_user_id = p_super_admin_user_id
      AND c.used_at IS NULL
      AND c.expires_at > NOW()
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid or expired confirmation token';
  END IF;

  UPDATE tbl_user_accounts
  SET password = p_new_password_hash,
      updated_at = NOW()
  WHERE id = p_target_user_id;

  UPDATE tbl_user_superadmin_confirmations
  SET used_at = NOW()
  WHERE token = p_confirmation_token;

  INSERT INTO tbl_user_change_logs(
    target_user_id,
    changed_by_user_id,
    action,
    old_values,
    new_values,
    change_reason,
    changed_at
  ) VALUES (
    p_target_user_id,
    p_super_admin_user_id,
    'RESET_PASSWORD',
    NULL,
    JSON_OBJECT('password_reset', TRUE),
    p_reason,
    NOW()
  );
END$$

DELIMITER ;

-- DB-level guardrail (can be applied to existing DBs safely):
-- Prevent creating new super_admin mappings via app flows.
-- Allow only manual provisioning (created_by_user_id IS NULL).
DROP TRIGGER IF EXISTS `trg_user_account_roles_prevent_superadmin_assign`;
-- Back-compat cleanup (old name)
DROP TRIGGER IF EXISTS `trg_user_roles_prevent_superadmin_assign`;

DELIMITER //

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
