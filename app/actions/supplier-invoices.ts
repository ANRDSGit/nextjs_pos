'use server'

import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { serializeData } from '@/lib/utils'
import { queryDb } from '@/lib/mariadb'
import { auth } from '@/auth'
import { getBusinessSettings } from '@/app/actions/settings'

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

function isProcedureMissingError(e: unknown): boolean {
  const msg = (e instanceof Error ? e.message : String(e)).toLowerCase()
  return msg.includes('procedure') && msg.includes('does not exist')
}

function isUnknownColumnError(e: unknown): boolean {
  const msg = (e instanceof Error ? e.message : String(e)).toLowerCase()
  return msg.includes('unknown column')
}

async function ensureSupplierInvoiceVatOverrideColumn(): Promise<void> {
  try {
    const rows = (await prisma.$queryRawUnsafe(
      `
        SELECT COUNT(*) AS cnt
        FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'tbl_supplier_invoices'
          AND COLUMN_NAME = 'vat_reclaimable_override';
      `
    )) as any[]

    const first = rows?.[0] as any
    const cnt = first ? (Array.isArray(first) ? asNumber(first[0]) : asNumber(first.cnt)) : 0
    if (cnt > 0) return

    await prisma.$executeRawUnsafe(
      `ALTER TABLE tbl_supplier_invoices ADD COLUMN vat_reclaimable_override TINYINT(1) NULL DEFAULT NULL;`
    )
  } catch {
    // If we can't create the column (permissions, etc.), just proceed without it.
  }
}

async function getSupplierInvoiceVatOverride(invoiceId: number): Promise<boolean | null> {
  try {
    const rows = (await prisma.$queryRawUnsafe(
      `SELECT vat_reclaimable_override FROM tbl_supplier_invoices WHERE id = ? LIMIT 1;`,
      asNumber(invoiceId)
    )) as any[]

    const first = rows?.[0] as any
    const raw = first ? (Array.isArray(first) ? first[0] : first.vat_reclaimable_override) : null
    if (raw == null) return null
    return Boolean(Number(raw))
  } catch (e: unknown) {
    if (isUnknownColumnError(e)) return null
    return null
  }
}

export async function setSupplierInvoiceVatReclaimableOverride(invoiceId: number, override: boolean | null) {
  const id = asNumber(invoiceId)

  // Respect the rule that posted/void invoices are locked.
  const rows = (await prisma.$queryRawUnsafe(
    `SELECT status FROM tbl_supplier_invoices WHERE id = ? LIMIT 1;`,
    id
  )) as any[]

  const first = rows?.[0] as any
  const status = first ? (Array.isArray(first) ? asString(first[0]) : asString(first.status)) : null
  if (!status) throw new Error('Supplier invoice not found')
  if (status !== 'DRAFT') throw new Error('Can only edit VAT treatment on DRAFT supplier invoices')

  await ensureSupplierInvoiceVatOverrideColumn()
  try {
    await prisma.$executeRawUnsafe(
      `UPDATE tbl_supplier_invoices SET vat_reclaimable_override = ? WHERE id = ?;`,
      override == null ? null : override ? 1 : 0,
      id
    )
  } catch {
    throw new Error('VAT override column not available')
  }

  revalidatePath('/supplier-invoices')
  revalidatePath(`/supplier-invoices/${id}`)
  return { success: true as const }
}

async function callProcedureOrNull<T = StoredProcedureResult>(sql: string, params: unknown[]): Promise<T | null> {
  try {
    const res = (await queryDb<T>(sql, params)) as T
    return res
  } catch (e: unknown) {
    if (isProcedureMissingError(e)) return null
    throw e
  }
}

async function callProcedureRequired<T = StoredProcedureResult>(sql: string, params: unknown[]): Promise<T> {
  const res = await queryDb<T>(sql, params)
  return res
}

