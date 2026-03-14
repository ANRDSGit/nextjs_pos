import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const GRN_PROCS = [
  // GRN core
  'sp_grn_create',
  'sp_grn_set_status',
  'sp_grn_add_item',
  'sp_grn_add_new_item',
  'sp_grn_get',
  'sp_grn_list',
  'sp_supplier_variations_list_by_supplier',

  // GRN drafts
  'sp_grn_draft_upsert',
  'sp_grn_draft_clear_items',
  'sp_grn_draft_add_item_existing',
  'sp_grn_draft_add_item_new',
  'sp_grn_draft_get',
  'sp_grn_draft_list',
  'sp_grn_draft_delete',
  'sp_grn_create_from_draft',
] as const

function extractScalar(res: unknown): string | null {
  if (!Array.isArray(res) || res.length === 0) return null
  const first = res[0]
  if (Array.isArray(first)) return first.length ? String(first[0] ?? '') : null
  const obj = first as any
  if (obj && typeof obj === 'object') {
    const v = obj.db ?? obj.DATABASE() ?? obj.database
    return v == null ? null : String(v)
  }
  return String(first)
}

function extractFirstObjectRow(res: unknown): Record<string, unknown> | null {
  if (!Array.isArray(res) || res.length === 0) return null
  const first = res[0]
  if (first && typeof first === 'object' && !Array.isArray(first)) return first as Record<string, unknown>
  return null
}

export async function GET() {
  // Keep this dev-only: it reveals routine names and current DB.
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ ok: false, error: 'NOT_AVAILABLE' }, { status: 404 })
  }

  try {
    const dbRes = (await prisma.$queryRawUnsafe('SELECT DATABASE() AS db;')) as unknown
    const db = extractScalar(dbRes) || null

    const whoRes = (await prisma.$queryRawUnsafe('SELECT CURRENT_USER() AS current_user, USER() AS user;')) as unknown
    const whoRow = extractFirstObjectRow(whoRes)
    const current_user = whoRow?.current_user != null ? String(whoRow.current_user) : null
    const user = whoRow?.user != null ? String(whoRow.user) : null

    const placeholders = GRN_PROCS.map(() => '?').join(',')
    const routineRows = (await prisma.$queryRawUnsafe(
      `SELECT ROUTINE_NAME AS name\n` +
        `FROM information_schema.ROUTINES\n` +
        `WHERE ROUTINE_SCHEMA = DATABASE()\n` +
        `  AND ROUTINE_TYPE = 'PROCEDURE'\n` +
        `  AND ROUTINE_NAME IN (${placeholders});`,
      ...(GRN_PROCS as unknown as any[])
    )) as unknown

    const present = new Set<string>()
    if (Array.isArray(routineRows)) {
      for (const row of routineRows) {
        if (Array.isArray(row)) {
          if (row[0] != null) present.add(String(row[0]))
        } else if (row && typeof row === 'object') {
          const name = (row as any).name
          if (name != null) present.add(String(name))
        }
      }
    }

    const procedures: Record<string, boolean> = {}
    for (const name of GRN_PROCS) procedures[name] = present.has(name)

    return NextResponse.json({ ok: true, db, current_user, user, procedures, timestamp: new Date().toISOString() })
  } catch (error: any) {
    return NextResponse.json(
      {
        ok: false,
        error: 'ROUTINES_CHECK_FAILED',
        code: typeof error?.code === 'string' ? error.code : undefined,
        message: typeof error?.message === 'string' ? error.message : 'Unknown error',
      },
      { status: 500 }
    )
  }
}
