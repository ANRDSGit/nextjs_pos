/* eslint-disable no-console */
'use client'

import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'
import JsBarcode from 'jsbarcode'
import type { ReceiptSettings } from '@/app/(dashboard)/settings/types'

// ─── Tauri detection ─────────────────────────────────────────────────────────

export function isTauri(): boolean {
  return typeof window !== 'undefined' && !!(window as any).__TAURI__
}

export async function tauriInvoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const tauri = (window as any).__TAURI__
  return tauri.core.invoke(cmd, args) as Promise<T>
}

// ─── List printers (Tauri-native on Windows, fallback to localStorage) ───────

export async function listPrintersFromOS(): Promise<string[]> {
  if (!isTauri()) return []
  try {
    const printers = await tauriInvoke<string[]>('list_printers')
    return Array.isArray(printers) ? printers : []
  } catch (e) {
    console.error('list_printers failed:', e)
    return []
  }
}

// ─── Generate barcode SVG (browser DOM, no external deps) ────────────────────

function generateBarcodeSvg(value: string): string {
  try {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    JsBarcode(svg, value, {
      format: 'CODE128',
      width: 1.5,
      height: 50,
      fontSize: 12,
      displayValue: true,
      margin: 4,
    })
    return svg.outerHTML
  } catch {
    return ''
  }
}

// ─── Fetch receipt settings from API (client-side) ───────────────────────────

async function fetchReceiptSettings(): Promise<ReceiptSettings> {
  try {
    const res = await fetch('/api/settings/receipt', { method: 'GET' })
    if (!res.ok) throw new Error('Failed to fetch receipt settings')
    return (await res.json()) as ReceiptSettings
  } catch {
    return {
      layout: { custom_paper_size: false, print_on_roll_paper: true, page_width: 80, page_height: 297, paper_size: 'Thermal', page_margin: 2 },
      store: { name: 'Store', address_line_1: '', address_line_2: '', phone: '' },
      display: { show_address: true, show_description: true, show_user: true, show_barcode: true, show_logo: false, logo: '', currency_symbol: 'Rs.', footer_message: 'Thank you for your purchase!', barcode_prefix: 'RCP', font_size: 12 },
    }
  }
}

// ─── Build receipt HTML (thermal, uses receipt settings from DB) ──────────────

