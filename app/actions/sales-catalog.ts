'use server'

import { prisma } from '@/lib/prisma'
import { serializeData } from '@/lib/utils'

export type SalesCatalogItem = {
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
  price: number
}

export async function getSalesCatalogItems(params: { limit?: number; search?: string } = {}) {
  const { limit = 1000, search = '' } = params
  const trimmed = search.trim()

  const where: any = {
    is_active: true,
    ...(trimmed
      ? {
          OR: [
            { name: { contains: trimmed, mode: 'insensitive' } },
            { sku: { contains: trimmed, mode: 'insensitive' } },
            { barcode: { contains: trimmed, mode: 'insensitive' } },
          ],
        }
      : {}),
  }

  const products = await prisma.products.findMany({
    where,
    orderBy: { name: 'asc' },
    take: limit,
    select: {
      id: true,
      name: true,
      sku: true,
      price: true,
      variations: {
        orderBy: { id: 'asc' },
        select: {
          id: true,
          sku: true,
          size: true,
          color: true,
          material: true,
          selling_price: true,
        },
      },
    },
  })

  const out: SalesCatalogItem[] = []
  for (const p of products as any[]) {
    out.push({
      type: 'product',
      id: Number(p.id),
      product_id: Number(p.id),
      product_name: String(p.name ?? ''),
      product_sku: p.sku ?? null,
      variation_id: null,
      variation_sku: null,
      size: null,
      color: null,
      material: null,
      price: Number(p.price ?? 0),
    })

    for (const v of (p.variations ?? []) as any[]) {
      out.push({
        type: 'variation',
        id: Number(v.id),
        product_id: Number(p.id),
        product_name: String(p.name ?? ''),
        product_sku: p.sku ?? null,
        variation_id: Number(v.id),
        variation_sku: v.sku ?? null,
        size: v.size ?? null,
        color: v.color ?? null,
        material: v.material ?? null,
        price: Number(v.selling_price ?? p.price ?? 0),
      })
    }
  }

  return serializeData(out)
}
