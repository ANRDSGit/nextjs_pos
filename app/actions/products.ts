'use server'

import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { serializeData } from '@/lib/utils'

export interface GetProductsParams {
  page?: number
  limit?: number
  search?: string
  categoryId?: number // Optional: filter by category
  status?: string // Optional: 'active' | 'inactive'
  supplierId?: number // Optional: filter by supplier mapping
}

function safeJsonParse<T>(value: unknown, fallback: T): T {
  if (typeof value !== 'string' || value.trim().length === 0) return fallback
  try {
    return JSON.parse(value) as T
  } catch {
    return fallback
  }
}

function parseSupplierIdsFromFormData(formData: FormData): number[] {
  const raw = String(formData.get('supplier_ids') ?? '').trim()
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

function toNumberOrNull(value: unknown): number | null {
  if (value == null) return null
  const str = String(value).trim()
  if (str.length === 0) return null
  const n = Number(str)
  return Number.isFinite(n) ? n : null
}

function normalizeProductIdRows(rows: any): number[] {
  if (!Array.isArray(rows)) return []
  const ids: number[] = []
  for (const r of rows) {
    if (Array.isArray(r)) {
      const n = Number(r[0])
      if (Number.isFinite(n) && n > 0) ids.push(n)
      continue
    }
    const n = Number((r as any)?.product_id)
    if (Number.isFinite(n) && n > 0) ids.push(n)
  }
  return Array.from(new Set(ids))
}

export async function getProducts(params: GetProductsParams = {}) {
  const { page = 1, limit = 10, search = '', categoryId, status, supplierId } = params
  const skip = (page - 1) * limit
  
  const where: any = {
    ...(search
      ? {
          OR: [
            { name: { contains: search } },
            { sku: { contains: search } },
            { barcode: { contains: search } },
            {
              variations: {
                some: {
                  sku: { contains: search },
                },
              },
            },
          ],
        }
      : {}),
    ...(categoryId ? { category_id: categoryId } : {}),
    ...(status ? { is_active: status === 'active' } : {}),
  }

  // Supplier filter uses the join table tbl_supplier_products.
  // We fetch mapped product ids first and then apply an id IN (...) filter to the Prisma query.
  if (supplierId != null && Number.isFinite(Number(supplierId)) && Number(supplierId) > 0) {
    const rows: any = await prisma.$queryRawUnsafe(
      'SELECT product_id FROM tbl_supplier_products WHERE supplier_id = ?',
      Number(supplierId)
    )
    const mappedIds = normalizeProductIdRows(rows)
    // If no mappings, force empty result.
    where.id = { in: mappedIds.length ? mappedIds : [-1] }
  }

  const [products, total] = await Promise.all([
    prisma.products.findMany({
      where,
      include: {
        product_categories: true,
        images: {
          select: {
            id: true,
            image_url: true,
            sort_order: true,
          },
          orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
        },
        variations: {
          orderBy: { id: 'asc' },
          select: {
            id: true,
            sku: true,
            size: true,
            color: true,
            material: true,
            cost_price: true,
            selling_price: true,
            images: {
              select: {
                id: true,
                image_url: true,
                sort_order: true,
              },
              orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
            },
          },
        },
        _count: {
          select: {
            variations: true,
            images: true,
          },
        },
      },
      orderBy: {
        created_at: 'desc',
      },
      skip,
      take: limit,
    }),
    prisma.products.count({ where })
  ])

  return {
    success: true,
    products: serializeData(products),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    }
  }
}

// Lightweight list for dropdowns/search (e.g. Offers targeting UI)
export async function getProductSelectOptions(params: { limit?: number } = {}) {
  const { limit = 1000 } = params
  try {
    const products = await prisma.products.findMany({
      select: {
        id: true,
        name: true,
        sku: true,
        barcode: true,
        is_active: true,
      },
      orderBy: { name: 'asc' },
      take: limit,
    })
    return { success: true, products: serializeData(products) }
  } catch (error) {
    console.error('Error fetching product options:', error)
    return { success: false, error: 'Failed to fetch products' }
  }
}

