$sqlDir  = 'D:\POS\nextjs_pos\sql'
$source  = "$sqlDir\000_furniture_shop_full_import.sql"
$output  = "$sqlDir\000_furniture_shop_full_import_NEW.sql"

# ----------------------------------------------------------------
# Step 1: Write the original base import (first 6027 lines).
#         This already contains: orders, products, suppliers,
#         stocks schema, offers schema, customers schema, users
#         schema (tables + triggers), and GRN stored procedures.
# ----------------------------------------------------------------
Write-Host "Reading original import file (first 6027 lines)..."
$originalLines = Get-Content -Encoding UTF8 -Path $source -TotalCount 6027
[System.IO.File]::WriteAllLines($output, $originalLines, [System.Text.UTF8Encoding]::new($false))
Write-Host "Base file written."

# Helper: append a clearly labelled section from an external file
function Add-Section {
    param([string]$label, [string]$filePath)
    $sep = '-- ==================================================================='
    $header = "`r`n`r`n$sep`r`n-- SOURCE: $filePath`r`n-- Notes:  $label`r`n$sep"
    Add-Content -Path $output -Value $header -Encoding UTF8
    $content = Get-Content -Raw -Encoding UTF8 -Path $filePath
    Add-Content -Path $output -Value $content -Encoding UTF8
    Write-Host "  -> Appended: $(Split-Path $filePath -Leaf)"
}

# ----------------------------------------------------------------
# Step 2: Seed the three required roles immediately.
#         These INSERTs are commented-out in 000_users_schema_fresh_db.sql
#         so we inject them here as active statements.
#         Uses WHERE NOT EXISTS so it is safe to re-run (idempotent).
# ----------------------------------------------------------------
$roleSeed = @"


-- ===================================================================
-- ROLE SEED: Insert the three required application roles.
-- Notes:  These are commented-out in 000_users_schema_fresh_db.sql.
--         They are injected here as active statements so the database
--         is ready to use immediately after import.
--         Safe to re-run (uses WHERE NOT EXISTS guards).
-- ===================================================================
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO tbl_user_roles (name, guard_name, created_at, updated_at)
SELECT 'super_admin', 'web', NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM tbl_user_roles
  WHERE name = ('super_admin' COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
);

INSERT INTO tbl_user_roles (name, guard_name, created_at, updated_at)
SELECT 'admin', 'web', NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM tbl_user_roles
  WHERE name = ('admin' COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
);

INSERT INTO tbl_user_roles (name, guard_name, created_at, updated_at)
SELECT 'cashier', 'web', NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM tbl_user_roles
  WHERE name = ('cashier' COLLATE utf8mb4_unicode_ci)
    AND guard_name = ('web' COLLATE utf8mb4_unicode_ci)
);

-- Verify roles
SELECT id, name, guard_name FROM tbl_user_roles ORDER BY id;

"@
Add-Content -Path $output -Value $roleSeed -Encoding UTF8
Write-Host "  -> Injected: Role seed (super_admin, admin, cashier)"

# ----------------------------------------------------------------
# Step 3: Append all missing SQL sections in execution order.
# ----------------------------------------------------------------
Write-Host "Appending missing sections..."

# Settings: document_templates table
Add-Section 'Document templates table (invoice, quotation, receipt, purchase_order, etc.)' "$sqlDir\settings\001_document_templates.sql"

# Settings: key-value store
Add-Section 'Application settings key-value store' "$sqlDir\settings\002_settings_table.sql"

# Warranties schema
Add-Section 'Warranties schema (fresh DB)' "$sqlDir\warranties\000_warranties_schema_fresh_db.sql"

# Customer stored procedures (CRUD + credit management)
Add-Section 'Customer stored procedures (create, update, delete, list, credit management)' "$sqlDir\customers\001_customers_stored_procedures.sql"

# Customers migration: drop deprecated structured-address columns (idempotent)
Add-Section 'Customers: drop deprecated structured address columns (idempotent)' "$sqlDir\customers\003_customers_drop_structured_address.sql"

