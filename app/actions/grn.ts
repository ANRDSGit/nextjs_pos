'use server'

import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { serializeData } from '@/lib/utils'
import { auth } from '@/auth'
import { queryDb } from '@/lib/mariadb'
import { createProductCore } from '@/app/actions/products'

export interface GetGRNsParams {
  page?: number
  limit?: number
  search?: string
  status?: string
  supplierId?: number
}

export type GRNStats = {
  total: number
  complete: number
  partial: number
  drafts: number
  totalCost: number
  thisMonth: number
}

export async function getGRNStats(): Promise<GRNStats> {
  try {
    const session = await auth()
    const userIdRaw = session?.user?.id
    const userId = userIdRaw != null ? Number(userIdRaw) : null
    const hasUserId = userId != null && Number.isFinite(userId) && userId > 0

    const rows = (await prisma.$queryRawUnsafe(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN g.status = 'COMPLETE' THEN 1 ELSE 0 END) AS complete_count,
        SUM(CASE WHEN g.status = 'PARTIAL' THEN 1 ELSE 0 END) AS partial_count,
        COALESCE((
          SELECT SUM(
            GREATEST(0, gi.quantity_received - gi.quantity_rejected) * gi.unit_cost
          )
          FROM tbl_grn_items gi
        ), 0) AS total_cost,
        SUM(CASE WHEN g.created_at >= DATE_FORMAT(NOW(), '%Y-%m-01') THEN 1 ELSE 0 END) AS this_month
      FROM tbl_grns g
    `)) as any[]

    const draftCountRes = hasUserId
      ? ((await prisma.$queryRawUnsafe('SELECT COUNT(*) AS total FROM tbl_grn_drafts WHERE user_id = ?;', userId)) as any)
      : ((await prisma.$queryRawUnsafe('SELECT COUNT(*) AS total FROM tbl_grn_drafts;')) as any)

    const draftFirst = Array.isArray(draftCountRes) ? draftCountRes[0] : null
    const drafts = draftFirst
      ? Number(Array.isArray(draftFirst) ? draftFirst[0] : draftFirst.total)
      : 0

    const row = rows?.[0]
    if (!row) return { total: 0, complete: 0, partial: 0, drafts, totalCost: 0, thisMonth: 0 }

    return {
      total: Number(row.total ?? row[0] ?? 0),
      complete: Number(row.complete_count ?? row[1] ?? 0),
      partial: Number(row.partial_count ?? row[2] ?? 0),
      drafts,
      totalCost: Number(row.total_cost ?? row[3] ?? 0),
      thisMonth: Number(row.this_month ?? row[4] ?? 0),
    }
  } catch (e) {
    console.error('getGRNStats failed', e)
    return { total: 0, complete: 0, partial: 0, drafts: 0, totalCost: 0, thisMonth: 0 }
  }
}

export type SupplierVariationRow = {
  variant_id: number
  variant_sku: string
  size: string | null
  color: string | null
  material: string | null
  cost_price: number
  selling_price: number
  product_id: number
  product_name: string
  product_sku: string | null
  product_barcode: string | null
}

export type SupplierProductRow = {
  product_id: number
  product_name: string
  product_sku: string | null
  product_barcode: string | null
  cost_price: number
  selling_price: number
}

export type SupplierCatalogItem =
  | ({ type: 'variation' } & SupplierVariationRow)
  | ({ type: 'product' } & SupplierProductRow)

export type GRNListRow = {
  id: number
  grn_number: string
  received_date: string
  status: 'PARTIAL' | 'COMPLETE'
  supplier_id: number
  supplier_name: string
  created_at: string
}

export type GRNHeader = {
  id: number
  purchase_order_id: number | null
  supplier_id: number
  supplier_name: string
  grn_number: string
  received_date: string
  status: 'PARTIAL' | 'COMPLETE'
  received_by_user_id: number | null
  received_by_name: string | null
  created_at: string
  updated_at: string | null
}

export type GRNItemRow = {
  id: number
  grn_id: number
  purchase_order_item_id: number | null
  product_id: number
  variant_id: number | null
  quantity_received: number
  quantity_rejected: number
  unit_cost: number
  unit_price: number
  remarks: string | null
  created_at: string
  variant_sku: string | null
  variant_size: string | null
  variant_color: string | null
  variant_material: string | null
  product_name: string
}

export type GRNGetResult = {
  header: GRNHeader | null
  items: GRNItemRow[]
}

type StoredProcedureResult = unknown

function asNumber(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) throw new Error('Invalid number')
  return n
}

function asOptionalNumber(value: unknown): number | null {
  if (value == null) return null
  const str = String(value).trim()
  if (!str) return null
  const n = Number(str)
  return Number.isFinite(n) ? n : null
}

function asString(value: unknown): string {
  if (value == null) return ''
  return String(value)
}

function asOptionalString(value: unknown): string | null {
  if (value == null) return null
  const str = String(value)
  return str.length ? str : null
}

async function tryCallProcedure<T = StoredProcedureResult>(sql: string, params: unknown[]): Promise<T | null> {
  // Prisma's MariaDB adapter can throw while decoding stored procedure resultsets
  // (e.g. "row.map is not a function") even though the procedure already executed.
  // Retrying non-idempotent procedures is unsafe (can create duplicates), so route
  // CALL statements through the MariaDB driver directly.
  if (/^\s*CALL\s+/i.test(sql)) {
    try {
      return (await queryDb<T>(sql, params)) as T
    } catch (e: any) {
      const dbCode =
        (typeof e?.errno === 'string' || typeof e?.errno === 'number' ? String(e.errno) : null) ??
        (typeof e?.code === 'string' || typeof e?.code === 'number' ? String(e.code) : null)
      const dbMessage = (typeof e?.message === 'string' ? e.message : null) ?? 'Unknown database error'

      // ER_SP_DOES_NOT_EXIST
      if (dbCode === '1305' || /does not exist/i.test(dbMessage)) return null

      throw new Error(`Stored procedure call failed: ${dbMessage}${dbCode ? ` (db code ${dbCode})` : ''}`)
    }
  }

  try {
    const res = (await prisma.$queryRawUnsafe(sql, ...(params as any[]))) as T
    return res as T
  } catch (e: any) {
    // Prisma wraps raw query errors; for MySQL/MariaDB it is commonly `P2010` with meta: { code, message }.
    const dbCode =
      (typeof e?.meta?.code === 'string' || typeof e?.meta?.code === 'number' ? String(e.meta.code) : null) ??
      (typeof e?.code === 'string' || typeof e?.code === 'number' ? String(e.code) : null) ??
      (typeof e?.errno === 'string' || typeof e?.errno === 'number' ? String(e.errno) : null)
    const dbMessage =
      (typeof e?.meta?.message === 'string' ? e.meta.message : null) ??
      (typeof e?.message === 'string' ? e.message : null) ??
      'Unknown database error'

    // Known Prisma+MariaDB edge case: some CALL responses cause internal
    // "row.map is not a function" while decoding resultsets.
    // Fall back to the direct MariaDB driver in that scenario.
    if (/row\.map is not a function/i.test(dbMessage)) {
      try {
        return (await queryDb<T>(sql, params)) as T
      } catch (fallbackError: any) {
        const fallbackMessage =
          (typeof fallbackError?.message === 'string' ? fallbackError.message : null) ?? 'Unknown database error'
        throw new Error(`Stored procedure call failed: ${dbMessage} (fallback failed: ${fallbackMessage})`)
      }
    }

    // ER_SP_DOES_NOT_EXIST
    if (dbCode === '1305' || /does not exist/i.test(dbMessage)) return null

    throw new Error(`Stored procedure call failed: ${dbMessage}${dbCode ? ` (db code ${dbCode})` : ''}`)
  }
}

function extractResultSet(spRes: unknown, index: number): unknown[] {
  if (!Array.isArray(spRes)) return []
  if (spRes.length === 0) return []

  // The MariaDB driver can return CALL results in two shapes:
  //
  //   Shape A – array-of-resultsets (multiple SELECT in the SP):
  //     [ [row, row, …],  [metaRow],  OkPacket ]
  //
  //   Shape B – flat array of row objects (single resultset, driver unwraps):
  //     [ {id:1,…}, {id:2,…} ]
  //
  // Detect by checking whether the first element itself is an array.
  const firstElem = spRes[0]

  if (Array.isArray(firstElem)) {
    // Shape A: filter out OkPacket (non-array) entries so index is stable.
    const sets = spRes.filter((x) => Array.isArray(x)) as unknown[][]
    const rs = sets[index]
    if (!rs) return []
    // Handle double-wrapping [[rows]] that some driver versions produce.
    if (rs.length === 1 && Array.isArray(rs[0])) return rs[0] as unknown[]
    return rs
  }

  // Shape B: spRes IS the result set (only valid for index 0).
  if (index === 0) {
    // Drop any OkPacket-like objects mixed in (they lack the expected columns).
    return spRes.filter((x) => x !== null && typeof x === 'object' && !Array.isArray(x))
  }

  return []
}

function extractFirstRow(spRes: unknown): unknown | null {
  const rows = extractResultSet(spRes, 0)
  return rows.length ? rows[0] : null
}

function normalizeGrnListRow(row: unknown): GRNListRow {
  if (Array.isArray(row)) {
    return {
      id: asNumber(row[0]),
      grn_number: asString(row[1]),
      received_date: asString(row[2]),
      status: asString(row[3]) as GRNListRow['status'],
      supplier_id: asNumber(row[4]),
      supplier_name: asString(row[5]),
      created_at: asString(row[6]),
    }
  }
  const r = row as any
  return {
    id: asNumber(r.id),
    grn_number: asString(r.grn_number),
    received_date: asString(r.received_date),
    status: asString(r.status) as GRNListRow['status'],
    supplier_id: asNumber(r.supplier_id),
    supplier_name: asString(r.supplier_name),
    created_at: asString(r.created_at),
  }
}

function normalizeGrnHeaderRow(row: unknown): GRNHeader {
  if (Array.isArray(row)) {
    return {
      id: asNumber(row[0]),
      purchase_order_id: asOptionalNumber(row[1]),
      supplier_id: asNumber(row[2]),
      grn_number: asString(row[3]),
      received_date: asString(row[4]),
      status: asString(row[5]) as GRNHeader['status'],
      received_by_user_id: asOptionalNumber(row[6]),
      created_at: asString(row[7]),
      updated_at: asOptionalString(row[8]),
      supplier_name: asString(row[9]),
      received_by_name: asOptionalString(row[10]),
    }
  }
  const r = row as any
  return {
    id: asNumber(r.id),
    purchase_order_id: asOptionalNumber(r.purchase_order_id),
    supplier_id: asNumber(r.supplier_id),
    supplier_name: asString(r.supplier_name),
    grn_number: asString(r.grn_number),
    received_date: asString(r.received_date),
    status: asString(r.status) as GRNHeader['status'],
    received_by_user_id: asOptionalNumber(r.received_by_user_id),
    received_by_name: asOptionalString(r.received_by_name),
    created_at: asString(r.created_at),
    updated_at: asOptionalString(r.updated_at),
  }
}

function normalizeGrnItemRow(row: unknown): GRNItemRow {
  if (Array.isArray(row)) {
    return {
      id: asNumber(row[0]),
      grn_id: asNumber(row[1]),
      purchase_order_item_id: asOptionalNumber(row[2]),
      product_id: asNumber(row[3]),
      variant_id: asOptionalNumber(row[4]),
      quantity_received: asNumber(row[5]),
      quantity_rejected: asNumber(row[6]),
      unit_cost: asNumber(row[7]),
      unit_price: asNumber(row[8]),
      remarks: asOptionalString(row[9]),
      created_at: asString(row[10]),
      variant_sku: asOptionalString(row[11]),
      variant_size: asOptionalString(row[12]),
      variant_color: asOptionalString(row[13]),
      variant_material: asOptionalString(row[14]),
      product_name: asString(row[15]),
    }
  }
  const r = row as any
  return {
    id: asNumber(r.id),
    grn_id: asNumber(r.grn_id),
    purchase_order_item_id: asOptionalNumber(r.purchase_order_item_id),
    product_id: asNumber(r.product_id),
    variant_id: asOptionalNumber(r.variant_id),
    quantity_received: asNumber(r.quantity_received),
    quantity_rejected: asNumber(r.quantity_rejected),
    unit_cost: asNumber(r.unit_cost),
    unit_price: asNumber(r.unit_price),
    remarks: asOptionalString(r.remarks),
    created_at: asString(r.created_at),
    variant_sku: asOptionalString(r.variant_sku),
    variant_size: asOptionalString(r.variant_size),
    variant_color: asOptionalString(r.variant_color),
    variant_material: asOptionalString(r.variant_material),
    product_name: asString(r.product_name),
  }
}

function normalizeSupplierVariationRow(row: unknown): SupplierVariationRow {
  if (Array.isArray(row)) {
    return {
      variant_id: asNumber(row[0]),
      variant_sku: asString(row[1]),
      size: asOptionalString(row[2]),
      color: asOptionalString(row[3]),
      material: asOptionalString(row[4]),
      cost_price: asNumber(row[5]),
      selling_price: asNumber(row[6]),
      product_id: asNumber(row[7]),
      product_name: asString(row[8]),
      product_sku: asOptionalString(row[9]),
      product_barcode: asOptionalString(row[10]),
    }
  }
  const r = row as any
  return {
    variant_id: asNumber(r.variant_id),
    variant_sku: asString(r.variant_sku),
    size: asOptionalString(r.size),
    color: asOptionalString(r.color),
    material: asOptionalString(r.material),
    cost_price: asNumber(r.cost_price),
    selling_price: asNumber(r.selling_price),
    product_id: asNumber(r.product_id),
    product_name: asString(r.product_name),
    product_sku: asOptionalString(r.product_sku),
    product_barcode: asOptionalString(r.product_barcode),
  }
}

export async function getGRNs(params: GetGRNsParams = {}) {
  try {
    const page = asNumber(params.page ?? 1)
    const limit = asNumber(params.limit ?? 10)
    const search = (params.search ?? '').trim()

    const spRes = await tryCallProcedure<any>('CALL sp_grn_list(?, ?, ?);', [page, limit, search])

    // Prisma's MariaDB adapter can fail to parse stored procedure resultsets
    // (e.g. "row.map is not a function"). When that happens, fall back to
    // direct SELECT queries.
    let rows: GRNListRow[] = []
    let total = 0
    let totalPages = 1

    // Try the stored procedure first; fall back to direct query when:
    //  – SP doesn't exist (spRes === null), OR
    //  – SP returned 0 rows (possible result-set parse mismatch).
    const tryDirect = !spRes

    if (spRes && !tryDirect) {
      try {
        rows = extractResultSet(spRes, 0).map(normalizeGrnListRow)
      } catch (parseErr: any) {
        console.error('[getGRNs] SP result parse error, falling back to direct query:', parseErr?.message)
        rows = []
      }
      if (rows.length > 0) {
        const metaRow = extractResultSet(spRes, 1)[0]
        total = rows.length
        if (metaRow) {
          if (Array.isArray(metaRow)) {
            total = asNumber(metaRow[0])
            totalPages = asNumber(metaRow[3])
          } else {
            const mt = metaRow as any
            total = asNumber(mt.total ?? rows.length)
            totalPages = asNumber(mt.total_pages ?? Math.max(1, Math.ceil(total / limit)))
          }
        } else {
          totalPages = Math.max(1, Math.ceil(total / limit))
        }
      }
    }

    // Direct-query path: used when SP is missing, unavailable, or returned 0 rows.
    if (!spRes || rows.length === 0) {
      const offset = (page - 1) * limit
      const q = search.length ? `%${search}%` : null
      const statusFilter = (params.status ?? '').trim().toUpperCase() || null
      const supplierFilter = params.supplierId ?? null

      const listRows = (await prisma.$queryRawUnsafe(
        `
        SELECT
          g.id AS id,
          g.grn_number AS grn_number,
          g.received_date AS received_date,
          g.status AS status,
          g.supplier_id AS supplier_id,
          s.name AS supplier_name,
          g.created_at AS created_at
        FROM tbl_grns g
        INNER JOIN tbl_suppliers s ON s.id = g.supplier_id
        WHERE
          (? IS NULL OR g.grn_number LIKE ? OR s.name LIKE ?)
          AND (? IS NULL OR g.status = ?)
          AND (? IS NULL OR g.supplier_id = ?)
        ORDER BY g.created_at DESC
        LIMIT ? OFFSET ?;
        `,
        q, q, q,
        statusFilter, statusFilter,
        supplierFilter, supplierFilter,
        limit,
        offset
      )) as any[]

      const countRows = (await prisma.$queryRawUnsafe(
        `
        SELECT COUNT(*) AS total
        FROM tbl_grns g
        INNER JOIN tbl_suppliers s ON s.id = g.supplier_id
        WHERE
          (? IS NULL OR g.grn_number LIKE ? OR s.name LIKE ?)
          AND (? IS NULL OR g.status = ?)
          AND (? IS NULL OR g.supplier_id = ?);
        `,
        q, q, q,
        statusFilter, statusFilter,
        supplierFilter, supplierFilter
      )) as any[]

      rows = listRows.map(normalizeGrnListRow)
      const totalRow = countRows?.[0]
      total = Array.isArray(totalRow) ? asNumber(totalRow[0]) : asNumber((totalRow as any)?.total)
      totalPages = Math.max(1, Math.ceil(total / limit))
    }

    return {
      success: true as const,
      grns: serializeData(rows),
      pagination: {
        total,
        page,
        limit,
        totalPages,
      },
    }
  } catch (e: any) {
    console.error('[getGRNs] failed:', e?.message, e)
    return { success: false as const, error: e?.message || 'Failed to fetch GRNs' }
  }
}

export async function getGRN(id: number): Promise<GRNGetResult | null> {
  try {
    const grnId = asNumber(id)

    const spRes = await tryCallProcedure<any>('CALL sp_grn_get(?);', [grnId])

    if (spRes) {
      const headerRow = extractResultSet(spRes, 0)[0]
      const itemsRows = extractResultSet(spRes, 1)
      return serializeData({
        header: headerRow ? normalizeGrnHeaderRow(headerRow) : null,
        items: itemsRows.map(normalizeGrnItemRow),
      })
    }

    // Fallback (CALL-free) detail load
    const headerRows = (await prisma.$queryRawUnsafe(
      `
      SELECT
        g.id AS id,
        g.purchase_order_id AS purchase_order_id,
        g.supplier_id AS supplier_id,
        g.grn_number AS grn_number,
        g.received_date AS received_date,
        g.status AS status,
        g.received_by_user_id AS received_by_user_id,
        g.created_at AS created_at,
        g.updated_at AS updated_at,
        s.name AS supplier_name,
        u.name AS received_by_name
      FROM tbl_grns g
      INNER JOIN tbl_suppliers s ON s.id = g.supplier_id
      LEFT JOIN tbl_user_accounts u ON u.id = g.received_by_user_id
      WHERE g.id = ?
      LIMIT 1;
      `,
      grnId
    )) as any[]

    const itemRows = (await prisma.$queryRawUnsafe(
      `
      SELECT
        gi.id AS id,
        gi.grn_id AS grn_id,
        gi.purchase_order_item_id AS purchase_order_item_id,
        gi.product_id AS product_id,
        gi.variant_id AS variant_id,
        gi.quantity_received AS quantity_received,
        gi.quantity_rejected AS quantity_rejected,
        gi.unit_cost AS unit_cost,
        gi.unit_price AS unit_price,
        gi.remarks AS remarks,
        gi.created_at AS created_at,
        v.sku AS variant_sku,
        v.size AS variant_size,
        v.color AS variant_color,
        v.material AS variant_material,
        p.name AS product_name
      FROM tbl_grn_items gi
      INNER JOIN tbl_products p ON p.id = gi.product_id
      LEFT JOIN tbl_product_variations v ON v.id = gi.variant_id
      WHERE gi.grn_id = ?
      ORDER BY gi.id ASC;
      `,
      grnId
    )) as any[]

    const headerRow = headerRows?.[0]
    return serializeData({
      header: headerRow ? normalizeGrnHeaderRow(headerRow) : null,
      items: (itemRows ?? []).map(normalizeGrnItemRow),
    })
  } catch (e: any) {
    console.error('getGRN failed', {
      id,
      message: e?.message,
      code: e?.code,
      errno: e?.errno,
    })
    return null
  }
}

export async function listSupplierVariationsBySupplier(supplierId: number, search?: string) {
  try {
    const sid = asNumber(supplierId)
    const q = (search ?? '').trim()

    const spRes = await tryCallProcedure<any>('CALL sp_supplier_variations_list_by_supplier(?, ?);', [sid, q])

    // Fallback when stored procedure is missing.
    if (!spRes) {
      const like = `%${q}%`
      const rows = (await prisma.$queryRawUnsafe(
        `
        SELECT
          v.id AS variant_id,
          v.sku AS variant_sku,
          v.size AS size,
          v.color AS color,
          v.material AS material,
          v.cost_price AS cost_price,
          v.selling_price AS selling_price,
          p.id AS product_id,
          p.name AS product_name
        FROM tbl_supplier_products sp
        INNER JOIN tbl_products p ON p.id = sp.product_id
        INNER JOIN tbl_product_variations v ON v.product_id = p.id
        WHERE sp.supplier_id = ?
          AND (p.name LIKE ? OR v.sku LIKE ?)
        ORDER BY p.name ASC, v.sku ASC
        LIMIT 500;
        `,
        sid,
        like,
        like
      )) as any[]

      return { success: true as const, rows: serializeData(rows.map(normalizeSupplierVariationRow)) }
    }

    const rows = extractResultSet(spRes, 0).map(normalizeSupplierVariationRow)
    return { success: true as const, rows: serializeData(rows) }
  } catch (e: any) {
    return { success: false as const, error: e?.message || 'Failed to load variations' }
  }
}

function normalizeSupplierProductRow(row: unknown): SupplierProductRow {
  // Columns: product_id, product_name, product_sku, product_barcode, cost_price, selling_price
  if (Array.isArray(row)) {
    return {
      product_id: asNumber(row[0]),
      product_name: asString(row[1]),
      product_sku: asOptionalString(row[2]),
      product_barcode: asOptionalString(row[3]),
      cost_price: asNumber(row[4]),
      selling_price: asNumber(row[5]),
    }
  }

  const r = row as any
  return {
    product_id: asNumber(r.product_id),
    product_name: asString(r.product_name),
    product_sku: asOptionalString(r.product_sku),
    product_barcode: asOptionalString(r.product_barcode),
    cost_price: asNumber(r.cost_price ?? r.base_cost ?? r.cost_price ?? 0),
    selling_price: asNumber(r.selling_price ?? r.base_price ?? r.selling_price ?? 0),
  }
}

export async function listSupplierCatalogBySupplier(supplierId: number, search?: string) {
  try {
    const sid = asNumber(supplierId)
    const q = (search ?? '').trim()

    const dedupeVariations = (rows: SupplierCatalogItem[]) => {
      const seen = new Set<number>()
      const out: SupplierCatalogItem[] = []
      for (const r of rows) {
        if (r.type !== 'variation') {
          out.push(r)
          continue
        }
        if (seen.has(r.variant_id)) continue
        seen.add(r.variant_id)
        out.push(r)
      }
      return out
    }

    const dedupeProducts = (rows: SupplierCatalogItem[]) => {
      const seen = new Set<number>()
      const out: SupplierCatalogItem[] = []
      for (const r of rows) {
        if (r.type !== 'product') {
          out.push(r)
          continue
        }
        if (seen.has(r.product_id)) continue
        seen.add(r.product_id)
        out.push(r)
      }
      return out
    }

    // Variations (existing behavior)
    const variationsRes = await listSupplierVariationsBySupplier(sid, q ? q : undefined)
    const variationRows = variationsRes.success ? ((variationsRes as any).rows ?? []) : []
    const variations: SupplierCatalogItem[] = (variationRows as SupplierVariationRow[]).map((v) => ({
      type: 'variation',
      ...v,
    }))

    // Also include variations previously received on GRNs for this supplier.
    // This ensures items show up even if supplier mapping is missing/stale.
    const like = `%${q}%`
    const receivedVariationRows = (await prisma.$queryRawUnsafe(
      `
      SELECT DISTINCT
        v.id AS variant_id,
        v.sku AS variant_sku,
        v.size AS size,
        v.color AS color,
        v.material AS material,
        v.cost_price AS cost_price,
        v.selling_price AS selling_price,
        p.id AS product_id,
        p.name AS product_name
      FROM tbl_grns g
      INNER JOIN tbl_grn_items gi ON gi.grn_id = g.id
      INNER JOIN tbl_products p ON p.id = gi.product_id
      INNER JOIN tbl_product_variations v ON v.id = gi.variant_id
      WHERE g.supplier_id = ?
        AND (
          ? = ''
          OR p.name LIKE ?
          OR v.sku LIKE ?
          OR v.size LIKE ?
          OR v.color LIKE ?
          OR v.material LIKE ?
        )
      ORDER BY p.name ASC, v.sku ASC
      LIMIT 500;
      `,
      sid,
      q,
      like,
      like,
      like,
      like,
      like,
    )) as any[]

    const receivedVariations: SupplierCatalogItem[] = receivedVariationRows
      .map((r) => ({
        type: 'variation',
        ...normalizeSupplierVariationRow(r),
      }))

    const allVariations = dedupeVariations([...variations, ...receivedVariations])

    // Products that have NO rows in tbl_product_variations (single-SKU mode products)
    // Stored procedure does not cover these, so always query directly.
    const productRows = (await prisma.$queryRawUnsafe(
      `
      SELECT
        p.id AS product_id,
        p.name AS product_name,
        p.sku AS product_sku,
        p.barcode AS product_barcode,
        p.base_cost AS cost_price,
        p.base_price AS selling_price
      FROM tbl_supplier_products sp
      INNER JOIN tbl_products p ON p.id = sp.product_id
      WHERE sp.supplier_id = ?
        AND NOT EXISTS (
          SELECT 1 FROM tbl_product_variations v WHERE v.product_id = p.id
        )
        AND (
          ? = ''
          OR p.name LIKE ?
          OR p.sku LIKE ?
          OR p.barcode LIKE ?
        )
      ORDER BY p.name ASC
      LIMIT 500;
      `,
      sid,
      q,
      like,
      like,
      like,
    )) as any[]

    const products: SupplierCatalogItem[] = productRows.map((r) => ({
      type: 'product',
      ...normalizeSupplierProductRow(r),
    }))

    // Also include product-only GRN items previously received for this supplier.
    const receivedProductRows = (await prisma.$queryRawUnsafe(
      `
      SELECT DISTINCT
        p.id AS product_id,
        p.name AS product_name,
        p.sku AS product_sku,
        p.barcode AS product_barcode,
        p.base_cost AS cost_price,
        p.base_price AS selling_price
      FROM tbl_grns g
      INNER JOIN tbl_grn_items gi ON gi.grn_id = g.id
      INNER JOIN tbl_products p ON p.id = gi.product_id
      WHERE g.supplier_id = ?
        AND gi.variant_id IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM tbl_product_variations v WHERE v.product_id = p.id
        )
        AND (
          ? = ''
          OR p.name LIKE ?
          OR p.sku LIKE ?
          OR p.barcode LIKE ?
        )
      ORDER BY p.name ASC
      LIMIT 500;
      `,
      sid,
      q,
      like,
      like,
      like,
    )) as any[]

    const receivedProducts: SupplierCatalogItem[] = receivedProductRows.map((r) => ({
      type: 'product',
      ...normalizeSupplierProductRow(r),
    }))

    const allProducts = dedupeProducts([...products, ...receivedProducts])

    return { success: true as const, rows: serializeData([...allVariations, ...allProducts]) }
  } catch (e: any) {
    return { success: false as const, error: e?.message || 'Failed to load supplier catalog' }
  }
}

export async function setGRNStatus(grnId: number, status: 'PARTIAL' | 'COMPLETE') {
  try {
    const gid = asNumber(grnId)
    const s = String(status)

    const spRes = await tryCallProcedure<any>('CALL sp_grn_set_status(?, ?);', [gid, s])
    if (!spRes) throw new Error('Stored procedure sp_grn_set_status not available')

    revalidatePath('/grn')
    return { success: true as const }
  } catch (e: any) {
    return { success: false as const, error: e?.message || 'Failed to update status' }
  }
}

export type CreateGRNItemExisting = {
  type: 'existing'
  variant_id: number
  quantity_received: number
  quantity_rejected?: number
  unit_cost: number
  unit_price: number
  remarks?: string | null
}

export type CreateGRNItemExistingProduct = {
  type: 'existing-product'
  product_id: number
  quantity_received: number
  quantity_rejected?: number
  unit_cost: number
  unit_price: number
  remarks?: string | null
}

export type CreateGRNItemNew = {
  type: 'new'
  supplier_id: number
  product_name: string
  category_id?: number | null
  product_sku?: string | null
  product_barcode?: string | null
  variant_sku: string
  size?: string | null
  color?: string | null
  material?: string | null
  quantity_received: number
  quantity_rejected?: number
  unit_cost: number
  unit_price: number
  remarks?: string | null
}

export type CreateGRNPayload = {
  supplier_id: number
  received_date?: string
  received_by_user_id?: number | null
  purchase_order_id?: number | null
  items: Array<CreateGRNItemExisting | CreateGRNItemExistingProduct | CreateGRNItemNew>
}

function parseJson<T>(value: unknown, fallback: T): T {
  if (typeof value !== 'string') return fallback
  try {
    return JSON.parse(value) as T
  } catch {
    return fallback
  }
}

function toMySqlDatetime(value: string | null | undefined): string | null {
  if (!value) return null
  // Already in YYYY-MM-DD HH:MM:SS format
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(value)) return value.slice(0, 19)
  // datetime-local input: YYYY-MM-DDTHH:MM
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) return value.replace('T', ' ').slice(0, 19)
  // JS Date toString / toLocaleString — try parsing
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return null
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

export async function createGRNFromPayload(payload: CreateGRNPayload) {
  try {
    const headerRes = await tryCallProcedure<any>('CALL sp_grn_create(?, ?, ?, ?);', [
      payload.purchase_order_id ?? null,
      asNumber(payload.supplier_id),
      toMySqlDatetime(payload.received_date ?? null),
      payload.received_by_user_id ?? null,
    ])
    if (!headerRes) {
      throw new Error(
        "Stored procedure sp_grn_create not available. Apply GRN procedures: run `npx tsx scripts/dev/apply-sql-file.ts sql/grn/001_grn_stored_procedures.sql` against your DB."
      )
    }

    const headerRow = extractFirstRow(headerRes)
    if (!headerRow) throw new Error('Failed to create GRN')

    const grn_id = Array.isArray(headerRow) ? asNumber(headerRow[0]) : asNumber((headerRow as any).grn_id)
    const grn_number = Array.isArray(headerRow) ? asString(headerRow[1]) : asString((headerRow as any).grn_number)

    for (const item of payload.items || []) {
      if (item.type === 'existing') {
        const spRes = await tryCallProcedure<any>('CALL sp_grn_add_item(?, ?, ?, ?, ?, ?, ?, ?);', [
          grn_id,
          null,
          asNumber(item.variant_id),
          asNumber(item.quantity_received),
          asNumber(item.quantity_rejected ?? 0),
          asNumber(item.unit_cost),
          asNumber(item.unit_price),
          item.remarks ?? null,
        ])
        if (!spRes) throw new Error('Failed to add GRN item')
      } else if (item.type === 'existing-product') {
        const spRes = await tryCallProcedure<any>('CALL sp_grn_add_product_item(?, ?, ?, ?, ?, ?, ?, ?);', [
          grn_id,
          null,
          asNumber(item.product_id),
          asNumber(item.quantity_received),
          asNumber(item.quantity_rejected ?? 0),
          asNumber(item.unit_cost),
          asNumber(item.unit_price),
          item.remarks ?? null,
        ])
        if (!spRes) throw new Error('Failed to add GRN product item')
      } else {
        const supplierId = asNumber(item.supplier_id)
        const productSku = (item.product_sku ?? '').trim() || null
        const productBarcode = (item.product_barcode ?? '').trim() || null
        const variantSku = asString(item.variant_sku).trim()
        if (!variantSku) throw new Error('SKU is required')

        const size = (item.size ?? '').trim() || null
        const color = (item.color ?? '').trim() || null
        const material = (item.material ?? '').trim() || null
        const hasVariations = !!(size || color || material)

        // If the product already exists (matched by SKU or barcode), don't create a duplicate.
        // Instead, create (or reuse) a variation for that product and add it as an existing item.
        let existingProductId: number | null = null
        if (productSku) {
          const found = await prisma.products.findFirst({ where: { sku: productSku }, select: { id: true } })
          existingProductId = found?.id ?? null
        }
        if (!existingProductId && productBarcode) {
          const found = await prisma.products.findFirst({ where: { barcode: productBarcode }, select: { id: true } })
          existingProductId = found?.id ?? null
        }

        if (existingProductId) {
          // Ensure supplier mapping exists
          await prisma.supplier_products.upsert({
            where: { supplier_id_product_id: { supplier_id: supplierId, product_id: existingProductId } },
            create: {
              supplier_id: supplierId,
              product_id: existingProductId,
              default_cost: item.unit_cost,
            },
            update: {
              default_cost: item.unit_cost,
            },
          })

          const size = (item.size ?? '').trim() || null
          const color = (item.color ?? '').trim() || null
          const material = (item.material ?? '').trim() || null
          const wantsAttributes = !!(size || color || material)

          // If the existing product has no variations and this receipt has no attributes,
          // receive stock at the product level only (do NOT create a default variation).
          if (!wantsAttributes) {
            const anyVariation = await prisma.product_variations.findFirst({
              where: { product_id: existingProductId },
              select: { id: true },
            })

            if (!anyVariation) {
              const spRes = await tryCallProcedure<any>('CALL sp_grn_add_product_item(?, ?, ?, ?, ?, ?, ?, ?);', [
                grn_id,
                null,
                existingProductId,
                asNumber(item.quantity_received),
                asNumber(item.quantity_rejected ?? 0),
                asNumber(item.unit_cost),
                asNumber(item.unit_price),
                item.remarks ?? null,
              ])
              if (!spRes) throw new Error('Failed to add GRN product item for existing product')
              continue
            }
          }

          let variantId: number | null = null

          {
            // Attributes provided: treat as a real variation; create/resolve by SKU.
            try {
              const created = await prisma.product_variations.create({
                data: {
                  product_id: existingProductId,
                  sku: variantSku,
                  size,
                  color,
                  material,
                  cost_price: item.unit_cost,
                  selling_price: item.unit_price,
                },
                select: { id: true },
              })
              variantId = created.id
            } catch {
              const existingVar = await prisma.product_variations.findFirst({
                where: { sku: variantSku },
                select: { id: true, product_id: true },
              })
              if (existingVar && existingVar.product_id !== existingProductId) {
                throw new Error(`Variation SKU ${variantSku} already exists for a different product`)
              }
              variantId = existingVar?.id ?? null
            }
          }

          if (!variantId) throw new Error('Failed to resolve variation for existing product')

          const spRes = await tryCallProcedure<any>('CALL sp_grn_add_item(?, ?, ?, ?, ?, ?, ?, ?);', [
            grn_id,
            null,
            variantId,
            asNumber(item.quantity_received),
            asNumber(item.quantity_rejected ?? 0),
            asNumber(item.unit_cost),
            asNumber(item.unit_price),
            item.remarks ?? null,
          ])
          if (!spRes) throw new Error('Failed to add GRN item for existing product')
        } else {
          // Create product using the same flow as the Products page.
          const baseSku = hasVariations ? productSku : productSku || variantSku

          const created = await createProductCore({
            name: asString(item.product_name),
            sku: baseSku,
            barcode: productBarcode,
            price: asNumber(item.unit_price),
            cost: asNumber(item.unit_cost),
            category_id: item.category_id ?? null,
            is_active: true,
            is_featured: false,
            description: '',
            url: '',
            tags: '',
            supplierIds: [supplierId],
            productImages: [],
            variations: hasVariations
              ? [
                  {
                    sku: variantSku,
                    size,
                    color,
                    material,
                    cost_price: asNumber(item.unit_cost),
                    selling_price: asNumber(item.unit_price),
                    images: [],
                  },
                ]
              : [],
          })

          const createdProductId = asNumber((created as any)?.id)

          // Ensure supplier mapping includes the received cost (GRN-specific).
          await prisma.supplier_products.upsert({
            where: { supplier_id_product_id: { supplier_id: supplierId, product_id: createdProductId } },
            create: {
              supplier_id: supplierId,
              product_id: createdProductId,
              default_cost: asNumber(item.unit_cost),
            },
            update: {
              default_cost: asNumber(item.unit_cost),
            },
          })

          const variationsArr = Array.isArray((created as any)?.variations) ? ((created as any).variations as any[]) : []
          const desiredSku = hasVariations ? variantSku : baseSku
          const variationId =
            (desiredSku ? variationsArr.find((v) => String(v?.sku ?? '') === desiredSku)?.id : undefined) ??
            variationsArr?.[0]?.id

          if (!variationId) throw new Error('Failed to resolve variation for new product')

          const spRes = await tryCallProcedure<any>('CALL sp_grn_add_item(?, ?, ?, ?, ?, ?, ?, ?);', [
            grn_id,
            null,
            asNumber(variationId),
            asNumber(item.quantity_received),
            asNumber(item.quantity_rejected ?? 0),
            asNumber(item.unit_cost),
            asNumber(item.unit_price),
            item.remarks ?? null,
          ])
          if (!spRes) throw new Error('Failed to add new GRN item')
        }
      }
    }

    revalidatePath('/grn')
    return { success: true as const, grn_id, grn_number }
  } catch (e: any) {
    return { success: false as const, error: e?.message || 'Failed to create GRN' }
  }
}

export async function createGRN(formData: FormData) {
  const supplier_id = asNumber(formData.get('supplier_id'))
  const received_date = (formData.get('received_date') as string | null) ?? undefined
  const received_by_user_id = asOptionalNumber(formData.get('received_by_user_id'))
  const purchase_order_id = asOptionalNumber(formData.get('purchase_order_id'))

  const payload = parseJson<CreateGRNPayload>(formData.get('payload_json'), {
    supplier_id,
    received_date,
    received_by_user_id,
    purchase_order_id,
    items: [],
  })

  return createGRNFromPayload(payload)
}

/* LEGACY_GRN_ACTIONS_DISABLED

export async function getGRNs(params: GetGRNsParams = {}) {

  'use server'

  import { prisma } from '@/lib/prisma'
  import { revalidatePath } from 'next/cache'
  import { serializeData } from '@/lib/utils'

  export interface GetGRNsParams {
    page?: number
    limit?: number
    search?: string
  }

  export type SupplierVariationRow = {
    variant_id: number
    variant_sku: string
    size: string | null
    color: string | null
    material: string | null
    cost_price: number
    selling_price: number
    product_id: number
    product_name: string
  }

  export type GRNListRow = {
    id: number
    grn_number: string
    received_date: string
    status: 'PARTIAL' | 'COMPLETE'
    supplier_id: number
    supplier_name: string
    created_at: string
  }

  export type GRNHeader = {
    id: number
    purchase_order_id: number | null
    supplier_id: number
    supplier_name: string
    grn_number: string
    received_date: string
    status: 'PARTIAL' | 'COMPLETE'
    received_by_user_id: number | null
    received_by_name: string | null
    created_at: string
    updated_at: string | null
  }

  export type GRNItemRow = {
    id: number
    grn_id: number
    purchase_order_item_id: number | null
    variant_id: number
    quantity_received: number
    quantity_rejected: number
    unit_cost: number
    unit_price: number
    remarks: string | null
    created_at: string
    variant_sku: string
    variant_size: string | null
    variant_color: string | null
    variant_material: string | null
    product_id: number
    product_name: string
  }

  export type GRNGetResult = {
    header: GRNHeader | null
    items: GRNItemRow[]
  }

  type StoredProcedureResult = unknown

  function asNumber(value: unknown): number {
    const n = typeof value === 'number' ? value : Number(value)
    if (!Number.isFinite(n)) throw new Error('Invalid number')
    return n
  }

  function asOptionalNumber(value: unknown): number | null {
    if (value == null) return null
    const str = String(value).trim()
    if (!str) return null
    const n = Number(str)
    return Number.isFinite(n) ? n : null
  }

  function asString(value: unknown): string {
    if (value == null) return ''
    return String(value)
  }

  function asOptionalString(value: unknown): string | null {
    if (value == null) return null
    const str = String(value)
    return str.length ? str : null
  }

  async function tryCallProcedure<T = StoredProcedureResult>(sql: string, params: unknown[]): Promise<T | null> {
    try {
      const res = (await prisma.$queryRawUnsafe(sql, ...(params as any[]))) as T
      return res as T
    } catch (e: any) {
      const dbCode =
        (typeof e?.meta?.code === 'string' || typeof e?.meta?.code === 'number' ? String(e.meta.code) : null) ??
        (typeof e?.code === 'string' || typeof e?.code === 'number' ? String(e.code) : null) ??
        (typeof e?.errno === 'string' || typeof e?.errno === 'number' ? String(e.errno) : null)
      const dbMessage =
        (typeof e?.meta?.message === 'string' ? e.meta.message : null) ??
        (typeof e?.message === 'string' ? e.message : null) ??
        'Unknown database error'

      if (/row\.map is not a function/i.test(dbMessage)) {
        try {
          return (await queryDb<T>(sql, params)) as T
        } catch (fallbackError: any) {
          const fallbackMessage =
            (typeof fallbackError?.message === 'string' ? fallbackError.message : null) ?? 'Unknown database error'
          throw new Error(`Stored procedure call failed: ${dbMessage} (fallback failed: ${fallbackMessage})`)
        }
      }

      if (dbCode === '1305' || /does not exist/i.test(dbMessage)) return null

      throw new Error(`Stored procedure call failed: ${dbMessage}${dbCode ? ` (db code ${dbCode})` : ''}`)
    }
  }

  function extractResultSet(spRes: unknown, index: number): unknown[] {
    if (!Array.isArray(spRes)) return []
    const rs = spRes[index]
    if (Array.isArray(rs)) {
      if (rs.length > 0 && Array.isArray(rs[0]) && rs.length === 1) return rs[0] as unknown[]
      return rs as unknown[]
    }
    return []
  }

  function extractFirstRow(spRes: unknown): unknown | null {
    const rows = extractResultSet(spRes, 0)
    return rows.length ? rows[0] : null
  }

  function normalizeGrnListRow(row: unknown): GRNListRow {
    // Columns (as arrays): id, grn_number, received_date, status, supplier_id, supplier_name, created_at
    if (Array.isArray(row)) {
      return {
        id: asNumber(row[0]),
        grn_number: asString(row[1]),
        received_date: asString(row[2]),
        status: asString(row[3]) as GRNListRow['status'],
        supplier_id: asNumber(row[4]),
        supplier_name: asString(row[5]),
        created_at: asString(row[6]),
      }
    }

    const r = row as any
    return {
      id: asNumber(r.id),
      grn_number: asString(r.grn_number),
      received_date: asString(r.received_date),
      status: asString(r.status) as GRNListRow['status'],
      supplier_id: asNumber(r.supplier_id),
      supplier_name: asString(r.supplier_name),
      created_at: asString(r.created_at),
    }
  }

  function normalizeGrnHeaderRow(row: unknown): GRNHeader {
    // Columns (as arrays):
    // id, purchase_order_id, supplier_id, grn_number, received_date, status,
    // received_by_user_id, created_at, updated_at, supplier_name, received_by_name
    if (Array.isArray(row)) {
      return {
        id: asNumber(row[0]),
        purchase_order_id: asOptionalNumber(row[1]),
        supplier_id: asNumber(row[2]),
        grn_number: asString(row[3]),
        received_date: asString(row[4]),
        status: asString(row[5]) as GRNHeader['status'],
        received_by_user_id: asOptionalNumber(row[6]),
        created_at: asString(row[7]),
        updated_at: asOptionalString(row[8]),
        supplier_name: asString(row[9]),
        received_by_name: asOptionalString(row[10]),
      }
    }

    const r = row as any
    return {
      id: asNumber(r.id),
      purchase_order_id: asOptionalNumber(r.purchase_order_id),
      supplier_id: asNumber(r.supplier_id),
      supplier_name: asString(r.supplier_name),
      grn_number: asString(r.grn_number),
      received_date: asString(r.received_date),
      status: asString(r.status) as GRNHeader['status'],
      received_by_user_id: asOptionalNumber(r.received_by_user_id),
      received_by_name: asOptionalString(r.received_by_name),
      created_at: asString(r.created_at),
      updated_at: asOptionalString(r.updated_at),
    }
  }

  function normalizeGrnItemRow(row: unknown): GRNItemRow {
    // Columns (as arrays):
    // id, grn_id, purchase_order_item_id, variant_id, quantity_received, quantity_rejected,
    // unit_cost, unit_price, remarks, created_at,
    // variant_sku, variant_size, variant_color, variant_material,
    // product_id, product_name
    if (Array.isArray(row)) {
      return {
        id: asNumber(row[0]),
        grn_id: asNumber(row[1]),
        purchase_order_item_id: asOptionalNumber(row[2]),
        variant_id: asNumber(row[3]),
        quantity_received: asNumber(row[4]),
        quantity_rejected: asNumber(row[5]),
        unit_cost: asNumber(row[6]),
        unit_price: asNumber(row[7]),
        remarks: asOptionalString(row[8]),
        created_at: asString(row[9]),
        variant_sku: asString(row[10]),
        variant_size: asOptionalString(row[11]),
        variant_color: asOptionalString(row[12]),
        variant_material: asOptionalString(row[13]),
        product_id: asNumber(row[14]),
        product_name: asString(row[15]),
      }
    }

    const r = row as any
    return {
      id: asNumber(r.id),
      grn_id: asNumber(r.grn_id),
      purchase_order_item_id: asOptionalNumber(r.purchase_order_item_id),
      variant_id: asNumber(r.variant_id),
      quantity_received: asNumber(r.quantity_received),
      quantity_rejected: asNumber(r.quantity_rejected),
      unit_cost: asNumber(r.unit_cost),
      unit_price: asNumber(r.unit_price),
      remarks: asOptionalString(r.remarks),
      created_at: asString(r.created_at),
      variant_sku: asString(r.variant_sku),
      variant_size: asOptionalString(r.variant_size),
      variant_color: asOptionalString(r.variant_color),
      variant_material: asOptionalString(r.variant_material),
      product_id: asNumber(r.product_id),
      product_name: asString(r.product_name),
    }
  }

  function normalizeSupplierVariationRow(row: unknown): SupplierVariationRow {
    // Columns: variant_id, variant_sku, size, color, material, cost_price, selling_price, product_id, product_name
    if (Array.isArray(row)) {
      return {
        variant_id: asNumber(row[0]),
        variant_sku: asString(row[1]),
        size: asOptionalString(row[2]),
        color: asOptionalString(row[3]),
        material: asOptionalString(row[4]),
        cost_price: asNumber(row[5]),
        selling_price: asNumber(row[6]),
        product_id: asNumber(row[7]),
        product_name: asString(row[8]),
      }
    }

    const r = row as any
    return {
      variant_id: asNumber(r.variant_id),
      variant_sku: asString(r.variant_sku),
      size: asOptionalString(r.size),
      color: asOptionalString(r.color),
      material: asOptionalString(r.material),
      cost_price: asNumber(r.cost_price),
      selling_price: asNumber(r.selling_price),
      product_id: asNumber(r.product_id),
      product_name: asString(r.product_name),
    }
  }

  export async function getGRNs(params: GetGRNsParams = {}) {
    try {
      const page = asNumber(params.page ?? 1)
      const limit = asNumber(params.limit ?? 10)
      const search = (params.search ?? '').trim()

      const spRes = await tryCallProcedure<any>('CALL sp_grn_list(?, ?, ?);', [page, limit, search])
      if (!spRes) throw new Error('Stored procedure sp_grn_list not available')

      const rows = extractResultSet(spRes, 0).map(normalizeGrnListRow)
      const metaRow = extractResultSet(spRes, 1)[0]

      let total = rows.length
      let totalPages = 1
      if (metaRow) {
        if (Array.isArray(metaRow)) {
          total = asNumber(metaRow[0])
          totalPages = asNumber(metaRow[3])
        } else {
          total = asNumber((metaRow as any).total)
          totalPages = asNumber((metaRow as any).total_pages)
        }
      }

      return {
        success: true as const,
        grns: serializeData(rows),
        pagination: {
          total,
          page,
          limit,
          totalPages,
        },
      }
    } catch (e: any) {
      return { success: false as const, error: e?.message || 'Failed to fetch GRNs' }
    }
  }

  export async function getGRN(id: number): Promise<GRNGetResult | null> {
    try {
      const grnId = asNumber(id)
      const spRes = await tryCallProcedure<any>('CALL sp_grn_get(?);', [grnId])
      if (!spRes) throw new Error('Stored procedure sp_grn_get not available')

      const headerRow = extractResultSet(spRes, 0)[0]
      const itemsRows = extractResultSet(spRes, 1)

      return serializeData({
        header: headerRow ? normalizeGrnHeaderRow(headerRow) : null,
        items: itemsRows.map(normalizeGrnItemRow),
      })
    } catch {
      return null
    }
  }

  export async function listSupplierVariationsBySupplier(supplierId: number, search?: string) {
    try {
      const sid = asNumber(supplierId)
      const q = (search ?? '').trim()

      const spRes = await tryCallProcedure<any>('CALL sp_supplier_variations_list_by_supplier(?, ?);', [sid, q])
      if (!spRes) throw new Error('Stored procedure sp_supplier_variations_list_by_supplier not available')

      const rows = extractResultSet(spRes, 0).map(normalizeSupplierVariationRow)
      return { success: true as const, rows: serializeData(rows) }
    } catch (e: any) {
      return { success: false as const, error: e?.message || 'Failed to load variations' }
    }
  }

  export async function setGRNStatus(grnId: number, status: 'PARTIAL' | 'COMPLETE') {
    try {
      const gid = asNumber(grnId)
      const s = String(status)
      const spRes = await tryCallProcedure<any>('CALL sp_grn_set_status(?, ?);', [gid, s])
      if (!spRes) throw new Error('Stored procedure sp_grn_set_status not available')
      revalidatePath('/grn')
      return { success: true as const }
    } catch (e: any) {
      return { success: false as const, error: e?.message || 'Failed to update status' }
    }
  }

  export type CreateGRNItemExisting = {
    type: 'existing'
    variant_id: number
    quantity_received: number
    quantity_rejected?: number
    unit_cost: number
    unit_price: number
    remarks?: string | null
  }

  export type CreateGRNItemNew = {
    type: 'new'
    supplier_id: number
    product_name: string
    category_id?: number | null
    product_sku?: string | null
    product_barcode?: string | null
    variant_sku: string
    size?: string | null
    color?: string | null
    material?: string | null
    quantity_received: number
    quantity_rejected?: number
    unit_cost: number
    unit_price: number
    remarks?: string | null
  }

  export type CreateGRNPayload = {
    supplier_id: number
    received_date?: string
    received_by_user_id?: number | null
    purchase_order_id?: number | null
    items: Array<CreateGRNItemExisting | CreateGRNItemNew>
  }

  function parseJson<T>(value: unknown, fallback: T): T {
    if (typeof value !== 'string') return fallback
    try {
      return JSON.parse(value) as T
    } catch {
      return fallback
    }
  }

  export async function createGRN(formData: FormData) {
    try {
      const supplier_id = asNumber(formData.get('supplier_id'))
      const received_date = (formData.get('received_date') as string | null) ?? null
      const received_by_user_id = asOptionalNumber(formData.get('received_by_user_id'))
      const purchase_order_id = asOptionalNumber(formData.get('purchase_order_id'))

      const payloadJson = formData.get('payload_json')
      const payload = parseJson<CreateGRNPayload>(payloadJson, {
        supplier_id,
        received_date: received_date ?? undefined,
        received_by_user_id,
        purchase_order_id,
        items: [],
      })

      const headerRes = await tryCallProcedure<any>('CALL sp_grn_create(?, ?, ?, ?);', [
        payload.purchase_order_id ?? null,
        payload.supplier_id,
        payload.received_date ?? null,
        payload.received_by_user_id ?? null,
      ])
      if (!headerRes) {
        throw new Error(
          "Stored procedure sp_grn_create not available. Apply GRN procedures: run `npx tsx scripts/dev/apply-sql-file.ts sql/grn/001_grn_stored_procedures.sql` against your DB."
        )
      }

      const headerRow = extractFirstRow(headerRes)
      if (!headerRow) throw new Error('Failed to create GRN')

      const grn_id = Array.isArray(headerRow) ? asNumber(headerRow[0]) : asNumber((headerRow as any).grn_id)
      const grn_number = Array.isArray(headerRow) ? asString(headerRow[1]) : asString((headerRow as any).grn_number)

      // Add items (if provided)
      for (const item of payload.items || []) {
        if (item.type === 'existing') {
          const quantity_rejected = item.quantity_rejected ?? 0
          const remarks = item.remarks ?? null

          const spRes = await tryCallProcedure<any>('CALL sp_grn_add_item(?, ?, ?, ?, ?, ?, ?, ?);', [
            grn_id,
            null,
            asNumber(item.variant_id),
            asNumber(item.quantity_received),
            asNumber(quantity_rejected),
            asNumber(item.unit_cost),
            asNumber(item.unit_price),
            remarks,
          ])
          if (!spRes) throw new Error('Failed to add GRN item')
        } else {
          const quantity_rejected = item.quantity_rejected ?? 0
          const remarks = item.remarks ?? null

          const supplierId = asNumber(item.supplier_id)
          const productSku = (item.product_sku ?? '').trim() || null
          const productBarcode = (item.product_barcode ?? '').trim() || null

          const variantSku = asString(item.variant_sku).trim()
          if (!variantSku) throw new Error('SKU is required')

          const size = (item.size ?? '').trim() || null
          const color = (item.color ?? '').trim() || null
          const material = (item.material ?? '').trim() || null
          const hasVariations = !!(size || color || material)

          const baseSku = hasVariations ? productSku : productSku || variantSku

          const created = await createProductCore({
            name: asString(item.product_name),
            sku: baseSku,
            barcode: productBarcode,
            price: asNumber(item.unit_price),
            cost: asNumber(item.unit_cost),
            category_id: item.category_id ?? null,
            is_active: true,
            is_featured: false,
            description: '',
            url: '',
            tags: '',
            supplierIds: [supplierId],
            productImages: [],
            variations: hasVariations
              ? [
                  {
                    sku: variantSku,
                    size,
                    color,
                    material,
                    cost_price: asNumber(item.unit_cost),
                    selling_price: asNumber(item.unit_price),
                    images: [],
                  },
                ]
              : [],
          })

          const createdProductId = asNumber((created as any)?.id)

          await prisma.supplier_products.upsert({
            where: { supplier_id_product_id: { supplier_id: supplierId, product_id: createdProductId } },
            create: {
              supplier_id: supplierId,
              product_id: createdProductId,
              default_cost: asNumber(item.unit_cost),
            },
            update: {
              default_cost: asNumber(item.unit_cost),
            },
          })

          const variationsArr = Array.isArray((created as any)?.variations) ? ((created as any).variations as any[]) : []
          const desiredSku = hasVariations ? variantSku : baseSku
          const variationId =
            (desiredSku ? variationsArr.find((v) => String(v?.sku ?? '') === desiredSku)?.id : undefined) ??
            variationsArr?.[0]?.id

          if (!variationId) throw new Error('Failed to resolve variation for new product')

          const spRes = await tryCallProcedure<any>('CALL sp_grn_add_item(?, ?, ?, ?, ?, ?, ?, ?);', [
            grn_id,
            null,
            asNumber(variationId),
            asNumber(item.quantity_received),
            asNumber(quantity_rejected),
            asNumber(item.unit_cost),
            asNumber(item.unit_price),
            remarks,
          ])
          if (!spRes) throw new Error('Failed to add new GRN item')
        }
      }

      revalidatePath('/grn')
      return { success: true as const, grn_id, grn_number }
    } catch (e: any) {
      return { success: false as const, error: e?.message || 'Failed to create GRN' }
    }
  }
        timeout: 20000
    })

    revalidatePath('/grn')
    revalidatePath('/stocks')
    revalidatePath('/products')
    return { success: true, grnId, document_number, product_quantities }
  } catch (error: any) {
    console.error('Error creating GRN:', error)
    if (error.code === 'P2002') {
         const field = error.meta?.target?.[0]
         return { success: false, error: `Error during product creation: A product with this ${field} already exists.` }
    }
    if (error instanceof Error) {
        console.error(error.stack)
    }
    return { success: false, error: error.message || 'Failed to create GRN' }
  }
}

export async function updateGRN(formData: FormData) {
  try {
    const id = Number(formData.get('id'))
    const supplier_id = Number(formData.get('supplier_id'))
    const invoice_number = formData.get('invoice_number') as string
    const invoice_date = new Date(formData.get('invoice_date') as string)
    const goods_received_at = new Date(formData.get('goods_received_at') as string)
    const date_of_payment = new Date(formData.get('date_of_payment') as string)

    const itemsJson = formData.get('items_json') as string
    const items: GRNItem[] = itemsJson ? JSON.parse(itemsJson) : []

    const otherJson = (formData.get('other_json') as string) || ''
    let other: any = {}
    if (otherJson) {
      try {
        other = JSON.parse(otherJson)
      } catch {
        other = {}
      }
    }

    const product_quantities: Array<{ product_id: number, quantity: number }> = []

    await prisma.$transaction(async (tx) => {
      const existingGRN = await tx.grns.findUnique({ where: { id } })
      if (!existingGRN || !existingGRN.document_number) throw new Error('GRN not found')

      const document_number = existingGRN.document_number

      // Prefer normalized rows when present; fall back to legacy JSON.
      const existingItemRows = await tx.grn_items.findMany({
        where: { grn_id: id },
        orderBy: { id: 'asc' },
      })

      let oldItems: any[] = []
      if (existingItemRows.length > 0) {
        oldItems = existingItemRows.map((r: any) => ({
          product_id: r.product_id,
          quantity: r.quantity,
          invoice_price: r.invoice_price,
          apply_cost_discount: r.apply_cost_discount,
          cost_discount_percent: r.cost_discount_percent,
          profit_margin_percent: r.profit_margin_percent,
          profit_margin_is_manual: r.profit_margin_is_manual,
          price_is_manual: r.price_is_manual,
          cost: r.cost,
          price: r.price,
          add_offer: Boolean(r.offer_title),
          offer_title: r.offer_title,
          offer_type: r.offer_type,
          offer_value: r.offer_value,
          offer_start_date: r.offer_start_date,
          offer_expiration_date: r.offer_expiration_date,
        }))
      } else {
        try {
          oldItems = existingGRN.products ? JSON.parse(existingGRN.products) : []
        } catch {
          oldItems = []
        }
      }

      const oldByPid = new Map<number, any>()
      for (const p of oldItems) {
        const pid = Number(p?.product_id)
        if (!pid) continue
        oldByPid.set(pid, p)
      }

      const normalizedItems: any[] = []
      const seenPids = new Set<number>()

      for (const item of items) {
        let productId = item.product_id ? Number(item.product_id) : undefined

        if (item.type === 'new' && item.new_product) {
          const np = item.new_product.product
          const newProduct = await tx.products.create({
            data: {
              name: np.name,
              category_id: Number(np.category_id),
              sku: np.sku || undefined,
              barcode: np.barcode || undefined,
              description: '',
              price: Number(np.price),
              cost: Number(np.cost),
              created_at: new Date(),
              updated_at: new Date()
            }
          })
          productId = newProduct.id
        }

        if (!productId) continue
        seenPids.add(productId)

        const newQty = Number(item.quantity) || 0
        const oldQty = Number(oldByPid.get(productId)?.quantity || 0)
        if (newQty < oldQty) {
          throw new Error('Only increasing quantities is allowed when editing a GRN.')
        }

        product_quantities.push({ product_id: productId, quantity: newQty })
        normalizedItems.push({ ...item, product_id: productId })

        // Optional: Create an offer and link it to the product (and supplier)
        if (item.add_offer && item.offer_title && item.offer_start_date) {
          const startDate = new Date(item.offer_start_date)
          const expirationDate = item.offer_expiration_date ? new Date(item.offer_expiration_date) : null
          const offerType = item.offer_type || 'percentage'
          const offerValue = item.offer_value != null ? Number(item.offer_value) : null

          const existingOffer = await tx.offers.findFirst({
            where: {
              title: item.offer_title,
              start_date: startDate,
              expiration_date: expirationDate,
              offer_type: offerType,
              bulk_offer: offerValue,
              is_active: true
            }
          })

          const offer = existingOffer || await tx.offers.create({
            data: {
              title: item.offer_title,
              description: null,
              start_date: startDate,
              expiration_date: expirationDate,
              offer_type: offerType,
              bulk_offer: offerValue,
              is_active: true,
              created_at: new Date(),
              updated_at: new Date()
            }
          })

          const existingOfferProduct = await tx.offer_product.findFirst({
            where: { offer_id: offer.id, product_id: productId }
          })

          if (!existingOfferProduct) {
            await tx.offer_product.create({
              data: {
                offer_id: offer.id,
                product_id: productId,
                offer_amount: offerValue,
                created_at: new Date(),
                updated_at: new Date()
              }
            })
          }

          // IMPORTANT: Do not auto-create supplier-level offer mapping here.
        }
      }

      // Keep normalized table in sync (no removals; only create/update).
      for (const item of normalizedItems) {
        const pid = Number(item.product_id)
        if (!pid) continue

        const updateRes = await tx.grn_items.updateMany({
          where: { grn_id: id, product_id: pid },
          data: {
            quantity: Number(item.quantity) || 0,
            invoice_price: item.invoice_price != null ? Number(item.invoice_price) : null,
            cost: Number(item.cost) || 0,
            price: Number(item.price) || 0,
            apply_cost_discount: item.apply_cost_discount !== false,
            cost_discount_percent: item.cost_discount_percent != null ? Number(item.cost_discount_percent) : null,
            profit_margin_percent: item.profit_margin_percent != null ? Number(item.profit_margin_percent) : null,
            profit_margin_is_manual: Boolean(item.profit_margin_is_manual),
            price_is_manual: Boolean(item.price_is_manual),
            offer_title: item.add_offer ? (item.offer_title || null) : null,
            offer_type: item.add_offer ? (item.offer_type || null) : null,
            offer_value: item.add_offer && item.offer_value != null ? Number(item.offer_value) : null,
            offer_start_date: item.add_offer && item.offer_start_date ? new Date(item.offer_start_date) : null,
            offer_expiration_date: item.add_offer && item.offer_expiration_date ? new Date(item.offer_expiration_date) : null,
            updated_at: new Date(),
          }
        })

        if (updateRes.count === 0) {
          await tx.grn_items.create({
            data: {
              grn_id: id,
              product_id: pid,
              quantity: Number(item.quantity) || 0,
              invoice_price: item.invoice_price != null ? Number(item.invoice_price) : null,
              cost: Number(item.cost) || 0,
              price: Number(item.price) || 0,
              apply_cost_discount: item.apply_cost_discount !== false,
              cost_discount_percent: item.cost_discount_percent != null ? Number(item.cost_discount_percent) : null,
              profit_margin_percent: item.profit_margin_percent != null ? Number(item.profit_margin_percent) : null,
              profit_margin_is_manual: Boolean(item.profit_margin_is_manual),
              price_is_manual: Boolean(item.price_is_manual),
              offer_title: item.add_offer ? (item.offer_title || null) : null,
              offer_type: item.add_offer ? (item.offer_type || null) : null,
              offer_value: item.add_offer && item.offer_value != null ? Number(item.offer_value) : null,
              offer_start_date: item.add_offer && item.offer_start_date ? new Date(item.offer_start_date) : null,
              offer_expiration_date: item.add_offer && item.offer_expiration_date ? new Date(item.offer_expiration_date) : null,
              created_at: new Date(),
              updated_at: new Date(),
            }
          })
        }
      }

      for (const [pid] of oldByPid.entries()) {
        if (!seenPids.has(pid)) {
          throw new Error('Cannot remove products from an existing GRN (only increases allowed).')
        }
      }

      // Reprice remaining quantities for cost/price changes
      for (const item of normalizedItems) {
        const pid = Number(item.product_id)
        if (!pid) continue
        const old = oldByPid.get(pid)
        if (!old) continue

        const oldCost = Number(old.cost || 0)
        const oldPrice = Number(old.price || 0)
        const newCost = Number(item.cost || 0)
        const newPrice = Number(item.price || 0)

        const changed = Math.abs(oldCost - newCost) > 0.0001 || Math.abs(oldPrice - newPrice) > 0.0001
        if (!changed) continue

        const prefix = `${document_number}-P${pid}`
        const batches = await tx.stock_batches.findMany({
          where: {
            product_id: pid,
            batch_reference: { startsWith: prefix }
          }
        })

        for (const batch of batches) {
          const remaining = Number(batch.remaining_quantity)
          if (remaining <= 0) continue

          const newBatch = await tx.stock_batches.create({
            data: {
              product_id: pid,
              supplier_id,
              batch_reference: `${prefix}-R${Date.now()}`,
              original_quantity: remaining,
              remaining_quantity: remaining,
              unit_cost: newCost,
              unit_price: newPrice,
              received_at: goods_received_at,
              source_type: 'reprice',
              created_at: new Date(),
              updated_at: new Date()
            }
          })

          await tx.stock_batches.update({
            where: { id: batch.id },
            data: { remaining_quantity: 0, updated_at: new Date() }
          })

          await tx.stock_movements.create({
            data: {
              product_id: pid,
              stock_batch_id: batch.id,
              quantity: remaining,
              unit_cost: Number(batch.unit_cost),
              movement_type: 'reprice_out',
              reference_type: 'grn',
              reference_id: id,
              created_at: new Date(),
              updated_at: new Date(),
              remaining_quantity_after: 0
            }
          })

          await tx.stock_movements.create({
            data: {
              product_id: pid,
              stock_batch_id: newBatch.id,
              quantity: remaining,
              unit_cost: newCost,
              movement_type: 'reprice_in',
              reference_type: 'grn',
              reference_id: id,
              created_at: new Date(),
              updated_at: new Date(),
              remaining_quantity_after: remaining
            }
          })
        }
      }

      // Apply only positive deltas to inventory
      for (const item of normalizedItems) {
        const pid = Number(item.product_id)
        if (!pid) continue

        const newQty = Number(item.quantity) || 0
        const oldQty = Number(oldByPid.get(pid)?.quantity || 0)
        const delta = newQty - oldQty

        const unitCost = Number(item.cost || 0)
        const unitPrice = Number(item.price || 0)

        if (delta > 0) {
          const prefix = `${document_number}-P${pid}`
          const batch = await tx.stock_batches.create({
            data: {
              product_id: pid,
              supplier_id,
              batch_reference: `${prefix}-A${Date.now()}`,
              original_quantity: delta,
              remaining_quantity: delta,
              unit_cost: unitCost,
              unit_price: unitPrice,
              received_at: goods_received_at,
              source_type: 'purchase',
              created_at: new Date(),
              updated_at: new Date()
            }
          })

          const stock = await tx.stocks.findFirst({ where: { product_id: pid } })
          if (stock) {
            await tx.stocks.update({
              where: { id: stock.id },
              data: {
                quantity: { increment: delta },
                cost: unitCost,
                price: unitPrice,
                supplier_id,
                updated_at: new Date()
              }
            })
          } else {
            await tx.stocks.create({
              data: {
                product_id: pid,
                supplier_id,
                quantity: delta,
                min_stock: 0,
                status: 'in_stock',
                cost: unitCost,
                price: unitPrice,
                created_at: new Date(),
                updated_at: new Date()
              }
            })
          }

          await tx.stock_movements.create({
            data: {
              product_id: pid,
              stock_batch_id: batch.id,
              quantity: delta,
              unit_cost: unitCost,
              movement_type: 'purchase',
              reference_type: 'grn',
              reference_id: id,
              created_at: new Date(),
              updated_at: new Date(),
              remaining_quantity_after: delta
            }
          })
        } else {
          // no quantity change: still keep stock's current cost/price aligned
          const stock = await tx.stocks.findFirst({ where: { product_id: pid } })
          if (stock) {
            await tx.stocks.update({
              where: { id: stock.id },
              data: {
                cost: unitCost,
                price: unitPrice,
                supplier_id,
                updated_at: new Date()
              }
            })
          }
        }
      }

      await tx.grns.update({
        where: { id },
        data: {
          supplier_id,
          invoice_number,
          invoice_date,
          goods_received_at,
          date_of_payment,
          products: JSON.stringify(normalizedItems),
          other: JSON.stringify(other),
          updated_at: new Date()
        }
      })
    }, {
      maxWait: 5000,
      timeout: 20000
    })

    revalidatePath('/grn')
    revalidatePath('/stocks')
    revalidatePath('/products')
    return { success: true, id, product_quantities }
  } catch (error: any) {
    console.error('Error updating GRN:', error)
    if (error.code === 'P2002') {
      const field = error.meta?.target?.[0]
      return { success: false, error: `Error during product creation: A product with this ${field} already exists.` }
    }
    if (error instanceof Error) {
      console.error(error.stack)
    }
    return { success: false, error: error.message || 'Failed to update GRN' }
  }
}

*/
