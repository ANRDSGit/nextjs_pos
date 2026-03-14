'use server'

import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { serializeData } from '@/lib/utils'

function toTrimmedStringOrNull(value: FormDataEntryValue | null): string | null {
  if (value == null) return null
  const str = String(value).trim()
  return str.length > 0 ? str : null
}

function toNumberOrNull(value: FormDataEntryValue | null): number | null {
  if (value == null) return null
  const str = String(value).trim()
  if (str.length === 0) return null
  const num = Number(str)
  return Number.isFinite(num) ? num : null
}

function parseProductIdsFromFormData(formData: FormData): number[] {
  const raw = String(formData.get('product_ids') ?? '').trim()
  if (!raw) return []

  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return Array.from(
      new Set(
        parsed
          .map((v) => Number(v))
          .filter((n) => Number.isFinite(n) && !Number.isNaN(n) && n > 0)
      )
    )
  } catch {
    return []
  }
}

export interface GetSuppliersParams {
  page?: number
  limit?: number
  search?: string
}

export async function getSupplierSelectOptions(params: { limit?: number; activeOnly?: boolean } = {}) {
  const { limit = 5000, activeOnly = true } = params
  try {
    const rows: any = await prisma.$queryRawUnsafe(
      `SELECT id, name, is_active
       FROM tbl_suppliers
       ${activeOnly ? 'WHERE is_active = 1' : ''}
       ORDER BY name ASC
       LIMIT ?`,
      Number(limit)
    )

    return { success: true as const, suppliers: serializeData(rows) }
  } catch (e: any) {
    return { success: false as const, error: e?.message || 'Failed to fetch suppliers' }
  }
}

export async function getSuppliers(params: GetSuppliersParams = {}) {
  try {
    const { page = 1, limit = 10, search = '' } = params
    const safeLimit = Math.min(Math.max(Number(limit) || 10, 1), 100)
    const safePage = Math.max(Number(page) || 1, 1)
    const skip = (safePage - 1) * safeLimit

    const normalizedSearch = String(search ?? '').trim()
    const like = `%${normalizedSearch}%`

    const [rows, countRows] = await Promise.all([
      prisma.$queryRaw<any[]>`
        SELECT
          id, name, email, phone, address,
          latitude, longitude, place_id, map_url,
          notes, is_active, created_at, updated_at
        FROM tbl_suppliers
        WHERE (
          ${normalizedSearch} = ''
          OR name LIKE ${like}
          OR email LIKE ${like}
          OR phone LIKE ${like}
          OR address LIKE ${like}
          OR notes LIKE ${like}
        )
        ORDER BY created_at DESC
        LIMIT ${safeLimit} OFFSET ${skip}
      `,
      prisma.$queryRaw<any[]>`
        SELECT COUNT(*) AS total
        FROM tbl_suppliers
        WHERE (
          ${normalizedSearch} = ''
          OR name LIKE ${like}
          OR email LIKE ${like}
          OR phone LIKE ${like}
          OR address LIKE ${like}
          OR notes LIKE ${like}
        )
      `,
    ])

    const total = Number((countRows as any)?.[0]?.total ?? 0)

    return {
      success: true,
      suppliers: serializeData(rows),
      pagination: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages: Math.ceil(total / safeLimit),
      },
    }
  } catch (error) {
    console.error('Error fetching suppliers:', error)
    return { success: false, error: 'Failed to fetch suppliers' }
  }
}