export async function getProductsByIds(ids: number[]) {
  try {
    const uniqueIds = Array.from(new Set((ids || []).map((id) => Number(id)).filter((id) => !Number.isNaN(id))))
    if (uniqueIds.length === 0) {
      return { success: true, products: [] }
    }

    const products = await prisma.products.findMany({
      where: { id: { in: uniqueIds } },
      include: {
        product_categories: true,
        variations: {
          select: {
            id: true,
            sku: true,
            size: true,
            color: true,
            material: true,
            cost_price: true,
            selling_price: true,
          },
        },
        images: true,
      }
    })

    return { success: true, products: serializeData(products) }
  } catch (error) {
    console.error('Error fetching products by ids:', error)
    return { success: false, error: 'Failed to fetch products' }
  }
}

export async function getProduct(id: number) {
  const product = await prisma.products.findUnique({
    where: { id },
    include: {
      product_categories: true,
      images: {
        orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
      },
      variations: {
        orderBy: { id: 'asc' },
        include: {
          images: {
            orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
          },
        },
      },
    }
  })
  if (!product) return null
  return serializeData(product)
}

// Helper to get next barcode
export async function getNextBarcode() {
  try {
    // Fetch all barcodes to determine the next usage
    // Optimisation: We could limit this, but for now getting all barcodes to find max 6-digit number is safest
    const products = await prisma.products.findMany({
      select: { barcode: true },
      where: {
        barcode: {
          not: null
        }
      }
    })

    let maxBarcode = 100000

    products.forEach(p => {
      if (p.barcode && /^\d{6}$/.test(p.barcode)) {
        const val = parseInt(p.barcode)
        if (val >= maxBarcode) {
          maxBarcode = val + 1
        }
      }
    })

    return { success: true, barcode: maxBarcode.toString() }
  } catch (error) {
    console.error('Error generating barcode:', error)
    return { success: false, error: 'Failed to generate barcode' }
  }
}

export type CreateProductCoreVariationInput = {
  sku: string
  size: string | null
  color: string | null
  material: string | null
  cost_price: number
  selling_price: number
  images: string[]
}

export type CreateProductCoreInput = {
  name: string
  sku: string | null
  barcode: string | null
  price: number
  cost: number
  category_id: number | null
  is_active: boolean
  is_featured: boolean
  description: string
  url: string
  tags: string
  supplierIds: number[]
  productImages: string[]
  variations: CreateProductCoreVariationInput[]
}

