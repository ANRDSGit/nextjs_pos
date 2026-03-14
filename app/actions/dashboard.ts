'use server'

import { prisma } from '@/lib/prisma'
import { serializeData } from '@/lib/utils'
import { startOfDay, endOfDay, startOfMonth, endOfMonth, startOfYear, endOfYear, subMonths, format, subYears } from 'date-fns'

function toFiniteNumber(value: unknown, fallback = 0): number {
    if (value === null || value === undefined) return fallback
    if (typeof value === 'number') return Number.isFinite(value) ? value : fallback
    if (typeof value === 'bigint') {
        const n = Number(value)
        return Number.isFinite(n) ? n : fallback
    }
    if (typeof value === 'string') {
        const normalized = value.replace(/[^0-9.-]/g, '')
        if (!normalized || normalized === '-' || normalized === '.' || normalized === '-.') return fallback
        const num = Number(normalized)
        return Number.isFinite(num) ? num : fallback
    }

    // Common cases from DB drivers: Decimal.js-like { toString }, Buffer, etc.
    try {
        const asString = String(value)
        const normalized = asString.replace(/[^0-9.-]/g, '')
        const num = Number(normalized)
        return Number.isFinite(num) ? num : fallback
    } catch {
        return fallback
    }
}

/* 
 * SALES CHART DATA 
 */
/* 
 * SALES CHART DATA 
 */
export async function getSalesChartData(filter: 'weekly' | 'monthly' | 'yearly' | 'daily' = 'monthly') {
  try {
    const now = new Date()
    let startDate: Date
    let endDate: Date

    if (filter === 'weekly') {
      startDate = startOfMonth(now)
      endDate = endOfMonth(now)
    } else if (filter === 'yearly') {
      startDate = startOfYear(subYears(now, 4)) // Last 5 years
      endDate = endOfYear(now)
    } else if (filter === 'daily') {
       startDate = startOfMonth(now)
       endDate = endOfMonth(now)
    } else {
      // Monthly default
      startDate = startOfYear(now)
      endDate = endOfYear(now)
    }

        const orders = (await prisma.$queryRawUnsafe(
            `
            SELECT completed_at, total_amount
            FROM tbl_order_histories
            WHERE status = 'completed'
                AND completed_at >= ?
                AND completed_at <= ?
            ORDER BY completed_at ASC
            `,
            startDate,
            endDate
        )) as Array<{ completed_at: Date | string | null; total_amount: any }>

    // Aggregate data in memory (Prisma groupBy has limitations with dates in some providers)
    const aggregatedData: Record<string, number> = {}

    // Initialize periods to ensure 0 values for empty periods
    if (filter === 'monthly') {
         for(let i=0; i<12; i++) {
             const d = new Date(now.getFullYear(), i, 1)
             aggregatedData[format(d, 'MMM')] = 0
         }
    } else if (filter === 'yearly') {
        const startYear = startDate.getFullYear()
        const endYear = endDate.getFullYear()
        for(let i=startYear; i<=endYear; i++) {
             aggregatedData[i.toString()] = 0
        }
    } else if (filter === 'daily') {
        const startDay = startDate.getDate()
        const endDay = endDate.getDate()
        for(let i=startDay; i<=endDay; i++) {
            // Using padding to match date format if needed, but simple number string is fine for x-axis often
            // Let's use 'dd' format
            const d = new Date(now.getFullYear(), now.getMonth(), i)
            aggregatedData[format(d, 'dd')] = 0
        }
    }

         orders.forEach(order => {
        if (!order.completed_at) return
        const completedAt = order.completed_at instanceof Date ? order.completed_at : new Date(order.completed_at)
      let key = ''
      
      if (filter === 'weekly') {
         // Simple week formatting
         // NOTE: date-fns 'I' gives ISO week number
            const weekNum = format(completedAt, 'I')
         key = `Week ${weekNum}`
      } else if (filter === 'yearly') {
            key = format(completedAt, 'yyyy')
      } else if (filter === 'daily') {
            key = format(completedAt, 'dd')
      } else {
            key = format(completedAt, 'MMM')
      }

      if (aggregatedData[key] === undefined && filter === 'weekly') aggregatedData[key] = 0 // Auto-init for weekly dynamic
      if (aggregatedData[key] !== undefined) {
            aggregatedData[key] += toFiniteNumber(order.total_amount)
      }
    })

    // Transform to array
    const chartData = Object.entries(aggregatedData).map(([name, value]) => ({
      name,
      value
    }))

     // Sort weekly by key if needed, or rely on insert order?
     // Monthly/Yearly are pre-initialized in order.

    return serializeData({ success: true, data: chartData })

  } catch (error) {
    console.error('Error fetching sales chart data:', error)
    return { success: false, data: [] }
  }
}

