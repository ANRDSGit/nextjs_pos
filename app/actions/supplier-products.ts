'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'

export type SupplierProductUpsertInput = {
  supplierId: number
  productId: number
  supplierSku: string | null
  defaultCost: number | null
}

function asNumber(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) throw new Error('Invalid number')
  return n
}

async function tryCallProcedure<T = any>(sql: string, params: any[]): Promise<T | null> {
  try {
    // Prisma will return an array of result sets for stored procedures in MySQL/MariaDB.
    // Different drivers/adapters can shape the output differently, so callers should be defensive.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const res: any = await prisma.$queryRawUnsafe(sql, ...params)
    return res as T
  } catch {
    return null
  }
}

export async function getSupplierProducts(supplierId: number) {
  try {
    const sid = asNumber(supplierId)

    const spRes = await tryCallProcedure<any>('CALL sp_supplier_products_list_by_supplier(?);', [sid])
    if (spRes) {
      // Typically: [rows, meta] or [[rows], meta] depending on driver.
      const first = Array.isArray(spRes) ? spRes[0] : null
      const rows = Array.isArray(first) ? first : Array.isArray(spRes) ? spRes : []

      // If rows come back as arrays (rowsAsArray=true), normalize them.
      if (Array.isArray(rows) && rows.length > 0 && Array.isArray(rows[0])) {
        const normalized = (rows as any[]).map((r) => ({
          supplier_product_id: Number(r[0]),
          supplier_id: Number(r[1]),
          product_id: Number(r[2]),
          supplier_sku: r[3] == null ? null : String(r[3]),
          default_cost: r[4] == null ? null : Number(r[4]),
          product_name: r[5] == null ? '' : String(r[5]),
          product_sku: r[6] == null ? null : String(r[6]),
          product_barcode: r[7] == null ? null : String(r[7]),
        }))

        return { success: true as const, rows: normalized }
      }

      return { success: true as const, rows }
    }

    // Fallback raw SQL (dev environments without stored procedures)
    const rows = await prisma.$queryRaw<
      Array<{
        supplier_product_id: number
        supplier_id: number
        product_id: number
        supplier_sku: string | null
        default_cost: number | null
        product_name: string
        product_sku: string | null
        product_barcode: string | null
      }>
    >`
      SELECT
        sp.id AS supplier_product_id,
        sp.supplier_id,
        sp.product_id,
        sp.supplier_sku,
        sp.default_cost,
        p.name AS product_name,
        p.sku AS product_sku,
        p.barcode AS product_barcode
      FROM tbl_supplier_products sp
      JOIN tbl_products p ON p.id = sp.product_id
      WHERE sp.supplier_id = ${sid}
      ORDER BY p.name ASC
    `

    return { success: true as const, rows }
  } catch (e: any) {
    return { success: false as const, error: e?.message || 'Failed to load supplier products' }
  }
}

export async function upsertSupplierProduct(input: SupplierProductUpsertInput) {
  try {
    const supplierId = asNumber(input.supplierId)
    const productId = asNumber(input.productId)

    const supplierSku = (input.supplierSku ?? '').trim() || null
    const defaultCost = input.defaultCost == null ? null : asNumber(input.defaultCost)

    const spRes = await tryCallProcedure<any>('CALL sp_supplier_products_upsert(?, ?, ?, ?);', [
      supplierId,
      productId,
      supplierSku,
      defaultCost,
    ])

    if (!spRes) {
      await prisma.$executeRaw`
        INSERT INTO tbl_supplier_products (supplier_id, product_id, supplier_sku, default_cost)
        VALUES (${supplierId}, ${productId}, ${supplierSku}, ${defaultCost})
        ON DUPLICATE KEY UPDATE
          supplier_sku = VALUES(supplier_sku),
          default_cost = VALUES(default_cost),
          updated_at = CURRENT_TIMESTAMP
      `
    }

    revalidatePath(`/suppliers/${supplierId}`)
    return { success: true as const }
  } catch (e: any) {
    return { success: false as const, error: e?.message || 'Failed to save supplier product' }
  }
}

export async function removeSupplierProduct(supplierId: number, productId: number) {
  try {
    const sid = asNumber(supplierId)
    const pid = asNumber(productId)

    const spRes = await tryCallProcedure<any>('CALL sp_supplier_products_remove(?, ?);', [sid, pid])
    if (!spRes) {
      await prisma.$executeRaw`
        DELETE FROM tbl_supplier_products
        WHERE supplier_id = ${sid} AND product_id = ${pid}
      `
    }

    revalidatePath(`/suppliers/${sid}`)
    return { success: true as const }
  } catch (e: any) {
    return { success: false as const, error: e?.message || 'Failed to remove supplier product' }
  }
}

export async function setSupplierProducts(
  supplierId: number,
  items: Array<{ product_id: number; supplier_sku?: string | null; default_cost?: number | null }>
) {
  try {
    const sid = asNumber(supplierId)

    const normalized = (items || [])
      .map((i) => ({
        product_id: asNumber(i.product_id),
        supplier_sku: (i.supplier_sku ?? '').trim() || null,
        default_cost: i.default_cost == null || String(i.default_cost).trim() === '' ? null : asNumber(i.default_cost),
      }))
      .filter((i) => i.product_id > 0)

    const payload = JSON.stringify(normalized)

    const spRes = await tryCallProcedure<any>('CALL sp_supplier_products_set(?, ?);', [sid, payload])
    if (!spRes) {
      // Fallback raw SQL: replace mappings in a transaction
      await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`
          DELETE FROM tbl_supplier_products
          WHERE supplier_id = ${sid}
        `

        for (const it of normalized) {
          await tx.$executeRaw`
            INSERT INTO tbl_supplier_products (supplier_id, product_id, supplier_sku, default_cost)
            VALUES (${sid}, ${it.product_id}, ${it.supplier_sku}, ${it.default_cost})
            ON DUPLICATE KEY UPDATE
              supplier_sku = VALUES(supplier_sku),
              default_cost = VALUES(default_cost),
              updated_at = CURRENT_TIMESTAMP
          `
        }
      })
    }

    revalidatePath(`/suppliers/${sid}`)
    return { success: true as const }
  } catch (e: any) {
    return { success: false as const, error: e?.message || 'Failed to save supplier products' }
  }
}
