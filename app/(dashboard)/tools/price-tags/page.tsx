'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { getProducts, getProductsByIds } from '@/app/actions/products'
import { Combobox } from '@headlessui/react'
import { CheckIcon, ChevronUpDownIcon, TrashIcon, PrinterIcon } from '@heroicons/react/24/outline'
import JsBarcode from 'jsbarcode'
import { isTauri, tauriInvoke, listPrintersFromOS, renderHtmlToCanvas, binarizeCanvas } from '@/app/pos/utils/print'

// Types
interface Product {
    id: number
    name: string
    sku: string | null
    barcode: string | null
    price: number
}

interface PriceTagItem extends Product {
    quantity: number
}

interface PriceTagSettings {
    layout: {
        custom_paper_size: boolean
        print_on_roll_paper: boolean
        page_width: number
        page_height: number
        paper_size: string
        page_margin: number
        label_width: number
        label_height: number
        row_spacing: number
        column_spacing: number
    }
    display: {
        show_product_name: boolean
        show_price: boolean
        show_sku: boolean
        show_barcode: boolean
        show_tax_inclusive: boolean
        show_borders: boolean
        barcode_type: string
        product_name_size: number
        price_size: number
        barcode_size: number
        currency_symbol: string
    }
}

export default function PriceTagsPage() {
    // State
    const [selectedProducts, setSelectedProducts] = useState<PriceTagItem[]>([])
    const [query, setQuery] = useState('')
    const [filteredProducts, setFilteredProducts] = useState<Product[]>([])
    const [settings, setSettings] = useState<PriceTagSettings>({
        layout: {
            custom_paper_size: false,
            print_on_roll_paper: true,
            page_width: 80,
            page_height: 297,
            paper_size: 'Thermal',
            page_margin: 0,
            label_width: 30,
            label_height: 20,
            row_spacing: 1,
            column_spacing: 0
        },
        display: {
            show_product_name: true,
            show_price: true,
            show_sku: false,
            show_barcode: true,
            show_tax_inclusive: false,
            show_borders: true,
            barcode_type: 'CODE128',
            product_name_size: 6,
            price_size: 8,
            barcode_size: 1,
            currency_symbol: 'Rs.'
        }
    })

    // Printer state (Tauri direct printing)
    const [printers, setPrinters] = useState<string[]>([])
    const [selectedPrinter, setSelectedPrinter] = useState<string>('')
    const [isPrinting, setIsPrinting] = useState(false)
    const [useTauriPrint, setUseTauriPrint] = useState(false)

    useEffect(() => {
        if (!isTauri()) return
        setUseTauriPrint(true)
        const loadPrinters = async () => {
            const list = await listPrintersFromOS()
            setPrinters(list)
            const saved = localStorage.getItem('pos_selected_printer')
            if (saved && list.includes(saved)) setSelectedPrinter(saved)
            else if (list.length > 0) setSelectedPrinter(list[0])
        }
        loadPrinters()
    }, [])

    // Search Products
    useEffect(() => {
        const fetchProducts = async () => {
            if (query.length < 2) return
            const res = await getProducts({ search: query, limit: 10 })
            if (res.success && res.products) {
                setFilteredProducts(res.products as Product[])
            }
        }
        const timer = setTimeout(fetchProducts, 300)
        return () => clearTimeout(timer)
    }, [query])

    // Prefill from GRN flow (localStorage)
    useEffect(() => {
        const loadFromGrn = async () => {
            try {
                const raw = window.localStorage.getItem('grn_price_tag_data')
                if (!raw) return
                const parsed = JSON.parse(raw)
                const productQuantities: Array<{ product_id: number, quantity: number }> = parsed?.product_quantities || []
                if (!Array.isArray(productQuantities) || productQuantities.length === 0) return

                const ids = productQuantities.map(p => Number(p.product_id)).filter(n => !Number.isNaN(n))
                const res = await getProductsByIds(ids)
                if (!res.success || !res.products) return

                const qtyById = new Map<number, number>()
                for (const pq of productQuantities) {
                    const id = Number(pq.product_id)
                    const qty = Number(pq.quantity)
                    if (!Number.isNaN(id) && !Number.isNaN(qty) && qty > 0) qtyById.set(id, qty)
                }

                const products = res.products as Product[]
                const items: PriceTagItem[] = products.map((p) => ({
                    ...p,
                    quantity: qtyById.get(p.id) ?? 1
                }))

                if (items.length > 0) setSelectedProducts(items)

                // one-time consumption like Laravel session()->pull()
                window.localStorage.removeItem('grn_price_tag_data')
            } catch {
                // ignore
            }
        }

        loadFromGrn()
        // run once
    }, [])

    const addProduct = (product: Product) => {
        if (selectedProducts.find(p => p.id === product.id)) return
        setSelectedProducts([...selectedProducts, { ...product, quantity: 10 }])
        setQuery('')
    }

    const removeProduct = (id: number) => {
        setSelectedProducts(selectedProducts.filter(p => p.id !== id))
    }

    const updateQuantity = (id: number, quantity: number) => {
        setSelectedProducts(selectedProducts.map(p => p.id === id ? { ...p, quantity } : p))
    }

    const updateLayout = (field: keyof PriceTagSettings['layout'], value: boolean | string | number) => {
        setSettings(prev => {
            const layout = { ...prev.layout, [field]: value }
            
            // Auto-set dimensions for presets
            if (field === 'paper_size') {
                if (value === 'A4') { layout.page_width = 210; layout.page_height = 297; layout.print_on_roll_paper = false }
                if (value === 'A5') { layout.page_width = 148; layout.page_height = 210; layout.print_on_roll_paper = false }
                if (value === 'Letter') { layout.page_width = 216; layout.page_height = 279; layout.print_on_roll_paper = false }
                if (value === 'Thermal') { layout.page_width = 80; layout.print_on_roll_paper = true; layout.label_width = 30; layout.column_spacing = 0 }
            }
            if (field === 'custom_paper_size' && value === false) {
                 if (layout.paper_size === 'A4') { layout.page_width = 210; layout.page_height = 297 }
                 if (layout.paper_size === 'A5') { layout.page_width = 148; layout.page_height = 210 }
                 if (layout.paper_size === 'Letter') { layout.page_width = 216; layout.page_height = 279 }
                 if (layout.paper_size === 'Thermal') { layout.page_width = 80; layout.print_on_roll_paper = true }
            }

            return { ...prev, layout }
        })
    }

    const updateDisplay = (field: keyof PriceTagSettings['display'], value: boolean | string | number) => {
        setSettings(prev => ({
            ...prev,
            display: { ...prev.display, [field]: value }
        }))
    }

    // Generate flattened list of tags for preview/print
    const tags = selectedProducts.flatMap(product => 
        Array(product.quantity).fill(product)
    ) as PriceTagItem[]

    // ─── Pixel conversion: 96 DPI = 3.78 px/mm ───
    const MM_TO_PX = 3.78
    // For hi-res Tauri printing we render at 3× scale
    const PRINT_SCALE = 3

    const generateBarcodeSvg = useCallback((value: string) => {
        try {
            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
            JsBarcode(svg, value, {
                format: settings.display.barcode_type || 'CODE128',
                width: settings.display.barcode_size || 1,
                height: 15,
                displayValue: false,
                margin: 0,
            })
            return svg.outerHTML
        } catch { return '' }
    }, [settings.display.barcode_type, settings.display.barcode_size])

    /** Build HTML for a single label at exact pixel dimensions */
    const buildSingleLabelHtml = useCallback((tag: PriceTagItem, widthPx: number, heightPx: number): string => {
        const nameHtml = settings.display.show_product_name
            ? `<div style="font-size:${settings.display.product_name_size}pt;font-weight:700;line-height:1;text-align:center;width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${tag.name}</div>`
            : ''
        const priceHtml = settings.display.show_price
            ? `<div style="font-size:${settings.display.price_size}pt;font-weight:700;white-space:nowrap;line-height:1;">${settings.display.currency_symbol} ${tag.price}</div>`
            : ''
        const barcodeHtml = settings.display.show_barcode && tag.barcode
            ? `<div style="display:flex;justify-content:center;width:100%;align-items:center;flex-shrink:0;">${generateBarcodeSvg(tag.barcode).replace('<svg', '<svg style="max-width:100%;height:auto;"')}</div>`
            : ''
        const skuHtml = settings.display.show_sku && tag.sku
            ? `<div style="font-size:5pt;color:#333;line-height:1;">${tag.sku}</div>`
            : ''

        return `<div style="
            width:${widthPx}px;
            height:${heightPx}px;
            border:${settings.display.show_borders ? '1px solid #000' : 'none'};
            box-sizing:border-box;
            display:flex;
            flex-direction:column;
            align-items:center;
            justify-content:center;
            padding:1px;
            overflow:hidden;
            background:#fff;
            color:#000;
            font-family:Arial,Helvetica,sans-serif;
            page-break-inside:avoid;
        ">${nameHtml}${priceHtml}${barcodeHtml}${skuHtml}</div>`
    }, [settings.display, generateBarcodeSvg])

    /** Build full-page HTML containing all labels, pixel-based for canvas capture */
    const buildAllLabelsHtml = useCallback((): { html: string; widthPx: number } => {
        const labelWPx = Math.round(settings.layout.label_width * MM_TO_PX)
        const labelHPx = Math.round(settings.layout.label_height * MM_TO_PX)
        const rowGapPx = Math.round(settings.layout.row_spacing * MM_TO_PX)
        const pageWidthPx = Math.round(settings.layout.page_width * MM_TO_PX)
        const marginPx = Math.round(settings.layout.page_margin * MM_TO_PX)

        const labelsHtml = tags.map(tag => buildSingleLabelHtml(tag, labelWPx, labelHPx)).join('')

        const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"/>
<style>
  * { box-sizing:border-box; margin:0; padding:0; }
  body { background:#fff; width:${pageWidthPx}px; padding:${marginPx}px; font-family:Arial,Helvetica,sans-serif; }
  .labels { display:flex; flex-direction:column; align-items:center; gap:${rowGapPx}px; }
</style></head>
<body><div class="labels">${labelsHtml}</div></body></html>`

        return { html, widthPx: pageWidthPx }
    }, [tags, settings.layout, buildSingleLabelHtml])

    // ─── Preview: render label HTML into iframes for pixel-perfect preview ───
    const previewRefs = useRef<(HTMLIFrameElement | null)[]>([])

    useEffect(() => {
        const previewTags = tags.slice(0, 10)
        const labelWPx = Math.round(settings.layout.label_width * MM_TO_PX)
        const labelHPx = Math.round(settings.layout.label_height * MM_TO_PX)

        previewTags.forEach((tag, i) => {
            const iframe = previewRefs.current[i]
            if (!iframe) return
            const labelHtml = `<!DOCTYPE html><html><head><meta charset="UTF-8"/>
<style>*{box-sizing:border-box;margin:0;padding:0;}body{background:#fff;overflow:hidden;}</style></head>
<body>${buildSingleLabelHtml(tag, labelWPx, labelHPx)}</body></html>`
            iframe.srcdoc = labelHtml
        })
    }, [tags, settings, buildSingleLabelHtml])

    const handlePrint = async () => {
        if (tags.length === 0) return

        const { html, widthPx } = buildAllLabelsHtml()

        // Tauri direct printing: render to image and send to printer
        if (useTauriPrint && selectedPrinter) {
            setIsPrinting(true)
            try {
                const canvas = await renderHtmlToCanvas(html, widthPx, PRINT_SCALE)
                binarizeCanvas(canvas)
                const base64 = canvas.toDataURL('image/png').replace(/^data:image\/png;base64,/, '')
                await tauriInvoke<string>('print_image_to_printer', {
                    imageBase64: base64,
                    printerName: selectedPrinter,
                })
            } catch (e) {
                console.error('Tauri label print failed:', e)
            } finally {
                setIsPrinting(false)
            }
            return
        }

        // Fallback: browser window.print() — use mm units for CSS @page
        const isRollPaper = settings.layout.print_on_roll_paper || settings.layout.paper_size === 'Thermal'
        let pageSize: string
        if (isRollPaper) {
            const totalHeight = (tags.length * settings.layout.label_height)
                + (Math.max(0, tags.length - 1) * settings.layout.row_spacing)
                + (2 * settings.layout.page_margin)
            pageSize = `${settings.layout.page_width}mm ${totalHeight}mm`
        } else if (settings.layout.paper_size === 'Custom') {
            pageSize = `${settings.layout.page_width}mm ${settings.layout.page_height}mm`
        } else {
            pageSize = settings.layout.paper_size
        }

        const labelWMm = settings.layout.label_width
        const labelHMm = settings.layout.label_height

        const browserLabelsHtml = tags.map((tag) => {
            const nameHtml = settings.display.show_product_name
                ? `<div style="font-size:${settings.display.product_name_size}pt;font-weight:700;line-height:1;text-align:center;width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${tag.name}</div>`
                : ''
            const priceHtml = settings.display.show_price
                ? `<div style="font-size:${settings.display.price_size}pt;font-weight:700;white-space:nowrap;line-height:1;">${settings.display.currency_symbol} ${tag.price}</div>`
                : ''
            const barcodeHtml = settings.display.show_barcode && tag.barcode
                ? `<div style="display:flex;justify-content:center;width:100%;align-items:center;flex-shrink:0;">${generateBarcodeSvg(tag.barcode).replace('<svg', '<svg style="max-width:100%;height:auto;"')}</div>`
                : ''
            const skuHtml = settings.display.show_sku && tag.sku
                ? `<div style="font-size:5pt;color:#333;line-height:1;">${tag.sku}</div>`
                : ''
            return `<div style="
                width:${labelWMm}mm;height:${labelHMm}mm;
                border:${settings.display.show_borders ? '1px solid #000' : 'none'};
                box-sizing:border-box;display:flex;flex-direction:column;
                align-items:center;justify-content:center;padding:1px;
                overflow:hidden;color:#000;font-family:Arial,Helvetica,sans-serif;
                page-break-inside:avoid;margin-bottom:${settings.layout.row_spacing}mm;
            ">${nameHtml}${priceHtml}${barcodeHtml}${skuHtml}</div>`
        }).join('')

        const printHtml = `<!DOCTYPE html><html><head><meta charset="UTF-8"/>
<style>
  @page { size: ${pageSize}; margin: 0; }
  * { box-sizing:border-box; margin:0; padding:0; }
  body { background:#fff; font-family:Arial,Helvetica,sans-serif; padding:${settings.layout.page_margin}mm; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
  .labels { display:flex; flex-direction:column; align-items:center; }
</style></head>
<body><div class="labels">${browserLabelsHtml}</div></body></html>`

        const iframe = document.createElement('iframe')
        iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;'
        document.body.appendChild(iframe)
        const doc = iframe.contentWindow?.document
        if (doc) {
            doc.open()
            doc.write(printHtml)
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

    return (
        <div className="min-h-screen">
            <div className="no-print space-y-6">
                <div className="flex justify-between items-center">
                    <div>
                        <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">Price Tags</h1>
                        <p className="text-sm text-zinc-500 dark:text-zinc-400">Generate and print product barcode labels</p>
                    </div>
                    <div className="flex items-center space-x-3">
                        {useTauriPrint && printers.length > 0 && (
                            <select
                                value={selectedPrinter}
                                onChange={(e) => {
                                    setSelectedPrinter(e.target.value)
                                    localStorage.setItem('pos_selected_printer', e.target.value)
                                }}
                                className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 py-2 px-3 text-sm text-zinc-900 dark:text-white"
                            >
                                {printers.map(p => <option key={p} value={p}>{p}</option>)}
                            </select>
                        )}
                        <button 
                            onClick={handlePrint}
                            disabled={tags.length === 0 || isPrinting}
                            className="flex items-center space-x-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <PrinterIcon className="w-5 h-5" />
                            <span>{isPrinting ? 'Printing...' : 'Print Labels'}</span>
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Settings & Selection (2 cols) */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Product Selection */}
                        <div className="bg-white dark:bg-zinc-900 p-6 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700">
                             <h2 className="text-lg font-semibold text-zinc-900 dark:text-white mb-4">Product Selection</h2>
                             
                             <div className="relative mb-4">
                                <Combobox onChange={(val: Product | null) => val && addProduct(val)}>
                                    <div className="relative">
                                        <Combobox.Input
                                            className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 py-2 pl-3 pr-10 text-sm leading-5 text-zinc-900 dark:text-white focus:ring-1 focus:ring-emerald-500"
                                            displayValue={(product: Product) => product?.name || ''}
                                            onChange={(event) => setQuery(event.target.value)}
                                            placeholder="Search products by name or SKU..."
                                        />
                                        <Combobox.Button className="absolute inset-y-0 right-0 flex items-center pr-2">
                                            <ChevronUpDownIcon className="h-5 w-5 text-zinc-400" aria-hidden="true" />
                                        </Combobox.Button>
                                    </div>
                                    <Combobox.Options className="absolute mt-1 max-h-60 w-full overflow-auto rounded-md bg-white dark:bg-zinc-800 py-1 text-base shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none sm:text-sm z-10">
                                        {filteredProducts.length === 0 && query !== '' ? (
                                            <div className="relative cursor-default select-none py-2 px-4 text-zinc-700 dark:text-zinc-300">
                                                Nothing found.
                                            </div>
                                        ) : (
                                            filteredProducts.map((product) => (
                                                <Combobox.Option
                                                    key={product.id}
                                                    className={({ active }) =>
                                                        `relative cursor-default select-none py-2 pl-10 pr-4 ${
                                                            active ? 'bg-emerald-600 text-white' : 'text-zinc-900 dark:text-white'
                                                        }`
                                                    }
                                                    value={product}
                                                >
                                                    {({ selected, active }) => (
                                                        <>
                                                            <span className={`block truncate ${selected ? 'font-medium' : 'font-normal'}`}>
                                                                {product.name} ({product.price})
                                                            </span>
                                                            {selected ? (
                                                                <span className={`absolute inset-y-0 left-0 flex items-center pl-3 ${active ? 'text-white' : 'text-emerald-600'}`}>
                                                                    <CheckIcon className="h-5 w-5" aria-hidden="true" />
                                                                </span>
                                                            ) : null}
                                                        </>
                                                    )}
                                                </Combobox.Option>
                                            ))
                                        )}
                                    </Combobox.Options>
                                </Combobox>
                             </div>

                             {/* Selected Products Table */}
                             {selectedProducts.length > 0 && (
                                 <div className="overflow-x-auto">
                                     <table className="w-full text-sm text-left">
                                         <thead className="text-xs text-zinc-500 uppercase bg-zinc-50 dark:bg-zinc-800 dark:text-zinc-400">
                                             <tr>
                                                 <th className="px-4 py-3">Product</th>
                                                 <th className="px-4 py-3 w-32">Quantity</th>
                                                 <th className="px-4 py-3 w-10"></th>
                                             </tr>
                                         </thead>
                                         <tbody>
                                             {selectedProducts.map(product => (
                                                 <tr key={product.id} className="border-b dark:border-zinc-700">
                                                     <td className="px-4 py-3 font-medium text-zinc-900 dark:text-white">
                                                         {product.name}
                                                         <div className="text-xs text-zinc-500">{product.sku}</div>
                                                     </td>
                                                     <td className="px-4 py-3">
                                                         <input 
                                                             type="number" 
                                                             min="1"
                                                             value={product.quantity}
                                                             onChange={(e) => updateQuantity(product.id, parseInt(e.target.value))}
                                                             className="w-full rounded border-zinc-300 dark:border-zinc-700 p-1"
                                                         />
                                                     </td>
                                                     <td className="px-4 py-3 text-right">
                                                         <button 
                                                             onClick={() => removeProduct(product.id)}
                                                             className="text-red-600 hover:text-red-900 p-1"
                                                         >
                                                             <TrashIcon className="w-5 h-5" />
                                                         </button>
                                                     </td>
                                                 </tr>
                                             ))}
                                         </tbody>
                                     </table>
                                 </div>
                             )}
                        </div>

                         {/* Preview — pixel-perfect via iframes rendering the exact same HTML as print */}
                        <div className="bg-zinc-100 dark:bg-zinc-800 p-4 rounded-xl border border-zinc-200 dark:border-zinc-700 overflow-auto max-h-[500px]">
                              <h3 className="text-sm font-semibold text-zinc-500 dark:text-zinc-400 mb-3 uppercase tracking-wider">Preview (First 10 tags)</h3>
                              <div className="flex flex-col items-center gap-1">
                                  {tags.slice(0, 10).map((_, i) => (
                                      <iframe
                                        key={i}
                                        ref={el => { previewRefs.current[i] = el }}
                                        style={{
                                            width: `${Math.round(settings.layout.label_width * MM_TO_PX)}px`,
                                            height: `${Math.round(settings.layout.label_height * MM_TO_PX)}px`,
                                            border: 'none',
                                            display: 'block',
                                            overflow: 'hidden',
                                        }}
                                        title={`Label preview ${i + 1}`}
                                      />
                                  ))}
                              </div>
                        </div>
                    </div>

                    {/* Settings Sidebar */}
                    <div className="space-y-6">
                        {/* Layout Config */}
                         <div className="bg-white dark:bg-zinc-900 p-6 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700 space-y-4">
                            <h2 className="text-lg font-semibold text-zinc-900 dark:text-white border-b border-zinc-200 dark:border-zinc-700 pb-2">Layout</h2>
                            
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">Paper Size</label>
                                    <select 
                                        value={settings.layout.paper_size}
                                        onChange={(e) => updateLayout('paper_size', e.target.value)}
                                        className="w-full rounded border-zinc-300 dark:border-zinc-700 p-2 text-sm"
                                    >
                                        <option value="Thermal">Thermal (80mm roll)</option>
                                        <option value="A4">A4</option>
                                        <option value="A5">A5</option>
                                        <option value="Letter">Letter</option>
                                        <option value="Custom">Custom</option>
                                    </select>
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        <label className="block text-xs font-medium text-zinc-500 mb-1">Label W (mm)</label>
                                        <input type="number" value={settings.layout.label_width} onChange={(e) => updateLayout('label_width', Number(e.target.value))} className="w-full rounded border-zinc-300 p-2 text-sm" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-zinc-500 mb-1">Label H (mm)</label>
                                        <input type="number" value={settings.layout.label_height} onChange={(e) => updateLayout('label_height', Number(e.target.value))} className="w-full rounded border-zinc-300 p-2 text-sm" />
                                    </div>
                                </div>
                                 <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        <label className="block text-xs font-medium text-zinc-500 mb-1">Row Space</label>
                                        <input type="number" value={settings.layout.row_spacing} onChange={(e) => updateLayout('row_spacing', Number(e.target.value))} className="w-full rounded border-zinc-300 p-2 text-sm" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-zinc-500 mb-1">Col Space</label>
                                        <input type="number" value={settings.layout.column_spacing} onChange={(e) => updateLayout('column_spacing', Number(e.target.value))} className="w-full rounded border-zinc-300 p-2 text-sm" />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-zinc-500 mb-1">Page Margin (mm)</label>
                                    <input type="number" value={settings.layout.page_margin} onChange={(e) => updateLayout('page_margin', Number(e.target.value))} className="w-full rounded border-zinc-300 p-2 text-sm" />
                                </div>
                            </div>
                        </div>

                        {/* Display Config */}
                        <div className="bg-white dark:bg-zinc-900 p-6 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700 space-y-4">
                            <h2 className="text-lg font-semibold text-zinc-900 dark:text-white border-b border-zinc-200 dark:border-zinc-700 pb-2">Display</h2>
                            
                            <div className="space-y-2">
                                 {[
                                     ['show_product_name', 'Show Name'],
                                     ['show_price', 'Show Price'],
                                     ['show_sku', 'Show SKU'],
                                     ['show_barcode', 'Show Barcode'],
                                     ['show_borders', 'Show Borders'],
                                     ['show_tax_inclusive', 'Tax Inclusive']
                                 ].map(([key, label]) => (
                                     <div key={key} className="flex items-center space-x-2">
                                         <input 
                                             type="checkbox" 
                                             checked={(settings.display as unknown as Record<string, boolean>)[key]} 
                                             onChange={(e) => updateDisplay(key as keyof PriceTagSettings['display'], e.target.checked)}
                                             className="rounded text-emerald-600 focus:ring-emerald-500" 
                                         />
                                         <label className="text-sm text-zinc-700 dark:text-zinc-300">{label}</label>
                                     </div>
                                 ))}
                            </div>
                            
                            <div className="space-y-2 pt-2 border-t border-zinc-100">
                                <div>
                                    <label className="block text-xs font-medium text-zinc-500 mb-1">Name Size (pt)</label>
                                    <input type="number" value={settings.display.product_name_size} onChange={(e) => updateDisplay('product_name_size', Number(e.target.value))} className="w-full rounded border-zinc-300 p-2 text-sm" />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-zinc-500 mb-1">Price Size (pt)</label>
                                    <input type="number" value={settings.display.price_size} onChange={(e) => updateDisplay('price_size', Number(e.target.value))} className="w-full rounded border-zinc-300 p-2 text-sm" />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

        </div>
    )
}
