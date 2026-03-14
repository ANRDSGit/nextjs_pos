'use server'

import { prisma } from '@/lib/prisma'
import { serializeData } from '@/lib/utils'

function asNumber(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) throw new Error('Invalid number')
  return n
}

function normalizeIdRows(rows: any): number[] {
  if (!Array.isArray(rows)) return []

  const ids: number[] = []
  for (const r of rows) {
    if (Array.isArray(r)) {
      const n = Number(r[0])
      if (Number.isFinite(n) && n > 0) ids.push(n)
      continue
    }

    const n = Number((r as any)?.supplier_id)
    if (Number.isFinite(n) && n > 0) ids.push(n)
  }

  return Array.from(new Set(ids))
}

export async function getProductSupplierIds(productId: number) {
  try {
    const pid = asNumber(productId)

    const rows: any = await prisma.$queryRawUnsafe(
      'SELECT supplier_id FROM tbl_supplier_products WHERE product_id = ? ORDER BY supplier_id ASC',
      pid
    )

    const supplierIds = normalizeIdRows(rows)
    return { success: true as const, supplierIds: serializeData(supplierIds) }
  } catch (e: any) {
    return { success: false as const, error: e?.message || 'Failed to load product suppliers' }
  }
}
