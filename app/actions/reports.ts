'use server'

import { prisma } from '@/lib/prisma'
import { serializeData } from '@/lib/utils'

export interface ProfitLossReportParams {
  startDate: string
  endDate: string
  supplierIds?: string[]
  categoryIds?: string[]
  productIds?: string[]
}

export async function getProfitLossReport(params: ProfitLossReportParams) {
  try {
    const { startDate, endDate, supplierIds, categoryIds, productIds } = params
    
    // Convert strings to Date objects for Prisma
    const start = new Date(startDate)
    const end = new Date(endDate)
    // Adjust end date to cover the full day
    end.setHours(23, 59, 59, 999)

    // Build filters
    const whereMovements: any = {
      movement_type: 'sale',
      created_at: {
        gte: start,
        lte: end
      }
    }

    if (supplierIds && supplierIds.length > 0) {
      whereMovements.stock_batches = {
        supplier_id: { in: supplierIds.map(Number) }
      }
    }

    if (categoryIds && categoryIds.length > 0) {
      whereMovements.products = {
        category_id: { in: categoryIds.map(Number) }
      }
    }

    if (productIds && productIds.length > 0) {
      whereMovements.product_id = { in: productIds.map(Number) }
    }

    // 1. Fetch Sales Movements
    // Includes: stock_batch (for cost/supplier), product (for category/price fallback)
    const movements = await prisma.stock_movements.findMany({
      where: whereMovements,
      include: {
        stock_batches: {
          include: {
            suppliers: true
          }
        },
        products: {
          include: {
            product_categories: true
          }
        },
        // We technically need order info to get exact selling price if it differs from current product price
        // implementing based on reference_type logic similar to Laravel
      }
    })

    const supplierStats: Record<string, { sales: number; cost: number; profit: number }> = {}
    const categoryStats: Record<string, { sales: number; cost: number; profit: number }> = {}

    for (const m of movements) {
        const batch = m.stock_batches
        const product = m.products
        if (!batch || !product) continue

        const quantity = Math.abs(m.quantity)
        const unitCost = Number(batch.unit_cost)
        const cost = quantity * unitCost
        
        let unitPrice = Number(batch.unit_price) // Batch selling price
        if (!unitPrice || unitPrice <= 0) {
            unitPrice = Number(product.price)
        }
        
        const revenue = quantity * unitPrice
        const profit = revenue - cost

        // Aggregate Supplier
        const supplierName = batch.suppliers?.name || 'Unknown Supplier'
        if (!supplierStats[supplierName]) {
            supplierStats[supplierName] = { sales: 0, cost: 0, profit: 0 }
        }
        supplierStats[supplierName].sales += revenue
        supplierStats[supplierName].cost += cost
        supplierStats[supplierName].profit += profit

        // Aggregate Category
        const categoryName = product.product_categories?.name || 'Uncategorized'
        if (!categoryStats[categoryName]) {
            categoryStats[categoryName] = { sales: 0, cost: 0, profit: 0 }
        }
        categoryStats[categoryName].sales += revenue
        categoryStats[categoryName].cost += cost
        categoryStats[categoryName].profit += profit
    }

    // 2. Stock Analysis (Batches created in date range)
    const whereBatches: any = {
      created_at: {
        gte: start,
        lte: end
      }
    }
    
    if (supplierIds && supplierIds.length > 0) {
      whereBatches.supplier_id = { in: supplierIds.map(Number) }
    }
    
    if (productIds && productIds.length > 0) {
      whereBatches.product_id = { in: productIds.map(Number) }
    }
    
    if (categoryIds && categoryIds.length > 0) {
        whereBatches.products = {
            category_id: { in: categoryIds.map(Number) }
        }
    }

    const batches = await prisma.stock_batches.findMany({
        where: whereBatches,
        include: {
            products: {
                include: {
                    offer_product: {
                         include: {
                             offers: true
                         }
                    },
                    product_categories: {
                        include: {
                            offer_product_category: {
                                include: {
                                    offers: true
                                }
                            }
                        }
                    }
                }
            },
            suppliers: {
                include: {
                    offer_supplier: {
                        include: {
                             offers: true
                        }
                    }
                }
            }
        },
        orderBy: {
            created_at: 'asc'
        }
    })

    // Group by Date for Chart
    const chartDataMap: Record<string, { cost: number, profitNoOffer: number, profitWithOffer: number }> = {}
    
    // Initialize cumulative tracking
    let runningCost = 0
    let runningProfitNoOffer = 0
    let runningProfitWithOffer = 0

    for (const batch of batches) {
        // Safe access to date
        const dateStr = batch.created_at ? batch.created_at.toISOString().split('T')[0] : 'Unknown'
        if (dateStr === 'Unknown') continue

        if (!chartDataMap[dateStr]) {
            chartDataMap[dateStr] = { cost: 0, profitNoOffer: 0, profitWithOffer: 0 }
        }
        
        const qty = batch.original_quantity
        const bCost = Number(batch.unit_cost) * qty
        const bPrice = Number(batch.unit_price) // standard selling price
        const profitBase = (bPrice - Number(batch.unit_cost)) * qty

        // Calculate Best Offer Price
        // Logic: Check active offers on Product, Category, Supplier
        let maxDiscount = 0
        const batchDate = batch.created_at || new Date()

        const checkOffer = (pivotItems: any[]) => {
            if (!pivotItems) return
            for (const item of pivotItems) {
                const o = item.offers
                if (!o) continue
                
                const s = new Date(o.start_date)
                // Expiration might be null (ongoing)
                const e = o.expiration_date ? new Date(o.expiration_date) : new Date(9999, 11, 31)
                
                if (o.is_active && s <= batchDate && e >= batchDate) {
                    
                    let amt = 0
                    if (item.offer_amount) {
                         amt = Number(item.offer_amount)
                    } else if (o.bulk_offer) {
                         // Maybe bulk_offer field is a fallback discount?
                         amt = Number(o.bulk_offer)
                    }
                    
                    if (o.offer_type === 'percentage') {
                         const pct = item.offer_amount ? Number(item.offer_amount) : 0
                         amt = bPrice * (pct / 100)
                    } else {
                         // Flat amount
                         amt = item.offer_amount ? Number(item.offer_amount) : 0
                    }

                    if (amt > maxDiscount) maxDiscount = amt
                }
            }
        }

        checkOffer(batch.products?.offer_product || [])
        checkOffer(batch.products?.product_categories?.offer_product_category || [])
        checkOffer(batch.suppliers?.offer_supplier || [])

        const bestPrice = bPrice - maxDiscount
        const profitOffer = (bestPrice - Number(batch.unit_cost)) * qty

        chartDataMap[dateStr].cost += bCost
        chartDataMap[dateStr].profitNoOffer += profitBase
        chartDataMap[dateStr].profitWithOffer += profitOffer
    }
    
    // Transform to Arrays for Chart (Cumulative)
    const sortedDates = Object.keys(chartDataMap).sort()
    const stockChartData = sortedDates.map(date => {
        const d = chartDataMap[date]
        runningCost += d.cost
        runningProfitNoOffer += d.profitNoOffer
        runningProfitWithOffer += d.profitWithOffer
        
        return {
            date,
            totalCost: runningCost,
            profitNoOffer: runningProfitNoOffer,
            profitWithOffer: runningProfitWithOffer
        }
    })

    return {
        success: true,
        data: serializeData({
            supplierStats,
            categoryStats,
            stockChartData
        })
    }
    
  } catch (error: any) {
    console.error('Error profit report details:', error)
    return { success: false, error: error.message || 'Failed to generate report' }
  }
}

