'use server'

import { prisma } from '@/lib/prisma'
import { queryDb } from '@/lib/mariadb'
import { serializeData } from '@/lib/utils'
import { revalidatePath } from 'next/cache'

function toNumber(value: unknown): number {
  if (value == null) return 0
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0
  if (typeof value === 'bigint') return Number(value)
  if (typeof value === 'string') {
    const n = Number(value)
    return Number.isFinite(n) ? n : 0
  }

  // Prisma Decimal (decimal.js) and similar objects
  const anyVal = value as any
  if (typeof anyVal.toNumber === 'function') {
    const n = anyVal.toNumber()
    return Number.isFinite(n) ? n : 0
  }
  if (typeof anyVal.toString === 'function') {
    const n = Number(anyVal.toString())
    return Number.isFinite(n) ? n : 0
  }

  return 0
}

function isProcedureMissingError(e: unknown): boolean {
  const msg = (e instanceof Error ? e.message : String(e)).toLowerCase()
  return msg.includes('procedure') && msg.includes('does not exist')
}

function extractResultSet(spRes: unknown, index: number): unknown[] {
  if (!Array.isArray(spRes)) return []

  // mariadb/mysql drivers sometimes return the first result set directly.
  if (index === 0 && spRes.length > 0 && !Array.isArray(spRes[0]) && typeof spRes[0] === 'object') {
    return spRes as unknown[]
  }

  const rs = (spRes as any)[index]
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

export async function getProductVariationsMeta(productId: number) {
  const pid = Number(productId)
  if (!Number.isFinite(pid) || pid < 1) {
    return { success: false as const, hasVariations: false, variationsCount: 0, error: 'Invalid product id' }
  }

  try {
    const spRes = await queryDb<any>('CALL sp_product_variations_meta(?);', [pid])
    const row: any = extractFirstRow(spRes) || {}
    const variationsCount = toNumber(row?.variations_count ?? row?.variationsCount ?? 0)
    const hasVariations = variationsCount > 0
    return { success: true as const, hasVariations, variationsCount, source: 'stored_procedure' as const }
  } catch (e: unknown) {
    if (isProcedureMissingError(e)) {
      const variationsCount = await prisma.product_variations.count({ where: { product_id: pid } })
      const hasVariations = variationsCount > 0
      return { success: true as const, hasVariations, variationsCount, source: 'fallback_prisma' as const }
    }
    console.error('getProductVariationsMeta Error:', e)
    return { success: false as const, hasVariations: false, variationsCount: 0, error: 'Failed to check variations' }
  }
}

export async function getSingleProductVariationForCart(productId: number) {
  const pid = Number(productId)
  if (!Number.isFinite(pid) || pid < 1) {
    return { success: false as const, variation: null, error: 'Invalid product id' }
  }

  try {
    // Take up to 2 rows so we can confidently detect "exactly one".
    const rows = await prisma.product_variations.findMany({
      where: { product_id: pid },
      orderBy: { id: 'asc' },
      take: 2,
      select: {
        id: true,
        sku: true,
        size: true,
        color: true,
        material: true,
        selling_price: true,
        cost_price: true,
      },
    })

    if (rows.length !== 1) {
      return { success: false as const, variation: null, error: 'Product does not have exactly one variation' }
    }

    const v: any = rows[0]
    // Prisma Decimal is not serializable across the RSC boundary.
    // Convert to plain numbers so client components can consume it.
    const variation = {
      id: Number(v?.id),
      sku: v?.sku != null ? String(v.sku) : null,
      size: v?.size ?? null,
      color: v?.color ?? null,
      material: v?.material ?? null,
      selling_price: toNumber(v?.selling_price ?? 0),
      cost_price: toNumber(v?.cost_price ?? 0),
    }

    return { success: true as const, variation }
  } catch (e) {
    console.error('getSingleProductVariationForCart Error:', e)
    return { success: false as const, variation: null, error: 'Failed to load variation' }
  }
}

export async function getPOSProducts(query?: string, page: number = 1, limit: number = 12) {
  try {
    const skip = (page - 1) * limit

    const now = new Date()

    const where: any = {
      is_active: true,
    }

    if (query) {
      console.log(`[getPOSProducts] Searching for: ${query}`)
      where.OR = [
        { name: { contains: query } },
        { barcode: { contains: query } },
        { sku: { contains: query } }
      ]
    }

    // UX: when there's no search term, show most-recently-updated products first
    // so newly created/updated items appear immediately in POS.
    const orderBy = query ? ({ name: 'asc' } as const) : ({ updated_at: 'desc' } as const)

  const [products, total] = await Promise.all([
    prisma.products.findMany({
      where,
      include: {
        _count: {
          select: {
            variations: true,
          },
        },
        stocks: {
          select: {
            id: true,
            product_id: true,
            supplier_id: true,
            quantity: true,
            cost: true,
            price: true,
            min_stock: true,
            status: true,
            created_at: true,
            updated_at: true,
            suppliers: {
              select: {
                id: true,
                offer_supplier: {
                  include: {
                    offers: true
                  },
                  where: {
                    offers: {
                      is_active: true,
                      start_date: { lte: now },
                      OR: [{ expiration_date: null }, { expiration_date: { gte: now } }]
                    }
                  }
                }
              }
            }
          }
        },
        offer_product: {
          include: {
            offers: true
          },
          where: {
            offers: {
              is_active: true,
              start_date: { lte: now },
              OR: [
                { expiration_date: null },
                { expiration_date: { gte: now } }
              ]
            }
          }
        },
        product_categories: {
          include: {
            offer_product_category: {
              include: {
                offers: true
              },
              where: {
                offers: {
                  is_active: true,
                  start_date: { lte: now },
                  OR: [{ expiration_date: null }, { expiration_date: { gte: now } }]
                }
              }
            }
          }
        }
      },
      skip,
      take: limit,
      orderBy
    }),
    prisma.products.count({ where })
  ])

  // Transform products to include calculated active offer and stock info helper
  const enhancedProducts = products.map(product => {
    const variationsCount = Number((product as any)?._count?.variations ?? 0)
    const hasVariations = variationsCount > 0

    // Calculate total stock
    const totalStock = product.stocks.reduce((sum, stock) => sum + stock.quantity, 0)

    // Find best offer discount amount (per unit) across Product, Category, and Supplier mappings
    const basePrice = toNumber(product.price)
    let maxDiscount = 0

    const checkOffer = (pivotItems: any[] | undefined | null) => {
      if (!pivotItems) return
      for (const item of pivotItems) {
        const o = item?.offers
        if (!o) continue

        // Include filters should already enforce active range, but keep this defensive
        const start = new Date(o.start_date)
        const end = o.expiration_date ? new Date(o.expiration_date) : new Date(9999, 11, 31)
        if (!o.is_active || start > now || end < now) continue

        const pivotAmount = item.offer_amount != null ? Number(item.offer_amount) : null
        const pivotAmountRaw = item.offer_amount != null ? toNumber(item.offer_amount) : null
        const bulkAmount = o.bulk_offer != null ? toNumber(o.bulk_offer) : null

        let discountAmount = 0
        if (o.offer_type === 'percentage') {
          const pct = pivotAmountRaw ?? bulkAmount ?? 0
          discountAmount = basePrice * (pct / 100)
        } else {
          // fixed amount
          discountAmount = pivotAmountRaw ?? bulkAmount ?? 0
        }

        // Cap discount to base price to avoid negative display prices.
        if (discountAmount > basePrice) discountAmount = basePrice

        // Guard against NaN/Infinity poisoning the comparison.
        if (!Number.isFinite(discountAmount) || discountAmount <= 0) continue

        if (discountAmount > maxDiscount) maxDiscount = discountAmount
      }
    }

    checkOffer(product.offer_product as any)
    checkOffer((product.product_categories as any)?.offer_product_category)

    // NOTE: Supplier-level offers apply to *all* products supplied by that supplier.
    // This POS currently treats offers as product/category-specific only.
    // If you later add an explicit "supplier offer" feature, re-enable this.
    // const supplierPivots = (product.stocks as any[])
    //   .flatMap(s => s?.suppliers?.offer_supplier ?? [])
    // checkOffer(supplierPivots)

    const activeOfferAmount = maxDiscount > 0 ? maxDiscount : null

    const { _count, ...rest } = product as any

    return {
      ...rest,
      total_stock: totalStock,
      active_offer_amount: activeOfferAmount,
      has_variations: hasVariations,
      variations_count: variationsCount,
    }
  })

    return {
      products: serializeData(enhancedProducts),
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      success: true
    }
  } catch (error: any) {
    console.error('getPOSProducts Error:', error)
    return {
      products: [],
      total: 0,
      totalPages: 0,
      currentPage: page,
      error: error.message,
      success: false
    }
  }
}

export async function getActiveOfferForProduct(productId: number) {
  try {
    const now = new Date()

    const product = await prisma.products.findUnique({
      where: { id: Number(productId) },
      select: {
        id: true,
        price: true,
        category_id: true
      }
    })

    if (!product) {
      return { success: false, offerAmount: null, error: 'Product not found' }
    }

    const basePrice = toNumber(product.price)
    let maxDiscount = 0

    const checkOffer = (pivotItems: any[] | undefined | null) => {
      if (!pivotItems) return
      for (const item of pivotItems) {
        const o = item?.offers
        if (!o) continue

        const start = new Date(o.start_date)
        const end = o.expiration_date ? new Date(o.expiration_date) : new Date(9999, 11, 31)
        if (!o.is_active || start > now || end < now) continue

        const pivotAmountRaw = item.offer_amount != null ? toNumber(item.offer_amount) : null
        const bulkAmount = o.bulk_offer != null ? toNumber(o.bulk_offer) : null

        let discountAmount = 0
        if (o.offer_type === 'percentage') {
          const pct = pivotAmountRaw ?? bulkAmount ?? 0
          discountAmount = basePrice * (pct / 100)
        } else {
          discountAmount = pivotAmountRaw ?? bulkAmount ?? 0
        }

        // Cap discount to base price to avoid negative display prices.
        if (discountAmount > basePrice) discountAmount = basePrice

        if (!Number.isFinite(discountAmount) || discountAmount <= 0) continue
        if (discountAmount > maxDiscount) maxDiscount = discountAmount
      }
    }

    const productPivots = await prisma.offer_product.findMany({
      where: {
        product_id: product.id,
        offers: {
          is_active: true,
          start_date: { lte: now },
          OR: [{ expiration_date: null }, { expiration_date: { gte: now } }]
        }
      },
      include: { offers: true }
    })
    checkOffer(productPivots as any)

    if (product.category_id) {
      const categoryPivots = await prisma.offer_product_category.findMany({
        where: {
          product_category_id: product.category_id,
          offers: {
            is_active: true,
            start_date: { lte: now },
            OR: [{ expiration_date: null }, { expiration_date: { gte: now } }]
          }
        },
        include: { offers: true }
      })
      checkOffer(categoryPivots as any)
    }

    // Supplier-level offers intentionally NOT applied in POS.

    return {
      success: true,
      offerAmount: maxDiscount > 0 ? maxDiscount : null
    }
  } catch (error: any) {
    console.error('getActiveOfferForProduct Error:', error)
    return { success: false, offerAmount: null, error: error?.message || 'Failed to fetch offer' }
  }
}

export async function getPaymentMethods() {
  const rows = await prisma.$queryRawUnsafe<unknown[]>(
    `SELECT id, name, slug, rate, is_active, image, created_at, updated_at
     FROM tbl_payment_methods
     WHERE is_active = 1
     ORDER BY id ASC`
  )
  return serializeData(rows)
}

export async function getAvailableWarrantiesForProducts(productIds: number[]) {
  try {
    const ids = Array.from(new Set((productIds || []).map(n => Number(n)).filter(n => Number.isFinite(n) && n > 0)))
    if (ids.length === 0) return { success: true as const, warranties: [] }

    const rows = await prisma.$queryRawUnsafe<unknown[]>(
      `SELECT w.id, w.warranty_number, w.product_id
       FROM tbl_warranties w
       WHERE w.product_id IN (${ids.map(() => '?').join(',')})
         AND w.customer_id IS NULL
         AND w.sale_reference IS NULL
         AND w.status = 'ACTIVE'
       ORDER BY w.created_at ASC, w.id ASC`,
      ...ids
    )

    return { success: true as const, warranties: serializeData(rows) }
  } catch (error: any) {
    console.error('getAvailableWarrantiesForProducts Error:', error)
    return { success: false as const, error: error?.message || 'Failed to fetch warranties' }
  }
}

// Helper to generate Invoice Number (Simple timestamp based for now, ideally strictly sequential/format based)
async function generateOrderNumber(tx: any) {
  // Format: INV-YYYYMMDD-XXXX (sequence resets daily)
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '')
  const prefix = `INV-${date}-`

  const rows = (await tx.$queryRawUnsafe(
    `SELECT COUNT(*) AS total
     FROM tbl_order_histories
     WHERE order_number LIKE ?`,
    `${prefix}%`
  )) as Array<{ total: number }>

  const count = Number(rows?.[0]?.total ?? 0)
  return `${prefix}${(count + 1).toString().padStart(4, '0')}`
}

