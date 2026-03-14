'use server'

import { revalidatePath } from 'next/cache'
import { queryDb } from '@/lib/mariadb'
import { serializeData } from '@/lib/utils'
import { auth } from '@/auth'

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

function asString(value: unknown): string {
	if (value == null) return ''
	return String(value)
}

function asOptionalString(value: unknown): string | null {
	if (value == null) return null
	const str = String(value)
	return str.length ? str : null
}

function isProcedureMissingError(e: unknown): boolean {
	const msg = (e instanceof Error ? e.message : String(e)).toLowerCase()
	return msg.includes('procedure') && msg.includes('does not exist')
}

async function callProcedureOrNull<T = StoredProcedureResult>(sql: string, params: unknown[]): Promise<T | null> {
	try {
		const res = (await queryDb<T>(sql, params)) as T
		return res
	} catch (e: unknown) {
		if (isProcedureMissingError(e)) return null
		throw e
	}
}

async function callProcedureRequired<T = StoredProcedureResult>(sql: string, params: unknown[]): Promise<T> {
	return (await queryDb<T>(sql, params)) as T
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

export type SupplierReturnStatus = 'DRAFT' | 'POSTED' | 'VOID'

export type SupplierReturnListRow = {
	id: number
	return_number: string
	return_date: string
	status: SupplierReturnStatus
	supplier_id: number
	supplier_name: string
	total_cost: number
	created_at: string
}

export type SupplierReturnHeader = {
	id: number
	return_number: string
	supplier_id: number
	supplier_name: string
	return_date: string
	status: SupplierReturnStatus
	total_cost: number
	notes: string | null
	posted_at: string | null
	created_at: string
	updated_at: string
}

export type SupplierReturnItem = {
	id: number
	supplier_return_id: number
	product_id: number | null
	product_name: string | null
	variation_id: number | null
	variation_sku: string | null
	quantity: number
	unit_cost: number
	total_cost: number
	reason: string | null
}

export type SupplierReturnGetResult = {
	header: SupplierReturnHeader | null
	items: SupplierReturnItem[]
}

export type GetSupplierReturnsParams = {
	page?: number
	limit?: number
	search?: string
	supplier_id?: number | null
	status?: SupplierReturnStatus | '' | null
}

function normalizeSupplierReturnListRow(row: unknown): SupplierReturnListRow {
	if (Array.isArray(row)) {
		return {
			id: asNumber(row[0]),
			return_number: asString(row[1]),
			return_date: asString(row[2]),
			status: asString(row[3]) as SupplierReturnStatus,
			supplier_id: asNumber(row[4]),
			supplier_name: asString(row[5]),
			total_cost: asNumber(row[6]),
			created_at: asString(row[7]),
		}
	}

	const r = row as any
	return {
		id: asNumber(r.id),
		return_number: asString(r.return_number),
		return_date: asString(r.return_date),
		status: asString(r.status) as SupplierReturnStatus,
		supplier_id: asNumber(r.supplier_id),
		supplier_name: asString(r.supplier_name),
		total_cost: asNumber(r.total_cost),
		created_at: asString(r.created_at),
	}
}

function normalizeSupplierReturnHeaderRow(row: unknown): SupplierReturnHeader {
	if (Array.isArray(row)) {
		return {
			id: asNumber(row[0]),
			return_number: asString(row[1]),
			supplier_id: asNumber(row[2]),
			supplier_name: asString(row[3]),
			return_date: asString(row[4]),
			status: asString(row[5]) as SupplierReturnStatus,
			total_cost: asNumber(row[6]),
			notes: asOptionalString(row[7]),
			posted_at: asOptionalString(row[10]),
			created_at: asString(row[11]),
			updated_at: asString(row[12]),
		}
	}

	const r = row as any
	return {
		id: asNumber(r.id),
		return_number: asString(r.return_number),
		supplier_id: asNumber(r.supplier_id),
		supplier_name: asString(r.supplier_name),
		return_date: asString(r.return_date),
		status: asString(r.status) as SupplierReturnStatus,
		total_cost: asNumber(r.total_cost),
		notes: asOptionalString(r.notes),
		posted_at: asOptionalString(r.posted_at),
		created_at: asString(r.created_at),
		updated_at: asString(r.updated_at),
	}
}

function normalizeSupplierReturnItemRow(row: unknown): SupplierReturnItem {
	if (Array.isArray(row)) {
		return {
			id: asNumber(row[0]),
			supplier_return_id: asNumber(row[1]),
			product_id: asOptionalNumber(row[2]),
			product_name: asOptionalString(row[3]),
			variation_id: asOptionalNumber(row[4]),
			variation_sku: asOptionalString(row[5]),
			quantity: asNumber(row[6]),
			unit_cost: asNumber(row[7]),
			total_cost: asNumber(row[8]),
			reason: asOptionalString(row[9]),
		}
	}

	const r = row as any
	return {
		id: asNumber(r.id),
		supplier_return_id: asNumber(r.supplier_return_id),
		product_id: asOptionalNumber(r.product_id),
		product_name: asOptionalString(r.product_name),
		variation_id: asOptionalNumber(r.variation_id),
		variation_sku: asOptionalString(r.variation_sku),
		quantity: asNumber(r.quantity),
		unit_cost: asNumber(r.unit_cost),
		total_cost: asNumber(r.total_cost),
		reason: asOptionalString(r.reason),
	}
}

export async function getSupplierReturns(params: GetSupplierReturnsParams = {}) {
	const page = params.page ?? 1
	const limit = params.limit ?? 200
	const search = params.search ?? ''
	const supplierId = params.supplier_id ?? null
	const status = params.status ?? ''

	const spRes = await callProcedureOrNull<any>('CALL sp_sr_list(?, ?, ?, ?, ?);', [
		asNumber(page),
		asNumber(limit),
		String(search || ''),
		supplierId == null ? null : asNumber(supplierId),
		status || '',
	])

	if (!spRes) {
		return {
			success: false as const,
			error: 'Stored procedure sp_sr_list not available. Run sql/supplier-returns/000_complete_setup.sql',
		}
	}

	const rows = extractResultSet(spRes, 0).map(normalizeSupplierReturnListRow)
	const totalRow = extractResultSet(spRes, 1)?.[0] as any
	const total = totalRow ? (Array.isArray(totalRow) ? asNumber(totalRow[0]) : asNumber(totalRow.total)) : rows.length

	return serializeData({ success: true as const, returns: rows, total })
}

export async function getSupplierReturn(supplierReturnId: number): Promise<SupplierReturnGetResult> {
	const spRes = await callProcedureOrNull<any>('CALL sp_sr_get(?);', [asNumber(supplierReturnId)])
	if (!spRes) throw new Error('Stored procedure sp_sr_get not available')

	const headerRow = extractFirstRow(spRes)
	const header = headerRow ? normalizeSupplierReturnHeaderRow(headerRow) : null
	const items = extractResultSet(spRes, 1).map(normalizeSupplierReturnItemRow)

	return serializeData({ header, items }) as any
}

function toMySqlDateTime(value: string | null): string | null {
	if (!value) return null
	const s = String(value)
	if (s.includes('T')) {
		const [date, time] = s.split('T')
		if (!date || !time) return null
		const withSeconds = time.length === 5 ? `${time}:00` : time
		return `${date} ${withSeconds}`
	}
	return s
}

export async function createSupplierReturn(payload: {
	supplier_id: number
	return_date?: string | null
	notes?: string | null
	items: Array<{
		product_id?: number | null
		variation_id?: number | null
		quantity: number
		unit_cost: number
		reason?: string | null
	}>
}) {
	const session = await auth()
	const userId = (session as any)?.user?.id ? Number((session as any).user.id) : null

	const supplierId = asNumber(payload.supplier_id)
	const returnDate = payload.return_date ? String(payload.return_date) : null

	const createRes = await callProcedureOrNull<any>('CALL sp_sr_create(?, ?, ?, ?);', [
		supplierId,
		toMySqlDateTime(returnDate),
		payload.notes ?? null,
		userId,
	])

	if (!createRes) {
		throw new Error('Stored procedure sp_sr_create not available. Run sql/supplier-returns/000_complete_setup.sql')
	}

	const headerRow = extractFirstRow(createRes)
	const supplier_return_id = headerRow
		? Array.isArray(headerRow)
			? asNumber(headerRow[0])
			: asNumber((headerRow as any).supplier_return_id)
		: null

	if (!supplier_return_id) throw new Error('Failed to create supplier return')

	for (const item of payload.items || []) {
		await callProcedureRequired<any>('CALL sp_sr_add_item(?, ?, ?, ?, ?, ?);', [
			supplier_return_id,
			item.product_id ?? null,
			item.variation_id ?? null,
			asNumber(item.quantity),
			asNumber(item.unit_cost),
			item.reason ?? null,
		])
	}

	revalidatePath('/supplier-returns')
	return { success: true as const, id: supplier_return_id }
}

export async function updateSupplierReturnItems(
	supplierReturnId: number,
	items: Array<{
		product_id?: number | null
		variation_id?: number | null
		quantity: number
		unit_cost: number
		reason?: string | null
	}>
) {
	const id = asNumber(supplierReturnId)

	const clearRes = await callProcedureOrNull<any>('CALL sp_sr_clear_items(?);', [id])
	if (!clearRes) throw new Error('Stored procedure sp_sr_clear_items not available')

	for (const item of items || []) {
		await callProcedureRequired<any>('CALL sp_sr_add_item(?, ?, ?, ?, ?, ?);', [
			id,
			item.product_id ?? null,
			item.variation_id ?? null,
			asNumber(item.quantity),
			asNumber(item.unit_cost),
			item.reason ?? null,
		])
	}

	revalidatePath('/supplier-returns')
	revalidatePath(`/supplier-returns/${id}`)
	return { success: true as const }
}

export async function postSupplierReturn(supplierReturnId: number) {
	const session = await auth()
	const userId = (session as any)?.user?.id ? Number((session as any).user.id) : null

	const spRes = await callProcedureOrNull<any>('CALL sp_sr_post(?, ?);', [asNumber(supplierReturnId), userId])
	if (!spRes) throw new Error('Stored procedure sp_sr_post not available')

	revalidatePath('/supplier-returns')
	revalidatePath(`/supplier-returns/${supplierReturnId}`)
	return { success: true as const }
}

export async function postSupplierReturnNoStock(supplierReturnId: number) {
	const session = await auth()
	const userId = (session as any)?.user?.id ? Number((session as any).user.id) : null

	const spRes = await callProcedureOrNull<any>('CALL sp_sr_post_no_stock(?, ?);', [asNumber(supplierReturnId), userId])
	if (!spRes) {
		throw new Error('Stored procedure sp_sr_post_no_stock not available. Run sql/supplier-returns/000_complete_setup.sql')
	}

	revalidatePath('/supplier-returns')
	revalidatePath(`/supplier-returns/${supplierReturnId}`)
	return { success: true as const }
}

export async function voidSupplierReturn(supplierReturnId: number) {
	const session = await auth()
	const userId = (session as any)?.user?.id ? Number((session as any).user.id) : null

	const spRes = await callProcedureOrNull<any>('CALL sp_sr_void(?, ?);', [asNumber(supplierReturnId), userId])
	if (!spRes) throw new Error('Stored procedure sp_sr_void not available')

	revalidatePath('/supplier-returns')
	revalidatePath(`/supplier-returns/${supplierReturnId}`)
	return { success: true as const }
}

export async function deleteSupplierReturn(supplierReturnId: number) {
	const spRes = await callProcedureOrNull<any>('CALL sp_sr_delete(?);', [asNumber(supplierReturnId)])
	if (!spRes) throw new Error('Stored procedure sp_sr_delete not available')

	revalidatePath('/supplier-returns')
	return { success: true as const }
}