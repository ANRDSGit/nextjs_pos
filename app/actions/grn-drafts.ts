'use server'

import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { auth } from '@/auth'
import { serializeData } from '@/lib/utils'
import { queryDb } from '@/lib/mariadb'
import {
  createGRNFromPayload,
  type CreateGRNPayload,
  type CreateGRNItemExisting,
  type CreateGRNItemExistingProduct,
  type CreateGRNItemNew,
} from '@/app/actions/grn'

export type GetGRNDraftsParams = {
  page?: number
  limit?: number
  search?: string
}

export type GRNDraftListRow = {
  id: number
  draft_number: string
  supplier_id: number | null
  supplier_name: string | null
  received_date: string | null
  item_count: number
  created_at: string
  updated_at: string | null
  last_saved_at: string | null
}

export type GRNDraftHeader = {
  id: number
  draft_number: string
  supplier_id: number | null
  supplier_name: string | null
  received_date: string | null
  default_discount_percent: number
  default_profit_margin_percent: number
  default_category_id: number | null
  created_at: string
  updated_at: string | null
  last_saved_at: string | null
}

export type GRNDraftItemExisting = CreateGRNItemExisting & {
  product_name?: string
  variant_sku?: string
  size?: string | null
  color?: string | null
  material?: string | null
}

export type GRNDraftItemExistingProduct = CreateGRNItemExistingProduct & {
  product_name?: string
}

export type GRNDraftItemNew = CreateGRNItemNew & {
  category_name?: string | null
}

export type GRNDraftGetResult = {
  header: GRNDraftHeader | null
  items: Array<GRNDraftItemExisting | GRNDraftItemExistingProduct | GRNDraftItemNew>
}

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

function dateToMySql(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

function asString(value: unknown): string {
  if (value == null) return ''
  if (value instanceof Date) return dateToMySql(value)
  return String(value)
}

function asOptionalString(value: unknown): string | null {
  if (value == null) return null
  if (value instanceof Date) return dateToMySql(value)
  const str = String(value)
  return str.length ? str : null
}

async function getCurrentDatabaseName(): Promise<string | null> {
  try {
    const res = (await prisma.$queryRawUnsafe('SELECT DATABASE() AS db;')) as unknown
    if (!Array.isArray(res) || res.length === 0) return null
    const first = res[0]
    if (Array.isArray(first)) return first.length ? String(first[0] ?? '') : null
    const obj = first as any
    const v = obj?.db
    return v == null ? null : String(v)
  } catch {
    return null
  }
}

async function executeProcedure(procedureName: string, sql: string, params: unknown[]): Promise<void> {
  try {
    await prisma.$executeRawUnsafe(sql, ...(params as any[]))
  } catch (error: any) {
    const db = await getCurrentDatabaseName()
    const code = typeof error?.code === 'string' ? error.code : undefined
    const errno = typeof error?.errno === 'number' ? error.errno : undefined
    const message = typeof error?.message === 'string' ? error.message : String(error)

    console.error('Stored procedure execute failed', {
      procedure: procedureName,
      db,
      code,
      errno,
      message,
    })

    const hintParts: string[] = []
    if (db) hintParts.push(`db=${db}`)
    if (code) hintParts.push(`code=${code}`)
    if (errno != null) hintParts.push(`errno=${errno}`)
    const hint = hintParts.length ? ` (${hintParts.join(', ')})` : ''

    throw new Error(`${procedureName} failed${hint}: ${message}`)
  }
}

function extractResultSet(spRes: unknown, index: number): unknown[] {
  if (!Array.isArray(spRes)) return []

  // Some drivers (queryDb/mysql2) return a single result set directly as an array of row objects.
  // In that case, treat the entire array as result set 0.
  if (index === 0 && spRes.length > 0 && !Array.isArray(spRes[0]) && typeof spRes[0] === 'object') {
    return spRes as unknown[]
  }
  const rs = spRes[index]
  if (Array.isArray(rs)) {
    if (rs.length > 0 && Array.isArray(rs[0]) && rs.length === 1) return rs[0] as unknown[]
    return rs as unknown[]
  }
  return []
}

function toMySqlDateTimeParam(value: unknown): string | null {
  if (value == null) return null
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null
    return value.toISOString().slice(0, 19).replace('T', ' ')
  }
  const s = String(value)
  if (!s.trim()) return null
  if (s.includes('T')) {
    const [date, time] = s.split('T')
    if (!date || !time) return null
    const withSeconds = time.length === 5 ? `${time}:00` : time
    return `${date} ${withSeconds}`
  }
  return s
}