/*
 * STAT CARDS DATA
 */
export async function getDashboardStats() {
    try {
        const now = new Date()
        const dayStart = startOfDay(now)
        const dayEnd = endOfDay(now)

                const [totalProducts, activeProducts, todayOrders] = (await Promise.all([
                    prisma.products.count(),
                    prisma.products.count({ where: { is_active: true } }),
                    prisma.$queryRawUnsafe(
                        `
                        SELECT total_amount, products_data
                        FROM tbl_order_histories
                        WHERE status = 'completed'
                            AND completed_at >= ?
                            AND completed_at <= ?
                        `,
                        dayStart,
                        dayEnd
                    ),
                ])) as [number, number, any[]]

                const todaySales = todayOrders.reduce((sum, order) => sum + toFiniteNumber(order?.total_amount), 0)
        
        const safeParseProductsData = (value: unknown): any[] => {
            if (!value) return []
            if (Array.isArray(value)) return value

            try {
                if (typeof value === 'string') return JSON.parse(value || '[]')
                return JSON.parse(String(value) || '[]')
            } catch {
                return []
            }
        }

        // Calculate Profit (Sales - Cost)
        // Note: Ideally cost should be snapshot at sale time. We'll use current cost or any stored cost data.
        // The Laravel app iterates over products_data to find batch cost.
        let todayProfit = 0
        const productsToFetch: number[] = []
        
        // First pass: identify products needing cost lookup
        for (const order of todayOrders) {
            const products = safeParseProductsData(order?.products_data)
            for (const item of products) {
                if (!item.cost && item.id) {
                    productsToFetch.push(Number(item.id))
                }
            }
        }
        
        // Bulk fetch costs
        const productCosts: Record<number, number> = {}
        if (productsToFetch.length > 0) {
            const fetchedProducts = await prisma.products.findMany({
                where: { id: { in: productsToFetch } },
                select: { id: true, cost: true }
            })
            fetchedProducts.forEach(p => productCosts[p.id] = toFiniteNumber(p.cost))
        }

        for (const order of todayOrders) {
            const products = safeParseProductsData(order?.products_data)
            let orderCost = 0
            for (const item of products) {
                 const quantity = toFiniteNumber((item as any)?.quantity, 1)
                 // Try to get batch cost from item if stored, else fallback to current product cost
                 if (item.cost) {
                     orderCost += toFiniteNumber(item.cost) * quantity
                 } else {
                     orderCost += (productCosts[toFiniteNumber((item as any)?.id)] || 0) * quantity
                 }
            }
            todayProfit += (toFiniteNumber(order?.total_amount) - orderCost)
        }

        const safeTotalProducts = toFiniteNumber(totalProducts)
        const safeActiveProducts = toFiniteNumber(activeProducts)
        const safeTodaySales = toFiniteNumber(todaySales)
        const safeTodayProfit = toFiniteNumber(todayProfit)

        return serializeData({
            success: true,
            stats: {
                totalProducts: safeTotalProducts,
                activeProducts: safeActiveProducts,
                todaySales: safeTodaySales,
                todayProfit: safeTodayProfit
            }
        })

    } catch (error) {
        console.error('Error fetching dashboard stats:', error)
        return { success: false, error: 'Failed' }
    }
}

/*
 * TOP ITEMS (Products / Categories)
 */