function extractResultSet(spRes: unknown, index: number): unknown[] {
  if (!Array.isArray(spRes)) return []

  // Some drivers return a single result set directly as an array of row objects.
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

function extractFirstRow(spRes: unknown): unknown | null {
  const rows = extractResultSet(spRes, 0)
  return rows.length ? rows[0] : null
}

export type SupplierInvoiceStatus = 'DRAFT' | 'POSTED' | 'VOID'

export type SupplierInvoiceListRow = {
  id: number
  invoice_number: string
  invoice_date: string
  status: SupplierInvoiceStatus
  supplier_id: number
  supplier_name: string
  currency_code: string
  exchange_rate_to_base: number
  total_gross: number
  created_at: string
}

export type SupplierInvoiceHeader = {
  id: number
  supplier_id: number
  supplier_name: string
  invoice_number: string
  invoice_date: string
  due_date: string | null
  status: SupplierInvoiceStatus
  currency_code: string
  exchange_rate_to_base: number
  subtotal_net: number
  charges_net: number
  tax_amount: number
  total_gross: number
  paid_amount?: number
  credit_applied?: number
  balance_due?: number
  payment_status?: SupplierInvoicePaymentStatus
  notes: string | null
  posted_at: string | null
  created_at: string
  updated_at: string
  has_grn?: boolean

  // When null => use global business default
  vat_reclaimable_override?: boolean | null
}

export type SupplierInvoicePaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID' | 'OVERPAID'

export type SupplierPaymentMethod = 'CASH' | 'BANK' | 'CHEQUE' | 'CARD' | 'OTHER'

export type SupplierPaymentRow = {
  id: number
  supplier_id: number
  supplier_invoice_id: number | null
  payment_date: string
  amount: number
  method: SupplierPaymentMethod
  reference: string | null
  notes: string | null
  created_by_user_id: number | null
  created_at: string
}

export type SupplierCreditSourceType = 'supplier_return' | 'manual' | 'prepayment'

export type SupplierCreditRow = {
  id: number
  supplier_id: number
  source_type: SupplierCreditSourceType
  source_id: number | null
  credit_date: string
  amount: number
  amount_remaining: number
  notes: string | null
  created_by_user_id: number | null
  created_at: string
}

export type SupplierCreditApplicationRow = {
  id: number
  supplier_credit_id: number
  supplier_invoice_id: number
  amount_applied: number
  applied_at: string
}

async function getSupplierInvoiceHasGRN(supplierInvoiceId: number): Promise<boolean> {
  try {
    const rows = (await prisma.$queryRawUnsafe(
      `
        SELECT EXISTS(
          SELECT 1
          FROM tbl_supplier_invoice_grns sig
          WHERE sig.supplier_invoice_id = ?
        ) AS has_grn;
      `,
      supplierInvoiceId
    )) as any[]

    const first = rows?.[0] as any
    return Boolean(first?.has_grn)
  } catch {
    return false
  }
}

export type SupplierInvoiceItem = {
  id: number
  supplier_invoice_id: number
  product_id: number | null
  product_name: string | null
  variation_id: number | null
  variation_sku: string | null
  description: string | null
  quantity: number
  unit_price_net: number
  vat_rate: number
  vat_amount: number
  line_total_net: number
  line_total_gross: number
}

export type SupplierInvoiceCharge = {
  id: number
  supplier_invoice_id: number
  name: string
  amount_net: number
  vat_rate: number
  vat_amount: number
  allocation_method: 'BY_VALUE' | 'BY_QTY'
}

export type SupplierInvoiceGetResult = {
  header: SupplierInvoiceHeader | null
  items: SupplierInvoiceItem[]
  charges: SupplierInvoiceCharge[]
  linked_purchase_orders: Array<{ purchase_order_id: number; po_number: string; po_status: string; order_date: string }>
}

function normalizeInvoiceListRow(row: unknown): SupplierInvoiceListRow {
  if (Array.isArray(row)) {
    return {
      id: asNumber(row[0]),
      invoice_number: asString(row[1]),
      invoice_date: asString(row[2]),
      status: asString(row[3]) as SupplierInvoiceStatus,
      supplier_id: asNumber(row[4]),
      supplier_name: asString(row[5]),
      currency_code: asString(row[6]),
      exchange_rate_to_base: asNumber(row[7]),
      total_gross: asNumber(row[8]),
      created_at: asString(row[9]),
    }
  }

  const r = row as any
  return {
    id: asNumber(r.id),
    invoice_number: asString(r.invoice_number),
    invoice_date: asString(r.invoice_date),
    status: asString(r.status) as SupplierInvoiceStatus,
    supplier_id: asNumber(r.supplier_id),
    supplier_name: asString(r.supplier_name),
    currency_code: asString(r.currency_code),
    exchange_rate_to_base: asNumber(r.exchange_rate_to_base),
    total_gross: asNumber(r.total_gross),
    created_at: asString(r.created_at),
  }
}

function normalizeInvoiceHeaderRow(row: unknown): SupplierInvoiceHeader {
  if (Array.isArray(row)) {
    const r = row as any[]

    // New header shape (with payment fields):
    // 0..12 base, 13 paid_amount, 14 credit_applied, 15 balance_due, 16 payment_status,
    // 17 notes, 20 posted_at, 21 created_at, 22 updated_at
    const hasPaymentColumns = r.length >= 23
    if (hasPaymentColumns) {
      return {
        id: asNumber(r[0]),
        supplier_id: asNumber(r[1]),
        supplier_name: asString(r[2]),
        invoice_number: asString(r[3]),
        invoice_date: asString(r[4]),
        due_date: asOptionalString(r[5]),
        status: asString(r[6]) as SupplierInvoiceStatus,
        currency_code: asString(r[7]),
        exchange_rate_to_base: asNumber(r[8]),
        subtotal_net: asNumber(r[9]),
        charges_net: asNumber(r[10]),
        tax_amount: asNumber(r[11]),
        total_gross: asNumber(r[12]),
        paid_amount: asNumber(r[13]),
        credit_applied: asNumber(r[14]),
        balance_due: asNumber(r[15]),
        payment_status: asString(r[16]) as SupplierInvoicePaymentStatus,
        notes: asOptionalString(r[17]),
        posted_at: asOptionalString(r[20]),
        created_at: asString(r[21]),
        updated_at: asString(r[22]),
      }
    }

    return {
      id: asNumber(r[0]),
      supplier_id: asNumber(r[1]),
      supplier_name: asString(r[2]),
      invoice_number: asString(r[3]),
      invoice_date: asString(r[4]),
      due_date: asOptionalString(r[5]),
      status: asString(r[6]) as SupplierInvoiceStatus,
      currency_code: asString(r[7]),
      exchange_rate_to_base: asNumber(r[8]),
      subtotal_net: asNumber(r[9]),
      charges_net: asNumber(r[10]),
      tax_amount: asNumber(r[11]),
      total_gross: asNumber(r[12]),
      paid_amount: 0,
      credit_applied: 0,
      balance_due: asNumber(r[12]),
      payment_status: 'UNPAID',
      notes: asOptionalString(r[13]),
      posted_at: asOptionalString(r[16]),
      created_at: asString(r[17]),
      updated_at: asString(r[18]),
    }
  }

  const r = row as any
  return {
    id: asNumber(r.id),
    supplier_id: asNumber(r.supplier_id),
    supplier_name: asString(r.supplier_name),
    invoice_number: asString(r.invoice_number),
    invoice_date: asString(r.invoice_date),
    due_date: asOptionalString(r.due_date),
    status: asString(r.status) as SupplierInvoiceStatus,
    currency_code: asString(r.currency_code),
    exchange_rate_to_base: asNumber(r.exchange_rate_to_base),
    subtotal_net: asNumber(r.subtotal_net),
    charges_net: asNumber(r.charges_net),
    tax_amount: asNumber(r.tax_amount),
    total_gross: asNumber(r.total_gross),
    paid_amount: asOptionalNumber(r.paid_amount) ?? 0,
    credit_applied: asOptionalNumber(r.credit_applied) ?? 0,
    balance_due: asOptionalNumber(r.balance_due) ?? asNumber(r.total_gross),
    payment_status: (asOptionalString(r.payment_status) as SupplierInvoicePaymentStatus | null) ?? 'UNPAID',
    notes: asOptionalString(r.notes),
    posted_at: asOptionalString(r.posted_at),
    created_at: asString(r.created_at),
    updated_at: asString(r.updated_at),
  }
}

function normalizeSupplierPaymentRow(row: any): SupplierPaymentRow {
  return {
    id: asNumber(row.id),
    supplier_id: asNumber(row.supplier_id),
    supplier_invoice_id: asOptionalNumber(row.supplier_invoice_id),
    payment_date: asString(row.payment_date),
    amount: asNumber(row.amount),
    method: (asString(row.method) as SupplierPaymentMethod) || 'OTHER',
    reference: asOptionalString(row.reference),
    notes: asOptionalString(row.notes),
    created_by_user_id: asOptionalNumber(row.created_by_user_id),
    created_at: asString(row.created_at),
  }
}

function normalizeSupplierCreditRow(row: any): SupplierCreditRow {
  return {
    id: asNumber(row.id),
    supplier_id: asNumber(row.supplier_id),
    source_type: asString(row.source_type) as SupplierCreditSourceType,
    source_id: asOptionalNumber(row.source_id),
    credit_date: asString(row.credit_date),
    amount: asNumber(row.amount),
    amount_remaining: asNumber(row.amount_remaining),
    notes: asOptionalString(row.notes),
    created_by_user_id: asOptionalNumber(row.created_by_user_id),
    created_at: asString(row.created_at),
  }
}

function normalizeSupplierCreditApplicationRow(row: any): SupplierCreditApplicationRow {
  return {
    id: asNumber(row.id),
    supplier_credit_id: asNumber(row.supplier_credit_id),
    supplier_invoice_id: asNumber(row.supplier_invoice_id),
    amount_applied: asNumber(row.amount_applied),
    applied_at: asString(row.applied_at),
  }
}

function normalizeInvoiceItemRow(row: unknown): SupplierInvoiceItem {
  if (Array.isArray(row)) {
    return {
      id: asNumber(row[0]),
      supplier_invoice_id: asNumber(row[1]),
      product_id: asOptionalNumber(row[2]),
      product_name: asOptionalString(row[3]),
      variation_id: asOptionalNumber(row[4]),
      variation_sku: asOptionalString(row[5]),
      description: asOptionalString(row[6]),
      quantity: asNumber(row[7]),
      unit_price_net: asNumber(row[8]),
      vat_rate: asNumber(row[9]),
      vat_amount: asNumber(row[10]),
      line_total_net: asNumber(row[11]),
      line_total_gross: asNumber(row[12]),
    }
  }

  const r = row as any
  return {
    id: asNumber(r.id),
    supplier_invoice_id: asNumber(r.supplier_invoice_id),
    product_id: asOptionalNumber(r.product_id),
    product_name: asOptionalString(r.product_name),
    variation_id: asOptionalNumber(r.variation_id),
    variation_sku: asOptionalString(r.variation_sku),
    description: asOptionalString(r.description),
    quantity: asNumber(r.quantity),
    unit_price_net: asNumber(r.unit_price_net),
    vat_rate: asNumber(r.vat_rate),
    vat_amount: asNumber(r.vat_amount),
    line_total_net: asNumber(r.line_total_net),
    line_total_gross: asNumber(r.line_total_gross),
  }
}

function normalizeInvoiceChargeRow(row: unknown): SupplierInvoiceCharge {
  if (Array.isArray(row)) {
    return {
      id: asNumber(row[0]),
      supplier_invoice_id: asNumber(row[1]),
      name: asString(row[2]),
      amount_net: asNumber(row[3]),
      vat_rate: asNumber(row[4]),
      vat_amount: asNumber(row[5]),
      allocation_method: (asString(row[6]) as any) || 'BY_VALUE',
    }
  }

  const r = row as any
  return {
    id: asNumber(r.id),
    supplier_invoice_id: asNumber(r.supplier_invoice_id),
    name: asString(r.name),
    amount_net: asNumber(r.amount_net),
    vat_rate: asNumber(r.vat_rate),
    vat_amount: asNumber(r.vat_amount),
    allocation_method: (asString(r.allocation_method) as any) || 'BY_VALUE',
  }
}

export async function getSupplierInvoices(params: { page?: number; limit?: number; search?: string } = {}) {
  try {
    const page = asNumber(params.page ?? 1)
    const limit = asNumber(params.limit ?? 10)
    const search = (params.search ?? '').trim()

    const spRes = await callProcedureOrNull<any>('CALL sp_si_list(?, ?, ?);', [page, limit, search.length ? search : null])

    if (spRes) {
      const rows = extractResultSet(spRes, 0).map(normalizeInvoiceListRow)
      const metaRow = extractResultSet(spRes, 1)[0]

      let total = rows.length
      let totalPages = 1
      if (metaRow) {
        if (Array.isArray(metaRow)) {
          total = asNumber(metaRow[0])
          if (metaRow.length >= 4 && metaRow[3] != null) {
            totalPages = asNumber(metaRow[3])
          } else {
            totalPages = Math.max(1, Math.ceil(total / limit))
          }
        } else {
          total = asNumber((metaRow as any).total)
          const maybeTotalPages =
            (metaRow as any).total_pages ??
            (metaRow as any).totalPages ??
            (metaRow as any).total_page ??
            null
          totalPages = maybeTotalPages == null ? Math.max(1, Math.ceil(total / limit)) : asNumber(maybeTotalPages)
        }
      }

      return {
        success: true as const,
        invoices: serializeData(rows),
        pagination: { total, page, limit, totalPages },
      }
    }

    // Fallback (SELECT)
    const offset = (page - 1) * limit
    const q = search.length ? `%${search}%` : null

    const listRows = (await prisma.$queryRawUnsafe(
      `
      SELECT
        si.id AS id,
        si.invoice_number AS invoice_number,
        si.invoice_date AS invoice_date,
        si.status AS status,
        si.supplier_id AS supplier_id,
        s.name AS supplier_name,
        si.currency_code AS currency_code,
        si.exchange_rate_to_base AS exchange_rate_to_base,
        si.total_gross AS total_gross,
        si.created_at AS created_at
      FROM tbl_supplier_invoices si
      INNER JOIN tbl_suppliers s ON s.id = si.supplier_id
      WHERE
        ? IS NULL
        OR si.invoice_number LIKE ?
        OR s.name LIKE ?
      ORDER BY si.created_at DESC
      LIMIT ? OFFSET ?;
      `,
      q,
      q,
      q,
      limit,
      offset
    )) as any[]

    const countRows = (await prisma.$queryRawUnsafe(
      `
      SELECT COUNT(*) AS total
      FROM tbl_supplier_invoices si
      INNER JOIN tbl_suppliers s ON s.id = si.supplier_id
      WHERE
        ? IS NULL
        OR si.invoice_number LIKE ?
        OR s.name LIKE ?;
      `,
      q,
      q,
      q
    )) as any[]

    const rows = listRows.map(normalizeInvoiceListRow)
    const totalRow = countRows?.[0]
    const total = Array.isArray(totalRow) ? asNumber(totalRow[0]) : asNumber((totalRow as any)?.total)
    const totalPages = Math.max(1, Math.ceil(total / limit))

    return {
      success: true as const,
      invoices: serializeData(rows),
      pagination: { total, page, limit, totalPages },
    }
  } catch (e: any) {
    return { success: false as const, error: e?.message || 'Failed to fetch supplier invoices' }
  }
}

export async function getSupplierInvoice(id: number): Promise<SupplierInvoiceGetResult | null> {
  try {
    const invoiceId = asNumber(id)

    const hasGRN = await getSupplierInvoiceHasGRN(invoiceId)

    const spRes = await callProcedureOrNull<any>('CALL sp_si_get(?);', [invoiceId])
    if (spRes) {
      const headerRow = extractResultSet(spRes, 0)[0]
      const itemsRows = extractResultSet(spRes, 1)
      const chargesRows = extractResultSet(spRes, 2)
      const linksRows = extractResultSet(spRes, 3)

      const vatOverride = await getSupplierInvoiceVatOverride(invoiceId)

      return serializeData({
        header: headerRow
          ? { ...normalizeInvoiceHeaderRow(headerRow), has_grn: hasGRN, vat_reclaimable_override: vatOverride }
          : null,
        items: itemsRows.map(normalizeInvoiceItemRow),
        charges: chargesRows.map(normalizeInvoiceChargeRow),
        linked_purchase_orders: linksRows.map((r: any) => ({
          purchase_order_id: Array.isArray(r) ? asNumber(r[0]) : asNumber(r.purchase_order_id),
          po_number: Array.isArray(r) ? asString(r[1]) : asString(r.po_number),
          po_status: Array.isArray(r) ? asString(r[2]) : asString(r.po_status),
          order_date: Array.isArray(r) ? asString(r[3]) : asString(r.order_date),
        })),
      })
    }

    // Fallback (SELECT)
    const headerRows = (await prisma.$queryRawUnsafe(
      `
      SELECT
        si.id AS id,
        si.supplier_id AS supplier_id,
        s.name AS supplier_name,
        si.invoice_number AS invoice_number,
        si.invoice_date AS invoice_date,
        si.due_date AS due_date,
        si.status AS status,
        si.currency_code AS currency_code,
        si.exchange_rate_to_base AS exchange_rate_to_base,
        si.subtotal_net AS subtotal_net,
        si.charges_net AS charges_net,
        si.tax_amount AS tax_amount,
        si.total_gross AS total_gross,
        si.notes AS notes,
        si.posted_at AS posted_at,
        si.created_at AS created_at,
        si.updated_at AS updated_at
      FROM tbl_supplier_invoices si
      INNER JOIN tbl_suppliers s ON s.id = si.supplier_id
      WHERE si.id = ?
      LIMIT 1;
      `,
      invoiceId
    )) as any[]

    const itemsRows = (await prisma.$queryRawUnsafe(
      `
      SELECT
        i.id AS id,
        i.supplier_invoice_id AS supplier_invoice_id,
        i.product_id AS product_id,
        p.name AS product_name,
        i.variation_id AS variation_id,
        v.sku AS variation_sku,
        i.description AS description,
        i.quantity AS quantity,
        i.unit_price_net AS unit_price_net,
        i.vat_rate AS vat_rate,
        i.vat_amount AS vat_amount,
        i.line_total_net AS line_total_net,
        i.line_total_gross AS line_total_gross
      FROM tbl_supplier_invoice_items i
      LEFT JOIN tbl_products p ON p.id = i.product_id
      LEFT JOIN tbl_product_variations v ON v.id = i.variation_id
      WHERE i.supplier_invoice_id = ?
      ORDER BY i.id ASC;
      `,
      invoiceId
    )) as any[]

    const chargesRows = (await prisma.$queryRawUnsafe(
      `
      SELECT
        c.id AS id,
        c.supplier_invoice_id AS supplier_invoice_id,
        c.name AS name,
        c.amount_net AS amount_net,
        c.vat_rate AS vat_rate,
        c.vat_amount AS vat_amount,
        c.allocation_method AS allocation_method
      FROM tbl_supplier_invoice_charges c
      WHERE c.supplier_invoice_id = ?
      ORDER BY c.id ASC;
      `,
      invoiceId
    )) as any[]

    const linksRows = (await prisma.$queryRawUnsafe(
      `
      SELECT
        l.purchase_order_id AS purchase_order_id,
        po.po_number AS po_number,
        po.status AS po_status,
        po.order_date AS order_date
      FROM tbl_supplier_invoice_purchase_orders l
      INNER JOIN tbl_purchase_orders po ON po.id = l.purchase_order_id
      WHERE l.supplier_invoice_id = ?
      ORDER BY l.purchase_order_id ASC;
      `,
      invoiceId
    )) as any[]

    const headerRow = headerRows?.[0]

    const vatOverride = await getSupplierInvoiceVatOverride(invoiceId)
    return serializeData({
      header: headerRow
        ? { ...normalizeInvoiceHeaderRow(headerRow), has_grn: hasGRN, vat_reclaimable_override: vatOverride }
        : null,
      items: itemsRows.map(normalizeInvoiceItemRow),
      charges: chargesRows.map(normalizeInvoiceChargeRow),
      linked_purchase_orders: (linksRows ?? []).map((r: any) => ({
        purchase_order_id: asNumber(r.purchase_order_id),
        po_number: asString(r.po_number),
        po_status: asString(r.po_status),
        order_date: asString(r.order_date),
      })),
    })
  } catch {
    return null
  }
}

export async function createSupplierInvoice(payload: {
  supplier_id: number
  invoice_number: string
  invoice_date?: string | null
  due_date?: string | null
  currency_code: string
  exchange_rate_to_base: number
  notes?: string | null
  vat_reclaimable_override?: boolean | null
  linked_purchase_order_ids?: number[]
  items: Array<{
    product_id?: number | null
    variation_id?: number | null
    description?: string | null
    quantity: number
    unit_price_net: number
    vat_rate?: number
  }>
  charges?: Array<{
    name: string
    amount_net: number
    vat_rate?: number
    allocation_method?: 'BY_VALUE' | 'BY_QTY'
  }>
}) {
  const session = await auth()
  const userId = (session as any)?.user?.id ? Number((session as any).user.id) : null

  const supplierId = asNumber(payload.supplier_id)
  const invoiceNumber = String(payload.invoice_number || '').trim()
  const currencyCode = String(payload.currency_code || '').trim().toUpperCase()
  const exchangeRate = asNumber(payload.exchange_rate_to_base)

  const invoiceDate = payload.invoice_date ? String(payload.invoice_date) : null
  const dueDate = payload.due_date ? String(payload.due_date) : null

  const toMySqlDateTime = (value: string | null): string | null => {
    if (!value) return null
    const s = String(value)
    if (s.includes('T')) {
      const [date, time] = s.split('T')
      if (!date || !time) return null
      const withSeconds = time.length === 5 ? `${time}:00` : time
      return `${date} ${withSeconds}`
    }
    return s
  }

  // Mutations require stored procedures (so we get consistent business rules + recompute totals).
  const createRes = await callProcedureOrNull<any>('CALL sp_si_create(?, ?, ?, ?, ?, ?, ?, ?);', [
    supplierId,
    invoiceNumber,
    toMySqlDateTime(invoiceDate),
    toMySqlDateTime(dueDate),
    currencyCode,
    exchangeRate,
    payload.notes ?? null,
    userId,
  ])

  if (!createRes) {
    throw new Error('Stored procedure sp_si_create not available. Run sql/supplier-invoices/000_complete_setup.sql')
  }

  const headerRow = extractFirstRow(createRes)
  const supplier_invoice_id = headerRow
    ? Array.isArray(headerRow)
      ? asNumber(headerRow[0])
      : asNumber((headerRow as any).supplier_invoice_id)
    : null

  if (!supplier_invoice_id) throw new Error('Failed to create supplier invoice')

  for (const item of payload.items || []) {
    const itemRes = await callProcedureRequired<any>('CALL sp_si_add_item(?, ?, ?, ?, ?, ?, ?);', [
      supplier_invoice_id,
      item.product_id ?? null,
      item.variation_id ?? null,
      item.description ?? null,
      asNumber(item.quantity),
      asNumber(item.unit_price_net),
      asNumber(item.vat_rate ?? 0),
    ])

    if (!itemRes) throw new Error('Failed to add supplier invoice item')
  }

  for (const charge of payload.charges || []) {
    const chargeRes = await callProcedureRequired<any>('CALL sp_si_add_charge(?, ?, ?, ?, ?);', [
      supplier_invoice_id,
      String(charge.name || '').trim(),
      asNumber(charge.amount_net),
      asNumber(charge.vat_rate ?? 0),
      String(charge.allocation_method ?? 'BY_VALUE'),
    ])

    if (!chargeRes) throw new Error('Failed to add supplier invoice charge')
  }

  for (const poId of payload.linked_purchase_order_ids || []) {
    await callProcedureRequired<any>('CALL sp_si_link_po(?, ?);', [supplier_invoice_id, asNumber(poId)])
  }

  await callProcedureRequired<any>('CALL sp_si_recompute_totals(?);', [supplier_invoice_id])

  // Persist per-invoice VAT treatment override (null = use global default)
  await ensureSupplierInvoiceVatOverrideColumn()
  try {
    await prisma.$executeRawUnsafe(
      `UPDATE tbl_supplier_invoices SET vat_reclaimable_override = ? WHERE id = ?;`,
      payload.vat_reclaimable_override == null ? null : payload.vat_reclaimable_override ? 1 : 0,
      supplier_invoice_id
    )
  } catch {
    // ignore if column not available
  }

  revalidatePath('/supplier-invoices')
  return { success: true as const, id: supplier_invoice_id }
}

export async function postSupplierInvoice(invoiceId: number) {
  const session = await auth()
  const userId = (session as any)?.user?.id ? Number((session as any).user.id) : null

  const spRes = await callProcedureOrNull<any>('CALL sp_si_post(?, ?);', [asNumber(invoiceId), userId])
  if (!spRes) throw new Error('Stored procedure sp_si_post not available')

  revalidatePath('/supplier-invoices')
  revalidatePath(`/supplier-invoices/${invoiceId}`)
  return { success: true as const }
}

export async function voidSupplierInvoice(invoiceId: number) {
  const session = await auth()
  const userId = (session as any)?.user?.id ? Number((session as any).user.id) : null

  const spRes = await callProcedureOrNull<any>('CALL sp_si_void(?, ?);', [asNumber(invoiceId), userId])
  if (!spRes) throw new Error('Stored procedure sp_si_void not available')

  revalidatePath('/supplier-invoices')
  revalidatePath(`/supplier-invoices/${invoiceId}`)
  return { success: true as const }
}

export async function deleteSupplierInvoice(invoiceId: number) {
  const spRes = await callProcedureOrNull<any>('CALL sp_si_delete(?);', [asNumber(invoiceId)])
  if (!spRes) throw new Error('Stored procedure sp_si_delete not available')

  revalidatePath('/supplier-invoices')
  return { success: true as const }
}

export async function createSupplierPayment(payload: {
  supplier_id: number
  supplier_invoice_id?: number | null
  payment_date?: string | null
  amount: number
  method?: SupplierPaymentMethod | string | null
  reference?: string | null
  notes?: string | null
}) {
  const session = await auth()
  const userId = (session as any)?.user?.id ? Number((session as any).user.id) : null

  const supplierId = asNumber(payload.supplier_id)
  const invoiceId = payload.supplier_invoice_id == null ? null : asNumber(payload.supplier_invoice_id)
  const amount = asNumber(payload.amount)

  const spRes = await callProcedureOrNull<any>('CALL sp_supplier_payment_create(?, ?, ?, ?, ?, ?, ?, ?);', [
    supplierId,
    invoiceId,
    payload.payment_date ?? null,
    amount,
    payload.method ?? 'OTHER',
    payload.reference ?? null,
    payload.notes ?? null,
    userId,
  ])

  if (!spRes) {
    throw new Error('Stored procedure sp_supplier_payment_create not available. Run sql/supplier-invoices/000_complete_setup.sql')
  }

  const firstRow = extractFirstRow(spRes) as any
  const paymentId = firstRow
    ? Array.isArray(firstRow)
      ? asNumber(firstRow[0])
      : asNumber(firstRow.supplier_payment_id)
    : null

  revalidatePath('/supplier-invoices')
  if (invoiceId) revalidatePath(`/supplier-invoices/${invoiceId}`)
  return { success: true as const, id: paymentId }
}

export async function createSupplierManualCredit(payload: {
  supplier_id: number
  amount: number
  credit_date?: string | null
  notes?: string | null
}) {
  const session = await auth()
  const userId = (session as any)?.user?.id ? Number((session as any).user.id) : null

  const supplierId = asNumber(payload.supplier_id)
  const amount = asNumber(payload.amount)

  const spRes = await callProcedureOrNull<any>('CALL sp_supplier_credit_create_manual(?, ?, ?, ?, ?);', [
    supplierId,
    amount,
    payload.credit_date ?? null,
    payload.notes ?? null,
    userId,
  ])

  if (!spRes) {
    throw new Error('Stored procedure sp_supplier_credit_create_manual not available. Run sql/supplier-invoices/000_complete_setup.sql')
  }

  const firstRow = extractFirstRow(spRes) as any
  const creditId = firstRow
    ? Array.isArray(firstRow)
      ? asNumber(firstRow[0])
      : asNumber(firstRow.supplier_credit_id)
    : null

  revalidatePath('/supplier-invoices')
  return { success: true as const, id: creditId }
}

export async function applyAvailableCreditsToSupplierInvoice(invoiceId: number) {
  const spRes = await callProcedureOrNull<any>('CALL sp_si_apply_available_credits(?);', [asNumber(invoiceId)])
  if (!spRes) {
    throw new Error('Stored procedure sp_si_apply_available_credits not available. Run sql/supplier-invoices/000_complete_setup.sql')
  }

  revalidatePath('/supplier-invoices')
  revalidatePath(`/supplier-invoices/${invoiceId}`)
  return { success: true as const }
}

export async function getSupplierInvoicePayments(invoiceId: number) {
  try {
    const rows = (await prisma.$queryRawUnsafe(
      `
        SELECT
          id,
          supplier_id,
          supplier_invoice_id,
          payment_date,
          amount,
          method,
          reference,
          notes,
          created_by_user_id,
          created_at
        FROM tbl_supplier_payments
        WHERE supplier_invoice_id = ?
        ORDER BY payment_date ASC, id ASC;
      `,
      asNumber(invoiceId)
    )) as any[]

    return serializeData({ success: true as const, payments: rows.map(normalizeSupplierPaymentRow) })
  } catch (e: any) {
    return { success: false as const, error: e?.message || 'Failed to fetch supplier invoice payments' }
  }
}

export async function getSupplierCredits(supplierId: number) {
  try {
    const rows = (await prisma.$queryRawUnsafe(
      `
        SELECT
          id,
          supplier_id,
          source_type,
          source_id,
          credit_date,
          amount,
          amount_remaining,
          notes,
          created_by_user_id,
          created_at
        FROM tbl_supplier_credits
        WHERE supplier_id = ?
        ORDER BY credit_date ASC, id ASC;
      `,
      asNumber(supplierId)
    )) as any[]

    return serializeData({ success: true as const, credits: rows.map(normalizeSupplierCreditRow) })
  } catch (e: any) {
    return { success: false as const, error: e?.message || 'Failed to fetch supplier credits' }
  }
}

export async function getSupplierCreditApplicationsForInvoice(invoiceId: number) {
  try {
    const rows = (await prisma.$queryRawUnsafe(
      `
        SELECT
          id,
          supplier_credit_id,
          supplier_invoice_id,
          amount_applied,
          applied_at
        FROM tbl_supplier_credit_applications
        WHERE supplier_invoice_id = ?
        ORDER BY applied_at ASC, id ASC;
      `,
      asNumber(invoiceId)
    )) as any[]

    return serializeData({ success: true as const, applications: rows.map(normalizeSupplierCreditApplicationRow) })
  } catch (e: any) {
    return { success: false as const, error: e?.message || 'Failed to fetch supplier credit applications' }
  }
}

export async function getSupplierApBalance(supplierId: number) {
  try {
    const rows = (await prisma.$queryRawUnsafe(
      `
        SELECT ap_balance
        FROM tbl_suppliers
        WHERE id = ?
        LIMIT 1;
      `,
      asNumber(supplierId)
    )) as any[]

    const first = rows?.[0] as any
    const balance = first ? (Array.isArray(first) ? asNumber(first[0]) : asNumber(first.ap_balance)) : 0
    return serializeData({ success: true as const, ap_balance: balance })
  } catch (e: any) {
    return { success: false as const, error: e?.message || 'Failed to fetch supplier A/P balance' }
  }
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

export async function convertSupplierInvoiceToGRNData(invoiceId: number) {
  const id = asNumber(invoiceId)

  const business = await getBusinessSettings()
  const vatReclaimableDefault = Boolean((business as any)?.vat_reclaimable_default ?? true)
  const vatOverride = await getSupplierInvoiceVatOverride(id)
  const vatReclaimable = vatOverride == null ? vatReclaimableDefault : vatOverride

  const headerRows = (await prisma.$queryRawUnsafe(
    `
    SELECT
      id,
      supplier_id,
      invoice_number,
      invoice_date,
      currency_code,
      exchange_rate_to_base
    FROM tbl_supplier_invoices
    WHERE id = ?
    LIMIT 1;
    `,
    id
  )) as any[]

  const headerRow = headerRows?.[0]
  if (!headerRow) throw new Error('Supplier invoice not found')

  const supplier_id = asNumber(Array.isArray(headerRow) ? headerRow[1] : headerRow.supplier_id)
  const invoice_number = asString(Array.isArray(headerRow) ? headerRow[2] : (headerRow as any).invoice_number)
  const invoiceDateRaw = Array.isArray(headerRow) ? (headerRow as any)[3] : (headerRow as any).invoice_date

  // If header row shape changes (rowsAsArray), protect exchange rate indexing.
  const exchangeRateSafe = Array.isArray(headerRow)
    ? asNumber(headerRow[5])
    : asNumber((headerRow as any).exchange_rate_to_base)

  const toDateOnly = (value: unknown): string => {
    if (value == null) return ''
    if (value instanceof Date) return value.toISOString().slice(0, 10)
    const s = String(value)
    // MySQL DATETIME often comes as 'YYYY-MM-DD HH:mm:ss'
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10)
    const d = new Date(s)
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10)
    return ''
  }

  const invoice_date = toDateOnly(invoiceDateRaw)
  const received_date = invoice_date ? `${invoice_date} 00:00:00` : ''

  const itemsRows = (await prisma.$queryRawUnsafe(
    `
    SELECT
      i.id AS id,
      i.product_id AS product_id,
      i.variation_id AS variation_id,
      i.description AS description,
      i.quantity AS quantity,
      i.unit_price_net AS unit_price_net,
      i.vat_amount AS vat_amount,
      p.name AS product_name,
      v.sku AS variation_sku,
      v.size AS variation_size,
      v.color AS variation_color,
      v.material AS variation_material,
      v.selling_price AS variation_selling_price
    FROM tbl_supplier_invoice_items i
    LEFT JOIN tbl_products p ON p.id = i.product_id
    LEFT JOIN tbl_product_variations v ON v.id = i.variation_id
    WHERE i.supplier_invoice_id = ?
    ORDER BY i.id ASC;
    `,
    id
  )) as any[]

  const chargesRows = (await prisma.$queryRawUnsafe(
    `
    SELECT
      id,
      name,
      amount_net,
      vat_amount,
      allocation_method
    FROM tbl_supplier_invoice_charges
    WHERE supplier_invoice_id = ?
    ORDER BY id ASC;
    `,
    id
  )) as any[]

  const isTransportLikeCharge = (name: unknown) => {
    const n = String(name || '').trim().toLowerCase()
    if (!n) return false
    return n === 'shipping' || n.includes('ship') || n.includes('transport') || n.includes('freight') || n.includes('delivery')
  }

  const transportCostInvoiceCcy = (chargesRows ?? []).reduce((sum: number, ch: any) => {
    if (!isTransportLikeCharge(ch.name)) return sum
    const amountNet = asNumber(ch.amount_net)
    const vatAmt = asNumber(ch.vat_amount ?? 0)
    const amountForCost = vatReclaimable ? amountNet : amountNet + vatAmt
    return sum + amountForCost
  }, 0)

  const transport_cost = round2(transportCostInvoiceCcy * exchangeRateSafe)

  const items = (itemsRows ?? []).map((r: any) => {
    const quantity = asNumber(r.quantity)
    const unitPriceNet = asNumber(r.unit_price_net)
    const lineVat = asNumber(r.vat_amount ?? 0)
    const unitVat = quantity > 0 ? lineVat / quantity : 0
    const lineNet = quantity * unitPriceNet

    const unitPriceForCost = vatReclaimable ? unitPriceNet : unitPriceNet + unitVat
    const lineForCost = quantity * unitPriceForCost

    return {
      id: asNumber(r.id),
      product_id: asOptionalNumber(r.product_id),
      variant_id: asOptionalNumber(r.variation_id),
      quantity,
      unit_price_net: unitPriceNet,
      line_net: lineNet,
      unit_cost_basis_invoice_ccy: unitPriceForCost,
      line_cost_basis_invoice_ccy: lineForCost,
      product_name: asOptionalString(r.product_name),
      variation_sku: asOptionalString(r.variation_sku),
      variation_size: asOptionalString(r.variation_size),
      variation_color: asOptionalString(r.variation_color),
      variation_material: asOptionalString(r.variation_material),
      variation_selling_price: asOptionalNumber(r.variation_selling_price) ?? 0,
    }
  })

  const totalItemsNet = items.reduce((sum, it) => sum + (Number.isFinite(it.line_net) ? it.line_net : 0), 0)
  const totalItemsCostBasis = items.reduce(
    (sum, it) => sum + (Number.isFinite((it as any).line_cost_basis_invoice_ccy) ? (it as any).line_cost_basis_invoice_ccy : 0),
    0
  )
  const totalItemsQty = items.reduce((sum, it) => sum + (Number.isFinite(it.quantity) ? it.quantity : 0), 0)

  const allocatedChargeNetByItemId = new Map<number, number>()

  for (const ch of chargesRows ?? []) {
    const amountNet = asNumber(ch.amount_net)
    const vatAmt = asNumber(ch.vat_amount ?? 0)
    const amountForCost = vatReclaimable ? amountNet : amountNet + vatAmt
    const method = String(ch.allocation_method || 'BY_VALUE').toUpperCase()

    for (const it of items) {
      let share = 0
      if (method === 'BY_QTY') {
        share = totalItemsQty > 0 ? it.quantity / totalItemsQty : 0
      } else {
        // When VAT is not reclaimable, allocate by gross-ish basis (cost basis) rather than net.
        const denom = vatReclaimable ? totalItemsNet : totalItemsCostBasis
        const numer = vatReclaimable ? it.line_net : ((it as any).line_cost_basis_invoice_ccy as number)
        share = denom > 0 ? numer / denom : 0
      }
      const alloc = amountForCost * share
      allocatedChargeNetByItemId.set(it.id, (allocatedChargeNetByItemId.get(it.id) ?? 0) + alloc)
    }
  }

  const mapped = items
    .map((it) => {
      const allocatedNet = allocatedChargeNetByItemId.get(it.id) ?? 0
      const allocatedPerUnit = it.quantity > 0 ? allocatedNet / it.quantity : 0
      const landedUnitCostInvoiceCcy = (it as any).unit_cost_basis_invoice_ccy + allocatedPerUnit
      const landedUnitCostBase = round2(landedUnitCostInvoiceCcy * exchangeRateSafe)

      // If variation exists, prefill as existing item.
      if (it.variant_id != null) {
        return {
          variant_id: it.variant_id as number,
          product_id: it.product_id,
          quantity_received: it.quantity,
          quantity_rejected: 0,
          unit_cost: landedUnitCostBase,
          unit_price: round2(it.variation_selling_price),
          remarks: '',
          product_name: it.product_name,
          variation_sku: it.variation_sku,
          variation_size: it.variation_size,
          variation_color: it.variation_color,
          variation_material: it.variation_material,
        }
      }

      // Otherwise, keep it so the GRN create page can prefill it as a "new" item.
      const fallbackSku = `SI-${id}-${it.id}`
      return {
        supplier_id,
        source_invoice_item_id: it.id,
        product_id: it.product_id,
        quantity_received: it.quantity,
        quantity_rejected: 0,
        unit_cost: landedUnitCostBase,
        unit_price: round2(it.variation_selling_price),
        remarks: '',
        product_name: it.product_name ?? (it as any).description ?? '',
        variation_sku: (it.variation_sku && String(it.variation_sku).trim().length ? it.variation_sku : fallbackSku),
        variation_size: it.variation_size,
        variation_color: it.variation_color,
        variation_material: it.variation_material,
        description: (it as any).description ?? null,
      }
    })

  // Prefill header UI fields on GRN create (these are UI-only fields, not in GRN draft schema)
  return serializeData({
    supplier_id,
    supplier_invoice_id: id,
    invoice_number,
    invoice_date,
    received_date,
    payment_date: invoice_date,
    transport_cost,
    items: mapped,
  })
}