function buildReceiptHtml(order: any, settings: ReceiptSettings, barcodeSvg: string): string {
  const { layout, store, display } = settings
  const currencySymbol = display.currency_symbol || 'Rs.'
  const pageWidthPx = Math.round((layout.page_width || 80) * 3.78)
  const paddingPx = Math.round((layout.page_margin || 2) * 3.78)
  const fontSize = display.font_size || 12

  const products: any[] =
    typeof order.products_data === 'string'
      ? (() => { try { return JSON.parse(order.products_data) } catch { return [] } })()
      : Array.isArray(order.products_data)
      ? order.products_data
      : []

  const fmt = (n: number) =>
    Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

  const paymentMethods: Record<string, number> =
    typeof order.payment_methods === 'string'
      ? (() => { try { return JSON.parse(order.payment_methods) } catch { return {} } })()
      : typeof order.payment_methods === 'object' && order.payment_methods !== null
      ? order.payment_methods
      : {}

  const total = Number(order.total_amount) || 0
  const paidAmount = Number(order.paid_amount) || total
  const change = Number(order.change_amount) || 0
  const discountAmount = Number(order.discount_amount) || 0
  const createdAt = order.created_at
    ? new Date(order.created_at).toLocaleString()
    : new Date().toLocaleString()

  const receiptNo = String(order.id ?? '').padStart(6, '0')
  const orderNo = order.order_number ?? order.id ?? ''

  // ── Items ──
  const itemsHtml = products.map((item: any) => {
    const qty = Number(item.quantity ?? 1)
    const price = Number(item.price ?? 0)
    const discount = Number(item.discount ?? 0)
    const amount = Number(item.amount ?? item.subtotal ?? ((price - discount) * qty))
    const sku = item.variation_sku || item.sku ? ` ${item.variation_sku || item.sku}` : ''
    const priceDisplay = discount > 0
      ? `${qty} pcs x (${fmt(price)} - ${fmt(discount)})`
      : `${qty} pcs x ${fmt(price)}`
    return `<div class="item">
      <div>${item.name ?? ''}${sku}</div>
      <div class="item-prices">
        <span>${priceDisplay}</span>
        <span>${currencySymbol} ${fmt(amount)}</span>
      </div>
    </div>`
  }).join('')

  // ── Payment rows ──
  let paymentsHtml = ''
  const activeMethods = Object.entries(paymentMethods).filter(([, v]) => Number(v) > 0)
  if (activeMethods.length > 0) {
    paymentsHtml = activeMethods
      .map(([method, amount]) =>
        `<div class="row"><span>${method.toUpperCase()} :</span><span>${currencySymbol} ${fmt(Number(amount))}</span></div>`)
      .join('')
  } else if (order.payment_method) {
    paymentsHtml = `<div class="row"><span>PAID (${String(order.payment_method).toUpperCase()}) :</span><span>${currencySymbol} ${fmt(paidAmount)}</span></div>`
  }

  // ── Optional blocks ──
  const userHtml = display.show_user && order.user_name
    ? `<div>User: ${order.user_name}</div>` : ''

  const logoHtml = display.show_logo && display.logo
    ? `<img src="/logos/${display.logo}" alt="Logo" style="max-height:${display.logo_height || 64}px;display:block;margin:0 auto 4px;" />`
    : ''

  const barcodeHtml = display.show_barcode && barcodeSvg
    ? `<div style="text-align:center;margin:12px 0;">${barcodeSvg}</div>`
    : ''

  const addressHtml = display.show_address
    ? `<div class="divider"></div>
       <div class="center upper" style="font-size:${fontSize - 1}px;">${store.name}, ${store.address_line_1},<br />${store.address_line_2}</div>`
    : ''

  const footerHtml = display.show_description
    ? `<div class="divider"></div>
       <div class="center">${display.footer_message || ''}</div>
       <div class="center">${store.phone || ''}</div>`
    : ''

  const savingsHtml = discountAmount > 0
    ? `<div class="row"><span>You Saved :</span><span>${currencySymbol} ${fmt(discountAmount)}</span></div>`
    : ''

  const pageSize = layout.print_on_roll_paper
    ? `${layout.page_width || 80}mm auto`
    : `${layout.page_width || 80}mm ${layout.page_height || 297}mm`

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8"/>
<style>
  @page { margin: 0; size: ${pageSize}; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Arial', 'Helvetica', sans-serif;
    font-size: ${fontSize}px;
    font-weight: 600;
    width: ${pageWidthPx}px;
    background: #fff;
    color: #000;
    padding: ${paddingPx}px ${paddingPx}px ${paddingPx * 4}px;
  }
  .center { text-align: center; }
  .upper  { text-transform: uppercase; }
  .bold   { font-weight: 600; }
  .divider { border-top: 2px dashed #000; margin: 10px 0 6px; }
  .row { display: flex; justify-content: space-between; margin: 2px 0; }
  .total-row { display: flex; justify-content: space-between; font-weight: 600; font-size: ${fontSize + 1}px; margin: 4px 0; }
  .item { margin-bottom: 6px; }
  .item-prices { display: flex; justify-content: space-between; font-size: ${fontSize - 1}px; }
  h1 { font-size: ${Math.round(fontSize * 1.4)}px; font-weight: 600; text-align: center; letter-spacing: 2px; margin-bottom: 4px; }
</style>
</head>
<body>
  <div class="center" style="margin-bottom:8px;">
    ${logoHtml}
    <h1>${store.name || 'Store'}</h1>
  </div>

  <div style="margin-bottom:4px;">
    <div>Receipt No. : ${receiptNo}</div>
    <div>${createdAt}</div>
    ${userHtml}
    <div>Order No. ${orderNo}</div>
  </div>

  <div class="divider"></div>
  ${itemsHtml}

  <div class="divider"></div>
  <div>Items count : ${products.length}</div>

  <div class="divider"></div>
  <div class="total-row">
    <span>Total :</span>
    <span>${currencySymbol} ${fmt(total)}</span>
  </div>

  <div class="divider"></div>
  ${paymentsHtml}
  <div class="row"><span>Total Paid Amount :</span><span>${currencySymbol} ${fmt(paidAmount)}</span></div>
  <div class="row"><span>Change :</span><span>${currencySymbol} ${fmt(change)}</span></div>
  ${savingsHtml}

  ${barcodeHtml}
  ${addressHtml}
  ${footerHtml}
</body>
</html>`
}

// ─── Render HTML into an isolated iframe and capture as canvas ───────────────
// Using an iframe (instead of a plain div) means the receipt's DOM is entirely
// separate from the parent page, so html2canvas never encounters Tailwind's
// lab()/oklch() color functions that it can't parse.

export async function renderHtmlToCanvas(
  html: string,
  width: number,
  scale = 3,
): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const iframe = document.createElement('iframe')
    iframe.style.cssText =
      `position:fixed;left:-9999px;top:0;width:${width}px;height:1px;` +
      'border:0;visibility:hidden;'
    document.body.appendChild(iframe)

    iframe.onload = async () => {
      try {
        const body = iframe.contentDocument?.body
        if (!body) throw new Error('iframe body not found')

        // Let the browser finish layout before capturing.
        await new Promise(r => setTimeout(r, 80))

        const canvas = await html2canvas(body, {
          scale,
          useCORS: true,
          backgroundColor: '#ffffff',
          logging: false,
          // Operate only inside the iframe's document, never touching parent.
          windowWidth: width,
          windowHeight: body.scrollHeight,
        })
        resolve(canvas)
      } catch (err) {
        reject(err)
      } finally {
        document.body.removeChild(iframe)
      }
    }

    // srcdoc keeps the iframe in a completely pristine browsing context.
    iframe.srcdoc = html
  })
}

// ─── Binarize canvas to pure black/white for thermal printing darkness ─────────
// Thermal printers print anti-aliased gray pixels as light dots. Converting all
// pixels to pure black or pure white gives dense, dark output matching the
// printer's own test-print quality.

export function binarizeCanvas(canvas: HTMLCanvasElement, threshold = 150): HTMLCanvasElement {
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const data = imageData.data
  for (let i = 0; i < data.length; i += 4) {
    const luminance = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
    const val = luminance < threshold ? 0 : 255
    data[i] = val
    data[i + 1] = val
    data[i + 2] = val
  }
  ctx.putImageData(imageData, 0, 0)
  return canvas
}

// ─── Tauri-native receipt printing ───────────────────────────────────────────

async function printReceiptViaTauri(order: any, printerName: string, settings: ReceiptSettings, barcodeSvg: string) {
  if (!printerName) {
    throw new Error('No printer selected. Please select a printer before printing.')
  }

  const html = buildReceiptHtml(order, settings, barcodeSvg)
  const pageWidthPx = Math.round((settings.layout.page_width || 80) * 3.78)
  const canvas = await renderHtmlToCanvas(html, pageWidthPx, 3)
  binarizeCanvas(canvas)
  const base64 = canvas.toDataURL('image/png').replace(/^data:image\/png;base64,/, '')

  const result = await tauriInvoke<string>('print_image_to_printer', {
    imageBase64: base64,
    printerName,
  })
  console.log('[Tauri print]', result)
}


// ─── Public API ───────────────────────────────────────────────────────────────

export const printReceipt = async (order: any, printerName?: string) => {
  // Fetch receipt settings and generate barcode SVG first
  const settings = await fetchReceiptSettings()
  const barcodeValue = String(order.order_number ?? order.id ?? '')
  const barcodeSvg = settings.display.show_barcode ? generateBarcodeSvg(barcodeValue) : ''

  // When running inside the Tauri desktop app, bypass window.print() entirely
  // and send directly to the selected printer via the Rust back-end.
  if (isTauri() && printerName) {
    await printReceiptViaTauri(order, printerName, settings, barcodeSvg)
    return
  }

  // ── Fallback: browser window.print() via hidden iframe ──────────────────
  const iframe = document.createElement('iframe')
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;'
  document.body.appendChild(iframe)

  const content = buildReceiptHtml(order, settings, barcodeSvg)
  const doc = iframe.contentWindow?.document
  if (doc) {
    doc.open()
    doc.write(content)
    doc.close()

    iframe.onload = () => {
      try {
        iframe.contentWindow?.focus()
        iframe.contentWindow?.print()
      } catch (e) {
        console.error('Print failed', e)
      }
      setTimeout(() => {
        try { document.body.removeChild(iframe) } catch { /* ignore */ }
      }, 1000)
    }
  }
}

// ─── Invoice fetch helpers (unchanged) ───────────────────────────────────────

async function fetchInvoiceHtmlDoc(order: any): Promise<{ htmlDoc: string; pdfFileName: string } | null> {
  const id = Number(order?.id)
  if (!Number.isFinite(id) || id < 1) return null

  try {
    const res = await fetch(`/api/pos/orders/${id}/invoice-html`, { method: 'GET' })
    if (!res.ok) return null
    const json = (await res.json()) as any
    if (!json?.ok || typeof json?.htmlDoc !== 'string') return null
    return {
      htmlDoc: String(json.htmlDoc),
      pdfFileName: typeof json.pdfFileName === 'string' ? String(json.pdfFileName) : 'invoice.pdf',
    }
  } catch {
    return null
  }
}

function createHiddenIframe(): HTMLIFrameElement {
  const iframe = document.createElement('iframe')
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;'
  document.body.appendChild(iframe)
  return iframe
}

function writeIframeDoc(iframe: HTMLIFrameElement, htmlDoc: string) {
  const doc = iframe.contentWindow?.document
  if (!doc) return
  doc.open()
  doc.write(htmlDoc)
  doc.close()
}

export const printInvoice = async (order: any, printerName?: string) => {
  const rendered = await fetchInvoiceHtmlDoc(order)
  const htmlDoc = rendered?.htmlDoc
  if (!htmlDoc) {
    console.error('printInvoice: failed to load saved invoice template')
    return
  }

  // When inside Tauri, capture the invoice HTML and print directly.
  if (isTauri() && printerName) {
    const canvas = await renderHtmlToCanvas(htmlDoc, 794, 2)
    const base64 = canvas.toDataURL('image/png').replace(/^data:image\/png;base64,/, '')
    const result = await tauriInvoke<string>('print_image_to_printer', {
      imageBase64: base64,
      printerName,
    })
    console.log('[Tauri invoice print]', result)
    return
  }

  const iframe = createHiddenIframe()
  writeIframeDoc(iframe, htmlDoc)

  iframe.onload = () => {
    try {
      iframe.contentWindow?.focus()
      iframe.contentWindow?.print()
    } catch (e) {
      console.error('Print failed', e)
    }

    setTimeout(() => {
      try { document.body.removeChild(iframe) } catch { /* ignore */ }
    }, 1000)
  }
}

export const downloadInvoicePdf = async (order: any) => {
  const rendered = await fetchInvoiceHtmlDoc(order)
  const htmlDoc = rendered?.htmlDoc
  const pdfFileName = rendered?.pdfFileName || 'invoice.pdf'
  if (!htmlDoc) {
    console.error('downloadInvoicePdf: failed to load saved invoice template')
    return
  }

  const iframe = createHiddenIframe()
  writeIframeDoc(iframe, htmlDoc)

  await new Promise<void>(resolve => {
    iframe.onload = () => resolve()
  })

  try {
    const doc = iframe.contentDocument
    const body = doc?.body
    if (!body) return

    const canvas = await html2canvas(body, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
    })

    const imgData = canvas.toDataURL('image/png')
    const pdf = new jsPDF({ orientation: 'p', unit: 'pt', format: 'a4', compress: true })

    const pageWidth = pdf.internal.pageSize.getWidth()
    const pageHeight = pdf.internal.pageSize.getHeight()
    const imgWidth = pageWidth
    const imgHeight = (canvas.height * imgWidth) / canvas.width

    pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight)

    let remaining = imgHeight - pageHeight
    while (remaining > 1) {
      pdf.addPage()
      const y = -(imgHeight - remaining)
      pdf.addImage(imgData, 'PNG', 0, y, imgWidth, imgHeight)
      remaining -= pageHeight
    }

    const name = (pdfFileName || 'invoice.pdf').trim()
    pdf.save(name.toLowerCase().endsWith('.pdf') ? name : `${name}.pdf`)
  } catch (e) {
    console.error('downloadInvoicePdf: failed', e)
  } finally {
    setTimeout(() => {
      try { document.body.removeChild(iframe) } catch { /* ignore */ }
    }, 200)
  }
}