export async function getTopItems(type: 'products' | 'categories', filter: 'revenue' | 'quantity' | 'profit' = 'revenue') {
    try {
        const startDate = subMonths(new Date(), 1) // Last 30 days
        
                const orders = (await prisma.$queryRawUnsafe(
                    `
                    SELECT products_data
                    FROM tbl_order_histories
                    WHERE status = 'completed'
                        AND completed_at >= ?
                    `,
                    startDate
                )) as Array<{ products_data: string | null }>

        // Prepare to bulk fetch costs if needed for profit calculation
        // For efficiency, we scan all items first if filter is profit
        const productCosts: Record<number, number> = {}
        if (filter === 'profit') {
             const allProductIds = new Set<number>()
             orders.forEach(order => {
                 const items = JSON.parse(order.products_data as string || '[]')
                 items.forEach((item: any) => {
                     if (!item.cost && item.id) allProductIds.add(Number(item.id))
                 })
             })
             
             if (allProductIds.size > 0) {
                 const products = await prisma.products.findMany({
                     where: { id: { in: Array.from(allProductIds) } },
                     select: { id: true, cost: true }
                 })
                 products.forEach(p => productCosts[p.id] = Number(p.cost || 0))
             }
        }

        const stats: Record<string, number> = {}

        for (const order of orders) {
             const items = JSON.parse(order.products_data as string || '[]')
             for (const item of items) {
                 const key = type === 'products' ? item.name : (item.category_name || 'Uncategorized')
                 let val = 0
                 
                 if (filter === 'revenue') {
                     val = Number(item.price) * item.quantity
                 } else if (filter === 'quantity') {
                     val = item.quantity
                 } else if (filter === 'profit') {
                     const cost = item.cost ? Number(item.cost) : (productCosts[Number(item.id)] || 0)
                     val = (Number(item.price) - cost) * item.quantity
                 }
                 
                 stats[key] = (stats[key] || 0) + val
             }
        }

        const sorted = Object.entries(stats)
            .sort(([, a], [, b]) => b - a)
            .slice(0, 5)
            .map(([name, value]) => ({ name, value }))

        // Calculate percentages
        const total = sorted.reduce((sum, item) => sum + item.value, 0)
        return serializeData({
            success: true,
            data: sorted.map(item => ({
                ...item,
                percentage: total > 0 ? Math.round((item.value / total) * 100) : 0
            }))
        })

    } catch (error) {
        console.error(`Error fetching top ${type}:`, error)
        return { success: false, data: [] }
    }
}

/*
 * RECENT SALES
 */
export async function getRecentSales(limit = 10) {
    try {
                const sales = (await prisma.$queryRawUnsafe(
                    `
                    SELECT
                        oh.id,
                        oh.order_number,
                        oh.customer_id,
                        oh.user_id,
                        oh.subtotal,
                        oh.tax_amount,
                        oh.discount_amount,
                        oh.total_amount,
                        oh.paid_amount,
                        oh.change_amount,
                        oh.payment_method,
                        oh.status,
                        oh.notes,
                        oh.products_data,
                        oh.commission,
                        oh.net_revenue,
                        oh.completed_at,
                        oh.created_at,
                        oh.updated_at,
                        u.name AS user_name,
                        c.name AS customer_name,
                        c.phone AS customer_phone
                    FROM tbl_order_histories oh
                    LEFT JOIN tbl_user_accounts u ON u.id = oh.user_id
                    LEFT JOIN tbl_customers c ON c.id = oh.customer_id
                    WHERE oh.status = 'completed'
                    ORDER BY oh.completed_at DESC
                    LIMIT ?
                    `,
                    Number(limit)
                )) as any[]

                const mapped = (sales ?? []).map((row: any) => ({
                    ...row,
                    users: row.user_id ? { name: row.user_name } : null,
                    customers: row.customer_id ? { name: row.customer_name, phone: row.customer_phone } : null,
                }))

                return { success: true, data: serializeData(mapped) }
    } catch (error) {
        console.error('Error fetching recent sales:', error)
        return { success: false, data: [] }
    }
}