export async function createProductCore(input: CreateProductCoreInput) {
  const {
    name,
    sku,
    barcode,
    price,
    cost,
    category_id,
    is_active,
    is_featured,
    description,
    url,
    tags,
    supplierIds,
    productImages,
    variations,
  } = input

  const product = await prisma.$transaction(async (tx) => {
    const created = await tx.products.create({
      data: {
        name,
        sku: sku || null,
        barcode: barcode || null,
        price,
        cost,
        category_id,
        is_active,
        is_featured,
        description,
        url,
        tags,
        created_at: new Date(),
        updated_at: new Date(),
        ...(productImages.length
          ? {
              images: {
                create: productImages.map((image_url, idx) => ({
                  image_url,
                  sort_order: idx,
                })),
              },
            }
          : {}),
        ...(variations.length
          ? {
              variations: {
                create: variations.map((v) => ({
                  sku: v.sku,
                  size: v.size,
                  color: v.color,
                  material: v.material,
                  cost_price: v.cost_price,
                  selling_price: v.selling_price,
                  created_at: new Date(),
                  updated_at: new Date(),
                  ...(v.images.length
                    ? {
                        images: {
                          create: v.images.map((image_url, idx) => ({
                            image_url,
                            sort_order: idx,
                          })),
                        },
                      }
                    : {}),
                })),
              },
            }
          : {}),
      },
      include: {
        product_categories: true,
        images: true,
        variations: { include: { images: true } },
      },
    })

    // For products that are created without variations, maintain a single "default" variation
    // (size/color/material all NULL) so downstream flows like GRN can receive stock.
    if (!variations.length) {
      const desiredSku = (created.sku ?? '').trim()
      const fallbackSku = `PV-DEFAULT-${created.id}`
      const defaultSku = desiredSku || fallbackSku

      try {
        await tx.product_variations.create({
          data: {
            product_id: created.id,
            sku: defaultSku,
            size: null,
            color: null,
            material: null,
            cost_price: Number(cost) || 0,
            selling_price: Number(price) || 0,
            created_at: new Date(),
            updated_at: new Date(),
          },
        })
      } catch (e: any) {
        // If SKU collides with an existing variation SKU elsewhere, fall back to a deterministic one.
        if (defaultSku !== fallbackSku) {
          await tx.product_variations.create({
            data: {
              product_id: created.id,
              sku: fallbackSku,
              size: null,
              color: null,
              material: null,
              cost_price: Number(cost) || 0,
              selling_price: Number(price) || 0,
              created_at: new Date(),
              updated_at: new Date(),
            },
          })
        } else {
          throw e
        }
      }

      return tx.products.findUnique({
        where: { id: created.id },
        include: {
          product_categories: true,
          images: true,
          variations: { include: { images: true } },
        },
      })
    }

    if (supplierIds.length) {
      for (const sid of supplierIds) {
        await tx.$executeRaw`
          INSERT INTO tbl_supplier_products (supplier_id, product_id)
          VALUES (${sid}, ${created.id})
          ON DUPLICATE KEY UPDATE updated_at = CURRENT_TIMESTAMP
        `
      }
    }

    return created
  })

  return product
}

export async function createProduct(formData: FormData) {
  try {
    const name = formData.get('name') as string
    const sku = formData.get('sku') as string
    const barcode = formData.get('barcode') as string
    const price = parseFloat(formData.get('price') as string)
    const cost = parseFloat(formData.get('cost') as string) || 0
    const category_id = formData.get('category_id') ? parseInt(formData.get('category_id') as string) : null
    const is_active = formData.get('is_active') === 'on' || formData.get('is_active') === 'true'
    const is_featured = formData.get('is_featured') === 'on' || formData.get('is_featured') === 'true'
    const description = formData.get('description') as string
    const url = formData.get('url') as string
    const tags = formData.get('tags') as string

    const hasVariations = String(formData.get('has_variations') ?? '').trim() === 'true'

    const supplierIds = parseSupplierIdsFromFormData(formData)

    const productImages = safeJsonParse<string[]>(formData.get('product_images_json'), [])
      .map((u) => (typeof u === 'string' ? u.trim() : ''))
      .filter(Boolean)

    const variationsRaw = hasVariations ? safeJsonParse<any[]>(formData.get('variations_json'), []) : []
    const variations = variationsRaw
      .map((v) => {
        const skuVal = String(v?.sku ?? '').trim()
        if (!skuVal) return null

        const images = Array.isArray(v?.images) ? v.images : []
        const cleanedImages = images
          .map((u: any) => String(u ?? '').trim())
          .filter(Boolean)

        return {
          sku: skuVal,
          size: v?.size != null ? String(v.size).trim() || null : null,
          color: v?.color != null ? String(v.color).trim() || null : null,
          material: v?.material != null ? String(v.material).trim() || null : null,
          cost_price: toNumberOrNull(v?.cost_price) ?? 0,
          selling_price: toNumberOrNull(v?.selling_price) ?? 0,
          images: cleanedImages,
        }
      })
      .filter(Boolean) as Array<{
        sku: string
        size: string | null
        color: string | null
        material: string | null
        cost_price: number
        selling_price: number
        images: string[]
      }>

    // Handle image upload logic here if needed, for now assuming string path or generic
    // const image = formData.get('image') as File 

    const product = await createProductCore({
      name,
      sku: sku || null,
      barcode: barcode || null,
      price,
      cost,
      category_id,
      is_active,
      is_featured,
      description,
      url,
      tags,
      supplierIds,
      productImages,
      variations,
    })

    revalidatePath('/products')
    return { success: true, data: serializeData(product) }
  } catch (error: any) {
    console.error('Error creating product:', error)
    if (error.code === 'P2002') {
      const field = error.meta?.target?.[0]
      return { success: false, error: `A product with this ${field} already exists` }
    }
    return { success: false, error: 'Failed to create product' }
  }
}

