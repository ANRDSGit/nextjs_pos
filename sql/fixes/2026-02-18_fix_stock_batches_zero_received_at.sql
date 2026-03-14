-- Fix: replace zero/invalid received_at values that can crash JS/Prisma date hydration
-- Target: tbl_stock_batches.received_at
-- Date: 2026-02-18
--
-- Why:
--   Some MySQL/MariaDB setups allow '0000-00-00 00:00:00' (zero-date) in DATETIME columns.
--   Prisma/JS Date parsing can throw `RangeError: Invalid time value` when those rows are read.
--
-- Safety:
--   1) Review the SELECT results before running UPDATE.
--   2) Consider running inside a transaction and/or taking a backup/snapshot.

-- 1) Inspect problematic rows
SELECT
  id,
  product_id,
  supplier_id,
  batch_reference,
  received_at,
  created_at,
  updated_at,
  original_quantity,
  remaining_quantity
FROM tbl_stock_batches
WHERE
  received_at IS NULL
  OR received_at = '0000-00-00 00:00:00'
  OR received_at < '1000-01-01 00:00:00'
ORDER BY id ASC;

-- 2) Quick count (optional)
SELECT
  COUNT(*) AS bad_received_at_count
FROM tbl_stock_batches
WHERE
  received_at IS NULL
  OR received_at = '0000-00-00 00:00:00'
  OR received_at < '1000-01-01 00:00:00';

-- 3) Repair strategy
--    Prefer created_at, then updated_at, else NOW().
--    (If your business logic requires a different fallback, adjust this expression.)
UPDATE tbl_stock_batches
SET
  received_at = COALESCE(created_at, updated_at, NOW()),
  updated_at = COALESCE(updated_at, NOW())
WHERE
  received_at IS NULL
  OR received_at = '0000-00-00 00:00:00'
  OR received_at < '1000-01-01 00:00:00';

-- 4) Verify there are no remaining invalid rows
SELECT
  COUNT(*) AS remaining_bad_received_at_count
FROM tbl_stock_batches
WHERE
  received_at IS NULL
  OR received_at = '0000-00-00 00:00:00'
  OR received_at < '1000-01-01 00:00:00';

-- Notes:
-- - If you want to prevent re-introduction of zero-dates:
--   Ensure SQL mode includes NO_ZERO_DATE and NO_ZERO_IN_DATE (varies by MySQL/MariaDB versions),
--   and ensure application code always supplies a valid received_at when inserting.