# Offers stored procedures
Add-Section 'Offers stored procedures (CRUD + product/category/supplier targeting)' "$sqlDir\offers\001_offers_stored_procedures.sql"

# Variation-level stock stored procedures
Add-Section 'Variation stock stored procedures (upsert, FIFO batches, movements)' "$sqlDir\stocks\002_variation_stocks_stored_procedures.sql"

# Stock adjustments table + stored procedures
Add-Section 'Stock adjustments table and stored procedures (manual batch adjustments)' "$sqlDir\stocks\003_stock_adjustments_stored_procedures.sql"

# Users stored procedures
Add-Section 'Users stored procedures (create, roles, active status, password reset)' "$sqlDir\users\002_users_stored_procedures.sql"

# Quotations complete setup
Add-Section 'Quotations: complete setup (tables + stored procedures)' "$sqlDir\quotations\000_complete_setup.sql"

# Purchase Orders complete setup
# NOTE: This mega-file internally embeds the full Supplier Invoice system (Step 5 inside it).
Add-Section 'Purchase Orders: complete setup (also embeds the Supplier Invoices system inline)' "$sqlDir\purchase-orders\000_complete_setup.sql"

# Supplier Returns complete setup
Add-Section 'Supplier Returns: complete setup (tables + stored procedures)' "$sqlDir\supplier-returns\000_complete_setup.sql"

# Proforma Invoices complete setup
Add-Section 'Proforma Invoices: complete setup (tables + stored procedures + default template)' "$sqlDir\proforma-invoices\000_complete_setup.sql"

# POS: held bills (parked/suspended) + split-bill
Add-Section 'POS: held bills + split-bill (tables + stored procedures)' "$sqlDir\pos\000_pos_held_bills.sql"

# ----------------------------------------------------------------
# Step 4: Footer with notes on manual/reference-only scripts.
# ----------------------------------------------------------------
$footer = @"


-- ===================================================================
-- MANUAL / REFERENCE SCRIPTS  (NOT auto-executed by this import file)
-- ===================================================================
--
-- users/003_super_admin_manual_insert_template.sql
--   Template for inserting the FIRST super_admin user account.
--   Run manually after import to bootstrap the admin login.
--   Roles are already seeded above; only the user INSERT is needed.
--
-- fixes/2026-02-18_fix_stock_batches_zero_received_at.sql
--   One-time fix for zero received_at values in tbl_stock_batches.
--   Only needed on existing databases that have this data issue.
--
-- users/001_users_rename_to_user_prefix.sql
--   Old-database migration: renames legacy user tables.
--   NOT needed for fresh installs (tables already use new naming).
--
-- customers/002_customers_drop_city_state_country_code.sql
-- customers/003_customers_drop_address_lines_postal_code.sql
--   Legacy migration helpers superseded by the idempotent
--   customers/003_customers_drop_structured_address.sql (included above).
-- ===================================================================

SET FOREIGN_KEY_CHECKS = 1;

-- ===================================================================
-- Import complete. Database is ready.
-- Generated: 2026-02-24
-- ===================================================================
"@
Add-Content -Path $output -Value $footer -Encoding UTF8

# ----------------------------------------------------------------
# Summary
# ----------------------------------------------------------------
$lineCount  = (Get-Content $output).Count
$sizeKB     = [math]::Round((Get-Item $output).Length / 1KB, 1)

Write-Host ""
Write-Host "SUCCESS! New import file is ready:"
Write-Host "  Path : $output"
Write-Host "  Lines: $lineCount"
Write-Host "  Size : $sizeKB KB"
Write-Host ""
Write-Host "Next steps:"
Write-Host "  1. Verify the file looks correct in VS Code."
Write-Host "  2. Close the original 000_furniture_shop_full_import.sql in VS Code."
Write-Host "  3. Run the rename command below to replace the original:"
Write-Host "     ren `"$output`" `"000_furniture_shop_full_import.sql`""
