import { notFound } from 'next/navigation'

import { prisma } from '@/lib/prisma'
import { getPurchaseOrder } from '@/app/actions/purchase-orders'
import { getBusinessSettings, getReceiptSettings } from '@/app/actions/settings'

import PurchaseOrderPrintClient from './PurchaseOrderPrintClient'

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function formatMoney(n: unknown): string {
  const num = typeof n === 'number' ? n : Number(n)
  if (!Number.isFinite(num)) return '0.00'
  return num.toFixed(2)
}

function formatDate(value: unknown): string {
  if (!value) return ''
  const s = String(value)
  // Common shapes here are already formatted as strings by actions.
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10)
  return s
}

function renderSimplePlaceholders(html: string, vars: Record<string, string>): string {
  let out = html
  for (const [key, value] of Object.entries(vars)) {
    // Replace both {{key}} and {{ key }}
    const re = new RegExp(`\\{\\{\\s*${key.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\s*\\}\\}`, 'g')
    out = out.replace(re, value)
  }
  return out
}

function toSafePdfName(value: unknown): string {
  const raw = String(value ?? '').trim() || 'purchase-order'
  // Windows/macOS common forbidden filename characters.
  const stripped = raw.replace(/[\\/:*?"<>|]+/g, '-')
  const collapsed = stripped.replace(/\s+/g, ' ').trim()
  return collapsed.length ? collapsed : 'purchase-order'
}

function buildItemsRows(items: any[]): string {
  return items
    .map((item, idx) => {
      const name = escapeHtml(String(item.product_name ?? ''))
      const sku = escapeHtml(String(item.variation_sku ?? item.product_sku ?? ''))
      const variantBits = [item.variation_size, item.variation_color, item.variation_material]
        .filter(Boolean)
        .map((v: any) => String(v).trim())
        .filter(Boolean)
      const variant = escapeHtml(variantBits.join(' / '))

      const desc = [name, variant].filter(Boolean).join(variant ? ' — ' : '')
      const qty = Number(item.quantity ?? 0)
      const unit = formatMoney(item.unit_cost)
      const total = formatMoney(item.total_cost)

      return `
<tr>
  <td>${idx + 1}</td>
  <td>${escapeHtml(desc)}${sku ? `<div style="color:#666; font-size:12px; margin-top:4px;">SKU: ${sku}</div>` : ''}</td>
  <td class="text-center">${Number.isFinite(qty) && qty > 0 ? qty : 0}</td>
  <td class="text-right">${unit}</td>
  <td class="text-right">${total}</td>
</tr>`.trim()
    })
    .join('')
}

const fallbackTemplate = (vars: Record<string, string>) => {
  const itemsHtml = vars.items
  return `
<div style="font-family:'Segoe UI',system-ui,-apple-system,sans-serif;max-width:800px;margin:0 auto;color:#1f2937;line-height:1.5;">
  <div style="background:linear-gradient(135deg,#b45309,#d97706);height:6px;"></div>
  <div style="padding:32px 32px 24px;display:flex;justify-content:space-between;align-items:flex-start;">
    <div>
      <div style="font-size:18px;font-weight:700;color:#111827;">${vars.company_name}</div>
      <div style="font-size:12px;color:#6b7280;margin-top:4px;line-height:1.6;">${vars.company_address}<br/>${vars.company_phone}<br/>${vars.company_email}</div>
    </div>
    <div style="text-align:right;">
      <div style="font-size:32px;font-weight:800;color:#b45309;letter-spacing:-0.5px;">PURCHASE ORDER</div>
      <div style="margin-top:8px;font-size:13px;color:#6b7280;">
        <div><span style="font-weight:600;color:#374151;">PO No:</span> ${vars.po_number}</div>
        <div><span style="font-weight:600;color:#374151;">Date:</span> ${vars.order_date}</div>
      </div>
    </div>
  </div>
  <div style="margin:0 32px;border-bottom:1px solid #e5e7eb;"></div>
  <div style="padding:20px 32px;display:flex;gap:16px;">
    <div style="flex:1;background:#fffbeb;border-left:4px solid #d97706;padding:16px 20px;border-radius:0 8px 8px 0;">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#b45309;font-weight:700;margin-bottom:6px;">Supplier</div>
      <div style="font-weight:600;font-size:15px;color:#111827;">${vars.supplier_name}</div>
      <div style="font-size:12px;color:#6b7280;margin-top:4px;">${vars.supplier_address}</div>
      <div style="font-size:12px;color:#6b7280;margin-top:2px;">${vars.supplier_phone}</div>
    </div>
    <div style="width:200px;background:#fef3c7;border:1px solid #fde68a;border-radius:8px;padding:16px;">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#b45309;font-weight:700;margin-bottom:8px;">PO Details</div>
      <div style="font-size:12px;margin-bottom:4px;"><span style="color:#6b7280;">Expected:</span> <b>${vars.expected_date}</b></div>
      <div style="font-size:12px;"><span style="color:#6b7280;">Status:</span> <b>${vars.status}</b></div>
    </div>
  </div>
  <div style="padding:0 32px;">
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      <thead>
        <tr>
          <th style="text-align:left;padding:12px 16px;background:#b45309;color:#fff;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">#</th>
          <th style="text-align:left;padding:12px 16px;background:#b45309;color:#fff;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Item</th>
          <th style="text-align:center;padding:12px 16px;background:#b45309;color:#fff;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Qty</th>
          <th style="text-align:right;padding:12px 16px;background:#b45309;color:#fff;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Unit</th>
          <th style="text-align:right;padding:12px 16px;background:#b45309;color:#fff;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${itemsHtml}
      </tbody>
    </table>
  </div>
  <div style="padding:20px 32px;">
    <div style="display:flex;justify-content:flex-end;">
      <div style="width:300px;">
        <div style="display:flex;justify-content:space-between;padding:8px 0;font-size:13px;color:#6b7280;"><span>Subtotal</span><span style="color:#374151;">${vars.subtotal}</span></div>
        <div style="display:flex;justify-content:space-between;padding:8px 0;font-size:13px;color:#6b7280;"><span>Tax</span><span style="color:#374151;">${vars.tax_amount}</span></div>
        <div style="display:flex;justify-content:space-between;padding:12px 16px;margin-top:4px;background:#b45309;color:#fff;font-size:15px;font-weight:700;border-radius:6px;"><span>Total</span><span>${vars.total_amount}</span></div>
      </div>
    </div>
  </div>
  <div style="margin:0 32px;padding:16px 0;border-top:1px solid #e5e7eb;">
    <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#b45309;font-weight:700;margin-bottom:4px;">Terms</div>
    <div style="font-size:12px;color:#6b7280;white-space:pre-wrap;">${vars.terms}</div>
    <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#b45309;font-weight:700;margin-top:12px;margin-bottom:4px;">Notes</div>
    <div style="font-size:12px;color:#6b7280;white-space:pre-wrap;">${vars.notes}</div>
  </div>
</div>
`.trim()
}

export default async function PurchaseOrderPrintPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id: idParam } = await params
  const id = Number.parseInt(idParam, 10)
  if (!Number.isFinite(id) || id < 1) notFound()

  const po = await getPurchaseOrder(id)
  if (!po?.header) notFound()

  const business = await getBusinessSettings()
  const receipt = await getReceiptSettings()

  const companyName = business.business_name || receipt.store.name || ''
  const companyAddress = business.address || [receipt.store.address_line_1, receipt.store.address_line_2].filter(Boolean).join(', ') || ''
  const companyPhone = business.contact_number || receipt.store.phone || ''
  const companyEmail = business.email_address || ''

  const templateRows = await prisma.$queryRawUnsafe<
    Array<{ exported_html: string | null }>
  >(
    `SELECT exported_html
     FROM tbl_document_templates
     WHERE template_type = 'purchase_order'
       AND is_active = 1
     ORDER BY is_default DESC, id DESC
     LIMIT 1`
  )

  const firstRow: any = templateRows?.[0]
  const templateHtml = Array.isArray(firstRow)
    ? String(firstRow[0] ?? '')
    : firstRow?.exported_html?.toString() || ''

  const itemsRows = buildItemsRows(po.items || [])

  const vars: Record<string, string> = {
    company_name: escapeHtml(companyName),
    company_address: escapeHtml(companyAddress),
    company_phone: escapeHtml(companyPhone),
    company_email: escapeHtml(companyEmail),

    supplier_name: escapeHtml(String(po.header.supplier_name ?? '')),
    supplier_address: escapeHtml(String(po.header.supplier_address ?? '')),
    supplier_phone: escapeHtml(String(po.header.supplier_phone ?? '')),

    po_number: escapeHtml(String(po.header.po_number ?? '')),
    order_date: escapeHtml(formatDate(po.header.order_date)),
    expected_date: escapeHtml(formatDate(po.header.expected_date)),
    status: escapeHtml(String(po.header.status ?? '')),

    subtotal: escapeHtml(formatMoney(po.header.subtotal)),
    tax_amount: escapeHtml(formatMoney(po.header.tax_amount)),
    total_amount: escapeHtml(formatMoney(po.header.total_amount)),

    terms: escapeHtml(String(po.header.terms ?? '')),
    notes: escapeHtml(String(po.header.notes ?? '')),

    // This is intended to be HTML rows inserted into <tbody>{{items}}</tbody>
    items: itemsRows,
  }

  const renderedBody = templateHtml
    ? renderSimplePlaceholders(templateHtml, vars)
    : fallbackTemplate(vars)

  const htmlDoc = `
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${escapeHtml(toSafePdfName(po.header.po_number ?? `PO-${id}`))}</title>
    <style>
      /*
        Browsers often omit background colors/gradients when printing.
        These rules request exact color rendering for print (and for "Save as PDF").
      */
      html,
      body {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
        color-adjust: exact;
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

  const safeName = toSafePdfName(po.header.po_number ?? `PO-${id}`)
  const pdfFileName = `${safeName}.pdf`

  return <PurchaseOrderPrintClient srcDoc={htmlDoc} pdfFileName={pdfFileName} />
}