function extractFirstRow(spRes: unknown): unknown | null {
  const rows = extractResultSet(spRes, 0)
  return rows.length ? rows[0] : null
}

function normalizeDraftListRow(row: unknown): GRNDraftListRow {
  if (Array.isArray(row)) {
    return {
      id: asNumber(row[0]),
      draft_number: asString(row[1]),
      supplier_id: asOptionalNumber(row[2]),
      supplier_name: asOptionalString(row[3]),
      received_date: asOptionalString(row[4]),
      item_count: asNumber(row[5]),
      created_at: asString(row[6]),
      updated_at: asOptionalString(row[7]),
      last_saved_at: asOptionalString(row[8]),
    }
  }
  const r = row as any
  return {
    id: asNumber(r.id),
    draft_number: asString(r.draft_number),
    supplier_id: asOptionalNumber(r.supplier_id),
    supplier_name: asOptionalString(r.supplier_name),
    received_date: asOptionalString(r.received_date),
    item_count: asNumber(r.item_count),
    created_at: asString(r.created_at),
    updated_at: asOptionalString(r.updated_at),
    last_saved_at: asOptionalString(r.last_saved_at),
  }
}

function normalizeDraftHeaderRow(row: unknown): GRNDraftHeader {
  if (Array.isArray(row)) {
    return {
      id: asNumber(row[0]),
      draft_number: asString(row[1]),
      supplier_id: asOptionalNumber(row[3]),
      supplier_name: asOptionalString(row[4]),
      received_date: asOptionalString(row[5]),
      default_discount_percent: asNumber(row[6]),
      default_profit_margin_percent: asNumber(row[7]),
      default_category_id: asOptionalNumber(row[8]),
      created_at: asString(row[9]),
      updated_at: asOptionalString(row[10]),
      last_saved_at: asOptionalString(row[11]),
    }
  }
  const r = row as any
  return {
    id: asNumber(r.id),
    draft_number: asString(r.draft_number),
    supplier_id: asOptionalNumber(r.supplier_id),
    supplier_name: asOptionalString(r.supplier_name),
    received_date: asOptionalString(r.received_date),
    default_discount_percent: asNumber(r.default_discount_percent),
    default_profit_margin_percent: asNumber(r.default_profit_margin_percent),
    default_category_id: asOptionalNumber(r.default_category_id),
    created_at: asString(r.created_at),
    updated_at: asOptionalString(r.updated_at),
    last_saved_at: asOptionalString(r.last_saved_at),
  }
}