export async function updateProduct(id: number, formData: FormData) {
  try {
    const name = formData.get('name') as string
    const sku = formData.get('sku') as string
    const barcode = formData.get('barcode') as string
    const price = parseFloat(formData.get('price') as string)
    const cost = parseFloat(formData.get('cost') as string) || 0
    const category_id = formData.get('category_id') ? parseInt(formData.get('category_id') as string) : null
    const is_active = formData.get('is_active') === 'on' || formData.get('is_active') === 'true'
    const is_featured = formData.get('is_featured') === 'on' || formData.get('is_featured') === 'true'
    const description = formData.get('description') as string
    const url = formData.get('url') as string
    const tags = formData.get('tags') as string

    const hasVariations = String(formData.get('has_variations') ?? '').trim() === 'true'

    const supplierIds = parseSupplierIdsFromFormData(formData)

    const productImages = safeJsonParse<string[]>(formData.get('product_images_json'), [])
      .map((u) => (typeof u === 'string' ? u.trim() : ''))
      .filter(Boolean)

    const variationsRaw = hasVariations ? safeJsonParse<any[]>(formData.get('variations_json'), []) : []
    const variations = variationsRaw
      .map((v) => {
        const skuVal = String(v?.sku ?? '').trim()
        if (!skuVal) return null

        const images = Array.isArray(v?.images) ? v.images : []
        const cleanedImages = images
          .map((u: any) => String(u ?? '').trim())
          .filter(Boolean)

        return {
          sku: skuVal,
          size: v?.size != null ? String(v.size).trim() || null : null,
          color: v?.color != null ? String(v.color).trim() || null : null,
          material: v?.material != null ? String(v.material).trim() || null : null,
          cost_price: toNumberOrNull(v?.cost_price) ?? 0,
          selling_price: toNumberOrNull(v?.selling_price) ?? 0,
          images: cleanedImages,
        }
      })
      .filter(Boolean) as Array<{
        sku: string
        size: string | null
        color: string | null
        material: string | null
        cost_price: number
        selling_price: number
        images: string[]
      }>

    const product = await prisma.$transaction(async (tx) => {
      await tx.product_images.deleteMany({ where: { product_id: id } })
      await tx.product_variations.deleteMany({ where: { product_id: id } })

      // Replace supplier mappings for this product
      await tx.$executeRaw`
        DELETE FROM tbl_supplier_products
        WHERE product_id = ${id}
      `

      for (const sid of supplierIds) {
        await tx.$executeRaw`
          INSERT INTO tbl_supplier_products (supplier_id, product_id)
          VALUES (${sid}, ${id})
          ON DUPLICATE KEY UPDATE updated_at = CURRENT_TIMESTAMP
        `
      }

      const updated = await tx.products.update({
        where: { id },
        data: {
          name,
          sku: sku || null,
          barcode: barcode || null,
          price,
          cost,
          category_id,
          is_active,
          is_featured,
          description,
          url,
          tags,
          updated_at: new Date(),
          ...(productImages.length
            ? {
                images: {
                  create: productImages.map((image_url, idx) => ({
                    image_url,
                    sort_order: idx,
                  })),
                },
              }
            : {}),
          ...(variations.length
            ? {
                variations: {
                  create: variations.map((v) => ({
                    sku: v.sku,
                    size: v.size,
                    color: v.color,
                    material: v.material,
                    cost_price: v.cost_price,
                    selling_price: v.selling_price,
                    created_at: new Date(),
                    updated_at: new Date(),
                    ...(v.images.length
                      ? {
                          images: {
                            create: v.images.map((image_url, idx) => ({
                              image_url,
                              sort_order: idx,
                            })),
                          },
                        }
                      : {}),
                  })),
                },
              }
            : {}),
        },
        include: {
          product_categories: true,
          images: true,
          variations: { include: { images: true } },
        },
      })

      // If the product is updated without explicit variations, ensure there is a single default variation.
      if (!variations.length) {
        const desiredSku = (updated.sku ?? '').trim()
        const fallbackSku = `PV-DEFAULT-${updated.id}`
        const defaultSku = desiredSku || fallbackSku

        try {
          await tx.product_variations.create({
            data: {
              product_id: updated.id,
              sku: defaultSku,
              size: null,
              color: null,
              material: null,
              cost_price: Number(cost) || 0,
              selling_price: Number(price) || 0,
              created_at: new Date(),
              updated_at: new Date(),
            },
          })
        } catch (e: any) {
          if (defaultSku !== fallbackSku) {
            await tx.product_variations.create({
              data: {
                product_id: updated.id,
                sku: fallbackSku,
                size: null,
                color: null,
                material: null,
                cost_price: Number(cost) || 0,
                selling_price: Number(price) || 0,
                created_at: new Date(),
                updated_at: new Date(),
              },
            })
          } else {
            throw e
          }
        }

        return tx.products.findUnique({
          where: { id: updated.id },
          include: {
            product_categories: true,
            images: true,
            variations: { include: { images: true } },
          },
        })
      }

      return updated
    })

    revalidatePath('/products')
    return { success: true, data: serializeData(product) }
  } catch (error: any) {
    console.error('Error updating product:', error)
    if (error.code === 'P2002') {
      const field = error.meta?.target?.[0]
      return { success: false, error: `A product with this ${field} already exists` }
    }
    return { success: false, error: 'Failed to update product' }
  }
}