export async function createSupplier(formData: FormData) {
  try {
    const name = String(formData.get('name') ?? '').trim()
    if (!name) return { success: false, error: 'Supplier name is required' }

    const email = toTrimmedStringOrNull(formData.get('email'))
    const phone = toTrimmedStringOrNull(formData.get('phone'))
    const address = toTrimmedStringOrNull(formData.get('address'))
    const notes = toTrimmedStringOrNull(formData.get('notes'))
    const is_active = formData.get('is_active') === 'on' || formData.get('is_active') === 'true'

    const latitude = toNumberOrNull(formData.get('latitude'))
    const longitude = toNumberOrNull(formData.get('longitude'))
    const place_id = toTrimmedStringOrNull(formData.get('place_id'))
    const map_url = toTrimmedStringOrNull(formData.get('map_url'))

    const productIds = parseProductIdsFromFormData(formData)

    const created = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        INSERT INTO tbl_suppliers
          (name, email, phone, address, latitude, longitude, place_id, map_url, notes, is_active, created_at, updated_at)
        VALUES
          (${name}, ${email}, ${phone}, ${address}, ${latitude}, ${longitude}, ${place_id}, ${map_url}, ${notes}, ${is_active}, ${new Date()}, ${new Date()})
      `

      const idRows = await tx.$queryRaw<any[]>`SELECT LAST_INSERT_ID() AS id`
      const supplierId = Number((idRows as any)?.[0]?.id)

      if (Number.isFinite(supplierId) && supplierId > 0) {
        await tx.$executeRaw`DELETE FROM tbl_supplier_products WHERE supplier_id = ${supplierId}`
        for (const productId of productIds) {
          await tx.$executeRaw`
            INSERT INTO tbl_supplier_products (supplier_id, product_id, created_at, updated_at)
            VALUES (${supplierId}, ${productId}, ${new Date()}, ${new Date()})
          `
        }
      }

      return { id: supplierId }
    })

    revalidatePath('/suppliers')
    return { success: true, data: serializeData(created) }
  } catch (error: any) {
    console.error('Error creating supplier:', error)
    return { success: false, error: 'Failed to create supplier' }
  }
}

export async function updateSupplier(id: number, formData: FormData) {
  try {
    const supplierId = Number(id)
    if (!Number.isFinite(supplierId) || supplierId <= 0) return { success: false, error: 'Invalid supplier id' }

    const name = String(formData.get('name') ?? '').trim()
    if (!name) return { success: false, error: 'Supplier name is required' }

    const email = toTrimmedStringOrNull(formData.get('email'))
    const phone = toTrimmedStringOrNull(formData.get('phone'))
    const address = toTrimmedStringOrNull(formData.get('address'))
    const notes = toTrimmedStringOrNull(formData.get('notes'))
    const is_active = formData.get('is_active') === 'on' || formData.get('is_active') === 'true'

    const latitude = toNumberOrNull(formData.get('latitude'))
    const longitude = toNumberOrNull(formData.get('longitude'))
    const place_id = toTrimmedStringOrNull(formData.get('place_id'))
    const map_url = toTrimmedStringOrNull(formData.get('map_url'))

    const productIds = parseProductIdsFromFormData(formData)

    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        UPDATE tbl_suppliers
        SET
          name = ${name},
          email = ${email},
          phone = ${phone},
          address = ${address},
          latitude = ${latitude},
          longitude = ${longitude},
          place_id = ${place_id},
          map_url = ${map_url},
          notes = ${notes},
          is_active = ${is_active},
          updated_at = ${new Date()}
        WHERE id = ${supplierId}
      `

      await tx.$executeRaw`DELETE FROM tbl_supplier_products WHERE supplier_id = ${supplierId}`
      for (const productId of productIds) {
        await tx.$executeRaw`
          INSERT INTO tbl_supplier_products (supplier_id, product_id, created_at, updated_at)
          VALUES (${supplierId}, ${productId}, ${new Date()}, ${new Date()})
        `
      }
    })

    revalidatePath('/suppliers')
    return { success: true }
  } catch (error: any) {
    console.error('Error updating supplier:', error)
    return { success: false, error: 'Failed to update supplier' }
  }
}

export async function deleteSupplier(id: number) {
  try {
    const supplierId = Number(id)
    if (!Number.isFinite(supplierId) || supplierId <= 0) return { success: false, error: 'Invalid supplier id' }

    await prisma.$executeRaw`DELETE FROM tbl_suppliers WHERE id = ${supplierId}`
    revalidatePath('/suppliers')
    return { success: true }
  } catch (error) {
    console.error('Error deleting supplier:', error)
    return { success: false, error: 'Failed to delete supplier' }
  }
}

export async function getSupplierProductIds(supplierId: number) {
  try {
    const id = Number(supplierId)
    if (!Number.isFinite(id) || id <= 0) return { success: true, productIds: [] }

    const rows = await prisma.$queryRaw<any[]>`
      SELECT product_id
      FROM tbl_supplier_products
      WHERE supplier_id = ${id}
      ORDER BY product_id ASC
    `

    const productIds = (rows || [])
      .map((r: any) => Number(r?.product_id))
      .filter((n: number) => Number.isFinite(n) && n > 0)

    return { success: true, productIds }
  } catch (error) {
    console.error('Error fetching supplier product ids:', error)
    return { success: false, error: 'Failed to fetch supplier products' }
  }
}