function normalizeDraftItemRow(row: unknown): GRNDraftItemExisting | GRNDraftItemExistingProduct | GRNDraftItemNew | null {
  const r = Array.isArray(row)
    ? {
        item_type: asString(row[2]),
        variant_id: asOptionalNumber(row[3]),
        product_id: asOptionalNumber(row[4]),

        existing_product_name: asOptionalString(row[5]),
        existing_variant_sku: asOptionalString(row[6]),
        existing_size: asOptionalString(row[7]),
        existing_color: asOptionalString(row[8]),
        existing_material: asOptionalString(row[9]),

        supplier_id: asOptionalNumber(row[10]),
        product_name: asOptionalString(row[11]),
        category_id: asOptionalNumber(row[12]),
        category_name: asOptionalString(row[13]),
        product_sku: asOptionalString(row[14]),
        product_barcode: asOptionalString(row[15]),
        variant_sku: asOptionalString(row[16]),
        size: asOptionalString(row[17]),
        color: asOptionalString(row[18]),
        material: asOptionalString(row[19]),
        quantity_received: asNumber(row[20]),
        quantity_rejected: asNumber(row[21]),
        unit_cost: asNumber(row[22]),
        unit_price: asNumber(row[23]),
        remarks: asOptionalString(row[24]),
      }
    : (row as any)

  const itemType = String(r.item_type || '').toUpperCase()

  if (itemType === 'EXISTING') {
    if (!r.variant_id) return null
    return {
      type: 'existing',
      variant_id: asNumber(r.variant_id),
      quantity_received: asNumber(r.quantity_received),
      quantity_rejected: asNumber(r.quantity_rejected ?? 0),
      unit_cost: asNumber(r.unit_cost),
      unit_price: asNumber(r.unit_price),
      remarks: r.remarks ?? null,
      product_name: r.existing_product_name ?? undefined,
      variant_sku: r.existing_variant_sku ?? undefined,
      size: r.existing_size ?? null,
      color: r.existing_color ?? null,
      material: r.existing_material ?? null,
    }
  }

  if (itemType === 'EXISTING_PRODUCT') {
    if (!r.product_id) return null
    return {
      type: 'existing-product',
      product_id: asNumber(r.product_id),
      quantity_received: asNumber(r.quantity_received),
      quantity_rejected: asNumber(r.quantity_rejected ?? 0),
      unit_cost: asNumber(r.unit_cost),
      unit_price: asNumber(r.unit_price),
      remarks: r.remarks ?? null,
      product_name: r.existing_product_name ?? undefined,
    }
  }

  return {
    type: 'new',
    supplier_id: asNumber(r.supplier_id ?? 0),
    product_name: asString(r.product_name),
    category_id: asOptionalNumber(r.category_id),
    product_sku: r.product_sku ?? null,
    product_barcode: r.product_barcode ?? null,
    variant_sku: asString(r.variant_sku),
    size: r.size ?? null,
    color: r.color ?? null,
    material: r.material ?? null,
    quantity_received: asNumber(r.quantity_received),
    quantity_rejected: asNumber(r.quantity_rejected ?? 0),
    unit_cost: asNumber(r.unit_cost),
    unit_price: asNumber(r.unit_price),
    remarks: r.remarks ?? null,
    category_name: r.category_name ?? null,
  }
}

async function requireUserId(): Promise<number | null> {
  const session = await auth()
  if (!session?.user?.id) return null
  const userId = Number(session.user.id)
  return Number.isFinite(userId) ? userId : null
}

export async function getMyGRNDrafts(params: GetGRNDraftsParams = {}) {
  try {
    const userId = await requireUserId()
    if (!userId) return { success: false as const, error: 'Unauthorized' }

    const page = Math.max(1, asNumber(params.page ?? 1))
    const limit = Math.min(100, Math.max(1, asNumber(params.limit ?? 10)))
    const search = (params.search ?? '').trim()

    const offset = (page - 1) * limit

    const listRes = (await prisma.$queryRawUnsafe(
      `SELECT
        d.id AS id,
        d.draft_number AS draft_number,
        d.supplier_id AS supplier_id,
        s.name AS supplier_name,
        d.received_date AS received_date,
        (SELECT COUNT(*) FROM tbl_grn_draft_items i WHERE i.draft_id = d.id) AS item_count,
        d.created_at AS created_at,
        d.updated_at AS updated_at,
        d.last_saved_at AS last_saved_at
      FROM tbl_grn_drafts d
      LEFT JOIN tbl_suppliers s ON s.id = d.supplier_id
      WHERE d.user_id = ?
        AND (
          ? = ''
          OR d.draft_number LIKE CONCAT('%', ?, '%')
          OR s.name LIKE CONCAT('%', ?, '%')
        )
      ORDER BY COALESCE(d.last_saved_at, d.updated_at, d.created_at) DESC
      LIMIT ? OFFSET ?;`,
      userId,
      search,
      search,
      search,
      limit,
      offset
    )) as unknown

    const rows = (Array.isArray(listRes) ? listRes : []).map(normalizeDraftListRow)

    const countRes = (await prisma.$queryRawUnsafe(
      `SELECT
        COUNT(*) AS total
      FROM tbl_grn_drafts d
      LEFT JOIN tbl_suppliers s ON s.id = d.supplier_id
      WHERE d.user_id = ?
        AND (
          ? = ''
          OR d.draft_number LIKE CONCAT('%', ?, '%')
          OR s.name LIKE CONCAT('%', ?, '%')
        );`,
      userId,
      search,
      search,
      search
    )) as any

    const first = Array.isArray(countRes) ? countRes[0] : null
    const total = first ? (Array.isArray(first) ? asNumber(first[0]) : asNumber(first.total)) : 0

    const totalPages = Math.max(1, Math.ceil(total / limit))

    return {
      success: true as const,
      drafts: serializeData(rows),
      pagination: {
        total,
        page,
        limit,
        totalPages,
      },
    }
  } catch (e: any) {
    return { success: false as const, error: e?.message || 'Failed to fetch drafts' }
  }
}

