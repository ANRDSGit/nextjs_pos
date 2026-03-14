import { notFound } from 'next/navigation'

import { prisma } from '@/lib/prisma'
import { getSupplierReturn } from '@/app/actions/supplier-returns'
import { getBusinessSettings, getReceiptSettings } from '@/app/actions/settings'

import SupplierReturnPrintClient from './SupplierReturnPrintClient'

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
  const raw = String(value ?? '').trim() || 'supplier-return'
  const stripped = raw.replace(/[\\/:*?"<>|]+/g, '-')
  const collapsed = stripped.replace(/\s+/g, ' ').trim()
  return collapsed.length ? collapsed : 'supplier-return'
}

function buildItemsRows(items: any[]): string {
  return (items || [])
    .map((item, idx) => {
      const name = escapeHtml(String(item.product_name ?? ''))
      const sku = escapeHtml(String(item.variation_sku ?? ''))
      const reason = escapeHtml(String(item.reason ?? ''))

      const qty = Number(item.quantity ?? 0)
      const unit = formatMoney(item.unit_cost)
      const total = formatMoney(item.total_cost)

      return `
<tr>
  <td>${idx + 1}</td>
  <td>${name || '-'}</td>
  <td>${sku || '-'}</td>
  <td>${reason || '-'}</td>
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
<div style="font-family:'Segoe UI',system-ui,-apple-system,sans-serif;max-width:900px;margin:0 auto;color:#1f2937;line-height:1.5;">
  <div style="background:linear-gradient(135deg,#dc2626,#ef4444);height:6px;"></div>
  <div style="padding:32px 32px 24px;display:flex;justify-content:space-between;align-items:flex-start;">
    <div>
      <div style="font-size:18px;font-weight:700;color:#111827;">${vars.company_name}</div>
      <div style="font-size:12px;color:#6b7280;margin-top:4px;line-height:1.6;">${vars.company_address}<br/>${vars.company_phone}<br/>${vars.company_email}</div>
    </div>
    <div style="text-align:right;">
      <div style="font-size:28px;font-weight:800;color:#dc2626;letter-spacing:-0.5px;">SUPPLIER RETURN</div>
      <div style="margin-top:8px;font-size:13px;color:#6b7280;">
        <div><span style="font-weight:600;color:#374151;">Return No:</span> ${vars.return_number}</div>
        <div><span style="font-weight:600;color:#374151;">Date:</span> ${vars.return_date}</div>
      </div>
    </div>
  </div>
  <div style="margin:0 32px;border-bottom:1px solid #e5e7eb;"></div>
  <div style="padding:20px 32px;display:flex;gap:16px;">
    <div style="flex:1;background:#fef2f2;border-left:4px solid #dc2626;padding:16px 20px;border-radius:0 8px 8px 0;">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#dc2626;font-weight:700;margin-bottom:6px;">Supplier</div>
      <div style="font-weight:600;font-size:15px;color:#111827;">${vars.supplier_name}</div>
    </div>
    <div style="width:200px;background:#fff1f2;border:1px solid #fecdd3;border-radius:8px;padding:16px;">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#dc2626;font-weight:700;margin-bottom:8px;">Return Info</div>
      <div style="font-size:12px;margin-bottom:4px;"><span style="color:#6b7280;">Status:</span> <b>${vars.status}</b></div>
      <div style="font-size:12px;"><span style="color:#6b7280;">Total:</span> <b>${vars.total_cost}</b></div>
    </div>
  </div>
  <div style="padding:0 32px;">
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      <thead>
        <tr>
          <th style="text-align:left;padding:12px 16px;background:#dc2626;color:#fff;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">#</th>
          <th style="text-align:left;padding:12px 16px;background:#dc2626;color:#fff;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Item</th>
          <th style="text-align:left;padding:12px 16px;background:#dc2626;color:#fff;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">SKU</th>
          <th style="text-align:left;padding:12px 16px;background:#dc2626;color:#fff;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Reason</th>
          <th style="text-align:center;padding:12px 16px;background:#dc2626;color:#fff;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Qty</th>
          <th style="text-align:right;padding:12px 16px;background:#dc2626;color:#fff;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Unit Cost</th>
          <th style="text-align:right;padding:12px 16px;background:#dc2626;color:#fff;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Total</th>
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
        <div style="display:flex;justify-content:space-between;padding:12px 16px;background:#dc2626;color:#fff;font-size:15px;font-weight:700;border-radius:6px;"><span>Total</span><span>${vars.total_cost}</span></div>
      </div>
    </div>
  </div>
  <div style="margin:0 32px;padding:16px 0;border-top:1px solid #e5e7eb;">
    <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#dc2626;font-weight:700;margin-bottom:4px;">Notes</div>
    <div style="font-size:12px;color:#6b7280;white-space:pre-wrap;">${vars.notes}</div>
  </div>
</div>
`.trim()
}

export default async function SupplierReturnPrintPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id: idParam } = await params
  const id = Number.parseInt(idParam, 10)
  if (!Number.isFinite(id) || id < 1) notFound()

  const sr = await getSupplierReturn(id)
  if (!sr?.header) notFound()

  const business = await getBusinessSettings()
  const receipt = await getReceiptSettings()

  const companyName = business.business_name || receipt.store.name || ''
  const companyAddress = business.address || [receipt.store.address_line_1, receipt.store.address_line_2].filter(Boolean).join(', ') || ''
  const companyPhone = business.contact_number || receipt.store.phone || ''
  const companyEmail = business.email_address || ''

  const templateRows = await prisma.$queryRawUnsafe<Array<{ exported_html: string | null }>>(
    `SELECT exported_html
     FROM tbl_document_templates
     WHERE template_type = 'supplier_return'
       AND is_active = 1
     ORDER BY is_default DESC, id DESC
     LIMIT 1`
  )

  const firstRow: any = templateRows?.[0]
  const templateHtml = Array.isArray(firstRow) ? String(firstRow[0] ?? '') : firstRow?.exported_html?.toString() || ''

  const itemsRows = buildItemsRows(sr.items || [])

  const vars: Record<string, string> = {
    company_name: escapeHtml(companyName),
    company_address: escapeHtml(companyAddress),
    company_phone: escapeHtml(companyPhone),
    company_email: escapeHtml(companyEmail),

    supplier_name: escapeHtml(String(sr.header.supplier_name ?? '')),

    return_number: escapeHtml(String(sr.header.return_number ?? '')),
    return_date: escapeHtml(formatDate(sr.header.return_date)),
    status: escapeHtml(String(sr.header.status ?? '')),

    total_cost: escapeHtml(formatMoney(sr.header.total_cost)),
    notes: escapeHtml(String(sr.header.notes ?? '')),

    items: itemsRows,
  }

  const renderedBody = templateHtml ? renderSimplePlaceholders(templateHtml, vars) : fallbackTemplate(vars)

  const htmlDoc = `
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${escapeHtml(toSafePdfName(sr.header.return_number ?? `SR-${id}`))}</title>
    <style>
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

  const pdfFileName = `${toSafePdfName(sr.header.return_number)}.pdf`

  return <SupplierReturnPrintClient srcDoc={htmlDoc} pdfFileName={pdfFileName} />
}
