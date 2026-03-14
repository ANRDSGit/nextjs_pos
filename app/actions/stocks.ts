'use server'

import { prisma } from '@/lib/prisma'
import { queryDb } from '@/lib/mariadb'
import { serializeData } from '@/lib/utils'
import { revalidatePath } from 'next/cache'

type StoredProcedureResult = unknown

function asNumber(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) throw new Error('Invalid number')
  return n
}

function asOptionalNumber(value: unknown): number | null {
  if (value == null) return null
  const str = String(value).trim()
  if (!str) return null
  const n = Number(str)
  return Number.isFinite(n) ? n : null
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

function normalizeReceiveBatchRow(
  row: unknown
): { stock_batch_id: number; product_id: number; quantity_after: number } {
  // Stored procedure returns: stock_batch_id, product_id, quantity_after
  if (Array.isArray(row)) {
    return {
      stock_batch_id: asNumber(row[0]),
      product_id: asNumber(row[1]),
      quantity_after: asNumber(row[2]),
    }
  }

  return {
    stock_batch_id: asNumber((row as { stock_batch_id?: unknown }).stock_batch_id),
    product_id: asNumber((row as { product_id?: unknown }).product_id),
    quantity_after: asNumber((row as { quantity_after?: unknown }).quantity_after),
  }
}

function normalizeConsumeFifoRow(row: unknown): { product_id: number; quantity_after: number } {
  // Stored procedure returns: product_id, quantity_after
  if (Array.isArray(row)) {
    return {
      product_id: asNumber(row[0]),
      quantity_after: asNumber(row[1]),
    }
  }

  return {
    product_id: asNumber((row as { product_id?: unknown }).product_id),
    quantity_after: asNumber((row as { quantity_after?: unknown }).quantity_after),
  }
}

export async function getStocks(query?: string) {
  const stocks = await prisma.stocks.findMany({
    where: query ? {
      products: {
        OR: [
          { name: { contains: query } },
          { sku: { contains: query } },
          { barcode: { contains: query } }
        ]
      }
    } : undefined,
    include: {
      products: {
        include: {
          stock_batches: {
            include: {
              suppliers: true
            },
            where: {
                remaining_quantity: {
                    gt: 0
                }
            },
            orderBy: {
                received_at: 'desc'
            }
          }
        }
      },
      suppliers: true
    },
    orderBy: {
      quantity: 'asc' // Show low stock first
    }
  })
  return serializeData(stocks)
}

export type ReceiveStockBatchInput = {
  productId: number
  supplierId?: number | null
  quantityIn: number
  unitCost: number
  unitPrice?: number | null
  receivedAt?: string | Date | null
  sourceType?: string
  batchReference?: string | null
  referenceType?: string | null
  referenceId?: number | null
}

export async function receiveStockBatch(input: ReceiveStockBatchInput) {
  try {
    const productId = asNumber(input.productId)
    const supplierId = input.supplierId == null ? null : asNumber(input.supplierId)
    const quantityIn = asNumber(input.quantityIn)
    const unitCost = asNumber(input.unitCost)
    const unitPrice = input.unitPrice == null ? null : asNumber(input.unitPrice)
    const receivedAt = input.receivedAt ? new Date(input.receivedAt) : null

    const sourceType = (input.sourceType ?? 'manual_receive').trim() || 'manual_receive'
    const batchReference = (input.batchReference ?? '').trim() || null
    const referenceType = (input.referenceType ?? '').trim() || null
    const referenceId = asOptionalNumber(input.referenceId)

    const spRes = await callProcedureOrNull<StoredProcedureResult>('CALL sp_stock_receive_batch(?, ?, ?, ?, ?, ?, ?, ?, ?, ?);', [
      productId,
      supplierId,
      quantityIn,
      unitCost,
      unitPrice,
      receivedAt,
      sourceType,
      batchReference,
      referenceType,
      referenceId,
    ])

    if (!spRes) {
      return {
        success: false as const,
        error: 'Stored procedure sp_stock_receive_batch not available. Run sql/stocks/001_stocks_stored_procedures.sql (or the full import script).',
      }
    }

    const firstRow = extractFirstRow(spRes)
    const normalized = firstRow ? normalizeReceiveBatchRow(firstRow) : null

    revalidatePath('/stocks')
    revalidatePath('/inventory/adjustments')

    return { success: true as const, data: normalized ? serializeData(normalized) : null }
  } catch (e: unknown) {
    const message = toErrorMessage(e) || 'Failed to receive stock batch'
    return { success: false as const, error: message }
  }
}

export type ConsumeStockFifoInput = {
  productId: number
  quantityOut: number
  movementType?: string
  referenceType?: string | null
  referenceId?: number | null
}

export async function consumeStockFifo(input: ConsumeStockFifoInput) {
  try {
    const productId = asNumber(input.productId)
    const quantityOut = asNumber(input.quantityOut)

    const movementType = (input.movementType ?? 'manual_issue').trim() || 'manual_issue'
    const referenceType = (input.referenceType ?? '').trim() || null
    const referenceId = asOptionalNumber(input.referenceId)

    const spRes = await callProcedureOrNull<StoredProcedureResult>('CALL sp_stock_consume_fifo(?, ?, ?, ?, ?);', [
      productId,
      quantityOut,
      movementType,
      referenceType,
      referenceId,
    ])

    if (!spRes) {
      return {
        success: false as const,
        error: 'Stored procedure sp_stock_consume_fifo not available. Run sql/stocks/001_stocks_stored_procedures.sql (or the full import script).',
      }
    }

    const firstRow = extractFirstRow(spRes)
    const normalized = firstRow ? normalizeConsumeFifoRow(firstRow) : null

    revalidatePath('/stocks')
    revalidatePath('/inventory/adjustments')

    return { success: true as const, data: normalized ? serializeData(normalized) : null }
  } catch (e: unknown) {
    const message = toErrorMessage(e) || 'Failed to consume stock (FIFO)'
    return { success: false as const, error: message }
  }
}

export type ReceiveStockPrefillFromGRN = {
  grn_id: number
  grn_number: string
  received_date: string
  supplier_id: number
  supplier_name: string
  unit_cost: number | null
  unit_price: number | null
}

export async function getReceiveStockPrefillFromLatestGRN(productId: number) {
  try {
    const pid = asNumber(productId)

    const rows = (await prisma.$queryRawUnsafe(
      `
      SELECT
        g.id AS grn_id,
        g.grn_number AS grn_number,
        g.received_date AS received_date,
        g.supplier_id AS supplier_id,
        s.name AS supplier_name,
        gi.unit_cost AS unit_cost,
        gi.unit_price AS unit_price
      FROM tbl_grn_items gi
      INNER JOIN tbl_grns g ON g.id = gi.grn_id
      INNER JOIN tbl_suppliers s ON s.id = g.supplier_id
      WHERE gi.product_id = ?
      ORDER BY g.received_date DESC, gi.id DESC
      LIMIT 1;
      `,
      pid
    )) as any[]

    const row = rows?.[0]
    if (!row) return { success: true as const, data: null as ReceiveStockPrefillFromGRN | null }

    const data: ReceiveStockPrefillFromGRN = {
      grn_id: asNumber(row.grn_id),
      grn_number: String(row.grn_number ?? ''),
      received_date: String(row.received_date ?? ''),
      supplier_id: asNumber(row.supplier_id),
      supplier_name: String(row.supplier_name ?? ''),
      unit_cost: row.unit_cost == null ? null : asNumber(row.unit_cost),
      unit_price: row.unit_price == null ? null : asNumber(row.unit_price),
    }

    return { success: true as const, data: serializeData(data) }
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : 'Failed to load GRN defaults'
    return { success: false as const, error: message }
  }
}
