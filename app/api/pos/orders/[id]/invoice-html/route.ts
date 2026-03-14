import { NextResponse } from 'next/server'

import { auth } from '@/auth'
import { prisma } from '@/lib/prisma'
import { getBusinessSettings, getReceiptSettings } from '@/app/actions/settings'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function toSafePdfName(value: unknown): string {
  const raw = String(value ?? '').trim() || 'invoice'
  const stripped = raw.replace(/[\\/:*?"<>|]+/g, '-')
  const collapsed = stripped.replace(/\s+/g, ' ').trim()
  return collapsed.length ? collapsed : 'invoice'
}

function formatMoney(n: unknown): string {
  const num = typeof n === 'number' ? n : Number(n)
  if (!Number.isFinite(num)) return '0.00'
  return num.toFixed(2)
}

function formatDateTime(value: unknown): string {
  if (!value) return ''
  // `tbl_order_histories.created_at` is often a Date; stringify defensively.
  try {
    const d = value instanceof Date ? value : new Date(String(value))
    if (!Number.isFinite(d.getTime())) return String(value)
    return d.toLocaleString()
  } catch {
    return String(value)
  }
}

function resolvePath(obj: any, path: string): unknown {
  const cleaned = path.trim()
  if (!cleaned) return ''
  if (cleaned === 'this') return obj?.this ?? obj

  const parts = cleaned.split('.').map(p => p.trim()).filter(Boolean)
  let cur: any = obj
  for (const p of parts) {
    if (cur == null) return ''
    cur = cur[p]
  }
  return cur ?? ''
}

function renderMoustaches(html: string, ctx: any): string {
  return html.replace(/\{\{\s*([^#\/][^}]*?)\s*\}\}/g, (_m, key: string) => {
    const cleanedKey = String(key).trim()
    const val = resolvePath(ctx, cleanedKey)

    // Back-compat: many saved templates use `{{items}}` expecting pre-rendered <tr> rows.
    // Keep `items` as an array for `{{#each items}}` blocks and fall back to `items_rows` here.
    if (cleanedKey === 'items' && Array.isArray(val) && typeof ctx?.items_rows === 'string') {
      return ctx.items_rows
    }

    return val == null ? '' : String(val)
  })
}

function renderEachBlocks(html: string, ctx: any): string {
  return html.replace(/\{\{#each\s+([^}]+?)\s*\}\}([\s\S]*?)\{\{\/each\}\}/g, (_m, path: string, inner: string) => {
    const arr = resolvePath(ctx, String(path))
    if (!Array.isArray(arr) || arr.length === 0) return ''
    return arr
      .map((item: any) => {
        const itemCtx = {
          ...ctx,
          ...(item && typeof item === 'object' ? item : {}),
          this: item,
        }
        // nested each support (one level is enough here)
        const withNested = renderEachBlocks(inner, itemCtx)
        return renderMoustaches(withNested, itemCtx)
      })
      .join('')
  })
}

function renderTemplate(html: string, ctx: any): string {
  const withEach = renderEachBlocks(html, ctx)
  return renderMoustaches(withEach, ctx)
}

const fallbackTemplate = (vars: {
  company_name: string
  company_address: string
  company_phone: string
  invoice_number: string
  invoice_date: string
  customer_name: string
  customer_phone: string
  customer_address: string
  items_rows: string
  subtotal: string
  discount_amount: string
  tax_amount: string
  total_amount: string
}) => {
  return `
<div style="font-family:Arial,sans-serif;max-width:900px;margin:0 auto;padding:24px;color:#111;">
  <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #333;padding-bottom:12px;margin-bottom:16px;">
    <div>
      <div style="font-size:26px;font-weight:800;">INVOICE</div>
      <div style="font-size:12px;color:#555;margin-top:6px;">Invoice #: <b>${vars.invoice_number}</b><br/>Date: <b>${vars.invoice_date}</b></div>
    </div>
    <div style="text-align:right;">
      <div style="font-size:16px;font-weight:700;">${vars.company_name}</div>
      <div style="font-size:12px;color:#555;margin-top:4px;white-space:pre-wrap;">${vars.company_address}</div>
      <div style="font-size:12px;color:#555;">${vars.company_phone}</div>
    </div>
  </div>

  <div style="margin-bottom:16px;">
    <div style="font-size:12px;color:#777;text-transform:uppercase;letter-spacing:1px;font-weight:700;">Bill To</div>
    <div style="font-size:14px;font-weight:700;margin-top:6px;">${vars.customer_name}</div>
    <div style="font-size:12px;color:#555;">${vars.customer_phone}</div>
    <div style="font-size:12px;color:#555;white-space:pre-wrap;">${vars.customer_address}</div>
  </div>

  <table style="width:100%;border-collapse:collapse;font-size:13px;">
    <thead>
      <tr>
        <th style="text-align:left;border:1px solid #ddd;padding:8px;background:#f4f4f4;">Item</th>
        <th style="text-align:right;border:1px solid #ddd;padding:8px;background:#f4f4f4;">Qty</th>
        <th style="text-align:right;border:1px solid #ddd;padding:8px;background:#f4f4f4;">Price</th>
        <th style="text-align:right;border:1px solid #ddd;padding:8px;background:#f4f4f4;">Total</th>
      </tr>
    </thead>
    <tbody>
      ${vars.items_rows}
    </tbody>
  </table>

  <div style="display:flex;justify-content:flex-end;margin-top:16px;">
    <div style="width:320px;">
      <div style="display:flex;justify-content:space-between;padding:6px 0;color:#555;"><span>Subtotal</span><span>${vars.subtotal}</span></div>
      <div style="display:flex;justify-content:space-between;padding:6px 0;color:#555;"><span>Discount</span><span>${vars.discount_amount}</span></div>
      <div style="display:flex;justify-content:space-between;padding:6px 0;color:#555;"><span>Tax</span><span>${vars.tax_amount}</span></div>
      <div style="display:flex;justify-content:space-between;padding:10px 0;border-top:2px solid #333;font-weight:800;"><span>Total</span><span>${vars.total_amount}</span></div>
    </div>
  </div>
</div>
`.trim()
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ ok: false, error: 'UNAUTHORIZED' }, { status: 401 })
  }

  const { id: idParam } = await params
  const id = Number.parseInt(String(idParam), 10)
  if (!Number.isFinite(id) || id < 1) {
    return NextResponse.json({ ok: false, error: 'INVALID_ID' }, { status: 400 })
  }

  const orderRows = await prisma.$queryRawUnsafe<any[]>(
    `SELECT * FROM tbl_order_histories WHERE id = ? LIMIT 1`,
    id
  )
  const order = orderRows?.[0]
  if (!order) {
    return NextResponse.json({ ok: false, error: 'NOT_FOUND' }, { status: 404 })
  }

  let customer: any = null
  const customerId = order?.customer_id != null ? Number(order.customer_id) : null
  if (customerId && Number.isFinite(customerId) && customerId > 0) {
    const rows = await prisma.$queryRawUnsafe<any[]>(
      `SELECT id, name, phone, address, address_line_1, address_line_2 FROM tbl_customers WHERE id = ? LIMIT 1`,
      customerId
    )
    customer = rows?.[0] ?? null
  }

  const [business, receipt] = await Promise.all([getBusinessSettings(), getReceiptSettings()])

  const companyName = business.business_name || receipt.store.name || ''
  const companyAddress =
    business.address ||
    [receipt.store.address_line_1, receipt.store.address_line_2].filter(Boolean).join(', ') ||
    ''
  const companyPhone = business.contact_number || receipt.store.phone || ''
  const companyEmail = business.email_address || ''

  const templateRows = await prisma.$queryRawUnsafe<Array<{ exported_html: string | null }>>(
    `SELECT exported_html
     FROM tbl_document_templates
     WHERE template_type = 'invoice'
       AND is_active = 1
     ORDER BY is_default DESC, id DESC
     LIMIT 1`
  )

  const firstRow: any = templateRows?.[0]
  const templateHtml = Array.isArray(firstRow)
    ? String(firstRow[0] ?? '')
    : firstRow?.exported_html?.toString() || ''

  let items: any[] = []
  try {
    items = typeof order?.products_data === 'string' ? JSON.parse(order.products_data) : (order?.products_data ?? [])
    if (!Array.isArray(items)) items = []
  } catch {
    items = []
  }

  const itemsForEach = items.map((it: any, idx: number) => {
    const qty = Number(it?.quantity ?? it?.qty ?? 0)
    const price = Number(it?.price ?? it?.unit_price ?? 0)
    const total = qty * price
    return {
      index: String(idx + 1),
      name: escapeHtml(it?.name ?? it?.product_name ?? ''),
      qty: escapeHtml(Number.isFinite(qty) ? qty : 0),
      price: escapeHtml(formatMoney(price)),
      total: escapeHtml(formatMoney(total)),
    }
  })

  const itemsRows = itemsForEach
    .map(it => {
      return `
<tr>
  <td style="padding:10px;border-bottom:1px solid #eee;">${it.name}</td>
  <td style="padding:10px;border-bottom:1px solid #eee;text-align:right;">${it.qty}</td>
  <td style="padding:10px;border-bottom:1px solid #eee;text-align:right;">${it.price}</td>
  <td style="padding:10px;border-bottom:1px solid #eee;text-align:right;">${it.total}</td>
</tr>`.trim()
    })
    .join('')

  const customerName = customer?.name ? String(customer.name) : 'Walk-in Customer'
  const customerPhone = customer?.phone ? String(customer.phone) : ''
  const customerAddress =
    customer?.address ||
    [customer?.address_line_1, customer?.address_line_2].filter(Boolean).join(', ') ||
    ''

  const ctx = {
    // Nested keys (new invoice demo templates)
    business: {
      name: escapeHtml(companyName),
      address: escapeHtml(companyAddress),
      phone: escapeHtml(companyPhone),
      email: escapeHtml(companyEmail),
    },
    invoice: {
      number: escapeHtml(String(order.order_number ?? order.id ?? '')),
      date: escapeHtml(formatDateTime(order.created_at ?? order.completed_at ?? '')),
    },
    customer: {
      name: escapeHtml(customerName),
      phone: escapeHtml(customerPhone),
      address: escapeHtml(customerAddress),
    },
    totals: {
      subtotal: escapeHtml(formatMoney(order.subtotal)),
      discount: escapeHtml(formatMoney(order.discount_amount)),
      tax: escapeHtml(formatMoney(order.tax_amount)),
      grandTotal: escapeHtml(formatMoney(order.total_amount)),
    },
    items: itemsForEach,

    // Flat keys (used by other print pages + many saved templates)
    company_name: escapeHtml(companyName),
    company_address: escapeHtml(companyAddress),
    company_phone: escapeHtml(companyPhone),
    company_email: escapeHtml(companyEmail),

    invoice_number: escapeHtml(String(order.order_number ?? order.id ?? '')),
    invoice_date: escapeHtml(formatDateTime(order.created_at ?? order.completed_at ?? '')),

    customer_name: escapeHtml(customerName),
    customer_phone: escapeHtml(customerPhone),
    customer_address: escapeHtml(customerAddress),

    subtotal: escapeHtml(formatMoney(order.subtotal)),
    discount_amount: escapeHtml(formatMoney(order.discount_amount)),
    tax_amount: escapeHtml(formatMoney(order.tax_amount)),
    total_amount: escapeHtml(formatMoney(order.total_amount)),

    // common pattern: <tbody>{{items}}</tbody>
    items_rows: itemsRows,
  }

  const renderedBody = templateHtml
    ? renderTemplate(templateHtml, ctx)
    : fallbackTemplate({
        company_name: ctx.company_name,
        company_address: ctx.company_address,
        company_phone: ctx.company_phone,
        invoice_number: ctx.invoice_number,
        invoice_date: ctx.invoice_date,
        customer_name: ctx.customer_name,
        customer_phone: ctx.customer_phone,
        customer_address: ctx.customer_address,
        items_rows: itemsRows,
        subtotal: ctx.subtotal,
        discount_amount: ctx.discount_amount,
        tax_amount: ctx.tax_amount,
        total_amount: ctx.total_amount,
      })

  const title = escapeHtml(toSafePdfName(order.order_number ?? `invoice-${id}`))
  const htmlDoc = `
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${title}</title>
    <style>
      html,
      body {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
        color-adjust: exact;
        background: #fff;
      }
      * {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
        color-adjust: exact;
      }
      @media print {
        .print\\:hidden { display: none !important; }
      }
    </style>
  </head>
  <body>
    ${renderedBody}
  </body>
</html>
`.trim()

  const pdfFileName = `${toSafePdfName(order.order_number ?? `invoice-${id}`)}.pdf`
  return NextResponse.json({ ok: true, htmlDoc, pdfFileName })
}