import { auth } from '@/auth'

// ... existing imports

export async function createSale(data: any) {
  const session = await auth()
  if (!session || !session.user) {
      console.error('createSale: Unauthorized')
      return { success: false, error: 'Unauthorized' }
  }

  console.log('createSale called with data:', JSON.stringify(data, null, 2))
  const { products, payment_methods, customer_id, notes } = data // user_id removed from destructuring

  if (!products || products.length === 0) {
    console.error('createSale: No products in cart')
    return { success: false, error: 'No products in cart' }
  }

  const userId = Number(session.user.id)

  try {
    const result = await prisma.$transaction(async (tx: any) => {
        console.log('createSale: Transaction started')
        // 1. Calculate Totals
        let subtotal = 0
        let totalDiscount = 0
        const totalTax = 0
        
        const validUserId = userId 
        

        
        const processedProducts = []

        for (const item of products) {
            console.log(`Processing item: ${item.id}`)
            const product = await tx.products.findUnique({
                where: { id: Number(item.product_id) }
            })
            
            if (!product) {
                console.error(`Product ${item.id} not found`)
                throw new Error(`Product ${item.id} not found`)
            }
            
            const quantity = item.quantity
            const unitPrice = item.price // Sales price
            const lineTotal = unitPrice * quantity
            const discount = (item.discount || 0) * quantity // Total discount for line
            
            subtotal += lineTotal
            totalDiscount += discount
            
            processedProducts.push({
                ...item,
                product_id: product.id,
            })

            console.log(`Decrementing stock for product ${product.id}`)
            // 2. Stock Management (FIFO)
            // Decrement aggregate stock
            await tx.stocks.updateMany({
                where: { product_id: product.id },
                data: { quantity: { decrement: quantity } }
            })

            // FIFO Batch Consumption
            // NOTE: Some DBs contain invalid zero-dates (e.g. '0000-00-00 00:00:00') in DateTime columns.
            // Prisma will throw `RangeError: Invalid time value` when hydrating those into JS Dates.
            // We don't need `received_at` value here, only ordering by it, so use raw SQL without selecting it.
            const batches = (await tx.$queryRawUnsafe(
              `SELECT id, remaining_quantity, unit_cost
               FROM tbl_stock_batches
               WHERE product_id = ?
                 AND remaining_quantity > 0
               ORDER BY received_at ASC, id ASC`,
              product.id
            )) as Array<{ id: bigint | number; remaining_quantity: number; unit_cost: any }>

            let remainingToConsume = quantity
            
            if (batches.length === 0) {
                 console.log(`No batches found for product ${product.id}, creating oversold batch`)
                 // Create Oversold Batch
                 const oversoldBatch = await tx.stock_batches.create({
                     data: {
                         product_id: product.id,
                         original_quantity: 0,
                         remaining_quantity: -remainingToConsume,
                         unit_cost: product.cost || 0,
                         unit_price: product.price,
                         received_at: new Date(),
                         source_type: 'oversold',
                         batch_reference: 'OVERSOLD',
                         created_at: new Date(),
                         updated_at: new Date()
                     }
                 })
                 
                 await tx.stock_movements.create({
                     data: {
                         product_id: product.id,
                         stock_batch_id: oversoldBatch.id,
                         quantity: -remainingToConsume,
                         unit_cost: product.cost || 0,
                         movement_type: 'sale',
                         created_at: new Date(),
                         updated_at: new Date()
                     }
                 })
            } else {
                console.log(`Consuming from ${batches.length} batches for product ${product.id}`)
                for (const batch of batches) {
                    if (remainingToConsume <= 0) break

                    const batchId = typeof batch.id === 'bigint' ? batch.id : BigInt(batch.id)
                    const batchRemaining = Number((batch as any).remaining_quantity ?? 0)
                    const take = Math.min(remainingToConsume, batchRemaining)
                    
                    // Use updateMany to avoid hydrating the full record (which can include invalid DateTime values).
                    await tx.stock_batches.updateMany({
                      where: { id: batchId },
                      data: { remaining_quantity: { decrement: take } }
                    })
                    
                    await tx.stock_movements.create({
                        data: {
                            product_id: product.id,
                            stock_batch_id: batchId,
                            quantity: -take,
                            unit_cost: batch.unit_cost,
                            movement_type: 'sale',
                            remaining_quantity_after: batchRemaining - take,
                            created_at: new Date(),
                            updated_at: new Date()
                        }
                    })
                    
                    remainingToConsume -= take
                }
                
                if (remainingToConsume > 0) {
                    console.log(`Still need to consume ${remainingToConsume} for product ${product.id}, creating oversold partial`)
                    const oversoldBatch = await tx.stock_batches.create({
                        data: {
                             product_id: product.id,
                             original_quantity: 0,
                             remaining_quantity: -remainingToConsume,
                             unit_cost: product.cost || 0,
                             unit_price: product.price,
                             received_at: new Date(),
                             source_type: 'oversold',
                             batch_reference: 'OVERSOLD-PARTIAL',
                             created_at: new Date(),
                             updated_at: new Date()
                         }
                     })
                     
                     await tx.stock_movements.create({
                         data: {
                             product_id: product.id,
                             stock_batch_id: oversoldBatch.id,
                             quantity: -remainingToConsume,
                             unit_cost: product.cost || 0,
                             movement_type: 'sale',
                             created_at: new Date(),
                             updated_at: new Date()
                         }
                     })
                }
            }
        }

        // Calculate Commission Fee
        const allPaymentMethods = await tx.$queryRawUnsafe(
          `SELECT id, name, slug, rate
           FROM tbl_payment_methods`
        )
        const paymentMethodMap: Map<string, any> = new Map(allPaymentMethods.map((pm: any) => [pm.slug, pm]))
        
        let commissionFee = 0
        const paymentMethodNames: string[] = []

        for (const [slug, amount] of Object.entries(payment_methods) as [string, number][]) {
            if (Number(amount) > 0) {
                const method = paymentMethodMap.get(slug)
                if (method) {
                     paymentMethodNames.push(`${method.name} - ${amount}`)
                     if (Number(method.rate) > 0) {
                         commissionFee += (Number(amount) * Number(method.rate)) / 100
                     }
                } else {
                     paymentMethodNames.push(`${slug} - ${amount}`)
                }
            }
        }

        const totalAmount = subtotal - totalDiscount // + tax
        const netRevenue = totalAmount - commissionFee
        const orderNumber = await generateOrderNumber(tx)
        
        console.log(`Creating order history: ${orderNumber}`)
        const paymentMethodsStr = paymentMethodNames.join(', ')

        const safeCustomerId = customer_id ? Number(customer_id) : null

        await tx.$executeRawUnsafe(
          `INSERT INTO tbl_order_histories
            (order_number, customer_id, user_id, subtotal, tax_amount, discount_amount, total_amount,
             paid_amount, change_amount, payment_method, status, notes, products_data,
             commission, net_revenue, completed_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          orderNumber,
          safeCustomerId,
          validUserId,
          subtotal,
          totalTax,
          totalDiscount,
          totalAmount,
          totalAmount,
          0,
          paymentMethodsStr,
          'completed',
          notes ?? null,
          JSON.stringify(processedProducts),
          commissionFee,
          netRevenue,
          new Date(),
          new Date(),
          new Date()
        )

        const orderRows = (await tx.$queryRawUnsafe(
          `SELECT * FROM tbl_order_histories WHERE id = LAST_INSERT_ID() LIMIT 1`
        )) as any[]
        const order = orderRows?.[0] ?? null

        // 3. Warranty allocation (optional): assign selected pre-created warranties to this sale
        // Rules:
        // - Only when a customer is selected
        // - Only allocate ACTIVE warranties that are currently unassigned
        // - Set customer_id + sale_reference + start_date (today) and computed end_date if missing
        if (safeCustomerId) {
          // Collect all warranty IDs from cart lines
          const warrantyIds: number[] = []
          for (const item of products as any[]) {
            const ids = Array.isArray(item?.warranty_ids) ? item.warranty_ids : []
            for (const wid of ids) {
              const n = Number(wid)
              if (Number.isFinite(n) && n > 0) warrantyIds.push(n)
            }
          }

          const uniqueWarrantyIds = Array.from(new Set(warrantyIds))
          if (uniqueWarrantyIds.length > 0) {
            const today = new Date()
            const yyyy = today.getFullYear()
            const mm = String(today.getMonth() + 1).padStart(2, '0')
            const dd = String(today.getDate()).padStart(2, '0')
            const startDateStr = `${yyyy}-${mm}-${dd}`

            // Map warranty -> product_id to ensure it matches a purchased product
            const purchasedProductIds = new Set((products as any[]).map(p => Number(p.product_id)).filter(n => Number.isFinite(n) && n > 0))

            const rows = (await tx.$queryRawUnsafe(
              `SELECT id, product_id, end_date
               FROM tbl_warranties
               WHERE id IN (${uniqueWarrantyIds.map(() => '?').join(',')})
                 AND status = 'ACTIVE'
                 AND customer_id IS NULL
                 AND sale_reference IS NULL`,
              ...uniqueWarrantyIds
            )) as Array<{ id: bigint | number; product_id: number; end_date: any }>

            // Update each warranty defensively (ensures same transaction, avoids mismatched product)
            for (const w of rows) {
              const wid = Number(w.id)
              if (!purchasedProductIds.has(Number(w.product_id))) continue

              // If end_date is NULL, default to +365 days from start
              let endDateSql: string | null = null
              if (w.end_date == null) {
                const end = new Date(today)
                end.setDate(end.getDate() + 365)
                const eyyyy = end.getFullYear()
                const emm = String(end.getMonth() + 1).padStart(2, '0')
                const edd = String(end.getDate()).padStart(2, '0')
                endDateSql = `${eyyyy}-${emm}-${edd}`
              }

              await tx.$executeRawUnsafe(
                `UPDATE tbl_warranties
                 SET customer_id = ?, sale_reference = ?, start_date = ?, updated_at = ?
                 ${endDateSql ? ', end_date = ?' : ''}
                 WHERE id = ? AND status = 'ACTIVE' AND customer_id IS NULL AND sale_reference IS NULL`,
                ...(endDateSql
                  ? [safeCustomerId, orderNumber, startDateStr, new Date(), endDateSql, wid]
                  : [safeCustomerId, orderNumber, startDateStr, new Date(), wid])
              )
            }
          }
        }

        if (safeCustomerId) {
          console.log(`Updating customer ${safeCustomerId} stats`)
          // Use raw SQL to avoid Prisma-schema mismatch for optional reporting columns.
          await tx.$executeRawUnsafe(
            `UPDATE tbl_customers
             SET
               total_spent = IFNULL(total_spent, 0) + ?,
               total_orders = IFNULL(total_orders, 0) + 1,
               last_order_date = ?,
               updated_at = COALESCE(updated_at, ?)
             WHERE id = ?`,
            totalAmount,
            new Date(),
            new Date(),
            safeCustomerId
          )
        }
        
        return order
    }, {
        maxWait: 5000,
        timeout: 20000
    })

    console.log('createSale: Transaction successful')
    revalidatePath('/pos')
    revalidatePath('/orders')
    
    return { success: true, order: serializeData(result) }

  } catch (error: any) {
    console.error('Create Sale Error:', error)
    return { success: false, error: error.message || 'Transaction failed' }
  }
}

// -----------------------------------------------------------------------------
// POS: Held / Suspended bills (DB-backed, via stored procedures)
// -----------------------------------------------------------------------------

export type HeldBillListRow = {
  id: number
  bill_number: string
  label: string | null
  customer_id: number | null
  customer_name: string | null
  user_id: number | null
  user_name: string | null
  status: string
  created_at: string | Date | null
  updated_at: string | Date | null
  last_loaded_at: string | Date | null
  items_count: number
  total_qty: number
  total_amount: number
}

export type HeldBillHeader = {
  id: number
  bill_number: string
  label: string | null
  customer_id: number | null
  customer_name: string | null
  customer_phone: string | null
  user_id: number | null
  user_name: string | null
  status: string
  created_at: string | Date | null
  updated_at: string | Date | null
  last_loaded_at: string | Date | null
}

export type HeldBillItemRow = {
  id: number
  held_bill_id: number
  product_id: number
  variation_id: number | null
  name: string
  barcode: string | null
  variation_sku: string | null
  variation_label: string | null
  price: number
  original_price: number
  cost: number
  quantity: number
  discount_type: 'fixed' | 'percentage' | string
  discount_value: number
  warranty_ids: string | null
}

function normalizeInt(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  if (!Number.isFinite(n) || n === 0) return null
  return n
}

export async function holdBillFromCart(payload: {
  label?: string
  customerId?: number | string | null
  userId?: number | string | null
  items: Array<{
    product_id: number
    variation_id?: number | null
    name: string
    barcode?: string | null
    variation_sku?: string | null
    variation_label?: string | null
    price: number
    original_price: number
    cost: number
    quantity: number
    discountType?: 'fixed' | 'percentage'
    discountValue?: number
    warranty_ids?: number[]
  }>
}) {
  const items = Array.isArray(payload?.items) ? payload.items : []
  if (items.length === 0) {
    return { success: false as const, error: 'No items to hold' }
  }

  const label = payload?.label ?? ''
  const customerId = normalizeInt(payload?.customerId)
  const userId = normalizeInt(payload?.userId) ?? null

  let createdId: number | null = null
  let createdBillNumber: string | null = null

  try {
    const createRes = await queryDb<any>('CALL sp_pos_held_bill_create(?, ?, ?);', [label, customerId, userId])
    const row: any = extractFirstRow(createRes) || {}
    createdId = normalizeInt(row?.held_bill_id)
    createdBillNumber = row?.bill_number != null ? String(row.bill_number) : null

    if (!createdId) {
      return { success: false as const, error: 'Failed to create held bill' }
    }

    for (const it of items) {
      const qty = Math.max(1, Math.floor(Number(it?.quantity ?? 1)))
      const discountType = it?.discountType === 'percentage' ? 'percentage' : 'fixed'
      const discountValue = toNumber(it?.discountValue ?? 0)
      const warrantyIds = Array.isArray(it?.warranty_ids) ? it.warranty_ids : []
      const warrantyJson = JSON.stringify(warrantyIds.map(n => Number(n)).filter(n => Number.isFinite(n) && n > 0))

      await queryDb<any>('CALL sp_pos_held_bill_add_item(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);', [
        createdId,
        Number(it.product_id),
        it?.variation_id != null ? Number(it.variation_id) : null,
        String(it.name ?? ''),
        it?.barcode != null ? String(it.barcode) : null,
        it?.variation_sku != null ? String(it.variation_sku) : null,
        it?.variation_label != null ? String(it.variation_label) : null,
        toNumber(it.price),
        toNumber(it.original_price),
        toNumber(it.cost),
        qty,
        discountType,
        discountValue,
        warrantyJson,
      ])
    }

    revalidatePath('/pos')
    return { success: true as const, heldBillId: createdId, billNumber: createdBillNumber }
  } catch (e: any) {
    console.error('holdBillFromCart error:', e)
    if (createdId) {
      try {
        await queryDb<any>('CALL sp_pos_held_bill_delete(?);', [createdId])
      } catch {
        // ignore cleanup errors
      }
    }
    return { success: false as const, error: e?.message || 'Failed to hold bill' }
  }
}

export async function listHeldBills(limit: number = 50, offset: number = 0) {
  try {
    const spRes = await queryDb<any>('CALL sp_pos_held_bill_list(?, ?);', [limit, offset])
    const rows = extractResultSet(spRes, 0) as any[]
    return { success: true as const, bills: serializeData(rows) as HeldBillListRow[] }
  } catch (e: any) {
    console.error('listHeldBills error:', e)
    return { success: false as const, bills: [] as HeldBillListRow[], error: e?.message || 'Failed to list held bills' }
  }
}

export async function getHeldBillById(heldBillId: number) {
  const id = Number(heldBillId)
  if (!Number.isFinite(id) || id < 1) {
    return { success: false as const, header: null as HeldBillHeader | null, items: [] as HeldBillItemRow[], error: 'Invalid held bill id' }
  }

  try {
    const spRes = await queryDb<any>('CALL sp_pos_held_bill_get_by_id(?);', [id])
    const headerRows = extractResultSet(spRes, 0) as any[]
    const itemsRows = extractResultSet(spRes, 1) as any[]
    const header = headerRows?.[0] ? (serializeData(headerRows[0]) as HeldBillHeader) : null
    const items = serializeData(itemsRows) as HeldBillItemRow[]
    return { success: true as const, header, items }
  } catch (e: any) {
    console.error('getHeldBillById error:', e)
    return { success: false as const, header: null as HeldBillHeader | null, items: [] as HeldBillItemRow[], error: e?.message || 'Failed to load held bill' }
  }
}

export async function deleteHeldBill(heldBillId: number) {
  const id = Number(heldBillId)
  if (!Number.isFinite(id) || id < 1) {
    return { success: false as const, error: 'Invalid held bill id' }
  }

  try {
    await queryDb<any>('CALL sp_pos_held_bill_delete(?);', [id])
    revalidatePath('/pos')
    return { success: true as const }
  } catch (e: any) {
    console.error('deleteHeldBill error:', e)
    return { success: false as const, error: e?.message || 'Failed to delete held bill' }
  }
}

export async function splitHeldBillCreate(payload: { sourceHeldBillId: number; label?: string; userId?: number | string | null }) {
  const sourceId = Number(payload?.sourceHeldBillId)
  if (!Number.isFinite(sourceId) || sourceId < 1) {
    return { success: false as const, error: 'Invalid source held bill id' }
  }

  const label = payload?.label ?? ''
  const userId = normalizeInt(payload?.userId) ?? null

  try {
    const spRes = await queryDb<any>('CALL sp_pos_held_bill_split_create(?, ?, ?);', [sourceId, label, userId])
    const row: any = extractFirstRow(spRes) || {}
    const newId = normalizeInt(row?.held_bill_id)
    const billNumber = row?.bill_number != null ? String(row.bill_number) : null
    if (!newId) return { success: false as const, error: 'Failed to create split bill' }
    return { success: true as const, heldBillId: newId, billNumber }
  } catch (e: any) {
    console.error('splitHeldBillCreate error:', e)
    return { success: false as const, error: e?.message || 'Failed to create split bill' }
  }
}

export async function splitHeldBillMoveItem(payload: {
  sourceHeldBillId: number
  newHeldBillId: number
  sourceItemId: number
  moveQty: number
}) {
  const sourceHeldBillId = Number(payload?.sourceHeldBillId)
  const newHeldBillId = Number(payload?.newHeldBillId)
  const sourceItemId = Number(payload?.sourceItemId)
  const moveQty = Math.max(1, Math.floor(Number(payload?.moveQty ?? 1)))

  if (![sourceHeldBillId, newHeldBillId, sourceItemId].every(n => Number.isFinite(n) && n > 0)) {
    return { success: false as const, error: 'Invalid split parameters' }
  }

  try {
    await queryDb<any>('CALL sp_pos_held_bill_split_move_item(?, ?, ?, ?);', [sourceHeldBillId, newHeldBillId, sourceItemId, moveQty])
    revalidatePath('/pos')
    return { success: true as const }
  } catch (e: any) {
    console.error('splitHeldBillMoveItem error:', e)
    return { success: false as const, error: e?.message || 'Failed to move item' }
  }
}
