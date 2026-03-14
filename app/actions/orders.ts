'use server'

import { prisma } from '@/lib/prisma'
import { serializeData } from '@/lib/utils'
export type GetOrdersParams = {
  page?: number
  limit?: number
  search?: string
  status?: string
  userId?: number
}

export async function getOrders({
  page = 1,
  limit = 10,
  search = '',
  status = '',
  userId,
}: GetOrdersParams = {}) {
  const skip = (page - 1) * limit

  try {
    const whereClauses: string[] = [`1=1`]
    const params: any[] = []

    const q = (search ?? '').trim()
    if (q) {
      whereClauses.push(`(oh.order_number LIKE ? OR c.name LIKE ? OR c.phone LIKE ?)`)
      const like = `%${q}%`
      params.push(like, like, like)
    }

    const st = (status ?? '').trim()
    if (st) {
      whereClauses.push(`oh.status = ?`)
      params.push(st)
    }

    if (userId) {
      whereClauses.push(`oh.user_id = ?`)
      params.push(Number(userId))
    }

    const whereSql = whereClauses.join(' AND ')

    const [ordersRows, totalRows] = await Promise.all([
      prisma.$queryRawUnsafe(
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
        LEFT JOIN tbl_customers c ON c.id = oh.customer_id
        LEFT JOIN tbl_user_accounts u ON u.id = oh.user_id
        WHERE ${whereSql}
        ORDER BY oh.created_at DESC
        LIMIT ? OFFSET ?
        `,
        ...params,
        Number(limit),
        Number(skip)
      ),
      prisma.$queryRawUnsafe(
        `
        SELECT COUNT(*) AS total
        FROM tbl_order_histories oh
        LEFT JOIN tbl_customers c ON c.id = oh.customer_id
        WHERE ${whereSql}
        `,
        ...params
      ),
    ])

    const total = Number((totalRows as any[])?.[0]?.total ?? 0)
    const orders = (ordersRows as any[]).map((row: any) => ({
      ...row,
      customers: row.customer_id ? { id: row.customer_id, name: row.customer_name, phone: row.customer_phone } : null,
      users: row.user_id ? { id: row.user_id, name: row.user_name } : null,
    }))

    return {
      success: true,
      orders: serializeData(orders),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    }
  } catch (error) {
    console.error('getOrders error:', error)
    return { success: false, error: 'Failed to fetch orders' }
  }
}

export async function getOrderDetails(orderId: number) {
  try {
    const rows = (await prisma.$queryRawUnsafe(
      `
      SELECT
        oh.*,
        u.name AS user_name,
        c.name AS customer_name,
        c.phone AS customer_phone
      FROM tbl_order_histories oh
      LEFT JOIN tbl_customers c ON c.id = oh.customer_id
      LEFT JOIN tbl_user_accounts u ON u.id = oh.user_id
      WHERE oh.id = ?
      LIMIT 1
      `,
      Number(orderId)
    )) as any[]
    const row = rows?.[0]

    const order = row
      ? {
          ...row,
          customers: row.customer_id ? { id: row.customer_id, name: row.customer_name, phone: row.customer_phone } : null,
          users: row.user_id ? { id: row.user_id, name: row.user_name } : null,
        }
      : null

    if (!order) {
      return { success: false, error: 'Order not found' }
    }

    return { success: true, order: serializeData(order) }
  } catch (error) {
    console.error('getOrderDetails error:', error)
    return { success: false, error: 'Failed to fetch order details' }
  }
}

export async function deleteOrder(orderId: number) {
  try {
    // Optional: Add check if user has permission to delete
    await prisma.$executeRawUnsafe(`DELETE FROM tbl_order_histories WHERE id = ?`, Number(orderId))
    return { success: true }
  } catch (error) {
    console.error('deleteOrder error:', error)
    return { success: false, error: 'Failed to delete order' }
  }
}

export async function getUsers() {
    try {
        const users = await prisma.users.findMany({
            select: { id: true, name: true }
        })
        return { success: true, users: serializeData(users) }
    } catch (error) {
        console.error('getUsers error:', error)
        return { success: false, error: 'Failed to fetch users' }
    }
}

export async function bulkDeleteOrders(orderIds: number[]) {
  try {
    // Optional: Add check if user has permission to delete
    const ids = (orderIds ?? []).map(Number).filter(n => Number.isFinite(n))
    if (ids.length === 0) return { success: true }

    const placeholders = ids.map(() => '?').join(',')
    await prisma.$executeRawUnsafe(`DELETE FROM tbl_order_histories WHERE id IN (${placeholders})`, ...ids)
    return { success: true }
  } catch (error) {
    console.error('bulkDeleteOrders error:', error)
    return { success: false, error: 'Failed to delete orders' }
  }
}
