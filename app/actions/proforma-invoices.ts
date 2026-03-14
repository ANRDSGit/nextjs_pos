'use server'

import { revalidatePath } from 'next/cache'

import { queryDb } from '@/lib/mariadb'
import { serializeData } from '@/lib/utils'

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

function toNullIfBlank(value: unknown): string | null {
  if (value == null) return null
  const s = String(value)
  return s.trim().length ? s : null
}

function extractResultSet(spRes: unknown, index: number): unknown[] {
  if (!Array.isArray(spRes)) return []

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

export type ProformaInvoiceStatus = 'DRAFT' | 'ISSUED' | 'CANCELLED'

export type ProformaInvoiceListRow = {
  id: number
  proforma_number: string
  issue_date: string
  valid_until: string | null
  status: ProformaInvoiceStatus | string
  total_amount: number
  created_at: string
  customer_name: string | null
  customer_phone: string | null
}

export type ProformaInvoiceHeader = {
  id: number
  proforma_number: string
  customer_id: number | null
  source_quotation_id: number | null
  issue_date: string
  valid_until: string | null
  status: ProformaInvoiceStatus | string
  subtotal: number
  discount_amount: number
  tax_amount: number
  total_amount: number
  notes: string | null
  terms: string | null
  created_by_user_id: number | null
  updated_by_user_id: number | null
  created_at: string
  updated_at: string
  customer_name: string | null
  customer_phone: string | null
  customer_email: string | null
  customer_address: string | null
}

export type ProformaInvoiceItem = {
  id: number
  proforma_invoice_id: number
  product_id: number | null
  variation_id: number | null
  description: string | null
  quantity: number
  unit_price: number
  line_total: number
  created_at: string
  updated_at: string
  product_name: string | null
  product_sku: string | null
  variation_sku: string | null
  variation_size: string | null
  variation_color: string | null
  variation_material: string | null
}

function normalizeProformaInvoiceListRow(row: unknown): ProformaInvoiceListRow {
  if (Array.isArray(row)) {
    return {
      id: asNumber(row[0]),
      proforma_number: asString(row[1]),
      issue_date: asString(row[2]),
      valid_until: asOptionalString(row[3]),
      status: asString(row[4]),
      total_amount: asNumber(row[5]),
      created_at: asString(row[6]),
      customer_name: asOptionalString(row[7]),
      customer_phone: asOptionalString(row[8]),
    }
  }
  const r = row as any
  return {
    id: asNumber(r.id),
    proforma_number: asString(r.proforma_number),
    issue_date: asString(r.issue_date),
    valid_until: asOptionalString(r.valid_until),
    status: asString(r.status),
    total_amount: asNumber(r.total_amount),
    created_at: asString(r.created_at),
    customer_name: asOptionalString(r.customer_name),
    customer_phone: asOptionalString(r.customer_phone),
  }
}

function normalizeProformaInvoiceHeader(row: unknown): ProformaInvoiceHeader {
  if (Array.isArray(row)) {
    return {
      id: asNumber(row[0]),
      proforma_number: asString(row[1]),
      customer_id: asOptionalNumber(row[2]),
      source_quotation_id: asOptionalNumber(row[3]),
      issue_date: asString(row[4]),
      valid_until: asOptionalString(row[5]),
      status: asString(row[6]),
      subtotal: asNumber(row[7]),
      discount_amount: asNumber(row[8]),
      tax_amount: asNumber(row[9]),
      total_amount: asNumber(row[10]),
      notes: asOptionalString(row[11]),
      terms: asOptionalString(row[12]),
      created_by_user_id: asOptionalNumber(row[13]),
      updated_by_user_id: asOptionalNumber(row[14]),
      created_at: asString(row[15]),
      updated_at: asString(row[16]),
      customer_name: asOptionalString(row[17]),
      customer_phone: asOptionalString(row[18]),
      customer_email: asOptionalString(row[19]),
      customer_address: asOptionalString(row[20]),
    }
  }

  const r = row as any
  return {
    id: asNumber(r.id),
    proforma_number: asString(r.proforma_number),
    customer_id: r.customer_id == null ? null : asNumber(r.customer_id),
    source_quotation_id: r.source_quotation_id == null ? null : asNumber(r.source_quotation_id),
    issue_date: asString(r.issue_date),
    valid_until: asOptionalString(r.valid_until),
    status: asString(r.status),
    subtotal: asNumber(r.subtotal),
    discount_amount: asNumber(r.discount_amount),
    tax_amount: asNumber(r.tax_amount),
    total_amount: asNumber(r.total_amount),
    notes: asOptionalString(r.notes),
    terms: asOptionalString(r.terms),
    created_by_user_id: r.created_by_user_id == null ? null : asNumber(r.created_by_user_id),
    updated_by_user_id: r.updated_by_user_id == null ? null : asNumber(r.updated_by_user_id),
    created_at: asString(r.created_at),
    updated_at: asString(r.updated_at),
    customer_name: asOptionalString(r.customer_name),
    customer_phone: asOptionalString(r.customer_phone),
    customer_email: asOptionalString(r.customer_email),
    customer_address: asOptionalString(r.customer_address),
  }
}

function normalizeProformaInvoiceItem(row: unknown): ProformaInvoiceItem {
  if (Array.isArray(row)) {
    return {
      id: asNumber(row[0]),
      proforma_invoice_id: asNumber(row[1]),
      product_id: asOptionalNumber(row[2]),
      variation_id: asOptionalNumber(row[3]),
      description: asOptionalString(row[4]),
      quantity: asNumber(row[5]),
      unit_price: asNumber(row[6]),
      line_total: asNumber(row[7]),
      created_at: asString(row[8]),
      updated_at: asString(row[9]),
      product_name: asOptionalString(row[10]),
      product_sku: asOptionalString(row[11]),
      variation_sku: asOptionalString(row[12]),
      variation_size: asOptionalString(row[13]),
      variation_color: asOptionalString(row[14]),
      variation_material: asOptionalString(row[15]),
    }
  }

  const r = row as any
  return {
    id: asNumber(r.id),
    proforma_invoice_id: asNumber(r.proforma_invoice_id),
    product_id: r.product_id == null ? null : asNumber(r.product_id),
    variation_id: r.variation_id == null ? null : asNumber(r.variation_id),
    description: asOptionalString(r.description),
    quantity: asNumber(r.quantity),
    unit_price: asNumber(r.unit_price),
    line_total: asNumber(r.line_total),
    created_at: asString(r.created_at),
    updated_at: asString(r.updated_at),
    product_name: asOptionalString(r.product_name),
    product_sku: asOptionalString(r.product_sku),
    variation_sku: asOptionalString(r.variation_sku),
    variation_size: asOptionalString(r.variation_size),
    variation_color: asOptionalString(r.variation_color),
    variation_material: asOptionalString(r.variation_material),
  }
}

export async function getProformaInvoices(params: { page?: number; limit?: number; search?: string; status?: string } = {}) {
  const { page = 1, limit = 100, search = '', status = '' } = params
  const spRes = await queryDb<StoredProcedureResult>('CALL sp_pi_list(?, ?, ?, ?);', [
    page,
    limit,
    toNullIfBlank(search),
    toNullIfBlank(status),
  ])

  const rows = extractResultSet(spRes, 0).map(normalizeProformaInvoiceListRow)
  const metaRow = (extractResultSet(spRes, 1)[0] as any) || {}
  const meta = {
    total: asNumber(metaRow.total ?? 0),
    page: asNumber(metaRow.page ?? page),
    limit: asNumber(metaRow.page_limit ?? limit),
    totalPages: asNumber(metaRow.total_pages ?? 1),
  }

  return serializeData({ data: rows, meta })
}

export async function getProformaInvoice(id: number) {
  const spRes = await queryDb<StoredProcedureResult>('CALL sp_pi_get_by_id(?);', [id])
  const headerRow = extractResultSet(spRes, 0)[0]
  const itemsRows = extractResultSet(spRes, 1)
  const header = headerRow ? normalizeProformaInvoiceHeader(headerRow) : null
  const items = itemsRows.map(normalizeProformaInvoiceItem)
  return serializeData({ header, items })
}

export async function createProformaInvoice(data: {
  customer_id?: number | null
  valid_until?: string | null
  notes?: string | null
  terms?: string | null
  discount_amount?: number | null
  tax_amount?: number | null
  items: Array<{
    product_id?: number | null
    variation_id?: number | null
    description?: string | null
    quantity: number
    unit_price: number
  }>
  created_by_user_id?: number | null
}) {
  const headerRes = await queryDb<any>('CALL sp_pi_create(?, ?, ?, ?, ?);', [
    data.customer_id ?? null,
    data.valid_until ? new Date(data.valid_until) : null,
    toNullIfBlank(data.notes),
    toNullIfBlank(data.terms),
    data.created_by_user_id ?? null,
  ])

  const first = extractFirstRow(headerRes) as any
  const proforma_invoice_id = asNumber(first?.proforma_invoice_id)
  const proforma_number = asString(first?.proforma_number)

  for (const item of data.items) {
    await queryDb('CALL sp_pi_add_item(?, ?, ?, ?, ?, ?);', [
      proforma_invoice_id,
      item.product_id ?? null,
      item.variation_id ?? null,
      toNullIfBlank(item.description),
      item.quantity,
      item.unit_price,
    ])
  }

  if ((data.discount_amount ?? null) != null || (data.tax_amount ?? null) != null) {
    await queryDb('CALL sp_pi_update_header(?, ?, ?, ?, ?, ?, ?, ?);', [
      proforma_invoice_id,
      data.customer_id ?? null,
      data.valid_until ? new Date(data.valid_until) : null,
      toNullIfBlank(data.notes),
      toNullIfBlank(data.terms),
      data.discount_amount ?? null,
      data.tax_amount ?? null,
      data.created_by_user_id ?? null,
    ])
  }

  revalidatePath('/proforma-invoices')
  return serializeData({ id: proforma_invoice_id, proforma_number })
}

export async function updateProformaInvoiceHeader(
  proforma_invoice_id: number,
  patch: {
    customer_id?: number | null
    valid_until?: string | null
    notes?: string | null
    terms?: string | null
    discount_amount?: number | null
    tax_amount?: number | null
    updated_by_user_id?: number | null
  }
) {
  await queryDb('CALL sp_pi_update_header(?, ?, ?, ?, ?, ?, ?, ?);', [
    proforma_invoice_id,
    patch.customer_id ?? null,
    patch.valid_until ? new Date(patch.valid_until) : null,
    patch.notes === undefined ? null : toNullIfBlank(patch.notes),
    patch.terms === undefined ? null : toNullIfBlank(patch.terms),
    patch.discount_amount ?? null,
    patch.tax_amount ?? null,
    patch.updated_by_user_id ?? null,
  ])

  revalidatePath(`/proforma-invoices/${proforma_invoice_id}`)
  revalidatePath('/proforma-invoices')
  return serializeData({ success: true })
}

export async function addProformaInvoiceItem(
  proforma_invoice_id: number,
  data: {
    product_id?: number | null
    variation_id?: number | null
    description?: string | null
    quantity: number
    unit_price: number
  }
) {
  await queryDb('CALL sp_pi_add_item(?, ?, ?, ?, ?, ?);', [
    proforma_invoice_id,
    data.product_id ?? null,
    data.variation_id ?? null,
    toNullIfBlank(data.description),
    data.quantity,
    data.unit_price,
  ])
  revalidatePath(`/proforma-invoices/${proforma_invoice_id}`)
  return serializeData({ success: true })
}

export async function updateProformaInvoiceItem(
  proforma_invoice_id: number,
  item_id: number,
  patch: { description?: string | null; quantity?: number; unit_price?: number }
) {
  await queryDb('CALL sp_pi_update_item(?, ?, ?, ?);', [
    item_id,
    patch.description === undefined ? null : toNullIfBlank(patch.description),
    patch.quantity ?? null,
    patch.unit_price ?? null,
  ])
  revalidatePath(`/proforma-invoices/${proforma_invoice_id}`)
  return serializeData({ success: true })
}

export async function removeProformaInvoiceItem(proforma_invoice_id: number, item_id: number) {
  await queryDb('CALL sp_pi_remove_item(?);', [item_id])
  revalidatePath(`/proforma-invoices/${proforma_invoice_id}`)
  return serializeData({ success: true })
}

export async function setProformaInvoiceStatus(
  proforma_invoice_id: number,
  status: string,
  updated_by_user_id?: number | null
) {
  await queryDb('CALL sp_pi_set_status(?, ?, ?);', [proforma_invoice_id, status, updated_by_user_id ?? null])
  revalidatePath(`/proforma-invoices/${proforma_invoice_id}`)
  revalidatePath('/proforma-invoices')
  return serializeData({ success: true })
}
