'use server'

import { prisma } from '@/lib/prisma'
import { serializeData } from '@/lib/utils'
import { revalidatePath } from 'next/cache'

export type ReturnItem = {
  product_id: number
  quantity: number
}

export async function getLastOrder() {
  try {
    const orders = (await prisma.$queryRawUnsafe(
      `
      SELECT
        oh.*,
        u.name AS user_name,
        c.name AS customer_name,
        c.phone AS customer_phone
      FROM tbl_order_histories oh
      LEFT JOIN tbl_customers c ON c.id = oh.customer_id
      LEFT JOIN tbl_user_accounts u ON u.id = oh.user_id
      ORDER BY oh.created_at DESC
      LIMIT 1
      `
    )) as any[]
    const row = orders?.[0]
    const order = row
      ? {
          ...row,
          customers: row.customer_id ? { id: row.customer_id, name: row.customer_name, phone: row.customer_phone } : null,
          users: row.user_id ? { id: row.user_id, name: row.user_name } : null,
        }
      : null
    
    // Also fetch previous returns for this order to calculate remaining quantities
    if (order) {
      const returns = (await prisma.$queryRawUnsafe(
        `SELECT * FROM tbl_order_returns WHERE order_history_id = ? ORDER BY created_at DESC`,
        Number(order.id)
      )) as any[]
      return serializeData({ ...order, returns })
    }

    return null
  } catch (error) {
    console.error('Error fetching last order:', error)
    return null
  }
}

export async function searchOrder(query: string) {
  try {
    const orders = (await prisma.$queryRawUnsafe(
      `
      SELECT
        oh.*,
        u.name AS user_name,
        c.name AS customer_name,
        c.phone AS customer_phone
      FROM tbl_order_histories oh
      LEFT JOIN tbl_customers c ON c.id = oh.customer_id
      LEFT JOIN tbl_user_accounts u ON u.id = oh.user_id
      WHERE oh.order_number = ?
      LIMIT 1
      `,
      query
    )) as any[]
    const row = orders?.[0]
    const order = row
      ? {
          ...row,
          customers: row.customer_id ? { id: row.customer_id, name: row.customer_name, phone: row.customer_phone } : null,
          users: row.user_id ? { id: row.user_id, name: row.user_name } : null,
        }
      : null

    if (order) {
      const returns = (await prisma.$queryRawUnsafe(
        `SELECT * FROM tbl_order_returns WHERE order_history_id = ? ORDER BY created_at DESC`,
        Number(order.id)
      )) as any[]
      return serializeData({ ...order, returns })
    }

    return null
  } catch (error) {
    console.error('Error searching order:', error)
    return null
  }
}

async function generateReturnNumber(tx: any) {
  const today = new Date()
  const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '') // YYYYMMDD
  
  // Count returns created today
  // Note: This relies on database time or app time consistency. 
  // Using start of day to end of day query.
  const startOfDay = new Date(today.setHours(0, 0, 0, 0))
  const endOfDay = new Date(today.setHours(23, 59, 59, 999))

  const rows = (await tx.$queryRawUnsafe(
    `
    SELECT COUNT(*) AS total
    FROM tbl_order_returns
    WHERE created_at >= ? AND created_at <= ?
    `,
    startOfDay,
    endOfDay
  )) as Array<{ total: number }>
  const count = Number(rows?.[0]?.total ?? 0)

  // Format: RET-20231027-0001
  return `RET-${dateStr}-${(count + 1).toString().padStart(4, '0')}`
}

