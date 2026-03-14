import { NextResponse } from 'next/server'
import { getReceiptSettings } from '@/app/actions/settings'

export async function GET() {
  try {
    const settings = await getReceiptSettings()
    return NextResponse.json(settings)
  } catch {
    return NextResponse.json({ error: 'Failed to load receipt settings' }, { status: 500 })
  }
}
