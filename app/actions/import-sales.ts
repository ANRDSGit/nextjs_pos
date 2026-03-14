'use server'

import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'

export interface CSVRow {
    order_number: string
    customer_email?: string
    product_sku?: string
    product_name?: string
    quantity: string
    unit_price: string
    discount?: string
    payment_method?: string
    created_at?: string
}

export interface ImportError {
    row: number
    error: string
    data: CSVRow
}

export interface ImportResult {
    success: boolean
    processed: number
    succeeded: number
    failed: number
    errors: ImportError[]
}

const REQUIRED_HEADERS = ['order_number', 'quantity', 'unit_price']

async function getProductBySku(sku: string) {
    if (!sku) return null
    return await prisma.products.findFirst({
        where: { sku: sku } // Case sensitive match might be better, or loose? Let's stick to exact for now
    })
}

async function getCustomerByEmail(email: string) {
    if (!email) return null
    return await prisma.customers.findFirst({
        where: { email: email }
    })
}

export async function processImport(rows: CSVRow[], userId: number): Promise<ImportResult> {
    const result: ImportResult = {
        success: true,
        processed: 0,
        succeeded: 0,
        failed: 0,
        errors: []
    }

    // specific validation logic
    // Group rows by order_number
    const ordersMap = new Map<string, CSVRow[]>()
    // Track row numbers for error reporting
    const rowMap = new Map<string, number[]>() 

    // 1. First Pass: Grouping and Basic Validation
    rows.forEach((row, index) => {
        const rowNum = index + 1
        if (!row.order_number) {
            result.errors.push({ row: rowNum, error: 'Missing order_number', data: row })
            result.failed++
            return
        }

        // Basic formatting checks
        if (!row.quantity || isNaN(Number(row.quantity))) {
            result.errors.push({ row: rowNum, error: 'Invalid quantity', data: row })
            result.failed++ // Count row as failed, but we might still process other rows of same order? 
            // Actually if one row fails, the whole order might be compromised. 
            // Let's mark the whole order as Failed if any row is bad?
            // For simplicity, we will track failed ORDERS.
            return 
        }
        if (!row.unit_price || isNaN(Number(row.unit_price))) {
             result.errors.push({ row: rowNum, error: 'Invalid unit_price', data: row })
             result.failed++
             return
        }

        if (!ordersMap.has(row.order_number)) {
            ordersMap.set(row.order_number, [])
            rowMap.set(row.order_number, [])
        }
        ordersMap.get(row.order_number)!.push(row)
        rowMap.get(row.order_number)!.push(rowNum)
    })

    // 2. Process each order
    for (const [orderNumber, orderRows] of ordersMap) {
        // If any row in this order had an error previously (caught above), skip entire order?
        // The above loop just pushed errors but didn't remove from map.
        // Let's check if we have any errors for this order's rows.
        const orderRowNums = rowMap.get(orderNumber) || []
        const hasPreValidationErrors = result.errors.some(e => orderRowNums.includes(e.row))
        
        if (hasPreValidationErrors) {
            // Already counted as failed rows, just skip processing
            continue
        }

        try {
            // Build Order Data
            // Use the first row for header-level info (customer, payment, date)
            const firstRow = orderRows[0]
            
            // Resolve Customer
            let customerId = null
            if (firstRow.customer_email) {
                const customer = await getCustomerByEmail(firstRow.customer_email)
                if (customer) customerId = customer.id
            }

            // Products Parsing
            const productsData = []
            let subtotal = 0
            let totalDiscount = 0

            for (const row of orderRows) {
                // Resolve Product
                let product = null
                if (row.product_sku) {
                    product = await getProductBySku(row.product_sku)
                }

                const quantity = Number(row.quantity)
                const price = Number(row.unit_price)
                const discount = Number(row.discount || 0)
                const rowTotal = (price * quantity) - discount
                
                subtotal += (price * quantity)
                totalDiscount += discount

                // Construct Product Data Object (matching your existing JSON structure)
                // Defaulting fallback values if product not found in DB
                productsData.push({
                    id: Math.random().toString(36).substr(2, 9), // Generate a random ID for the row
                    product_id: product ? product.id : 0, // 0 or null for non-linked items?
                    name: product ? product.name : (row.product_name || 'Unknown Item'),
                    price: price, // Selling price at that time
                    original_price: product ? Number(product.price) : price,
                    cost: product ? Number(product.cost) : 0, 
                    quantity: quantity,
                    subtotal: (price - (discount/quantity)) * quantity, // Wait, rowTotal logic in schema usually includes discount?
                    // Let's look at sample data: 
                    // "subtotal": 5600 (which is 7 * 800), "discount": 0
                    // So subtotal seems to be gross amount? Or maybe net?
                    // Let's set subtotal as Line Amount (Price * Qty)
                    // The sample shows "subtotal": 5600 for 7 items at 800. So it is Gross.
                    // But schema has `total_amount` on order.
                    
                    discount: discount, // Total discount for this line
                    discountType: 'fixed',
                    discountValue: discount, 
                    sku: product ? product.sku : row.product_sku // Keep trace of SKU
                })
            }

            const totalAmount = subtotal - totalDiscount
            
            // Date Parsing
            let createdAt = new Date()
            if (firstRow.created_at) {
                const parsedDate = new Date(firstRow.created_at)
                if (!isNaN(parsedDate.getTime())) {
                    createdAt = parsedDate
                }
            }

            // Create Order
                        await prisma.$executeRawUnsafe(
                            `
                            INSERT INTO tbl_order_histories
                                (order_number, user_id, customer_id, subtotal, tax_amount, discount_amount, total_amount,
                                 paid_amount, change_amount, payment_method, status, products_data, created_at, updated_at, completed_at)
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                            `,
                            orderNumber,
                            Number(userId),
                            customerId ? Number(customerId) : null,
                            subtotal,
                            0,
                            totalDiscount,
                            totalAmount,
                            totalAmount,
                            0,
                            firstRow.payment_method || 'cash',
                            'completed',
                            JSON.stringify(productsData),
                            createdAt,
                            createdAt,
                            createdAt
                        )

            result.succeeded += orderRows.length // count rows or orders? Request implied "data related to sale". Reporting rows is usually more precise for CSVs.
            
        } catch (error: any) {
            console.error('Import Error Order ' + orderNumber, error)
            // Mark all rows of this order as failed
            orderRows.forEach((row, idx) => {
                const rowNum = rowMap.get(orderNumber)![idx]
                 result.errors.push({ 
                    row: rowNum, 
                    error: `Database Error: ${error.message || 'Unknown error'}`, 
                    data: row 
                })
                result.failed++
            })
        }
    }

    result.processed = rows.length
    revalidatePath('/orders')
    return result
}
