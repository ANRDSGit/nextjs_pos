'use server'

import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { serializeData } from '@/lib/utils'

export type WarrantyScope = 'active' | 'expired'

export interface GetWarrantiesParams {
  page?: number
  limit?: number
  search?: string
  scope: WarrantyScope
}

function getErrorMessage(error: unknown): string {
  if (!error) return 'Unknown error'
  if (typeof error === 'string') return error
  if (typeof error === 'object' && 'message' in error) {
    const msg = (error as { message?: unknown }).message
    if (typeof msg === 'string') return msg
  }
  return 'Unknown error'
}

function toTrimmedStringOrNull(value: FormDataEntryValue | null): string | null {
  if (value == null) return null
  const str = String(value).trim()
  return str.length > 0 ? str : null
}

function toNumberOrNull(value: FormDataEntryValue | null): number | null {
  if (value == null) return null
  const str = String(value).trim()
  if (!str) return null
  const num = Number(str)
  return Number.isFinite(num) ? num : null
}

function toWarrantyStatus(value: FormDataEntryValue | null): 'ACTIVE' | 'EXPIRED' | 'CLAIMED' | 'VOID' {
  const raw = String(value ?? '').trim().toUpperCase()
  if (raw === 'EXPIRED' || raw === 'CLAIMED' || raw === 'VOID') return raw
  return 'ACTIVE'
}

export async function getWarranties(params: GetWarrantiesParams) {
  try {
    const { scope, page = 1, limit = 10, search = '' } = params
    const safeLimit = Math.min(Math.max(Number(limit) || 10, 1), 100)
    const safePage = Math.max(Number(page) || 1, 1)
    const skip = (safePage - 1) * safeLimit

    const normalizedSearch = String(search ?? '').trim()
    const like = `%${normalizedSearch}%`

    const scopeWhere =
      scope === 'active'
        ? `w.status = 'ACTIVE' AND (w.end_date IS NULL OR w.end_date >= CURDATE())`
        : `(w.status <> 'ACTIVE' OR (w.end_date IS NOT NULL AND w.end_date < CURDATE()))`

    const searchWhere =
      normalizedSearch.length === 0
        ? '1=1'
        : `(
            w.warranty_number LIKE ?
            OR p.name LIKE ?
            OR IFNULL(p.sku, '') LIKE ?
            OR IFNULL(c.name, '') LIKE ?
            OR IFNULL(c.phone, '') LIKE ?
            OR IFNULL(w.sale_reference, '') LIKE ?
          )`

    const searchParams = normalizedSearch.length === 0 ? [] : [like, like, like, like, like, like]

    const rows = await prisma.$queryRawUnsafe<unknown[]>(
      `SELECT
        w.id,
        w.warranty_number,
        w.sale_reference,
        w.product_id,
        w.customer_id,
        w.start_date,
        w.end_date,
        w.status,
        w.claimed_at,
        w.notes,
        w.created_at,
        w.updated_at,
        p.name AS product_name,
        p.sku AS product_sku,
        c.name AS customer_name,
        c.phone AS customer_phone
      FROM tbl_warranties w
      INNER JOIN tbl_products p ON p.id = w.product_id
      LEFT JOIN tbl_customers c ON c.id = w.customer_id
      WHERE ${scopeWhere}
        AND ${searchWhere}
      ORDER BY w.created_at DESC
      LIMIT ? OFFSET ?`,
      ...searchParams,
      safeLimit,
      skip
    )

    const countRows = await prisma.$queryRawUnsafe<Array<{ total: number }>>(
      `SELECT COUNT(*) AS total
       FROM tbl_warranties w
       INNER JOIN tbl_products p ON p.id = w.product_id
       LEFT JOIN tbl_customers c ON c.id = w.customer_id
       WHERE ${scopeWhere}
         AND ${searchWhere}`,
      ...searchParams
    )

    const total = Number(countRows?.[0]?.total ?? 0)

    return {
      success: true as const,
      warranties: serializeData(rows),
      pagination: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages: Math.ceil(total / safeLimit),
      },
    }
  } catch (error: unknown) {
    console.error('getWarranties error:', error)
    return { success: false as const, error: getErrorMessage(error) || 'Failed to fetch warranties' }
  }
}