export async function getMyGRNDraft(draftId: number): Promise<{ success: true; draft: GRNDraftGetResult } | { success: false; error: string }> {
  try {
    const userId = await requireUserId()
    if (!userId) return { success: false as const, error: 'Unauthorized' }

    const id = asNumber(draftId)

    const headerRes = (await prisma.$queryRawUnsafe(
      `SELECT
        d.id AS id,
        d.draft_number AS draft_number,
        d.user_id AS user_id,
        d.supplier_id AS supplier_id,
        s.name AS supplier_name,
        d.received_date AS received_date,
        d.default_discount_percent AS default_discount_percent,
        d.default_profit_margin_percent AS default_profit_margin_percent,
        d.default_category_id AS default_category_id,
        d.created_at AS created_at,
        d.updated_at AS updated_at,
        d.last_saved_at AS last_saved_at
      FROM tbl_grn_drafts d
      LEFT JOIN tbl_suppliers s ON s.id = d.supplier_id
      WHERE d.id = ? AND d.user_id = ?
      LIMIT 1;`,
      id,
      userId
    )) as unknown

    const headerRow = Array.isArray(headerRes) ? headerRes[0] : null
    const header = headerRow ? normalizeDraftHeaderRow(headerRow) : null

    const itemsRes = (await prisma.$queryRawUnsafe(
      `SELECT
        i.id AS id,
        i.draft_id AS draft_id,
        i.item_type AS item_type,
        i.variant_id AS variant_id,
        i.product_id AS product_id,

        p.name AS existing_product_name,
        v.sku AS existing_variant_sku,
        v.size AS existing_size,
        v.color AS existing_color,
        v.material AS existing_material,

        i.supplier_id AS supplier_id,
        i.product_name AS product_name,
        i.category_id AS category_id,
        c.name AS category_name,
        i.product_sku AS product_sku,
        i.product_barcode AS product_barcode,
        i.variant_sku AS variant_sku,
        i.size AS size,
        i.color AS color,
        i.material AS material,
        i.quantity_received AS quantity_received,
        i.quantity_rejected AS quantity_rejected,
        i.unit_cost AS unit_cost,
        i.unit_price AS unit_price,
        i.remarks AS remarks,
        i.sort_order AS sort_order,
        i.created_at AS created_at
      FROM tbl_grn_draft_items i
      LEFT JOIN tbl_product_variations v ON v.id = i.variant_id
      LEFT JOIN tbl_products p ON p.id = COALESCE(v.product_id, i.product_id)
      LEFT JOIN tbl_product_categories c ON c.id = i.category_id
      WHERE i.draft_id = ?
      ORDER BY i.sort_order ASC, i.id ASC;`,
      id
    )) as unknown

    const itemsRows = Array.isArray(itemsRes) ? itemsRes : []
    const items = itemsRows
      .map(normalizeDraftItemRow)
      .filter(Boolean) as Array<GRNDraftItemExisting | GRNDraftItemExistingProduct | GRNDraftItemNew>

    if (!header) return { success: false as const, error: 'Draft not found' }

    return {
      success: true as const,
      draft: serializeData({ header, items }),
    }
  } catch (e: any) {
    return { success: false as const, error: e?.message || 'Failed to load draft' }
  }
}

