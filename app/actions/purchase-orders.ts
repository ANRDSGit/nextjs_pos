'use server'

import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { serializeData } from '@/lib/utils'
import { queryDb } from '@/lib/mariadb'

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

function shouldFallbackFromStoredProcedureError(e: unknown): boolean {
  const msg = (e instanceof Error ? e.message : String(e)).toLowerCase()
  // For local DBs where procedures exist but haven't been updated yet.
  return (
    msg.includes('can only add items to draft purchase orders') ||
    msg.includes('can only clear items on draft purchase orders') ||
    msg.includes('can only update header on draft purchase orders')
  )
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

function normalizePurchaseOrderListRow(row: unknown): PurchaseOrderListRow {
  if (Array.isArray(row)) {
    return {
      id: asNumber(row[0]),
      po_number: asString(row[1]),
      supplier_id: asNumber(row[2]),
      supplier_name: asString(row[3]),
      order_date: asString(row[4]),
      expected_date: asOptionalString(row[5]),
      status: asString(row[6]),
      total_amount: asNumber(row[7]),
      created_at: asString(row[8]),
    }
  }
  const r = row as any
  return {
    id: asNumber(r.id),
    po_number: asString(r.po_number),
    supplier_id: asNumber(r.supplier_id),
    supplier_name: asString(r.supplier_name),
    order_date: asString(r.order_date),
    expected_date: asOptionalString(r.expected_date),
    status: asString(r.status),
    total_amount: asNumber(r.total_amount),
    created_at: asString(r.created_at),
  }
}

function normalizePurchaseOrderHeader(row: unknown): PurchaseOrderHeader {
  if (Array.isArray(row)) {
    return {
      id: asNumber(row[0]),
      po_number: asString(row[1]),
      supplier_id: asNumber(row[2]),
      supplier_name: asString(row[3]),
      supplier_email: asOptionalString(row[4]),
      supplier_phone: asOptionalString(row[5]),
      supplier_address: asOptionalString(row[6]),
      order_date: asString(row[7]),
      expected_date: asOptionalString(row[8]),
      status: asString(row[9]),
      subtotal: asNumber(row[10]),
      tax_amount: asNumber(row[11]),
      total_amount: asNumber(row[12]),
      notes: asOptionalString(row[13]),
      terms: asOptionalString(row[14]),
      created_by_user_id: asOptionalNumber(row[15]),
      approved_by_user_id: asOptionalNumber(row[16]),
      approved_at: asOptionalString(row[17]),
      created_at: asString(row[18]),
      updated_at: asString(row[19]),
    }
  }

  const r = row as any
  return {
    id: asNumber(r.id),
    po_number: asString(r.po_number),
    supplier_id: asNumber(r.supplier_id),
    supplier_name: asString(r.supplier_name),
    supplier_email: asOptionalString(r.supplier_email),
    supplier_phone: asOptionalString(r.supplier_phone),
    supplier_address: asOptionalString(r.supplier_address),
    order_date: asString(r.order_date),
    expected_date: asOptionalString(r.expected_date),
    status: asString(r.status),
    subtotal: asNumber(r.subtotal),
    tax_amount: asNumber(r.tax_amount),
    total_amount: asNumber(r.total_amount),
    notes: asOptionalString(r.notes),
    terms: asOptionalString(r.terms),
    created_by_user_id: r.created_by_user_id == null ? null : asNumber(r.created_by_user_id),
    approved_by_user_id: r.approved_by_user_id == null ? null : asNumber(r.approved_by_user_id),
    approved_at: asOptionalString(r.approved_at),
    created_at: asString(r.created_at),
    updated_at: asString(r.updated_at),
  }
}

function normalizePurchaseOrderItem(row: unknown): PurchaseOrderItem {
  if (Array.isArray(row)) {
    return {
      id: asNumber(row[0]),
      purchase_order_id: asNumber(row[1]),
      product_id: row[2] == null ? null : asNumber(row[2]),
      variation_id: row[3] == null ? null : asNumber(row[3]),
      quantity: asNumber(row[4]),
      unit_cost: asNumber(row[5]),
      total_cost: asNumber(row[6]),
      notes: asOptionalString(row[7]),
      product_name: asOptionalString(row[8]),
      product_sku: asOptionalString(row[9]),
      variation_sku: asOptionalString(row[10]),
      variation_size: asOptionalString(row[11]),
      variation_color: asOptionalString(row[12]),
      variation_material: asOptionalString(row[13]),
    }
  }

  const r = row as any
  return {
    id: asNumber(r.id),
    purchase_order_id: asNumber(r.purchase_order_id),
    product_id: r.product_id == null ? null : asNumber(r.product_id),
    variation_id: r.variation_id == null ? null : asNumber(r.variation_id),
    quantity: asNumber(r.quantity),
    unit_cost: asNumber(r.unit_cost),
    total_cost: asNumber(r.total_cost),
    notes: asOptionalString(r.notes),
    product_name: asOptionalString(r.product_name),
    product_sku: asOptionalString(r.product_sku),
    variation_sku: asOptionalString(r.variation_sku),
    variation_size: asOptionalString(r.variation_size),
    variation_color: asOptionalString(r.variation_color),
    variation_material: asOptionalString(r.variation_material),
  }
}

function normalizeSupplierProductItem(row: unknown): SupplierProductItem {
  if (Array.isArray(row)) {
    return {
      type: (asString(row[0]) as SupplierProductItem['type']) || 'product',
      id: asNumber(row[1]),
      product_id: asNumber(row[2]),
      product_name: asString(row[3]),
      product_sku: asOptionalString(row[4]),
      variation_id: row[5] == null ? null : asNumber(row[5]),
      variation_sku: asOptionalString(row[6]),
      size: asOptionalString(row[7]),
      color: asOptionalString(row[8]),
      material: asOptionalString(row[9]),
      cost: asNumber(row[10]),
      supplier_sku: asOptionalString(row[11]),
    }
  }

  const r = row as any
  return {
    type: (asString(r.type) as SupplierProductItem['type']) || 'product',
    id: asNumber(r.id),
    product_id: asNumber(r.product_id),
    product_name: asString(r.product_name),
    product_sku: asOptionalString(r.product_sku),
    variation_id: r.variation_id == null ? null : asNumber(r.variation_id),
    variation_sku: asOptionalString(r.variation_sku),
    size: asOptionalString(r.size),
    color: asOptionalString(r.color),
    material: asOptionalString(r.material),
    cost: asNumber(r.cost),
    supplier_sku: asOptionalString(r.supplier_sku),
  }
}

export interface GetPurchaseOrdersParams {
  page?: number
  limit?: number
  search?: string
  supplierId?: number
  status?: string
}

export type PurchaseOrderListRow = {
  id: number
  po_number: string
  supplier_id: number
  supplier_name: string
  order_date: string
  expected_date: string | null
  status: string
  total_amount: number
  created_at: string
}

export type PurchaseOrderHeader = {
  id: number
  po_number: string
  supplier_id: number
  supplier_name: string
  supplier_email: string | null
  supplier_phone: string | null
  supplier_address: string | null
  order_date: string
  expected_date: string | null
  status: string
  subtotal: number
  tax_amount: number
  total_amount: number
  notes: string | null
  terms: string | null
  created_by_user_id: number | null
  approved_by_user_id: number | null
  approved_at: string | null
  created_at: string
  updated_at: string
  has_posted_supplier_invoice?: boolean
}

async function getPurchaseOrderHasPostedSupplierInvoice(poId: number): Promise<boolean> {
  try {
    const rows = await prisma.$queryRawUnsafe<any[]>(
      `
        SELECT EXISTS(
          SELECT 1
          FROM tbl_supplier_invoice_purchase_orders sipo
          INNER JOIN tbl_supplier_invoices si ON si.id = sipo.supplier_invoice_id
          WHERE sipo.purchase_order_id = ?
            AND si.status = 'POSTED'
        ) AS has_posted;
      `,
      poId
    )

    const first = rows?.[0] as any
    return Boolean(first?.has_posted)
  } catch {
    return false
  }
}

export type PurchaseOrderItem = {
  id: number
  purchase_order_id: number
  product_id: number | null
  variation_id: number | null
  quantity: number
  unit_cost: number
  total_cost: number
  notes: string | null
  product_name: string | null
  product_sku: string | null
  variation_sku: string | null
  variation_size: string | null
  variation_color: string | null
  variation_material: string | null
}

export type SupplierProductItem = {
  type: 'product' | 'variation'
  id: number
  product_id: number
  product_name: string
  product_sku: string | null
  variation_id: number | null
  variation_sku: string | null
  size: string | null
  color: string | null
  material: string | null
  cost: number
  supplier_sku: string | null
}

function isMissingTable1146Error(error: unknown): boolean {
  const e = error as any
  const code = String(e?.code ?? '')
  const message = String(e?.message ?? '')
  const metaMessage = String(e?.meta?.message ?? '')

  // MySQL: 1146 = table doesn't exist
  const mentions1146 = message.includes('1146') || metaMessage.includes('1146')
  const mentionsMissingTable =
    message.toLowerCase().includes("doesn't exist") || metaMessage.toLowerCase().includes("doesn't exist")

  return code === 'P2010' && (mentions1146 || mentionsMissingTable)
}

/**
 * Get all purchase orders with pagination and filters
 */
export async function getPurchaseOrders(params: GetPurchaseOrdersParams = {}) {
  const { page = 1, limit = 20, search = '', supplierId, status } = params
  const offset = (page - 1) * limit

  try {
    const spRes = await callProcedureOrNull<any>('CALL sp_po_list(?, ?, ?, ?, ?);', [
      page,
      limit,
      search || null,
      supplierId ?? null,
      status ?? null,
    ])

    if (spRes) {
      const rows = extractResultSet(spRes, 0).map(normalizePurchaseOrderListRow)
      const metaRow = extractResultSet(spRes, 1)[0] as any
      const total = Number(metaRow?.total ?? 0)

      return serializeData({
        data: rows,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      })
    }

    let whereClause = ''
    const queryParams: any[] = []

    if (search) {
      whereClause += ' AND (po.po_number LIKE ? OR s.name LIKE ?)'
      queryParams.push(`%${search}%`, `%${search}%`)
    }

    if (supplierId) {
      whereClause += ' AND po.supplier_id = ?'
      queryParams.push(supplierId)
    }

    if (status) {
      whereClause += ' AND po.status = ?'
      queryParams.push(status)
    }

    const countQuery = `
      SELECT COUNT(*) as total
      FROM tbl_purchase_orders po
      INNER JOIN tbl_suppliers s ON po.supplier_id = s.id
      WHERE 1=1 ${whereClause}
    `

    const dataQuery = `
      SELECT 
        po.id,
        po.po_number,
        po.supplier_id,
        s.name as supplier_name,
        DATE_FORMAT(po.order_date, '%Y-%m-%d %H:%i:%s') as order_date,
        DATE_FORMAT(po.expected_date, '%Y-%m-%d') as expected_date,
        po.status,
        po.total_amount,
        DATE_FORMAT(po.created_at, '%Y-%m-%d %H:%i:%s') as created_at
      FROM tbl_purchase_orders po
      INNER JOIN tbl_suppliers s ON po.supplier_id = s.id
      WHERE 1=1 ${whereClause}
      ORDER BY po.created_at DESC
      LIMIT ? OFFSET ?
    `

    const [countResult] = await prisma.$queryRawUnsafe<any[]>(countQuery, ...queryParams)
    const total = Number(countResult?.total || 0)

    const data = await prisma.$queryRawUnsafe<PurchaseOrderListRow[]>(
      dataQuery,
      ...queryParams,
      limit,
      offset
    )

    return serializeData({
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    })
  } catch (error) {
    if (isMissingTable1146Error(error)) {
      // During initial setup/builds, the DB might be missing purchase order tables.
      // Treat as an empty list to avoid noisy build logs and broken renders.
      return serializeData({
        data: [],
        total: 0,
        page,
        limit,
        totalPages: 0,
      })
    }

    console.error('Error fetching purchase orders:', error)
    throw new Error('Failed to fetch purchase orders')
  }
}

/**
 * Get a single purchase order by ID with all items
 */
export async function getPurchaseOrder(id: number) {
  try {
    const spRes = await callProcedureOrNull<any>('CALL sp_po_get(?);', [id])
    if (spRes) {
      const headerRow = extractResultSet(spRes, 0)[0]
      const header = headerRow ? normalizePurchaseOrderHeader(headerRow) : null
      if (!header) throw new Error('Purchase order not found')

      const items = extractResultSet(spRes, 1).map(normalizePurchaseOrderItem)

      const hasPostedSupplierInvoice = await getPurchaseOrderHasPostedSupplierInvoice(id)

      return serializeData({
        header: { ...header, has_posted_supplier_invoice: hasPostedSupplierInvoice },
        items,
      })
    }

    const headerQuery = `
      SELECT 
        po.id,
        po.po_number,
        po.supplier_id,
        s.name as supplier_name,
        s.email as supplier_email,
        s.phone as supplier_phone,
        s.address as supplier_address,
        DATE_FORMAT(po.order_date, '%Y-%m-%d %H:%i:%s') as order_date,
        DATE_FORMAT(po.expected_date, '%Y-%m-%d') as expected_date,
        po.status,
        po.subtotal,
        po.tax_amount,
        po.total_amount,
        po.notes,
        po.terms,
        po.created_by_user_id,
        po.approved_by_user_id,
        DATE_FORMAT(po.approved_at, '%Y-%m-%d %H:%i:%s') as approved_at,
        DATE_FORMAT(po.created_at, '%Y-%m-%d %H:%i:%s') as created_at,
        DATE_FORMAT(po.updated_at, '%Y-%m-%d %H:%i:%s') as updated_at
      FROM tbl_purchase_orders po
      INNER JOIN tbl_suppliers s ON po.supplier_id = s.id
      WHERE po.id = ?
    `

    const itemsQuery = `
      SELECT 
        poi.id,
        poi.purchase_order_id,
        poi.product_id,
        poi.variation_id,
        poi.quantity,
        poi.unit_cost,
        poi.total_cost,
        poi.notes,
        p.name as product_name,
        p.sku as product_sku,
        pv.sku as variation_sku,
        pv.size as variation_size,
        pv.color as variation_color,
        pv.material as variation_material
      FROM tbl_purchase_order_items poi
      LEFT JOIN tbl_products p ON poi.product_id = p.id
      LEFT JOIN tbl_product_variations pv ON poi.variation_id = pv.id
      WHERE poi.purchase_order_id = ?
      ORDER BY poi.id
    `

    const [header] = await prisma.$queryRawUnsafe<PurchaseOrderHeader[]>(headerQuery, id)
    const items = await prisma.$queryRawUnsafe<PurchaseOrderItem[]>(itemsQuery, id)

    if (!header) {
      throw new Error('Purchase order not found')
    }

    const hasPostedSupplierInvoice = await getPurchaseOrderHasPostedSupplierInvoice(id)

    return serializeData({
      header: { ...header, has_posted_supplier_invoice: hasPostedSupplierInvoice },
      items,
    })
  } catch (error) {
    console.error('Error fetching purchase order:', error)
    throw new Error('Failed to fetch purchase order')
  }
}

/**
 * Get all products and variations for a specific supplier
 */
export async function getSupplierProducts(supplierId: number) {
  try {
    const spRes = await callProcedureOrNull<any>('CALL sp_po_supplier_items_list_by_supplier(?);', [supplierId])
    if (spRes) {
      const rows = extractResultSet(spRes, 0).map(normalizeSupplierProductItem)
      return serializeData(rows)
    }

    const query = `
      SELECT 
        'product' as type,
        p.id as id,
        p.id as product_id,
        p.name as product_name,
        p.sku as product_sku,
        NULL as variation_id,
        NULL as variation_sku,
        NULL as size,
        NULL as color,
        NULL as material,
        COALESCE(sp.default_cost, p.base_cost) as cost,
        sp.supplier_sku
      FROM tbl_supplier_products sp
      INNER JOIN tbl_products p ON sp.product_id = p.id
      WHERE sp.supplier_id = ? AND p.is_active = 1
      
      UNION ALL
      
      SELECT 
        'variation' as type,
        pv.id as id,
        p.id as product_id,
        p.name as product_name,
        p.sku as product_sku,
        pv.id as variation_id,
        pv.sku as variation_sku,
        pv.size,
        pv.color,
        pv.material,
        pv.cost_price as cost,
        sp.supplier_sku
      FROM tbl_supplier_products sp
      INNER JOIN tbl_products p ON sp.product_id = p.id
      INNER JOIN tbl_product_variations pv ON pv.product_id = p.id
      WHERE sp.supplier_id = ? AND p.is_active = 1
      
      ORDER BY product_name, size, color, material
    `

    const products = await prisma.$queryRawUnsafe<SupplierProductItem[]>(query, supplierId, supplierId)

    return serializeData(products)
  } catch (error) {
    console.error('Error fetching supplier products:', error)
    throw new Error('Failed to fetch supplier products')
  }
}

/**
 * Generate next PO number
 */
export async function generatePONumber() {
  try {
    const query = `
      SELECT po_number 
      FROM tbl_purchase_orders 
      ORDER BY id DESC 
      LIMIT 1
    `

    const [lastPO] = await prisma.$queryRawUnsafe<{ po_number: string }[]>(query)

    if (!lastPO) {
      return `PO-${new Date().getFullYear()}-0001`
    }

    const parts = lastPO.po_number.split('-')
    const year = new Date().getFullYear().toString()
    
    if (parts[1] !== year) {
      return `PO-${year}-0001`
    }

    const nextNum = (parseInt(parts[2]) + 1).toString().padStart(4, '0')
    return `PO-${year}-${nextNum}`
  } catch (error) {
    console.error('Error generating PO number:', error)
    return `PO-${new Date().getFullYear()}-0001`
  }
}

/**
 * Create a new purchase order
 */
export async function createPurchaseOrder(data: {
  supplier_id: number
  order_date?: string
  expected_date?: string
  items: Array<{
    product_id?: number
    variation_id?: number
    quantity: number
    unit_cost: number
  }>
  notes?: string
  terms?: string
  created_by_user_id?: number
}) {
  try {
    const headerRes = await callProcedureOrNull<any>('CALL sp_po_create(?, ?, ?, ?, ?, ?);', [
      data.supplier_id,
      data.order_date ? new Date(data.order_date) : null,
      data.expected_date ? new Date(data.expected_date) : null,
      data.notes ?? null,
      data.terms ?? null,
      data.created_by_user_id ?? null,
    ])

    if (headerRes) {
      const first = extractFirstRow(headerRes) as any
      const po_id = asNumber(first?.po_id)
      const po_number = asString(first?.po_number)

      for (const item of data.items) {
        await callProcedureRequired<any>('CALL sp_po_add_item(?, ?, ?, ?, ?, ?);', [
          po_id,
          item.product_id ?? null,
          item.variation_id ?? null,
          item.quantity,
          item.unit_cost,
          null,
        ])
      }

      await callProcedureRequired<any>('CALL sp_po_recompute_totals(?);', [po_id])

      revalidatePath('/purchase-orders')
      return serializeData({ id: po_id, po_number })
    }

    const po_number = await generatePONumber()

    // Merge duplicate items so the PO stores one row per (variation_id) or (product_id).
    // If the same item is added multiple times with different costs, keep a weighted-average.
    const mergedItems = (() => {
      const map = new Map<
        string,
        { product_id?: number; variation_id?: number; quantity: number; unit_cost: number }
      >()

      for (const item of data.items) {
        const key = item.variation_id
          ? `v:${item.variation_id}`
          : item.product_id
            ? `p:${item.product_id}`
            : 'invalid'

        if (key === 'invalid') continue

        const existing = map.get(key)
        if (!existing) {
          map.set(key, { ...item })
          continue
        }

        const totalQty = existing.quantity + item.quantity
        const weighted =
          totalQty > 0
            ? (existing.quantity * existing.unit_cost + item.quantity * item.unit_cost) / totalQty
            : item.unit_cost

        map.set(key, {
          product_id: existing.product_id ?? item.product_id,
          variation_id: existing.variation_id ?? item.variation_id,
          quantity: totalQty,
          unit_cost: Number(weighted.toFixed(2)),
        })
      }

      return Array.from(map.values())
    })()

    let subtotal = 0
    const itemsWithTotals = mergedItems.map((item) => {
      const total_cost = item.quantity * item.unit_cost
      subtotal += total_cost
      return {
        ...item,
        total_cost,
      }
    })

    const tax_amount = 0 // Calculate based on your tax rules
    const total_amount = subtotal + tax_amount

    const insertPOQuery = `
      INSERT INTO tbl_purchase_orders (
        po_number, supplier_id, order_date, expected_date, 
        status, subtotal, tax_amount, total_amount, 
        notes, terms, created_by_user_id
      ) VALUES (?, ?, ?, ?, 'DRAFT', ?, ?, ?, ?, ?, ?)
    `

    const order_date = data.order_date || new Date().toISOString()

    await prisma.$executeRawUnsafe(
      insertPOQuery,
      po_number,
      data.supplier_id,
      order_date,
      data.expected_date || null,
      subtotal,
      tax_amount,
      total_amount,
      data.notes || null,
      data.terms || null,
      data.created_by_user_id || null
    )

    const [{ id: po_id }] = await prisma.$queryRawUnsafe<{ id: number }[]>('SELECT LAST_INSERT_ID() as id')

    // Insert items
    for (const item of itemsWithTotals) {
      await prisma.$executeRawUnsafe(
        `INSERT INTO tbl_purchase_order_items (
          purchase_order_id, product_id, variation_id, 
          quantity, unit_cost, total_cost
        ) VALUES (?, ?, ?, ?, ?, ?)`,
        po_id,
        item.product_id || null,
        item.variation_id || null,
        item.quantity,
        item.unit_cost,
        item.total_cost
      )
    }

    revalidatePath('/purchase-orders')
    return serializeData({ id: po_id, po_number })
  } catch (error) {
    console.error('Error creating purchase order:', error)
    throw new Error('Failed to create purchase order')
  }
}

/**
 * Update purchase order status
 */
export async function updatePurchaseOrderStatus(id: number, status: string) {
  try {
    const spRes = await callProcedureOrNull<any>('CALL sp_po_set_status(?, ?);', [id, status])
    if (!spRes) {
    await prisma.$executeRawUnsafe(
      'UPDATE tbl_purchase_orders SET status = ? WHERE id = ?',
      status,
      id
    )
    }

    revalidatePath('/purchase-orders')
    return serializeData({ success: true })
  } catch (error) {
    console.error('Error updating purchase order status:', error)
    throw new Error('Failed to update purchase order status')
  }
}

/**
 * Delete a purchase order (only if in DRAFT status)
 */
export async function deletePurchaseOrder(id: number) {
  try {
    const spRes = await callProcedureOrNull<any>('CALL sp_po_delete(?);', [id])
    if (spRes) {
      revalidatePath('/purchase-orders')
      return serializeData({ success: true })
    }

    const [po] = await prisma.$queryRawUnsafe<{ status: string }[]>(
      'SELECT status FROM tbl_purchase_orders WHERE id = ?',
      id
    )

    if (!po) {
      throw new Error('Purchase order not found')
    }

    if (po.status !== 'DRAFT') {
      throw new Error('Can only delete purchase orders in DRAFT status')
    }

    await prisma.$executeRawUnsafe('DELETE FROM tbl_purchase_orders WHERE id = ?', id)

    revalidatePath('/purchase-orders')
    return serializeData({ success: true })
  } catch (error) {
    console.error('Error deleting purchase order:', error)
    throw new Error('Failed to delete purchase order')
  }
}

/**
 * Update a purchase order
 */
export async function updatePurchaseOrder(
  id: number,
  data: {
    expected_date?: string
    items?: Array<{
      id?: number
      product_id?: number
      variation_id?: number
      quantity: number
      unit_cost: number
    }>
    notes?: string
    terms?: string
  }
) {
  try {
    const spGet = await callProcedureOrNull<any>('CALL sp_po_get(?);', [id])
    if (spGet) {
      const headerRow = extractResultSet(spGet, 0)[0]
      const existing = headerRow ? normalizePurchaseOrderHeader(headerRow) : null
      if (!existing) throw new Error('Purchase order not found')

      const expectedDateToSet =
        data.expected_date === undefined
          ? existing.expected_date
            ? new Date(existing.expected_date)
            : null
          : data.expected_date
            ? new Date(data.expected_date)
            : null

      const notesToSet = data.notes === undefined ? existing.notes : data.notes || null
      const termsToSet = data.terms === undefined ? existing.terms : data.terms || null

      await callProcedureRequired<any>('CALL sp_po_update_header(?, ?, ?, ?);', [
        id,
        expectedDateToSet,
        notesToSet,
        termsToSet,
      ])

      if (data.items) {
        await callProcedureRequired<any>('CALL sp_po_clear_items(?);', [id])
        for (const item of data.items) {
          await callProcedureRequired<any>('CALL sp_po_add_item(?, ?, ?, ?, ?, ?);', [
            id,
            item.product_id ?? null,
            item.variation_id ?? null,
            item.quantity,
            item.unit_cost,
            null,
          ])
        }
        await callProcedureRequired<any>('CALL sp_po_recompute_totals(?);', [id])
      }

      revalidatePath('/purchase-orders')
      return serializeData({ success: true })
    }

    // Check if PO is in DRAFT status
    const [po] = await prisma.$queryRawUnsafe<{ status: string }[]>(
      'SELECT status FROM tbl_purchase_orders WHERE id = ?',
      id
    )

    if (!po) {
      throw new Error('Purchase order not found')
    }

    if (po.status !== 'DRAFT') {
      throw new Error('Can only edit purchase orders in DRAFT status')
    }

    if (data.items) {
      // Delete existing items
      await prisma.$executeRawUnsafe(
        'DELETE FROM tbl_purchase_order_items WHERE purchase_order_id = ?',
        id
      )

      const mergedItems = (() => {
        const map = new Map<
          string,
          { product_id?: number; variation_id?: number; quantity: number; unit_cost: number }
        >()

        for (const item of data.items) {
          const key = item.variation_id
            ? `v:${item.variation_id}`
            : item.product_id
              ? `p:${item.product_id}`
              : 'invalid'
          if (key === 'invalid') continue

          const existing = map.get(key)
          if (!existing) {
            map.set(key, { product_id: item.product_id, variation_id: item.variation_id, quantity: item.quantity, unit_cost: item.unit_cost })
            continue
          }

          const totalQty = existing.quantity + item.quantity
          const weighted =
            totalQty > 0
              ? (existing.quantity * existing.unit_cost + item.quantity * item.unit_cost) / totalQty
              : item.unit_cost

          map.set(key, {
            product_id: existing.product_id ?? item.product_id,
            variation_id: existing.variation_id ?? item.variation_id,
            quantity: totalQty,
            unit_cost: Number(weighted.toFixed(2)),
          })
        }

        return Array.from(map.values())
      })()

      // Recalculate totals
      let subtotal = 0
      const itemsWithTotals = mergedItems.map((item) => {
        const total_cost = item.quantity * item.unit_cost
        subtotal += total_cost
        return {
          ...item,
          total_cost
        }
      })

      const tax_amount = 0
      const total_amount = subtotal + tax_amount

      // Insert new items
      for (const item of itemsWithTotals) {
        await prisma.$executeRawUnsafe(
          `INSERT INTO tbl_purchase_order_items (
            purchase_order_id, product_id, variation_id, 
            quantity, unit_cost, total_cost
          ) VALUES (?, ?, ?, ?, ?, ?)`,
          id,
          item.product_id || null,
          item.variation_id || null,
          item.quantity,
          item.unit_cost,
          item.total_cost
        )
      }

      // Update totals
      await prisma.$executeRawUnsafe(
        `UPDATE tbl_purchase_orders 
         SET subtotal = ?, tax_amount = ?, total_amount = ? 
         WHERE id = ?`,
        subtotal,
        tax_amount,
        total_amount,
        id
      )
    }

    // Update other fields
    const updates: string[] = []
    const params: any[] = []

    if (data.expected_date !== undefined) {
      updates.push('expected_date = ?')
      params.push(data.expected_date || null)
    }
    if (data.notes !== undefined) {
      updates.push('notes = ?')
      params.push(data.notes || null)
    }
    if (data.terms !== undefined) {
      updates.push('terms = ?')
      params.push(data.terms || null)
    }

    if (updates.length > 0) {
      params.push(id)
      await prisma.$executeRawUnsafe(
        `UPDATE tbl_purchase_orders SET ${updates.join(', ')} WHERE id = ?`,
        ...params
      )
    }

    revalidatePath('/purchase-orders')
    return serializeData({ success: true })
  } catch (error) {
    console.error('Error updating purchase order:', error)
    throw new Error('Failed to update purchase order')
  }
}

/**
 * Update ONLY the items on a purchase order.
 * This is used to allow item edits on APPROVED POs without unlocking header fields.
 */
export async function updatePurchaseOrderItems(
  id: number,
  items: Array<{
    product_id?: number | null
    variation_id?: number | null
    quantity: number
    unit_cost: number
  }>
) {
  try {
    const spGet = await callProcedureOrNull<any>('CALL sp_po_get(?);', [id])
    if (spGet) {
      const headerRow = extractResultSet(spGet, 0)[0]
      const existing = headerRow ? normalizePurchaseOrderHeader(headerRow) : null
      if (!existing) throw new Error('Purchase order not found')

      try {
        await callProcedureRequired<any>('CALL sp_po_clear_items(?);', [id])
        for (const item of items) {
          await callProcedureRequired<any>('CALL sp_po_add_item(?, ?, ?, ?, ?, ?);', [
            id,
            item.product_id ?? null,
            item.variation_id ?? null,
            item.quantity,
            item.unit_cost,
            null,
          ])
        }
        await callProcedureRequired<any>('CALL sp_po_recompute_totals(?);', [id])

        revalidatePath('/purchase-orders')
        revalidatePath(`/purchase-orders/${id}`)
        return serializeData({ success: true })
      } catch (e: unknown) {
        if (!shouldFallbackFromStoredProcedureError(e)) throw e
        // Fall back to raw SQL below.
      }
    }

    const [po] = await prisma.$queryRawUnsafe<{ status: string }[]>(
      'SELECT status FROM tbl_purchase_orders WHERE id = ?',
      id
    )

    if (!po) throw new Error('Purchase order not found')
    if (po.status !== 'DRAFT' && po.status !== 'APPROVED') {
      throw new Error('Can only edit items on purchase orders in DRAFT or APPROVED status')
    }

    await prisma.$executeRawUnsafe('DELETE FROM tbl_purchase_order_items WHERE purchase_order_id = ?', id)

    const mergedItems = (() => {
      const map = new Map<string, { product_id?: number; variation_id?: number; quantity: number; unit_cost: number }>()

      for (const item of items) {
        const variationId = item.variation_id ?? undefined
        const productId = item.product_id ?? undefined
        const key = variationId
          ? `v:${variationId}`
          : productId
            ? `p:${productId}`
            : 'invalid'
        if (key === 'invalid') continue

        const existing = map.get(key)
        if (!existing) {
          map.set(key, { product_id: productId, variation_id: variationId, quantity: item.quantity, unit_cost: item.unit_cost })
          continue
        }

        const totalQty = existing.quantity + item.quantity
        const weighted =
          totalQty > 0
            ? (existing.quantity * existing.unit_cost + item.quantity * item.unit_cost) / totalQty
            : item.unit_cost

        map.set(key, {
          product_id: existing.product_id ?? productId,
          variation_id: existing.variation_id ?? variationId,
          quantity: totalQty,
          unit_cost: Number(weighted.toFixed(2)),
        })
      }

      return Array.from(map.values())
    })()

    let subtotal = 0
    const itemsWithTotals = mergedItems.map((item) => {
      const total_cost = item.quantity * item.unit_cost
      subtotal += total_cost
      return { ...item, total_cost }
    })

    const tax_amount = 0
    const total_amount = subtotal + tax_amount

    for (const item of itemsWithTotals) {
      await prisma.$executeRawUnsafe(
        `INSERT INTO tbl_purchase_order_items (
          purchase_order_id, product_id, variation_id,
          quantity, unit_cost, total_cost
        ) VALUES (?, ?, ?, ?, ?, ?)`,
        id,
        item.product_id || null,
        item.variation_id || null,
        item.quantity,
        item.unit_cost,
        item.total_cost
      )
    }

    await prisma.$executeRawUnsafe(
      `UPDATE tbl_purchase_orders
       SET subtotal = ?, tax_amount = ?, total_amount = ?, updated_at = NOW()
       WHERE id = ?`,
      subtotal,
      tax_amount,
      total_amount,
      id
    )

    revalidatePath('/purchase-orders')
    revalidatePath(`/purchase-orders/${id}`)
    return serializeData({ success: true })
  } catch (error) {
    console.error('Error updating purchase order items:', error)
    throw new Error('Failed to update purchase order items')
  }
}

/**
 * Convert purchase order to GRN data for pre-filling
 */
export async function convertPOToGRNData(poId: number) {
  try {
    const poData = await getPurchaseOrder(poId)
    
    if (!poData.header) {
      throw new Error('Purchase order not found')
    }

    // Map PO items to GRN format
    const grnItems = poData.items.map((item: PurchaseOrderItem) => ({
      variant_id: item.variation_id,
      product_id: item.product_id,
      quantity_ordered: item.quantity,
      quantity_received: item.quantity, // Default to full quantity
      quantity_rejected: 0,
      unit_cost: item.unit_cost,
      unit_price: item.unit_cost * 1.3, // Default markup, can be adjusted
      remarks: item.notes || '',
      product_name: item.product_name,
      product_sku: item.product_sku,
      variation_sku: item.variation_sku,
      variation_size: item.variation_size,
      variation_color: item.variation_color,
      variation_material: item.variation_material
    }))

    return serializeData({
      purchase_order_id: poData.header.id,
      supplier_id: poData.header.supplier_id,
      supplier_name: poData.header.supplier_name,
      po_number: poData.header.po_number,
      items: grnItems
    })
  } catch (error) {
    console.error('Error converting PO to GRN:', error)
    throw new Error('Failed to convert purchase order to GRN')
  }
}