export async function createWarranty(formData: FormData) {
  try {
    const warranty_number = String(formData.get('warranty_number') ?? '').trim()
    if (!warranty_number) return { success: false as const, error: 'Warranty number is required' }

    const product_id = Number(formData.get('product_id') ?? 0)
    if (!Number.isFinite(product_id) || product_id <= 0) {
      return { success: false as const, error: 'Product is required' }
    }

    const customer_id = toNumberOrNull(formData.get('customer_id'))
    const sale_reference = toTrimmedStringOrNull(formData.get('sale_reference'))

    const start_date = String(formData.get('start_date') ?? '').trim()
    if (!start_date) return { success: false as const, error: 'Start date is required' }

    const end_date = toTrimmedStringOrNull(formData.get('end_date'))
    const status = toWarrantyStatus(formData.get('status'))

    const claimedAtRaw = toTrimmedStringOrNull(formData.get('claimed_at'))
    const claimed_at = claimedAtRaw ? new Date(claimedAtRaw) : null

    const notes = toTrimmedStringOrNull(formData.get('notes'))

    await prisma.$executeRaw`
      INSERT INTO tbl_warranties
        (warranty_number, product_id, customer_id, sale_reference, start_date, end_date, status, claimed_at, notes, created_at, updated_at)
      VALUES
        (${warranty_number}, ${product_id}, ${customer_id}, ${sale_reference}, ${start_date}, ${end_date}, ${status}, ${claimed_at}, ${notes}, ${new Date()}, ${new Date()})
    `

    revalidatePath('/warranties')
    return { success: true as const }
  } catch (error: unknown) {
    console.error('createWarranty error:', error)
    const msg = getErrorMessage(error)
    if (msg.toLowerCase().includes('duplicate') || msg.toLowerCase().includes('unique')) {
      return { success: false as const, error: 'Warranty number already exists' }
    }
    return { success: false as const, error: 'Failed to create warranty' }
  }
}

export async function updateWarranty(id: number, formData: FormData) {
  try {
    const warrantyId = Number(id)
    if (!Number.isFinite(warrantyId) || warrantyId <= 0) return { success: false as const, error: 'Invalid warranty id' }

    const warranty_number = String(formData.get('warranty_number') ?? '').trim()
    if (!warranty_number) return { success: false as const, error: 'Warranty number is required' }

    const product_id = Number(formData.get('product_id') ?? 0)
    if (!Number.isFinite(product_id) || product_id <= 0) {
      return { success: false as const, error: 'Product is required' }
    }

    const customer_id = toNumberOrNull(formData.get('customer_id'))
    const sale_reference = toTrimmedStringOrNull(formData.get('sale_reference'))

    const start_date = String(formData.get('start_date') ?? '').trim()
    if (!start_date) return { success: false as const, error: 'Start date is required' }

    const end_date = toTrimmedStringOrNull(formData.get('end_date'))
    const status = toWarrantyStatus(formData.get('status'))

    const claimedAtRaw = toTrimmedStringOrNull(formData.get('claimed_at'))
    const claimed_at = claimedAtRaw ? new Date(claimedAtRaw) : null

    const notes = toTrimmedStringOrNull(formData.get('notes'))

    await prisma.$executeRaw`
      UPDATE tbl_warranties
      SET
        warranty_number = ${warranty_number},
        product_id = ${product_id},
        customer_id = ${customer_id},
        sale_reference = ${sale_reference},
        start_date = ${start_date},
        end_date = ${end_date},
        status = ${status},
        claimed_at = ${claimed_at},
        notes = ${notes},
        updated_at = ${new Date()}
      WHERE id = ${warrantyId}
    `

    revalidatePath('/warranties')
    return { success: true as const }
  } catch (error: unknown) {
    console.error('updateWarranty error:', error)
    const msg = getErrorMessage(error)
    if (msg.toLowerCase().includes('duplicate') || msg.toLowerCase().includes('unique')) {
      return { success: false as const, error: 'Warranty number already exists' }
    }
    return { success: false as const, error: 'Failed to update warranty' }
  }
}

export async function deleteWarranty(id: number) {
  try {
    const warrantyId = Number(id)
    if (!Number.isFinite(warrantyId) || warrantyId <= 0) return { success: false as const, error: 'Invalid warranty id' }

    await prisma.$executeRaw`DELETE FROM tbl_warranties WHERE id = ${warrantyId}`
    revalidatePath('/warranties')
    return { success: true as const }
  } catch (error: unknown) {
    console.error('deleteWarranty error:', error)
    return { success: false as const, error: 'Failed to delete warranty' }
  }
}