export async function saveMyGRNDraft(payload: {
  id?: number
  supplier_id?: number | null
  received_date?: string | null
  default_discount_percent?: number
  default_profit_margin_percent?: number
  default_category_id?: number | null
  items: Array<CreateGRNItemExisting | CreateGRNItemExistingProduct | CreateGRNItemNew>
}) {
  try {
    const userId = await requireUserId()
    if (!userId) return { success: false as const, error: 'Unauthorized' }

    const draftId = payload.id ? asNumber(payload.id) : null
    const supplierId = payload.supplier_id == null ? null : asNumber(payload.supplier_id)
    const receivedDate = payload.received_date ?? null
    const defaultDiscount = Number(payload.default_discount_percent ?? 0)
    const defaultMargin = Number(payload.default_profit_margin_percent ?? 0)
    const defaultCategoryId = payload.default_category_id == null ? null : asNumber(payload.default_category_id)

    const before = draftId
      ? null
      : ((await prisma.$queryRawUnsafe('SELECT IFNULL(MAX(id), 0) AS max_id FROM tbl_grn_drafts WHERE user_id = ?;', userId)) as any)
    const beforeMax =
      draftId || !before
        ? null
        : Array.isArray(before?.[0])
          ? asNumber(before[0][0])
          : asNumber(before?.[0]?.max_id ?? 0)

    await executeProcedure('sp_grn_draft_upsert', 'CALL sp_grn_draft_upsert(?, ?, ?, ?, ?, ?, ?);', [
      draftId,
      userId,
      supplierId,
      receivedDate,
      defaultDiscount,
      defaultMargin,
      defaultCategoryId,
    ])

    const pickRes = (await prisma.$queryRawUnsafe(
      draftId
        ? 'SELECT id, draft_number FROM tbl_grn_drafts WHERE id = ? AND user_id = ? LIMIT 1;'
        : 'SELECT id, draft_number FROM tbl_grn_drafts WHERE user_id = ? AND id > ? ORDER BY id DESC LIMIT 1;',
      ...(draftId ? [draftId, userId] : [userId, beforeMax ?? 0])
    )) as any

    const row = pickRes?.[0]
    if (!row) throw new Error('Failed to save draft header')

    const savedDraftId = Array.isArray(row) ? asNumber(row[0]) : asNumber(row.id)
    const savedDraftNumber = Array.isArray(row) ? asString(row[1]) : asString(row.draft_number)

    await executeProcedure('sp_grn_draft_clear_items', 'CALL sp_grn_draft_clear_items(?, ?);', [savedDraftId, userId])

    const items = payload.items ?? []
    for (let i = 0; i < items.length; i++) {
      const item = items[i]
      const sortOrder = i

      if (item.type === 'existing') {
        await executeProcedure('sp_grn_draft_add_item_existing', 'CALL sp_grn_draft_add_item_existing(?, ?, ?, ?, ?, ?, ?, ?, ?);', [
          savedDraftId,
          userId,
          asNumber(item.variant_id),
          asNumber(item.quantity_received),
          asNumber(item.quantity_rejected ?? 0),
          asNumber(item.unit_cost),
          asNumber(item.unit_price),
          item.remarks ?? null,
          sortOrder,
        ])
      } else if (item.type === 'existing-product') {
        await executeProcedure(
          'sp_grn_draft_add_item_existing_product',
          'CALL sp_grn_draft_add_item_existing_product(?, ?, ?, ?, ?, ?, ?, ?, ?);',
          [
            savedDraftId,
            userId,
            asNumber(item.product_id),
            asNumber(item.quantity_received),
            asNumber(item.quantity_rejected ?? 0),
            asNumber(item.unit_cost),
            asNumber(item.unit_price),
            item.remarks ?? null,
            sortOrder,
          ]
        )
      } else {
        await executeProcedure('sp_grn_draft_add_item_new', 'CALL sp_grn_draft_add_item_new(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);', [
          savedDraftId,
          userId,
          asNumber(item.supplier_id),
          asString(item.product_name),
          item.category_id ?? null,
          (item.product_sku ?? '').trim() || null,
          (item.product_barcode ?? '').trim() || null,
          asString(item.variant_sku),
          (item.size ?? '').trim() || null,
          (item.color ?? '').trim() || null,
          (item.material ?? '').trim() || null,
          asNumber(item.quantity_received),
          asNumber(item.quantity_rejected ?? 0),
          asNumber(item.unit_cost),
          asNumber(item.unit_price),
          item.remarks ?? null,
          sortOrder,
        ])
      }
    }

    revalidatePath('/grn/drafts')
    return { success: true as const, draft_id: savedDraftId, draft_number: savedDraftNumber }
  } catch (e: any) {
    return { success: false as const, error: e?.message || 'Failed to save draft' }
  }
}

