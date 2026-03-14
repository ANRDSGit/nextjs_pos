'use server'

import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { DocumentTemplateTypeSchema, type DocumentTemplateType } from '@/lib/document-templates'

type DbTemplateRow = {
  id: bigint | number
  template_type: DocumentTemplateType
  name: string
  slug: string
  project_json: string
  exported_html: string | null
  is_default: number | boolean
  is_active: number | boolean
  created_at: Date | string
  updated_at: Date | string
}

function slugify(input: string) {
  return input
    .trim()
    .toLowerCase()
    .replace(/['"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

function normalizeId(id: unknown): number {
  const num = typeof id === 'bigint' ? Number(id) : Number(id)
  if (!Number.isFinite(num) || num <= 0) throw new Error('Invalid id')
  return num
}

function parseBoolish(v: unknown): boolean {
  if (typeof v === 'boolean') return v
  if (typeof v === 'number') return v !== 0
  if (typeof v === 'bigint') return Number(v) !== 0

  if (typeof v === 'string') {
    const s = v.trim().toLowerCase()
    return s === '1' || s === 'true' || s === 'yes' || s === 'on'
  }
  return false
}

function safeJsonParse<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T
  } catch {
    return fallback
  }
}

const DemoProjects: Record<DocumentTemplateType, { name: string; slug: string; project: unknown }[]> = {
  invoice: [
    {
      name: 'Invoice - Classic',
      slug: 'classic',
      project: {
        pages: [
          {
            name: 'Invoice',
            component: `
<div style="font-family:'Segoe UI',system-ui,-apple-system,sans-serif;max-width:800px;margin:0 auto;color:#1f2937;line-height:1.5;">
  <div style="background:linear-gradient(135deg,#1e40af,#3b82f6);height:6px;"></div>
  <div style="padding:32px 32px 24px;display:flex;justify-content:space-between;align-items:flex-start;">
    <div>
      <div style="font-size:32px;font-weight:800;color:#1e40af;letter-spacing:-0.5px;">INVOICE</div>
      <div style="margin-top:8px;font-size:13px;color:#6b7280;">
        <div><span style="font-weight:600;color:#374151;">Invoice No:</span> {{invoice.number}}</div>
        <div><span style="font-weight:600;color:#374151;">Date:</span> {{invoice.date}}</div>
      </div>
    </div>
    <div style="text-align:right;">
      <div style="font-size:18px;font-weight:700;color:#111827;">{{business.name}}</div>
      <div style="font-size:12px;color:#6b7280;margin-top:4px;line-height:1.6;">{{business.address}}<br/>{{business.phone}}</div>
    </div>
  </div>
  <div style="margin:0 32px;border-bottom:1px solid #e5e7eb;"></div>
  <div style="padding:20px 32px;">
    <div style="background:#eff6ff;border-left:4px solid #2563eb;padding:16px 20px;border-radius:0 8px 8px 0;">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#2563eb;font-weight:700;margin-bottom:6px;">Bill To</div>
      <div style="font-weight:600;font-size:15px;color:#111827;">{{customer.name}}</div>
      <div style="font-size:12px;color:#6b7280;margin-top:2px;">{{customer.phone}}</div>
      <div style="font-size:12px;color:#6b7280;">{{customer.address}}</div>
    </div>
  </div>
  <div style="padding:0 32px;">
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      <thead>
        <tr>
          <th style="text-align:left;padding:12px 16px;background:#1e40af;color:#fff;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Item</th>
          <th style="text-align:center;padding:12px 16px;background:#1e40af;color:#fff;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Qty</th>
          <th style="text-align:right;padding:12px 16px;background:#1e40af;color:#fff;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Price</th>
          <th style="text-align:right;padding:12px 16px;background:#1e40af;color:#fff;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Total</th>
        </tr>
      </thead>
      <tbody>
        {{#each items}}
        <tr>
          <td style="padding:12px 16px;border-bottom:1px solid #f3f4f6;">{{name}}</td>
          <td style="padding:12px 16px;border-bottom:1px solid #f3f4f6;text-align:center;">{{qty}}</td>
          <td style="padding:12px 16px;border-bottom:1px solid #f3f4f6;text-align:right;">{{price}}</td>
          <td style="padding:12px 16px;border-bottom:1px solid #f3f4f6;text-align:right;font-weight:500;">{{total}}</td>
        </tr>
        {{/each}}
      </tbody>
    </table>
  </div>
  <div style="padding:20px 32px;">
    <div style="display:flex;justify-content:flex-end;">
      <div style="width:280px;">
        <div style="display:flex;justify-content:space-between;padding:8px 0;font-size:13px;color:#6b7280;"><span>Subtotal</span><span style="color:#374151;">{{totals.subtotal}}</span></div>
        <div style="display:flex;justify-content:space-between;padding:8px 0;font-size:13px;color:#6b7280;"><span>Discount</span><span style="color:#374151;">{{totals.discount}}</span></div>
        <div style="display:flex;justify-content:space-between;padding:12px 16px;margin-top:4px;background:#1e40af;color:#fff;font-size:15px;font-weight:700;border-radius:6px;"><span>Grand Total</span><span>{{totals.grandTotal}}</span></div>
      </div>
    </div>
  </div>
  <div style="margin:0 32px;padding:20px 0;border-top:1px solid #e5e7eb;text-align:center;">
    <div style="font-size:12px;color:#9ca3af;">Thank you for your business</div>
  </div>
</div>
`.trim(),
          },
        ],
      },
    },
    {
      name: 'Invoice - Modern',
      slug: 'modern',
      project: {
        pages: [
          {
            name: 'Invoice',
            component: `
<div style="font-family:'Segoe UI',system-ui,-apple-system,sans-serif;max-width:800px;margin:0 auto;color:#1f2937;line-height:1.5;">
  <div style="background:#0f172a;color:#fff;padding:36px 32px;display:flex;justify-content:space-between;align-items:center;">
    <div>
      <div style="font-size:36px;font-weight:900;letter-spacing:-1px;">INVOICE</div>
      <div style="margin-top:8px;font-size:13px;color:#94a3b8;">{{invoice.number}} &mdash; {{invoice.date}}</div>
    </div>
    <div style="text-align:right;">
      <div style="font-size:16px;font-weight:700;">{{business.name}}</div>
      <div style="font-size:12px;color:#94a3b8;margin-top:4px;">{{business.address}}</div>
      <div style="font-size:12px;color:#94a3b8;">{{business.phone}}</div>
    </div>
  </div>
  <div style="height:4px;background:linear-gradient(90deg,#f59e0b,#ef4444,#8b5cf6);"></div>
  <div style="padding:28px 32px;display:flex;gap:20px;">
    <div style="flex:1;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:20px;">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:1.5px;color:#64748b;font-weight:700;margin-bottom:10px;">Bill To</div>
      <div style="font-weight:700;font-size:15px;">{{customer.name}}</div>
      <div style="font-size:12px;color:#64748b;margin-top:4px;">{{customer.phone}}</div>
      <div style="font-size:12px;color:#64748b;">{{customer.address}}</div>
    </div>
    <div style="width:240px;background:#0f172a;color:#fff;border-radius:10px;padding:20px;">
      <div style="display:flex;justify-content:space-between;font-size:12px;padding:4px 0;color:#94a3b8;"><span>Subtotal</span><span style="color:#e2e8f0;">{{totals.subtotal}}</span></div>
      <div style="display:flex;justify-content:space-between;font-size:12px;padding:4px 0;color:#94a3b8;"><span>Discount</span><span style="color:#e2e8f0;">{{totals.discount}}</span></div>
      <div style="margin-top:8px;padding-top:10px;border-top:1px solid #334155;display:flex;justify-content:space-between;font-weight:800;font-size:16px;"><span>Total</span><span style="color:#fbbf24;">{{totals.grandTotal}}</span></div>
    </div>
  </div>
  <div style="padding:0 32px 32px;">
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      <thead>
        <tr style="border-bottom:2px solid #0f172a;">
          <th style="text-align:left;padding:14px 12px;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#0f172a;">Item</th>
          <th style="text-align:center;padding:14px 12px;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#0f172a;">Qty</th>
          <th style="text-align:right;padding:14px 12px;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#0f172a;">Price</th>
          <th style="text-align:right;padding:14px 12px;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#0f172a;">Total</th>
        </tr>
      </thead>
      <tbody>
        {{#each items}}
        <tr>
          <td style="padding:14px 12px;border-bottom:1px solid #f1f5f9;">{{name}}</td>
          <td style="padding:14px 12px;border-bottom:1px solid #f1f5f9;text-align:center;">{{qty}}</td>
          <td style="padding:14px 12px;border-bottom:1px solid #f1f5f9;text-align:right;">{{price}}</td>
          <td style="padding:14px 12px;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:600;">{{total}}</td>
        </tr>
        {{/each}}
      </tbody>
    </table>
  </div>
</div>
`.trim(),
          },
        ],
      },
    },
    {
      name: 'Invoice - Minimal',
      slug: 'minimal',
      project: {
        pages: [
          {
            name: 'Invoice',
            component: `
<div style="font-family:Georgia,'Times New Roman',serif;max-width:720px;margin:0 auto;padding:48px 40px;color:#1f2937;line-height:1.6;">
  <div style="display:flex;justify-content:space-between;align-items:baseline;">
    <div style="font-size:24px;font-weight:400;letter-spacing:3px;color:#374151;">INVOICE</div>
    <div style="text-align:right;font-size:12px;color:#9ca3af;">
      <div>{{invoice.number}}</div>
      <div>{{invoice.date}}</div>
    </div>
  </div>
  <div style="margin-top:8px;font-size:13px;color:#6b7280;">{{business.name}} &middot; {{business.phone}}</div>
  <div style="margin:32px 0;height:1px;background:#e5e7eb;"></div>
  <div style="font-size:11px;text-transform:uppercase;letter-spacing:2px;color:#9ca3af;margin-bottom:6px;">Bill To</div>
  <div style="font-size:15px;font-weight:600;">{{customer.name}}</div>
  <div style="font-size:12px;color:#6b7280;">{{customer.phone}}</div>
  <table style="width:100%;border-collapse:collapse;margin-top:32px;font-size:13px;">
    <thead>
      <tr>
        <th style="text-align:left;padding:10px 0;border-bottom:2px solid #1f2937;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:1px;">Item</th>
        <th style="text-align:right;padding:10px 0;border-bottom:2px solid #1f2937;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:1px;">Total</th>
      </tr>
    </thead>
    <tbody>
      {{#each items}}
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #f3f4f6;color:#374151;">{{name}}</td>
        <td style="padding:10px 0;border-bottom:1px solid #f3f4f6;text-align:right;color:#374151;">{{total}}</td>
      </tr>
      {{/each}}
    </tbody>
  </table>
  <div style="margin-top:24px;text-align:right;">
    <div style="font-size:11px;text-transform:uppercase;letter-spacing:2px;color:#9ca3af;">Total Due</div>
    <div style="font-size:28px;font-weight:700;color:#111827;margin-top:4px;">{{totals.grandTotal}}</div>
  </div>
  <div style="margin-top:48px;text-align:center;font-size:11px;color:#d1d5db;letter-spacing:1px;">THANK YOU</div>
</div>
`.trim(),
          },
        ],
      },
    },
  ],
  quotation: [
    {
      name: 'Quotation - Classic',
      slug: 'classic',
      project: {
        pages: [
          {
            name: 'Quotation',
            component: `
<div style="font-family:'Segoe UI',system-ui,-apple-system,sans-serif;max-width:800px;margin:0 auto;color:#1f2937;line-height:1.5;">
  <div style="background:linear-gradient(135deg,#059669,#10b981);height:6px;"></div>
  <div style="padding:32px 32px 24px;display:flex;justify-content:space-between;align-items:flex-start;">
    <div>
      <div style="font-size:32px;font-weight:800;color:#059669;letter-spacing:-0.5px;">QUOTATION</div>
      <div style="margin-top:8px;font-size:13px;color:#6b7280;">
        <div><span style="font-weight:600;color:#374151;">No:</span> {{quotation_number}}</div>
        <div><span style="font-weight:600;color:#374151;">Date:</span> {{quotation_date}}</div>
        <div><span style="font-weight:600;color:#374151;">Valid Until:</span> {{valid_until}}</div>
      </div>
    </div>
    <div style="text-align:right;">
      <div style="font-size:18px;font-weight:700;color:#111827;">{{company_name}}</div>
      <div style="font-size:12px;color:#6b7280;margin-top:4px;">{{company_phone}}</div>
    </div>
  </div>
  <div style="margin:0 32px;border-bottom:1px solid #e5e7eb;"></div>
  <div style="padding:20px 32px;">
    <div style="background:#ecfdf5;border-left:4px solid #059669;padding:16px 20px;border-radius:0 8px 8px 0;">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#059669;font-weight:700;margin-bottom:6px;">Customer</div>
      <div style="font-weight:600;font-size:15px;color:#111827;">{{customer_name}}</div>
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
        {{items}}
      </tbody>
    </table>
  </div>
  <div style="padding:20px 32px;">
    <div style="display:flex;justify-content:flex-end;">
      <div style="width:280px;">
        <div style="display:flex;justify-content:space-between;padding:8px 0;font-size:13px;color:#6b7280;"><span>Subtotal</span><span style="color:#374151;">{{subtotal}}</span></div>
        <div style="display:flex;justify-content:space-between;padding:8px 0;font-size:13px;color:#6b7280;"><span>Discount</span><span style="color:#374151;">{{discount_amount}}</span></div>
        <div style="display:flex;justify-content:space-between;padding:8px 0;font-size:13px;color:#6b7280;"><span>Tax</span><span style="color:#374151;">{{tax_amount}}</span></div>
        <div style="display:flex;justify-content:space-between;padding:12px 16px;margin-top:4px;background:#059669;color:#fff;font-size:15px;font-weight:700;border-radius:6px;"><span>Total</span><span>{{total_amount}}</span></div>
      </div>
    </div>
  </div>
  <div style="margin:0 32px;padding:16px 0;border-top:1px solid #e5e7eb;font-size:12px;color:#9ca3af;">Valid until {{valid_until}}. This quotation is subject to terms and conditions.</div>
</div>
`.trim(),
          },
        ],
      },
    },
    {
      name: 'Quotation - Modern',
      slug: 'modern',
      project: {
        pages: [
          {
            name: 'Quotation',
            component: `
<div style="font-family:'Segoe UI',system-ui,-apple-system,sans-serif;max-width:800px;margin:0 auto;color:#1f2937;line-height:1.5;">
  <div style="background:#064e3b;color:#fff;padding:36px 32px;display:flex;justify-content:space-between;align-items:center;">
    <div>
      <div style="font-size:36px;font-weight:900;letter-spacing:-1px;">QUOTATION</div>
      <div style="margin-top:8px;display:flex;gap:16px;font-size:12px;color:#a7f3d0;">
        <span>{{quotation_number}}</span>
        <span>&bull;</span>
        <span>{{quotation_date}}</span>
        <span>&bull;</span>
        <span>Valid: {{valid_until}}</span>
      </div>
    </div>
    <div style="text-align:right;">
      <div style="font-size:16px;font-weight:700;">{{company_name}}</div>
      <div style="font-size:12px;color:#a7f3d0;margin-top:4px;">{{company_phone}}</div>
    </div>
  </div>
  <div style="height:4px;background:linear-gradient(90deg,#10b981,#34d399,#6ee7b7);"></div>
  <div style="padding:24px 32px;">
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:16px 20px;display:inline-block;">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:1.5px;color:#059669;font-weight:700;margin-bottom:6px;">Customer</div>
      <div style="font-weight:700;font-size:15px;">{{customer_name}}</div>
    </div>
  </div>
  <div style="padding:0 32px;">
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      <thead>
        <tr style="border-bottom:2px solid #064e3b;">
          <th style="text-align:left;padding:14px 12px;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#064e3b;">#</th>
          <th style="text-align:left;padding:14px 12px;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#064e3b;">Item</th>
          <th style="text-align:center;padding:14px 12px;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#064e3b;">Qty</th>
          <th style="text-align:right;padding:14px 12px;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#064e3b;">Unit</th>
          <th style="text-align:right;padding:14px 12px;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#064e3b;">Total</th>
        </tr>
      </thead>
      <tbody>
        {{items}}
      </tbody>
    </table>
  </div>
  <div style="padding:20px 32px;">
    <div style="display:flex;justify-content:flex-end;">
      <div style="width:280px;background:#064e3b;color:#fff;border-radius:10px;padding:16px 20px;">
        <div style="display:flex;justify-content:space-between;font-size:12px;padding:4px 0;color:#a7f3d0;"><span>Subtotal</span><span style="color:#ecfdf5;">{{subtotal}}</span></div>
        <div style="display:flex;justify-content:space-between;font-size:12px;padding:4px 0;color:#a7f3d0;"><span>Discount</span><span style="color:#ecfdf5;">{{discount_amount}}</span></div>
        <div style="display:flex;justify-content:space-between;font-size:12px;padding:4px 0;color:#a7f3d0;"><span>Tax</span><span style="color:#ecfdf5;">{{tax_amount}}</span></div>
        <div style="margin-top:8px;padding-top:10px;border-top:1px solid #065f46;display:flex;justify-content:space-between;font-weight:800;font-size:16px;"><span>Total</span><span style="color:#6ee7b7;">{{total_amount}}</span></div>
      </div>
    </div>
  </div>
</div>
`.trim(),
          },
        ],
      },
    },
    {
      name: 'Quotation - Minimal',
      slug: 'minimal',
      project: {
        pages: [
          {
            name: 'Quotation',
            component: `
<div style="font-family:Georgia,'Times New Roman',serif;max-width:720px;margin:0 auto;padding:48px 40px;color:#1f2937;line-height:1.6;">
  <div style="display:flex;justify-content:space-between;align-items:baseline;">
    <div style="font-size:24px;font-weight:400;letter-spacing:3px;color:#374151;">QUOTATION</div>
    <div style="text-align:right;font-size:12px;color:#9ca3af;">
      <div>{{quotation_number}}</div>
      <div>{{quotation_date}}</div>
    </div>
  </div>
  <div style="margin-top:8px;font-size:13px;color:#6b7280;">{{company_name}} &middot; {{company_phone}}</div>
  <div style="margin:24px 0;height:1px;background:#e5e7eb;"></div>
  <div style="display:flex;justify-content:space-between;font-size:13px;">
    <div><span style="font-size:11px;text-transform:uppercase;letter-spacing:2px;color:#9ca3af;">Customer</span><br/><span style="font-weight:600;">{{customer_name}}</span></div>
    <div style="text-align:right;"><span style="font-size:11px;text-transform:uppercase;letter-spacing:2px;color:#9ca3af;">Valid Until</span><br/><span style="font-weight:600;">{{valid_until}}</span></div>
  </div>
  <table style="width:100%;border-collapse:collapse;margin-top:32px;font-size:13px;">
    <thead>
      <tr>
        <th style="text-align:left;padding:10px 0;border-bottom:2px solid #1f2937;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:1px;">#</th>
        <th style="text-align:left;padding:10px 0;border-bottom:2px solid #1f2937;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:1px;">Item</th>
        <th style="text-align:center;padding:10px 0;border-bottom:2px solid #1f2937;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:1px;">Qty</th>
        <th style="text-align:right;padding:10px 0;border-bottom:2px solid #1f2937;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:1px;">Unit</th>
        <th style="text-align:right;padding:10px 0;border-bottom:2px solid #1f2937;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:1px;">Total</th>
      </tr>
    </thead>
    <tbody>
      {{items}}
    </tbody>
  </table>
  <div style="margin:24px 0;height:1px;background:#e5e7eb;"></div>
  <div style="display:flex;justify-content:flex-end;">
    <div style="width:240px;">
      <div style="display:flex;justify-content:space-between;padding:6px 0;font-size:12px;color:#6b7280;"><span>Subtotal</span><span>{{subtotal}}</span></div>
      <div style="display:flex;justify-content:space-between;padding:6px 0;font-size:12px;color:#6b7280;"><span>Discount</span><span>{{discount_amount}}</span></div>
      <div style="display:flex;justify-content:space-between;padding:6px 0;font-size:12px;color:#6b7280;"><span>Tax</span><span>{{tax_amount}}</span></div>
      <div style="display:flex;justify-content:space-between;padding:8px 0;margin-top:4px;border-top:2px solid #1f2937;font-size:15px;font-weight:700;"><span>Total</span><span>{{total_amount}}</span></div>
    </div>
  </div>
  <div style="margin-top:48px;text-align:center;font-size:11px;color:#d1d5db;letter-spacing:1px;">THANK YOU</div>
</div>
`.trim(),
          },
        ],
      },
    },
  ],
  proforma_invoice: [
    {
      name: 'Proforma Invoice - Classic',
      slug: 'classic',
      project: {
        pages: [
          {
            name: 'Proforma Invoice',
            component: `
<div style="font-family:'Segoe UI',system-ui,-apple-system,sans-serif;max-width:800px;margin:0 auto;color:#1f2937;line-height:1.5;">
  <div style="background:linear-gradient(135deg,#7c3aed,#a78bfa);height:6px;"></div>
  <div style="padding:32px 32px 24px;display:flex;justify-content:space-between;align-items:flex-start;">
    <div>
      <div style="font-size:28px;font-weight:800;color:#7c3aed;letter-spacing:-0.5px;">PROFORMA INVOICE</div>
      <div style="margin-top:8px;font-size:13px;color:#6b7280;">
        <div><span style="font-weight:600;color:#374151;">No:</span> {{proforma_number}}</div>
        <div><span style="font-weight:600;color:#374151;">Date:</span> {{issue_date}}</div>
        <div><span style="font-weight:600;color:#374151;">Valid Until:</span> {{valid_until}}</div>
      </div>
    </div>
    <div style="text-align:right;">
      <div style="font-size:18px;font-weight:700;color:#111827;">{{company_name}}</div>
      <div style="font-size:12px;color:#6b7280;margin-top:4px;line-height:1.6;">{{company_address}}<br/>{{company_phone}}</div>
    </div>
  </div>
  <div style="margin:0 32px;border-bottom:1px solid #e5e7eb;"></div>
  <div style="padding:20px 32px;">
    <div style="background:#f5f3ff;border-left:4px solid #7c3aed;padding:16px 20px;border-radius:0 8px 8px 0;">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#7c3aed;font-weight:700;margin-bottom:6px;">Bill To</div>
      <div style="font-weight:600;font-size:15px;color:#111827;">{{customer_name}}</div>
      <div style="font-size:12px;color:#6b7280;margin-top:2px;">{{customer_phone}}</div>
      <div style="font-size:12px;color:#6b7280;">{{customer_address}}</div>
    </div>
  </div>
  <div style="padding:0 32px;">
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      <thead>
        <tr>
          <th style="text-align:left;padding:12px 16px;background:#7c3aed;color:#fff;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Item</th>
          <th style="text-align:center;padding:12px 16px;background:#7c3aed;color:#fff;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Qty</th>
          <th style="text-align:right;padding:12px 16px;background:#7c3aed;color:#fff;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Price</th>
          <th style="text-align:right;padding:12px 16px;background:#7c3aed;color:#fff;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Total</th>
        </tr>
      </thead>
      <tbody>
        {{items}}
      </tbody>
    </table>
  </div>
  <div style="padding:20px 32px;">
    <div style="display:flex;justify-content:flex-end;">
      <div style="width:280px;">
        <div style="display:flex;justify-content:space-between;padding:8px 0;font-size:13px;color:#6b7280;"><span>Subtotal</span><span style="color:#374151;">{{subtotal}}</span></div>
        <div style="display:flex;justify-content:space-between;padding:8px 0;font-size:13px;color:#6b7280;"><span>Discount</span><span style="color:#374151;">{{discount_amount}}</span></div>
        <div style="display:flex;justify-content:space-between;padding:8px 0;font-size:13px;color:#6b7280;"><span>Tax</span><span style="color:#374151;">{{tax_amount}}</span></div>
        <div style="display:flex;justify-content:space-between;padding:12px 16px;margin-top:4px;background:#7c3aed;color:#fff;font-size:15px;font-weight:700;border-radius:6px;"><span>Grand Total</span><span>{{total_amount}}</span></div>
      </div>
    </div>
  </div>
  <div style="margin:0 32px;padding:16px 0;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;white-space:pre-wrap;">{{notes}}</div>
  <div style="margin:0 32px;padding:12px 0;text-align:center;font-size:12px;color:#9ca3af;">Thank you for your business</div>
</div>
`.trim(),
          },
        ],
      },
    },
    {
      name: 'Proforma Invoice - Modern',
      slug: 'modern',
      project: {
        pages: [
          {
            name: 'Proforma Invoice',
            component: `
<div style="font-family:'Segoe UI',system-ui,-apple-system,sans-serif;max-width:800px;margin:0 auto;color:#1f2937;line-height:1.5;">
  <div style="background:#2e1065;color:#fff;padding:36px 32px;display:flex;justify-content:space-between;align-items:center;">
    <div>
      <div style="font-size:32px;font-weight:900;letter-spacing:-1px;">PROFORMA INVOICE</div>
      <div style="margin-top:8px;display:flex;gap:16px;font-size:12px;color:#c4b5fd;">
        <span>{{proforma_number}}</span>
        <span>&bull;</span>
        <span>{{issue_date}}</span>
        <span>&bull;</span>
        <span>Valid: {{valid_until}}</span>
      </div>
    </div>
    <div style="text-align:right;">
      <div style="font-size:16px;font-weight:700;">{{company_name}}</div>
      <div style="font-size:12px;color:#c4b5fd;margin-top:4px;">{{company_address}}</div>
      <div style="font-size:12px;color:#c4b5fd;">{{company_phone}}</div>
    </div>
  </div>
  <div style="height:4px;background:linear-gradient(90deg,#8b5cf6,#a78bfa,#c4b5fd);"></div>
  <div style="padding:28px 32px;display:flex;gap:20px;">
    <div style="flex:1;background:#faf5ff;border:1px solid #e9d5ff;border-radius:10px;padding:20px;">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:1.5px;color:#7c3aed;font-weight:700;margin-bottom:10px;">Bill To</div>
      <div style="font-weight:700;font-size:15px;">{{customer_name}}</div>
      <div style="font-size:12px;color:#6b7280;margin-top:4px;">{{customer_phone}}</div>
      <div style="font-size:12px;color:#6b7280;">{{customer_address}}</div>
    </div>
    <div style="width:240px;background:#2e1065;color:#fff;border-radius:10px;padding:20px;">
      <div style="display:flex;justify-content:space-between;font-size:12px;padding:4px 0;color:#c4b5fd;"><span>Subtotal</span><span style="color:#ede9fe;">{{subtotal}}</span></div>
      <div style="display:flex;justify-content:space-between;font-size:12px;padding:4px 0;color:#c4b5fd;"><span>Discount</span><span style="color:#ede9fe;">{{discount_amount}}</span></div>
      <div style="display:flex;justify-content:space-between;font-size:12px;padding:4px 0;color:#c4b5fd;"><span>Tax</span><span style="color:#ede9fe;">{{tax_amount}}</span></div>
      <div style="margin-top:8px;padding-top:10px;border-top:1px solid #4c1d95;display:flex;justify-content:space-between;font-weight:800;font-size:16px;"><span>Total</span><span style="color:#a78bfa;">{{total_amount}}</span></div>
    </div>
  </div>
  <div style="padding:0 32px 24px;">
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      <thead>
        <tr style="border-bottom:2px solid #2e1065;">
          <th style="text-align:left;padding:14px 12px;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#2e1065;">Item</th>
          <th style="text-align:center;padding:14px 12px;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#2e1065;">Qty</th>
          <th style="text-align:right;padding:14px 12px;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#2e1065;">Price</th>
          <th style="text-align:right;padding:14px 12px;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#2e1065;">Total</th>
        </tr>
      </thead>
      <tbody>
        {{items}}
      </tbody>
    </table>
  </div>
  <div style="margin:0 32px;padding:16px 0;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;white-space:pre-wrap;">{{notes}}</div>
</div>
`.trim(),
          },
        ],
      },
    },
    {
      name: 'Proforma Invoice - Minimal',
      slug: 'minimal',
      project: {
        pages: [
          {
            name: 'Proforma Invoice',
            component: `
<div style="font-family:Georgia,'Times New Roman',serif;max-width:720px;margin:0 auto;padding:48px 40px;color:#1f2937;line-height:1.6;">
  <div style="display:flex;justify-content:space-between;align-items:baseline;">
    <div style="font-size:22px;font-weight:400;letter-spacing:3px;color:#374151;">PROFORMA INVOICE</div>
    <div style="text-align:right;font-size:12px;color:#9ca3af;">
      <div>{{proforma_number}}</div>
      <div>{{issue_date}}</div>
    </div>
  </div>
  <div style="margin-top:8px;font-size:13px;color:#6b7280;">{{company_name}} &middot; {{company_phone}}</div>
  <div style="margin:24px 0;height:1px;background:#e5e7eb;"></div>
  <div style="display:flex;justify-content:space-between;font-size:13px;">
    <div><span style="font-size:11px;text-transform:uppercase;letter-spacing:2px;color:#9ca3af;">Bill To</span><br/><span style="font-weight:600;">{{customer_name}}</span><br/><span style="font-size:12px;color:#6b7280;">{{customer_phone}}</span></div>
    <div style="text-align:right;"><span style="font-size:11px;text-transform:uppercase;letter-spacing:2px;color:#9ca3af;">Valid Until</span><br/><span style="font-weight:600;">{{valid_until}}</span></div>
  </div>
  <table style="width:100%;border-collapse:collapse;margin-top:32px;font-size:13px;">
    <thead>
      <tr>
        <th style="text-align:left;padding:10px 0;border-bottom:2px solid #1f2937;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:1px;">Item</th>
        <th style="text-align:center;padding:10px 0;border-bottom:2px solid #1f2937;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:1px;">Qty</th>
        <th style="text-align:right;padding:10px 0;border-bottom:2px solid #1f2937;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:1px;">Price</th>
        <th style="text-align:right;padding:10px 0;border-bottom:2px solid #1f2937;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:1px;">Total</th>
      </tr>
    </thead>
    <tbody>
      {{items}}
    </tbody>
  </table>
  <div style="margin:24px 0;height:1px;background:#e5e7eb;"></div>
  <div style="display:flex;justify-content:flex-end;">
    <div style="width:260px;">
      <div style="display:flex;justify-content:space-between;padding:6px 0;font-size:12px;color:#6b7280;"><span>Subtotal</span><span>{{subtotal}}</span></div>
      <div style="display:flex;justify-content:space-between;padding:6px 0;font-size:12px;color:#6b7280;"><span>Discount</span><span>{{discount_amount}}</span></div>
      <div style="display:flex;justify-content:space-between;padding:6px 0;font-size:12px;color:#6b7280;"><span>Tax</span><span>{{tax_amount}}</span></div>
      <div style="display:flex;justify-content:space-between;padding:8px 0;margin-top:4px;border-top:2px solid #1f2937;font-size:15px;font-weight:700;"><span>Total</span><span>{{total_amount}}</span></div>
    </div>
  </div>
  <div style="margin-top:24px;font-size:12px;color:#6b7280;white-space:pre-wrap;">{{notes}}</div>
  <div style="margin-top:36px;text-align:center;font-size:11px;color:#d1d5db;letter-spacing:1px;">THANK YOU</div>
</div>
`.trim(),
          },
        ],
      },
    },
  ],
  receipt: [
    {
      name: 'Receipt - Classic',
      slug: 'classic',
      project: {
        pages: [
          {
            name: 'Receipt',
            component: `
<div style="font-family:'Segoe UI',system-ui,-apple-system,sans-serif;padding:16px;width:300px;color:#1f2937;">
  <div style="text-align:center;padding-bottom:12px;">
    <div style="font-size:18px;font-weight:800;letter-spacing:-0.5px;">{{business.name}}</div>
    <div style="font-size:11px;color:#6b7280;margin-top:4px;line-height:1.5;">{{business.address}}<br/>{{business.phone}}</div>
  </div>
  <div style="border-top:2px solid #1f2937;border-bottom:1px solid #e5e7eb;padding:8px 0;display:flex;justify-content:space-between;font-size:11px;color:#6b7280;">
    <div>{{receipt.number}}</div>
    <div>{{receipt.date}}</div>
  </div>
  <table style="width:100%;border-collapse:collapse;margin-top:8px;font-size:12px;">
    <thead>
      <tr>
        <th style="text-align:left;padding:6px 0;border-bottom:1px dashed #d1d5db;font-weight:600;font-size:10px;text-transform:uppercase;letter-spacing:0.5px;color:#6b7280;">Item</th>
        <th style="text-align:right;padding:6px 0;border-bottom:1px dashed #d1d5db;font-weight:600;font-size:10px;text-transform:uppercase;letter-spacing:0.5px;color:#6b7280;">Amt</th>
      </tr>
    </thead>
    <tbody>
      {{#each items}}
      <tr>
        <td style="padding:6px 0;border-bottom:1px dotted #e5e7eb;">{{name}} <span style="color:#6b7280;">&times;{{qty}}</span></td>
        <td style="padding:6px 0;border-bottom:1px dotted #e5e7eb;text-align:right;font-weight:500;">{{total}}</td>
      </tr>
      {{/each}}
    </tbody>
  </table>
  <div style="margin-top:10px;padding-top:10px;border-top:2px solid #1f2937;">
    <div style="display:flex;justify-content:space-between;font-size:16px;font-weight:800;">
      <span>TOTAL</span>
      <span>{{totals.grandTotal}}</span>
    </div>
  </div>
  <div style="text-align:center;margin-top:16px;padding-top:12px;border-top:1px dashed #d1d5db;">
    <div style="font-size:11px;color:#6b7280;">{{receipt.footer}}</div>
    <div style="font-size:10px;color:#9ca3af;margin-top:4px;">&#9733; Thank you for shopping with us &#9733;</div>
  </div>
</div>
`.trim(),
          },
        ],
      },
    },
    {
      name: 'Receipt - Modern',
      slug: 'modern',
      project: {
        pages: [
          {
            name: 'Receipt',
            component: `
<div style="font-family:'Segoe UI',system-ui,-apple-system,sans-serif;padding:0;width:300px;color:#1f2937;">
  <div style="background:#0f172a;color:#fff;padding:16px;text-align:center;">
    <div style="font-size:18px;font-weight:900;letter-spacing:1px;">{{business.name}}</div>
    <div style="font-size:10px;color:#94a3b8;margin-top:4px;">{{business.phone}}</div>
  </div>
  <div style="height:3px;background:linear-gradient(90deg,#f59e0b,#ef4444,#8b5cf6);"></div>
  <div style="padding:12px 16px;">
    <div style="display:flex;justify-content:space-between;font-size:11px;color:#64748b;">
      <span>#{{receipt.number}}</span>
      <span>{{receipt.date}}</span>
    </div>
    <table style="width:100%;border-collapse:collapse;margin-top:10px;font-size:12px;">
      <thead>
        <tr>
          <th style="text-align:left;padding:8px 0;border-bottom:1px solid #0f172a;font-weight:700;font-size:10px;text-transform:uppercase;letter-spacing:1px;">Item</th>
          <th style="text-align:right;padding:8px 0;border-bottom:1px solid #0f172a;font-weight:700;font-size:10px;text-transform:uppercase;letter-spacing:1px;">Total</th>
        </tr>
      </thead>
      <tbody>
        {{#each items}}
        <tr>
          <td style="padding:8px 0;border-bottom:1px solid #f1f5f9;">{{name}} <span style="color:#94a3b8;">({{qty}})</span></td>
          <td style="padding:8px 0;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:500;">{{total}}</td>
        </tr>
        {{/each}}
      </tbody>
    </table>
    <div style="margin-top:12px;background:#0f172a;color:#fff;padding:12px 16px;border-radius:8px;display:flex;justify-content:space-between;font-weight:900;font-size:15px;">
      <span>PAYABLE</span>
      <span>{{totals.grandTotal}}</span>
    </div>
    <div style="text-align:center;margin-top:14px;font-size:11px;color:#64748b;">{{receipt.footer}}</div>
  </div>
</div>
`.trim(),
          },
        ],
      },
    },
    {
      name: 'Receipt - Minimal',
      slug: 'minimal',
      project: {
        pages: [
          {
            name: 'Receipt',
            component: `
<div style="font-family:Georgia,'Times New Roman',serif;padding:16px;width:300px;color:#1f2937;">
  <div style="text-align:center;">
    <div style="font-size:16px;font-weight:700;letter-spacing:1px;">{{business.name}}</div>
  </div>
  <div style="margin:10px 0;height:1px;background:#e5e7eb;"></div>
  <div style="display:flex;justify-content:space-between;font-size:11px;color:#9ca3af;">
    <span>{{receipt.date}}</span>
    <span>{{receipt.number}}</span>
  </div>
  <div style="margin:8px 0;height:1px;background:#f3f4f6;"></div>
  {{#each items}}
  <div style="display:flex;justify-content:space-between;font-size:12px;padding:5px 0;border-bottom:1px dotted #f3f4f6;">
    <span>{{name}} &times; {{qty}}</span>
    <span style="font-weight:500;">{{total}}</span>
  </div>
  {{/each}}
  <div style="margin-top:10px;padding-top:10px;border-top:2px solid #374151;display:flex;justify-content:space-between;font-size:15px;font-weight:700;">
    <span>Total</span>
    <span>{{totals.grandTotal}}</span>
  </div>
  <div style="text-align:center;margin-top:16px;font-size:11px;color:#9ca3af;">{{receipt.footer}}</div>
</div>
`.trim(),
          },
        ],
      },
    },
  ],
  purchase_order: [],
  supplier_return: [],
}

async function ensureTableExists() {
  await prisma.$executeRaw`
    CREATE TABLE IF NOT EXISTS tbl_document_templates (
      id BIGINT NOT NULL AUTO_INCREMENT,
      template_type ENUM('invoice','quotation','receipt','purchase_order','supplier_return','proforma_invoice') NOT NULL,
      name VARCHAR(191) NOT NULL,
      slug VARCHAR(191) NOT NULL,
      project_json LONGTEXT NOT NULL,
      exported_html LONGTEXT NULL,
      is_default TINYINT(1) NOT NULL DEFAULT 0,
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_template_type_slug (template_type, slug),
      KEY idx_template_type (template_type),
      KEY idx_template_default (template_type, is_default)
    );
  `
}

export async function ensureDemoDocumentTemplates() {
  try {
    await ensureTableExists()
    let created = 0

    for (const type of Object.keys(DemoProjects) as DocumentTemplateType[]) {
      const countRows = (await prisma.$queryRaw`
        SELECT COUNT(*) as cnt
        FROM tbl_document_templates
        WHERE template_type = ${type} AND is_active = 1
      `) as Array<{ cnt: bigint | number }>

      const cntVal = countRows?.[0]?.cnt ?? 0
      const currentCount = typeof cntVal === 'bigint' ? Number(cntVal) : Number(cntVal)
      if (currentCount >= 3) continue

      for (const demo of DemoProjects[type]) {
        const slug = `${demo.slug}`
        const existing = (await prisma.$queryRaw`
          SELECT id
          FROM tbl_document_templates
          WHERE template_type = ${type} AND slug = ${slug}
          LIMIT 1
        `) as Array<{ id: bigint | number }>

        if (existing.length) continue

        const isDefault = demo.slug === 'classic' ? 1 : 0

        await prisma.$executeRaw`
          INSERT INTO tbl_document_templates (template_type, name, slug, project_json, exported_html, is_default, is_active)
          VALUES (${type}, ${demo.name}, ${slug}, ${JSON.stringify(demo.project)}, ${''}, ${isDefault}, 1)
        `

        created += 1
      }

      const defaultRow = (await prisma.$queryRaw`
        SELECT id
        FROM tbl_document_templates
        WHERE template_type = ${type} AND slug = 'classic'
        LIMIT 1
      `) as Array<{ id: bigint | number }>

      if (defaultRow.length) {
        const defaultId = normalizeId(defaultRow[0].id)
        await prisma.$executeRaw`
          UPDATE tbl_document_templates
          SET is_default = CASE WHEN id = ${defaultId} THEN 1 ELSE 0 END
          WHERE template_type = ${type}
        `
      }
    }

    revalidatePath('/settings/receipt-designer')
    return { success: true as const, created }
  } catch (error) {
    console.error('ensureDemoDocumentTemplates error:', error)
    return { success: false as const, error: 'Failed to ensure demo templates' }
  }
}

export async function listDocumentTemplates(type: DocumentTemplateType) {
  const parsed = DocumentTemplateTypeSchema.safeParse(type)
  if (!parsed.success) return { success: false as const, error: 'Invalid template type' }

  try {
    await ensureTableExists()

    const rows = (await prisma.$queryRaw`
      SELECT id, template_type, name, slug, is_default, updated_at
      FROM tbl_document_templates
      WHERE template_type = ${parsed.data} AND is_active = 1
      ORDER BY is_default DESC, updated_at DESC
    `) as Array<Pick<DbTemplateRow, 'id' | 'template_type' | 'name' | 'slug' | 'is_default' | 'updated_at'>>

    const templates = rows.map((r) => ({
      id: normalizeId(r.id),
      type: r.template_type,
      name: r.name,
      slug: r.slug,
      isDefault: parseBoolish(r.is_default),
      updatedAt: typeof r.updated_at === 'string' ? r.updated_at : (r.updated_at as Date).toISOString(),
    }))

    return { success: true as const, data: templates }
  } catch (error) {
    console.error('listDocumentTemplates error:', error)
    return { success: false as const, error: 'Failed to list templates' }
  }
}

const GetTemplateInputSchema = z.object({
  type: DocumentTemplateTypeSchema,
  id: z.coerce.number().int().positive().optional(),
})

export async function getDocumentTemplate(input: z.infer<typeof GetTemplateInputSchema>) {
  const parsed = GetTemplateInputSchema.safeParse(input)
  if (!parsed.success) return { success: false as const, error: 'Invalid request' }

  try {
    await ensureTableExists()

    let row: DbTemplateRow | undefined

    if (parsed.data.id) {
      const rows = (await prisma.$queryRaw`
        SELECT *
        FROM tbl_document_templates
        WHERE id = ${parsed.data.id} AND template_type = ${parsed.data.type} AND is_active = 1
        LIMIT 1
      `) as DbTemplateRow[]

      row = rows[0]
    } else {
      const rows = (await prisma.$queryRaw`
        SELECT *
        FROM tbl_document_templates
        WHERE template_type = ${parsed.data.type} AND is_active = 1
        ORDER BY is_default DESC, updated_at DESC
        LIMIT 1
      `) as DbTemplateRow[]

      row = rows[0]
    }

    if (!row) {
      const fallback = DemoProjects[parsed.data.type][0]
      return {
        success: true as const,
        data: {
          id: undefined,
          type: parsed.data.type,
          name: fallback.name,
          project: fallback.project,
          exportedHtml: '',
          isDefault: true,
        },
      }
    }

    return {
      success: true as const,
      data: {
        id: normalizeId(row.id),
        type: row.template_type,
        name: row.name,
        project: safeJsonParse(row.project_json, DemoProjects[parsed.data.type][0].project),
        exportedHtml: row.exported_html ?? '',
        isDefault: parseBoolish(row.is_default),
      },
    }
  } catch (error) {
    console.error('getDocumentTemplate error:', error)
    return { success: false as const, error: 'Failed to load template' }
  }
}

const SaveTemplateInputSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  type: DocumentTemplateTypeSchema,
  name: z.string().min(1).max(191),
  project: z.unknown(),
  exported: z
    .object({
      html: z.string().default(''),
    })
    .optional(),
  setDefault: z.boolean().optional(),
})

