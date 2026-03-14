import { notFound } from 'next/navigation'

import { prisma } from '@/lib/prisma'
import { getBusinessSettings, getReceiptSettings } from '@/app/actions/settings'
import { getQuotation } from '@/app/actions/quotations'

import QuotationPrintClient from './QuotationPrintClient'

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
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10)
  return s
}

function renderSimplePlaceholders(html: string, vars: Record<string, string>): string {
  let out = html
  for (const [key, value] of Object.entries(vars)) {
    const re = new RegExp(`\\{\\{\\s*${key.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\s*\\}\\}`, 'g')
    out = out.replace(re, value)
  }
  return out
}

function toSafePdfName(value: unknown): string {
  const raw = String(value ?? '').trim() || 'quotation'
  const stripped = raw.replace(/[\\/:*?"<>|]+/g, '-')
  const collapsed = stripped.replace(/\s+/g, ' ').trim()
  return collapsed.length ? collapsed : 'quotation'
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

      const descParts = [name, variant].filter(Boolean)
      const desc = descParts.join(variant ? ' — ' : '')
      const extra = item.description ? ` <div style="color:#666; font-size:12px; margin-top:4px;">${escapeHtml(String(item.description))}</div>` : ''

      const discount = Number(item.discount_amount ?? 0)
      const tax = Number(item.tax_amount ?? 0)
      const itemAdjustments =
        (Number.isFinite(discount) && discount > 0) || (Number.isFinite(tax) && tax > 0)
          ? `<div style="color:#666; font-size:12px; margin-top:4px;">${
              Number.isFinite(discount) && discount > 0 ? `Discount: ${escapeHtml(formatMoney(discount))}` : ''
            }${
              (Number.isFinite(discount) && discount > 0) && (Number.isFinite(tax) && tax > 0) ? ' &nbsp;|&nbsp; ' : ''
            }${Number.isFinite(tax) && tax > 0 ? `Tax: ${escapeHtml(formatMoney(tax))}` : ''}</div>`
          : ''

      const qty = Number(item.quantity ?? 0)
      const unit = formatMoney(item.unit_price)
      const gross = Number(item.line_total ?? 0)
      const net = (Number.isFinite(gross) ? gross : 0) - (Number.isFinite(discount) ? discount : 0) + (Number.isFinite(tax) ? tax : 0)
      const total = formatMoney(net)

      return `
<tr>
  <td>${idx + 1}</td>
  <td>${escapeHtml(desc)}${sku ? `<div style="color:#666; font-size:12px; margin-top:4px;">SKU: ${sku}</div>` : ''}${extra}${itemAdjustments}</td>
  <td class="text-center">${Number.isFinite(qty) && qty > 0 ? qty : 0}</td>
  <td class="text-right">${unit}</td>
  <td class="text-right">${total}</td>
</tr>`.trim()
    })
    .join('')
}

const fallbackTemplate = (vars: Record<string, string>) => {
  return `
<div style="font-family:'Segoe UI',system-ui,-apple-system,sans-serif;max-width:800px;margin:0 auto;color:#1f2937;line-height:1.5;">
  <div style="background:linear-gradient(135deg,#059669,#10b981);height:6px;"></div>
  <div style="padding:32px 32px 24px;display:flex;justify-content:space-between;align-items:flex-start;">
    <div>
      <div style="font-size:18px;font-weight:700;color:#111827;">${vars.company_name}</div>
      <div style="font-size:12px;color:#6b7280;margin-top:4px;line-height:1.6;">${vars.company_address}<br/>${vars.company_phone}<br/>${vars.company_email}</div>
    </div>
    <div style="text-align:right;">
      <div style="font-size:32px;font-weight:800;color:#059669;letter-spacing:-0.5px;">QUOTATION</div>
      <div style="margin-top:8px;font-size:13px;color:#6b7280;">
        <div><span style="font-weight:600;color:#374151;">No:</span> ${vars.quotation_number}</div>
        <div><span style="font-weight:600;color:#374151;">Date:</span> ${vars.quotation_date}</div>
      </div>
    </div>
  </div>
  <div style="margin:0 32px;border-bottom:1px solid #e5e7eb;"></div>
  <div style="padding:20px 32px;display:flex;gap:16px;">
    <div style="flex:1;background:#ecfdf5;border-left:4px solid #059669;padding:16px 20px;border-radius:0 8px 8px 0;">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#059669;font-weight:700;margin-bottom:6px;">Customer</div>
      <div style="font-weight:600;font-size:15px;color:#111827;">${vars.customer_name}</div>
      <div style="font-size:12px;color:#6b7280;margin-top:4px;white-space:pre-wrap;">${vars.customer_address}</div>
      <div style="font-size:12px;color:#6b7280;margin-top:2px;">${vars.customer_phone}</div>
    </div>
    <div style="width:200px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px;">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#059669;font-weight:700;margin-bottom:8px;">Details</div>
      <div style="font-size:12px;margin-bottom:4px;"><span style="color:#6b7280;">Valid until:</span> <b>${vars.valid_until}</b></div>
      <div style="font-size:12px;"><span style="color:#6b7280;">Status:</span> <b>${vars.status}</b></div>
    </div>
  </div>
  <div style="padding:0 32px;">
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      <thead>
        <tr>
          <th style="text-align:left;padding:12px 16px;background:#059669;color:#fff;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">#</th>
          <th style="text-align:left;padding:12px 16px;background:#059669;color:#fff;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Item</th>
          <th style="text-align:center;padding:12px 16px;background:#059669;color:#fff;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Qty</th>
          <th style="text-align:right;padding:12px 16px;background:#059669;color:#fff;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Unit</th>
          <th style="text-align:right;padding:12px 16px;background:#059669;color:#fff;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${vars.items}
      </tbody>
    </table>
  </div>
  <div style="padding:20px 32px;">
    <div style="display:flex;justify-content:flex-end;">
      <div style="width:300px;">
        <div style="display:flex;justify-content:space-between;padding:8px 0;font-size:13px;color:#6b7280;"><span>Subtotal</span><span style="color:#374151;">${vars.subtotal}</span></div>
        <div style="display:flex;justify-content:space-between;padding:8px 0;font-size:13px;color:#6b7280;"><span>Discount</span><span style="color:#374151;">${vars.discount_amount}</span></div>
        <div style="display:flex;justify-content:space-between;padding:8px 0;font-size:13px;color:#6b7280;"><span>Tax</span><span style="color:#374151;">${vars.tax_amount}</span></div>
        <div style="display:flex;justify-content:space-between;padding:12px 16px;margin-top:4px;background:#059669;color:#fff;font-size:15px;font-weight:700;border-radius:6px;"><span>Total</span><span>${vars.total_amount}</span></div>
      </div>
    </div>
  </div>
  <div style="margin:0 32px;padding:16px 0;border-top:1px solid #e5e7eb;">
    <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#059669;font-weight:700;margin-bottom:4px;">Terms</div>
    <div style="font-size:12px;color:#6b7280;white-space:pre-wrap;">${vars.terms}</div>
    <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#059669;font-weight:700;margin-top:12px;margin-bottom:4px;">Notes</div>
    <div style="font-size:12px;color:#6b7280;white-space:pre-wrap;">${vars.notes}</div>
  </div>
  <div style="margin:0 32px;padding:12px 0;text-align:center;border-top:1px solid #e5e7eb;font-size:12px;color:#9ca3af;">Thank you for your business</div>
</div>
`.trim()
}

