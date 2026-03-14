  -- 003_super_admin_manual_insert_template.sql
  -- Manual super admin creation (you asked to insert this yourself).
  --
  -- NOTE: `tbl_user_accounts.password` must store a bcrypt hash.
  -- Generate a bcrypt hash from Node:
  --   node -e "const bcrypt=require('bcryptjs'); bcrypt.hash('YourStrongPassword', 10).then(console.log)"
  -- Then paste that hash into @password_hash below.

  -- Ensure consistent connection character set/collation during import.
  SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

  -- 1) Ensure roles exist (run once; safe to re-run)
  INSERT INTO tbl_user_roles (name, guard_name, created_at, updated_at)
  SELECT 'super_admin', 'web', NOW(), NOW()
  WHERE NOT EXISTS (
    SELECT 1
    FROM tbl_user_roles
    WHERE name = ('super_admin' COLLATE utf8mb4_unicode_ci)
      AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
  );

  INSERT INTO tbl_user_roles (name, guard_name, created_at, updated_at)
  SELECT 'admin', 'web', NOW(), NOW()
  WHERE NOT EXISTS (
    SELECT 1
    FROM tbl_user_roles
    WHERE name = ('admin' COLLATE utf8mb4_unicode_ci)
      AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
  );

  INSERT INTO tbl_user_roles (name, guard_name, created_at, updated_at)
  SELECT 'cashier', 'web', NOW(), NOW()
  WHERE NOT EXISTS (
    SELECT 1
    FROM tbl_user_roles
    WHERE name = ('cashier' COLLATE utf8mb4_unicode_ci)
      AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
  );

  SELECT id, name, guard_name
  FROM tbl_user_roles
  WHERE name IN (
    ('super_admin' COLLATE utf8mb4_unicode_ci),
    ('admin' COLLATE utf8mb4_unicode_ci),
    ('cashier' COLLATE utf8mb4_unicode_ci)
  )
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
  ORDER BY id;

  -- 2) Set variables
  SET @name = 'Super Admin';
  SET @email = 'sadmin@local';
  SET @username = 'sadmin';
  SET @password_hash = '$2b$10$Rtyq0p1RJCNhOzD7QbEdNuYiFuo9.o7cQhxo6JMooBvod9tJ0YTCm';

  -- 3) Insert user
  INSERT INTO tbl_user_accounts (
    name,
    email,
    username,
    password,
    is_active,
    email_verified_at,
    created_at,
    updated_at
  ) VALUES (
    @name,
    @email,
    @username,
    @password_hash,
    1,
    NOW(),
    NOW(),
    NOW()
  )
  ON DUPLICATE KEY UPDATE
    name = VALUES(name),
    email = VALUES(email),
    password = VALUES(password),
    is_active = VALUES(is_active),
    updated_at = VALUES(updated_at);

  SELECT id INTO @user_id
  FROM tbl_user_accounts
  WHERE username = @username
  LIMIT 1;

  -- 4) Assign super_admin role
  SELECT id INTO @super_role_id
  FROM tbl_user_roles
  WHERE name = ('super_admin' COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
  LIMIT 1;

  -- Replace any existing role mapping for this user (single-role design)
  DELETE FROM tbl_user_account_roles WHERE user_id = @user_id;

  INSERT INTO tbl_user_account_roles (user_id, role_id, created_by_user_id)
  VALUES (@user_id, @super_role_id, NULL);

  -- 5) Verify
  SELECT u.id, u.username, u.email, u.is_active, GROUP_CONCAT(r.name) AS roles
  FROM tbl_user_accounts u
  LEFT JOIN tbl_user_account_roles ur ON ur.user_id = u.id
  LEFT JOIN tbl_user_roles r ON r.id = ur.role_id
  WHERE u.id = @user_id
  GROUP BY u.id;