export async function saveDocumentTemplate(input: z.infer<typeof SaveTemplateInputSchema>) {
  const parsed = SaveTemplateInputSchema.safeParse(input)
  if (!parsed.success) return { success: false as const, error: 'Invalid template payload' }

  try {
    await ensureTableExists()

    const type = parsed.data.type
    const name = parsed.data.name
    const exportedHtml = parsed.data.exported?.html ?? ''
    const projectJson = JSON.stringify(parsed.data.project)

    let id = parsed.data.id

    if (id) {
      await prisma.$executeRaw`
        UPDATE tbl_document_templates
        SET name = ${name}, project_json = ${projectJson}, exported_html = ${exportedHtml}
        WHERE id = ${id} AND template_type = ${type}
      `
    } else {
      const baseSlug = slugify(name) || `${type}-template`
      let slug = baseSlug

      for (let i = 2; i < 100; i++) {
        const exists = (await prisma.$queryRaw`
          SELECT id
          FROM tbl_document_templates
          WHERE template_type = ${type} AND slug = ${slug}
          LIMIT 1
        `) as Array<{ id: bigint | number }>

        if (!exists.length) break
        slug = `${baseSlug}-${i}`
      }

      await prisma.$executeRaw`
        INSERT INTO tbl_document_templates (template_type, name, slug, project_json, exported_html, is_default, is_active)
        VALUES (${type}, ${name}, ${slug}, ${projectJson}, ${exportedHtml}, 0, 1)
      `

      const rows = (await prisma.$queryRaw`
        SELECT id
        FROM tbl_document_templates
        WHERE template_type = ${type} AND slug = ${slug}
        ORDER BY id DESC
        LIMIT 1
      `) as Array<{ id: bigint | number }>

      id = rows[0] ? normalizeId(rows[0].id) : undefined
    }

    if (parsed.data.setDefault && id) {
      await prisma.$executeRaw`
        UPDATE tbl_document_templates
        SET is_default = CASE WHEN id = ${id} THEN 1 ELSE 0 END
        WHERE template_type = ${type}
      `
    }

    revalidatePath('/settings/receipt-designer')
    revalidatePath('/settings/receipt-designer/editor')

    return { success: true as const, id }
  } catch (error) {
    console.error('saveDocumentTemplate error:', error)
    return { success: false as const, error: 'Failed to save template' }
  }
}

const SetDefaultSchema = z.object({
  type: DocumentTemplateTypeSchema,
  id: z.coerce.number().int().positive(),
})

export async function setDefaultDocumentTemplate(input: z.infer<typeof SetDefaultSchema>) {
  const parsed = SetDefaultSchema.safeParse(input)
  if (!parsed.success) return { success: false as const, error: 'Invalid request' }

  try {
    await ensureTableExists()

    await prisma.$executeRaw`
      UPDATE tbl_document_templates
      SET is_default = CASE WHEN id = ${parsed.data.id} THEN 1 ELSE 0 END
      WHERE template_type = ${parsed.data.type}
    `

    revalidatePath('/settings/receipt-designer')
    return { success: true as const }
  } catch (error) {
    console.error('setDefaultDocumentTemplate error:', error)
    return { success: false as const, error: 'Failed to set default' }
  }
}