// --- Stock History ---

export interface GetStockHistoryParams {
  page?: number
  limit?: number
  search?: string
  productId?: number
  type: string
}

export async function getStockHistory(params: GetStockHistoryParams) {
  try {
    const { page = 1, limit = 50, search = '', productId, type } = params
    const skip = (page - 1) * limit

    const where: any = {}

    // Search filter
    if (search) {
      where.products = {
        name: { contains: search }
      }
    }

    // Product Filter
    if (productId) {
      where.product_id = productId
    }

    // Type Filter
    if (type && type !== 'All') {
        const typeMap: Record<string, string> = {
            'Purchase': 'in',
            'Sale': 'sale',
            'Return': 'return'
        }
        if (typeMap[type]) {
            where.movement_type = typeMap[type]
        }
    }

    const [total, movements] = await prisma.$transaction([
      prisma.stock_movements.count({ where }),
      prisma.stock_movements.findMany({
        where,
        include: {
          stock_batches: {
            include: {
              suppliers: true
            }
          },
          products: true
        },
        orderBy: {
          created_at: 'desc'
        },
        skip,
        take: limit
      })
    ])

    const history = movements.map(m => {
       const batch = m.stock_batches
       const product = m.products
       
       let typeLabel = m.movement_type
       if (m.movement_type === 'in') typeLabel = 'Purchase'
       else if (m.movement_type === 'sale') typeLabel = 'Sale'
       else if (m.movement_type === 'return') typeLabel = 'Return'
       else typeLabel = m.movement_type.charAt(0).toUpperCase() + m.movement_type.slice(1)

       return {
         id: m.id.toString(),
         date: m.created_at ? m.created_at.toISOString() : '',
         batch: batch?.batch_reference || (batch ? `BATCH-${batch.id}` : 'N/A'),
         type: typeLabel,
         supplier_customer: batch?.suppliers?.name || 'Walk-in Customer',
         product_name: product.name,
         unit_cost: Number(m.unit_cost),
         unit_price: Number(batch?.unit_price || product.price || 0),
         quantity: Math.abs(m.quantity),
         in_stock: m.remaining_quantity_after ? Number(m.remaining_quantity_after) : 0,
         product_id: m.product_id
       }
    })

    return {
      success: true,
      history,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    }

  } catch (error: any) {
    console.error('Error stock history:', error)
    return { success: false, error: 'Failed to fetch history' }
  }
}
