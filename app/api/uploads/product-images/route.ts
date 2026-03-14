import { NextResponse } from 'next/server'
import crypto from 'node:crypto'
import { auth } from '@/auth'
import { uploadFile, type StorageFolder } from '@/lib/storage'

export const runtime = 'nodejs'

type UploadKind = 'product' | 'variation'

const MAX_BYTES = 10 * 1024 * 1024 // 10MB
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])

function extFromMime(mime: string): string {
  switch (mime) {
    case 'image/jpeg':
      return '.jpg'
    case 'image/png':
      return '.png'
    case 'image/webp':
      return '.webp'
    case 'image/gif':
      return '.gif'
    default:
      return ''
  }
}

function folderForKind(kind: UploadKind): StorageFolder {
  return kind === 'variation' ? 'uploads/product-variations' : 'uploads/products'
}

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const formData = await req.formData()
    const file = formData.get('file')
    const kindRaw = String(formData.get('kind') ?? 'product') as UploadKind
    const kind: UploadKind = kindRaw === 'variation' ? 'variation' : 'product'

    if (!(file instanceof File)) {
      return NextResponse.json({ success: false, error: 'Missing file' }, { status: 400 })
    }

    if (file.size <= 0) {
      return NextResponse.json({ success: false, error: 'Empty file' }, { status: 400 })
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { success: false, error: `File too large (max ${MAX_BYTES} bytes)` },
        { status: 413 }
      )
    }

    if (!ALLOWED_MIME.has(file.type)) {
      return NextResponse.json(
        { success: false, error: `Unsupported file type: ${file.type || 'unknown'}` },
        { status: 415 }
      )
    }

    // MIME is already validated, so extension is fully deterministic.
    const ext = extFromMime(file.type)
    if (!ext) {
      return NextResponse.json({ success: false, error: 'Unsupported file type' }, { status: 415 })
    }

    const filename = `${crypto.randomUUID()}${ext}`
    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    const url = await uploadFile(buffer, filename, folderForKind(kind), file.type)

    return NextResponse.json({ success: true, url })
  } catch (error) {
    console.error('[upload product image] failed:', error)
    return NextResponse.json({ success: false, error: 'Upload failed' }, { status: 500 })
  }
}