export async function processReturn(orderId: number, itemsToReturn: ReturnItem[], reason: string = 'Return via POS') {
  try {
    const userId = 1 // TODO: Get actual logged in user ID from session/context if possible, or pass it in.
                     // For now defaulting to 1 or we need to look into how user ID is handled in other actions.
                     // The Laravel code uses auth()->id() ?? order->user_id.

        await prisma.$transaction(async (tx: any) => {
            // 1. Fetch Order and Verify
          const orderRows = (await tx.$queryRawUnsafe(
            `SELECT * FROM tbl_order_histories WHERE id = ? LIMIT 1`,
            Number(orderId)
          )) as any[]
          const order = orderRows?.[0]

            if (!order) {
                throw new Error('Order not found')
            }

            const productsData: any[] = JSON.parse(order.products_data as string)
            let totalRefundAmount = 0
            const processedItems: any[] = []

            // 2. Validate and Calculate Refund
            for (const item of itemsToReturn) {
                const productData = productsData.find((p: any) => p.product_id === item.product_id)
                
                if (!productData) {
                    throw new Error(`Product ID ${item.product_id} not found in order`)
                }

                // Calculate max returnable
                const soldQty = productData.quantity
                
                const previousReturns = (await tx.$queryRawUnsafe(
                  `SELECT items_data FROM tbl_order_returns WHERE order_history_id = ?`,
                  Number(orderId)
                )) as Array<{ items_data: string | null }>
                
                let alreadyReturned = 0
                for (const ret of previousReturns) {
                    const retItems = JSON.parse(ret.items_data as string)
                    const retItem = retItems.find((ri: any) => ri.product_id === item.product_id)
                    if (retItem) {
                        alreadyReturned += retItem.quantity
                    }
                }

                if (item.quantity > (soldQty - alreadyReturned)) {
                    throw new Error(`Cannot return more than available quantity for product ${productData.name}`)
                }

                // Calculate Refund Amount
                // Logic derived from Laravel: unitPrice = discountPrice ?? (price - discount)
                const unitPrice = productData.discountPrice ?? (productData.price - (productData.discount ?? 0))
                const refundAmount = unitPrice * item.quantity
                totalRefundAmount += refundAmount

                processedItems.push({
                    product_id: item.product_id,
                    quantity: item.quantity,
                    unit_price: unitPrice,
                    total_refund: refundAmount,
                    original_batch_info: productData.batch_info || null
                })
            }

            // 3. Create OrderReturn Record
            const returnNumber = await generateReturnNumber(tx)

            await tx.$executeRawUnsafe(
              `
              INSERT INTO tbl_order_returns
                (order_history_id, return_number, user_id, refund_amount, items_data, reason, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)
              `,
              Number(orderId),
              returnNumber,
              Number(userId),
              totalRefundAmount,
              JSON.stringify(processedItems),
              reason,
              new Date(),
              new Date()
            )

            const returnRows = (await tx.$queryRawUnsafe(
              `SELECT * FROM tbl_order_returns WHERE id = LAST_INSERT_ID() LIMIT 1`
            )) as any[]
            const orderReturn = returnRows?.[0]

            // 4. Restock Items (Batches, Movements, Stock count)
            for (const item of processedItems) {
                const product = await tx.products.findUnique({ where: { id: item.product_id } })
                
                if (product) {
                    // Create Stock Batch for return
                    // We use original batch info unit cost or product cost
                    const unitCost = item.original_batch_info?.unit_cost ?? product.cost ?? 0

                    const batch = await tx.stock_batches.create({
                        data: {
                            product_id: product.id,
                            original_quantity: item.quantity,
                            remaining_quantity: item.quantity,
                            unit_cost: unitCost,
                            unit_price: item.unit_price,
                            received_at: new Date(),
                            source_type: 'return',
                            batch_reference: returnNumber,
                            created_at: new Date(),
                            updated_at: new Date()
                        }
                    })

                    // Create Stock Movement
                    await tx.stock_movements.create({
                        data: {
                            product_id: product.id,
                            stock_batch_id: batch.id,
                            quantity: item.quantity,
                            unit_cost: unitCost,
                            movement_type: 'return',
                            reference_type: 'App\\Models\\OrderReturn', // Keeping Laravel polymorphic type for compatibility
                            reference_id: orderReturn.id,
                            created_at: new Date(),
                            updated_at: new Date()
                        }
                    })

                    // Update Aggregate Stock
                    // We need to increment the quantity in stocks table
                    const stock = await tx.stocks.findFirst({
                        where: { product_id: product.id }
                    })

                    if (stock) {
                        await tx.stocks.update({
                            where: { id: stock.id },
                            data: {
                                quantity: stock.quantity + item.quantity
                            }
                        })
                    } else {
                        // Create stock record if it doesn't exist (unlikely for selling product but safe to have)
                         await tx.stocks.create({
                            data: {
                                product_id: product.id,
                                quantity: item.quantity,
                                status: 'in_stock',
                                cost: unitCost,
                                price: item.unit_price,
                                created_at: new Date(),
                                updated_at: new Date()
                            }
                        })
                    }
                }
            }

            // 5. Update Order Status
            const totalOrderedQty = productsData.reduce((acc: number, item: any) => acc + item.quantity, 0)
            
            // Recalculate total returned including this new return
            const allReturns = (await tx.$queryRawUnsafe(
              `SELECT items_data FROM tbl_order_returns WHERE order_history_id = ?`,
              Number(orderId)
            )) as Array<{ items_data: string | null }>
            
            let totalReturnedQty = 0
            for (const ret of allReturns) {
                 const retItems = JSON.parse(ret.items_data as string)
                 totalReturnedQty += retItems.reduce((acc: number, item: any) => acc + item.quantity, 0)
            }
            
            if (totalReturnedQty >= totalOrderedQty) {
              await tx.$executeRawUnsafe(
                `UPDATE tbl_order_histories SET status = ? , updated_at = ? WHERE id = ?`,
                'refunded',
                new Date(),
                Number(orderId)
              )
            } else {
               await tx.$executeRawUnsafe(
                 `UPDATE tbl_order_histories SET status = ? , updated_at = ? WHERE id = ?`,
                 'partial_refunded',
                 new Date(),
                 Number(orderId)
               )
            }
            
            return orderReturn
        }, {
            maxWait: 5000,
            timeout: 20000
        })
    
    revalidatePath('/pos')
    return { success: true }

  } catch (error: any) {
    console.error('Error processing return:', error)
    return { success: false, error: error.message || 'Failed to process return' }
  }
}
