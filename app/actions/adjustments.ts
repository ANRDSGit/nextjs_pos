'use server'

import { queryDb } from '@/lib/mariadb'
import { serializeData } from '@/lib/utils'
import { auth } from '@/auth'
import { revalidatePath } from 'next/cache'

export type AdjustmentType = 'add' | 'remove'

export interface StockAdjustmentData {
    productId: number
    batchId: number
    adjustmentType: AdjustmentType
    quantity: number
    reason: string
}

type StoredProcedureResult = unknown

function asNumber(value: unknown): number {
    const n = typeof value === 'number' ? value : Number(value)
    if (!Number.isFinite(n)) throw new Error('Invalid number')
    return n
}

function isProcedureMissingError(e: unknown): boolean {
    const msg = (e instanceof Error ? e.message : String(e)).toLowerCase()
    return msg.includes('procedure') && msg.includes('does not exist')
}

function toErrorMessage(e: unknown): string {
    if (e instanceof Error) return e.message
    try {
        return JSON.stringify(e)
    } catch {
        return String(e)
    }
}

async function callProcedureOrNull<T = StoredProcedureResult>(sql: string, params: unknown[]): Promise<T | null> {
    try {
        return (await queryDb<T>(sql, params)) as T
    } catch (e: unknown) {
        if (isProcedureMissingError(e)) return null
        throw e
    }
}

function extractResultSet(spRes: unknown, index: number): unknown[] {
    if (!Array.isArray(spRes)) return []

    // Some drivers return a single result set directly as an array of row objects.
    // In that case, treat the entire array as result set 0.
    if (index === 0 && spRes.length > 0 && !Array.isArray(spRes[0]) && typeof spRes[0] === 'object') {
        return spRes as unknown[]
    }

    const rs = spRes[index]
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

export async function createStockAdjustment(data: StockAdjustmentData) {
    try {
        const session = await auth()
        const userId = (session as any)?.user?.id ? Number((session as any).user.id) : null

        const productId = asNumber(data.productId)
        const batchId = asNumber(data.batchId)
        const qty = asNumber(data.quantity)
        if (qty < 1) return { success: false as const, error: 'Quantity must be >= 1' }

        const deltaQty = data.adjustmentType === 'add' ? qty : -qty
        const reason = (data.reason ?? '').trim()

        const spRes = await callProcedureOrNull<any>('CALL sp_stock_adjustment_create_for_batch(?, ?, ?, ?, ?);', [
            productId,
            batchId,
            deltaQty,
            reason.length ? reason : null,
            userId,
        ])

        if (!spRes) {
            return {
                success: false as const,
                error:
                    'Stored procedure sp_stock_adjustment_create_for_batch not available. Run sql/stocks/003_stock_adjustments_stored_procedures.sql (and ensure sql/stocks/001_stocks_stored_procedures.sql is installed).',
            }
        }

        const firstRow = extractFirstRow(spRes)

        revalidatePath('/inventory/adjustments')
        revalidatePath('/stocks')

        return { success: true as const, data: firstRow ? serializeData(firstRow) : null }

    } catch (error) {
        console.error('Error creating stock adjustment:', error)
        return { success: false as const, error: toErrorMessage(error) || 'Failed to create adjustment' }
    }
}

export async function getAdjustments(limit = 20) {
    try {
        const spRes = await callProcedureOrNull<any>('CALL sp_stock_adjustments_list(?);', [asNumber(limit)])

        if (!spRes) {
            return {
                success: false as const,
                data: [],
                error:
                    'Stored procedure sp_stock_adjustments_list not available. Run sql/stocks/003_stock_adjustments_stored_procedures.sql.',
            }
        }

        const rows = extractResultSet(spRes, 0)
        return { success: true as const, data: serializeData(rows) }
    } catch (error) {
        console.error('Error fetching adjustments:', error)
        return { success: false as const, data: [], error: toErrorMessage(error) }
    }
}

export async function getBatchesForProduct(productId: number) {
    try {
        const pid = asNumber(productId)
        const spRes = await callProcedureOrNull<any>('CALL sp_stock_batches_list_by_product(?, ?);', [pid, 1])

        if (!spRes) {
            return {
                success: false as const,
                data: [],
                error:
                    'Stored procedure sp_stock_batches_list_by_product not available. Run sql/stocks/001_stocks_stored_procedures.sql.',
            }
        }

        const rows = extractResultSet(spRes, 0)
        // UI expects FIFO (oldest first)
        const sorted = [...rows].sort((a: any, b: any) => {
            const ad = new Date(a.received_at).getTime()
            const bd = new Date(b.received_at).getTime()
            return ad - bd
        })
        return { success: true as const, data: serializeData(sorted) }
    } catch {
        return { success: false as const, data: [] }
    }
}