export async function deleteMyGRNDraft(draftId: number) {
  try {
    const userId = await requireUserId()
    if (!userId) return { success: false as const, error: 'Unauthorized' }

    const id = asNumber(draftId)
    await executeProcedure('sp_grn_draft_delete', 'CALL sp_grn_draft_delete(?, ?);', [id, userId])

    revalidatePath('/grn/drafts')
    return { success: true as const }
  } catch (e: any) {
    return { success: false as const, error: e?.message || 'Failed to delete draft' }
  }
}

export async function finalizeMyGRNDraft(
  draftId: number,
  opts?: {
    sourceSupplierInvoiceId?: number | null
  }
) {
  try {
    const userId = await requireUserId()
    if (!userId) return { success: false as const, error: 'Unauthorized' }

    const id = asNumber(draftId)

    const sourceSupplierInvoiceId =
      opts?.sourceSupplierInvoiceId != null ? asNumber(opts.sourceSupplierInvoiceId) : null

    // If this GRN originates from a supplier invoice, enforce at the application boundary
    // before creating the GRN (DB unique constraints are the final guard).
    if (sourceSupplierInvoiceId && sourceSupplierInvoiceId > 0) {
      const existing = await queryDb<any>(
        'SELECT 1 AS ok FROM tbl_supplier_invoice_grns WHERE supplier_invoice_id = ? LIMIT 1;',
        [sourceSupplierInvoiceId]
      )
      const existingRow = extractFirstRow(existing)
      if (existingRow) {
        throw new Error('Supplier invoice already has a GRN')
      }
    }

    const draftRes = await getMyGRNDraft(id)
    if (!draftRes.success) throw new Error(draftRes.error || 'Failed to load draft')

    const header = draftRes.draft?.header
    const items = (draftRes.draft?.items ?? []) as Array<CreateGRNItemExisting | CreateGRNItemExistingProduct | CreateGRNItemNew>

    const supplierId = header?.supplier_id != null ? asNumber(header.supplier_id) : null
    if (!supplierId || supplierId < 1) throw new Error('Select a supplier before finalizing the draft')

    const payload: CreateGRNPayload = {
      supplier_id: supplierId,
      received_date: header?.received_date ?? undefined,
      received_by_user_id: userId,
      purchase_order_id: null,
      items,
    }

    const created = await createGRNFromPayload(payload)
    if (!(created as any)?.success) throw new Error((created as any)?.error || 'Failed to create GRN from draft')

    const grn_id = asNumber((created as any).grn_id)
    const grn_number = asString((created as any).grn_number)

    // Delete draft after successful creation (matches stored-proc behavior)
    await executeProcedure('sp_grn_draft_delete', 'CALL sp_grn_draft_delete(?, ?);', [id, userId])

    // Link Supplier Invoice -> GRN (DB enforces one-GRN-per-invoice).
    if (sourceSupplierInvoiceId && sourceSupplierInvoiceId > 0) {
      await queryDb<any>(
        'INSERT INTO tbl_supplier_invoice_grns (supplier_invoice_id, grn_id, created_at) VALUES (?, ?, NOW());',
        [sourceSupplierInvoiceId, grn_id]
      )
      revalidatePath(`/supplier-invoices/${sourceSupplierInvoiceId}`)
    }

    // If the GRN has rejected quantities, create a Supplier Return invoice for those items.
    // This represents a "return at receiving" (rejected items never entered stock), so we create the
    // supplier return and mark it as POSTED without calling sp_sr_post (which would consume stock).
    const rejectedItems = (await prisma.$queryRawUnsafe(
      `SELECT
         gi.product_id AS product_id,
         gi.variant_id AS variation_id,
         gi.quantity_rejected AS quantity,
         gi.unit_cost AS unit_cost,
         gi.remarks AS remarks
       FROM tbl_grn_items gi
       WHERE gi.grn_id = ? AND gi.quantity_rejected > 0
       ORDER BY gi.id ASC;`,
      grn_id
    )) as any

    if (Array.isArray(rejectedItems) && rejectedItems.length > 0) {
      const grnRowRes = (await prisma.$queryRawUnsafe(
        'SELECT supplier_id, received_date, grn_number FROM tbl_grns WHERE id = ? LIMIT 1;',
        grn_id
      )) as any
      const grnRow = Array.isArray(grnRowRes) ? grnRowRes[0] : null
      const supplierId = grnRow ? asNumber(Array.isArray(grnRow) ? grnRow[0] : grnRow.supplier_id) : 0
      const receivedDate = grnRow ? (Array.isArray(grnRow) ? grnRow[1] : grnRow.received_date) : null
      const grnNumberForNote = grnRow ? asString(Array.isArray(grnRow) ? grnRow[2] : grnRow.grn_number) : grn_number

      if (!supplierId) throw new Error('Failed to create supplier return: GRN supplier not found')

      // Use queryDb for supplier-return procedures (Prisma raw CALL can error with "row.map is not a function" on some setups).
      const srCreateRes = await queryDb<any>('CALL sp_sr_create(?, ?, ?, ?);', [
        supplierId,
        toMySqlDateTimeParam(receivedDate),
        `Auto-created from GRN ${grnNumberForNote} (rejected items)`,
        userId,
      ])
      const srRow = extractFirstRow(srCreateRes)
      if (!srRow) throw new Error('Failed to create supplier return')

      const supplier_return_id = asNumber(Array.isArray(srRow) ? srRow[0] : (srRow as any).supplier_return_id)

      for (const it of rejectedItems) {
        const productId = asNumber(Array.isArray(it) ? it[0] : it.product_id)
        const variationId = asOptionalNumber(Array.isArray(it) ? it[1] : it.variation_id)
        const qty = asNumber(Array.isArray(it) ? it[2] : it.quantity)
        const unitCost = Number(Array.isArray(it) ? it[3] : it.unit_cost) || 0
        const remarks = asString(Array.isArray(it) ? it[4] : it.remarks)

        if (!Number.isFinite(qty) || qty <= 0) continue

        let reason = `Rejected on GRN ${grnNumberForNote}`
        if (remarks.trim()) reason = `${reason}: ${remarks.trim()}`
        if (reason.length > 191) reason = reason.slice(0, 191)

        await queryDb<any>('CALL sp_sr_add_item(?, ?, ?, ?, ?, ?);', [
          supplier_return_id,
          productId,
          variationId,
          qty,
          unitCost,
          reason,
        ])
      }

      // Mark as posted (invoice is finalized) without stock consumption.
      await queryDb<any>(
        `UPDATE tbl_supplier_returns
         SET status = 'POSTED', posted_by_user_id = ?, posted_at = NOW(), updated_at = NOW()
         WHERE id = ?;`,
        [userId, supplier_return_id]
      )

      revalidatePath('/supplier-returns')
    }

    revalidatePath('/grn')
    revalidatePath('/grn/drafts')
    return { success: true as const, grn_id, grn_number }
  } catch (e: any) {
    return { success: false as const, error: e?.message || 'Failed to create GRN' }
  }
}