export default async function QuotationPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: idParam } = await params
  const id = Number.parseInt(idParam, 10)
  if (!Number.isFinite(id) || id < 1) notFound()

  const res = await getQuotation(id)
  if (!res?.header) notFound()

  const business = await getBusinessSettings()
  const receipt = await getReceiptSettings()

  const companyName = business.business_name || receipt.store.name || ''
  const companyAddress = business.address || [receipt.store.address_line_1, receipt.store.address_line_2].filter(Boolean).join(', ') || ''
  const companyPhone = business.contact_number || receipt.store.phone || ''
  const companyEmail = business.email_address || ''

  const templateRows = await prisma.$queryRawUnsafe<Array<{ exported_html: string | null }>>(
    `SELECT exported_html
     FROM tbl_document_templates
     WHERE template_type = 'quotation'
       AND is_active = 1
     ORDER BY is_default DESC, id DESC
     LIMIT 1`
  )
  const firstRow: any = templateRows?.[0]
  const templateHtml = Array.isArray(firstRow) ? String(firstRow[0] ?? '') : firstRow?.exported_html?.toString() || ''

  const vars: Record<string, string> = {
    company_name: escapeHtml(companyName),
    company_address: escapeHtml(companyAddress),
    company_phone: escapeHtml(companyPhone),
    company_email: escapeHtml(companyEmail),

    quotation_number: escapeHtml(String(res.header.quotation_number ?? '')),
    quotation_date: escapeHtml(formatDate(res.header.quotation_date)),
    valid_until: escapeHtml(formatDate(res.header.valid_until)),
    status: escapeHtml(String(res.header.status ?? '')),

    customer_name: escapeHtml(String(res.header.customer_name ?? '')),
    customer_phone: escapeHtml(String(res.header.customer_phone ?? '')),
    customer_address: escapeHtml(String(res.header.customer_address ?? '')),

    subtotal: escapeHtml(formatMoney(res.header.subtotal)),
    discount_amount: escapeHtml(formatMoney(res.header.discount_amount)),
    tax_amount: escapeHtml(formatMoney(res.header.tax_amount)),
    total_amount: escapeHtml(formatMoney(res.header.total_amount)),

    terms: escapeHtml(String(res.header.terms ?? '')),
    notes: escapeHtml(String(res.header.notes ?? '')),

    items: buildItemsRows(res.items || []),
  }

  const renderedBody = templateHtml ? renderSimplePlaceholders(templateHtml, vars) : fallbackTemplate(vars)
  const title = escapeHtml(toSafePdfName(res.header.quotation_number ?? `QUO-${id}`))
  const htmlDoc = `
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${title}</title>
    <style>
      @media print { .print\\:hidden { display: none !important; } }
      .text-right { text-align: right; }
      .text-center { text-align: center; }
      td { padding: 10px; border-bottom: 1px solid #eee; vertical-align: top; }
    </style>
  </head>
  <body>
    ${renderedBody}
  </body>
</html>
`.trim()

  const safeName = toSafePdfName(res.header.quotation_number ?? `QUO-${id}`)
  return <QuotationPrintClient srcDoc={htmlDoc} pdfFileName={`${safeName}.pdf`} />
}
