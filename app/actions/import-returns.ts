'use server'

import { prisma } from '@/lib/prisma'

export interface ReturnsCSVRow {
    return_number: string
    order_number: string
    product_sku: string
    quantity: string
    refund_amount?: string
    reason?: string
    created_at?: string
}

export interface ImportError {
    row: number
    error: string
    data: ReturnsCSVRow
}

export interface ImportResult {
    success: boolean
    processed: number
    succeeded: number
    failed: number
    errors: ImportError[]
}

export async function processReturnsImport(rows: ReturnsCSVRow[], userId: number): Promise<ImportResult> {
    const result: ImportResult = {
        success: true,
        processed: 0,
        succeeded: 0,
        failed: 0,
        errors: []
    }

    const returnsMap = new Map<string, ReturnsCSVRow[]>()
    const rowMap = new Map<string, number[]>() // To track original row numbers

    // 1. Group and Pre-validate
    rows.forEach((row, index) => {
        const rowNum = index + 1
        if (!row.return_number) {
            result.errors.push({ row: rowNum, error: 'Missing return_number', data: row })
            result.failed++
            return
        }
        if (!row.order_number) {
            result.errors.push({ row: rowNum, error: 'Missing order_number', data: row })
            result.failed++
            return
        }
        if (!row.product_sku) {
             result.errors.push({ row: rowNum, error: 'Missing product_sku', data: row })
             result.failed++
             return
        }

        if (!returnsMap.has(row.return_number)) {
            returnsMap.set(row.return_number, [])
            rowMap.set(row.return_number, [])
        }
        returnsMap.get(row.return_number)!.push(row)
        rowMap.get(row.return_number)!.push(rowNum)
    })

    // 2. Process Returns
    for (const [returnNumber, returnRows] of returnsMap) {
        // If pre-validation failed for any row in this return, skip whole return? 
        // For strict consistency, yes.
        const returnRowNums = rowMap.get(returnNumber) || []
        const hasErrors = result.errors.some(e => returnRowNums.includes(e.row))
        if(hasErrors) continue

        try {
            const firstRow = returnRows[0]
            
            // 2a. Find Order
                        const orderRows = (await prisma.$queryRawUnsafe(
                            `SELECT id FROM tbl_order_histories WHERE order_number = ? LIMIT 1`,
                            firstRow.order_number
                        )) as Array<{ id: number }>
                        const order = orderRows?.[0] ?? null

            if (!order) {
                // Fail all rows
                returnRows.forEach((row, idx) => {
                    result.errors.push({
                        row: rowMap.get(returnNumber)![idx],
                        error: `Order ${row.order_number} not found in DB`,
                        data: row
                    })
                    result.failed++
                })
                continue
            }

            // 2b. Build Items Data & Calculate Refund
            let totalRefund = 0
            const itemsData = []

            for (const row of returnRows) {
                // Find Product ID from SKU
                const product = await prisma.products.findFirst({
                    where: { sku: row.product_sku }
                })
                
                // If product not found, we can't accurately link ID. 
                // But for historical data, maybe we just use 0? Or fail?
                // Let's fail for now to ensure data quality.
                if (!product) {
                    throw new Error(`Product SKU ${row.product_sku} not found`)
                }

                const qty = Number(row.quantity) || 0
                // Use provided refund amount OR calculate from product price (simplified)
                // Note: Historical price might differ. Ideally CSV provides refund_amount per item? 
                // Or maybe the 'refund_amount' column is per item? 
                // Let's assume refund_amount is per item line total.
                let itemRefund = Number(row.refund_amount)
                if (isNaN(itemRefund)) {
                     // Fallback: use product price * qty? Hazardous if price changed.
                     // Let's default to current price if missing.
                     itemRefund = Number(product.price) * qty
                }

                totalRefund += itemRefund
                
                itemsData.push({
                    product_id: product.id,
                    quantity: qty,
                    refund_amount: itemRefund
                    // can add name, sku context if needed for display
                })
            }

            // Date Parsing
            let createdAt = new Date()
            if (firstRow.created_at) {
                const parsed = new Date(firstRow.created_at)
                if (!isNaN(parsed.getTime())) createdAt = parsed
            }

            // 2c. Create Return Record
                        await prisma.$executeRawUnsafe(
                            `
                            INSERT INTO tbl_order_returns
                                (order_history_id, return_number, user_id, refund_amount, items_data, reason, created_at, updated_at)
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                            `,
                            Number(order.id),
                            returnNumber,
                            Number(userId),
                            totalRefund,
                            JSON.stringify(itemsData),
                            firstRow.reason || 'Imported Return',
                            createdAt,
                            createdAt
                        )

            result.succeeded += returnRows.length

        } catch (error: any) {
             console.error(`Import Error Return ${returnNumber}`, error)
             returnRows.forEach((row, idx) => {
                 result.errors.push({
                     row: rowMap.get(returnNumber)![idx],
                     error: error.message || 'Database processing error',
                     data: row
                 })
                 result.failed++
             })
        }
    }

    result.processed = rows.length
    return result
}