export async function deleteProduct(id: number) {
  try {
    await prisma.products.delete({
      where: { id }
    })
    revalidatePath('/products')
    return { success: true }
  } catch (error) {
    console.error('Error deleting product:', error)
    return { success: false, error: 'Failed to delete product' }
  }
}

export async function setProductActive(id: number, isActive: boolean) {
  try {
    await prisma.products.update({
      where: { id: Number(id) },
      data: {
        is_active: !!isActive,
        updated_at: new Date(),
      },
    })

    revalidatePath('/products')
    revalidatePath('/pos')
    return { success: true }
  } catch (error) {
    console.error('Error updating product active status:', error)
    return { success: false, error: 'Failed to update product status' }
  }
}

export async function getProductStats() {
    try {
    const [totalProducts, activeProducts, productsWithNoVariations] = await Promise.all([
      prisma.products.count(),
      prisma.products.count({ where: { is_active: true } }),
      prisma.products.count({
        where: {
          OR: [
            { variations: { none: {} } },
            {
              variations: {
                every: {
                  size: null,
                  color: null,
                  material: null,
                },
              },
              // Only 1 variation that is effectively a default SKU
              NOT: {
                variations: {
                  some: {
                    OR: [
                      { size: { not: null } },
                      { color: { not: null } },
                      { material: { not: null } },
                    ],
                  },
                },
              },
            },
          ],
        },
      }),
    ])

        return {
            success: true,
            stats: {
                totalProducts,
                activeProducts,
              productsWithNoVariations
            }
        }
    } catch (error) {
        console.error('Error fetching product stats:', error)
        return { success: false, error: 'Failed' }
    }
}
