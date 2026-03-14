import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const startedAt = Date.now()

  try {
    // We keep it minimal and avoid returning sensitive connection details.
    await (prisma as any).$queryRaw`SELECT 1`

    return NextResponse.json({
      ok: true,
      db: 'mysql',
      latencyMs: Date.now() - startedAt,
      timestamp: new Date().toISOString(),
    })
  } catch (error: any) {
    return NextResponse.json(
      {
        ok: false,
        db: 'mysql',
        latencyMs: Date.now() - startedAt,
        timestamp: new Date().toISOString(),
        error: 'DB_CONNECTION_FAILED',
        code: typeof error?.code === 'string' ? error.code : undefined,
        message: typeof error?.message === 'string' ? error.message : 'Unknown error',
      },
      { status: 500 }
    )
  }
}
