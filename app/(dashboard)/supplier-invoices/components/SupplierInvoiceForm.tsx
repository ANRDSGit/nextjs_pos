'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'motion/react'
import {
  X,
  Receipt,
  Truck,
  Calendar,
  Package,
  Plus,
  Trash2,
  ChevronDown,
  DollarSign,
  Search,
  Loader2,
  FileText,
  Hash,
  ScrollText,
  CreditCard,
  ArrowRight,
  Banknote,
  Percent,
} from 'lucide-react'
import { createSupplierInvoice } from '@/app/actions/supplier-invoices'
import { getSupplierProducts, type SupplierProductItem } from '@/app/actions/purchase-orders'
import { getBusinessSettings } from '@/app/actions/settings'
import { toast } from 'sonner'

type SupplierRow = { id: number; name: string }

type InvoiceItemUI = {
  key: string
  product_id: number | null
  variation_id: number | null
  product_name: string
  sku: string
  description: string
  quantity: number
  unit_price_net: number
  vat_rate: number
}

type InvoiceChargeUI = {
  key: string
  name: string
  amount_net: number
  vat_rate: number
  allocation_method: 'BY_VALUE' | 'BY_QTY'
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

interface SupplierInvoiceFormModalProps {
  isOpen: boolean
  onClose: () => void
  suppliers: SupplierRow[]
}

const inputCls =
  'w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-zinc-100 text-sm px-3.5 py-2.5 outline-none transition-all duration-200 focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500/50 placeholder-zinc-400 dark:placeholder-zinc-500'

const selectCls =
  'w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-zinc-100 text-sm px-3.5 py-2.5 outline-none transition-all duration-200 focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500/50'

function Section({
  title,
  icon: Icon,
  children,
  defaultOpen = true,
  badge,
}: {
  title: string
  icon: React.ElementType
  children: React.ReactNode
  defaultOpen?: boolean
  badge?: string | number
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="border border-zinc-200 dark:border-zinc-700 rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-3 px-5 py-3.5 bg-zinc-50/50 dark:bg-zinc-800/30 hover:bg-zinc-100/50 dark:hover:bg-zinc-800/50 transition-colors"
      >
        <div className="p-1.5 rounded-lg bg-violet-500/10">
          <Icon className="w-4 h-4 text-violet-600 dark:text-violet-400" strokeWidth={1.8} />
        </div>
        <span className="text-sm font-semibold text-zinc-900 dark:text-white flex-1 text-left">{title}</span>
        {badge !== undefined && (
          <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-400">
            {badge}
          </span>
        )}
        <motion.div animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }}>
          <ChevronDown className="w-4 h-4 text-zinc-400" />
        </motion.div>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            style={{ overflow: 'hidden' }}
          >
            <div className="px-5 py-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default function SupplierInvoiceFormModal({ isOpen, onClose, suppliers }: SupplierInvoiceFormModalProps) {
  const router = useRouter()

  const [isLoading, setIsLoading] = useState(false)
  const [selectedSupplier, setSelectedSupplier] = useState<number | null>(null)

  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [invoiceDate, setInvoiceDate] = useState('')
  const [dueDate, setDueDate] = useState('')

  const [baseCurrency, setBaseCurrency] = useState('USD')
  const [currencyCode, setCurrencyCode] = useState('USD')
  const [exchangeRate, setExchangeRate] = useState(1)

  const [notes, setNotes] = useState('')

  const [vatTreatment, setVatTreatment] = useState<'DEFAULT' | 'RECLAIMABLE' | 'NON_RECLAIMABLE'>('DEFAULT')
  const [defaultChargeAllocation, setDefaultChargeAllocation] = useState<'BY_VALUE' | 'BY_QTY'>('BY_VALUE')

  const [linkedPoIds, setLinkedPoIds] = useState<number[]>([])

  const [supplierProducts, setSupplierProducts] = useState<SupplierProductItem[]>([])
  const [loadingProducts, setLoadingProducts] = useState(false)
  const [productSearch, setProductSearch] = useState('')
  const [items, setItems] = useState<InvoiceItemUI[]>([])
  const [charges, setCharges] = useState<InvoiceChargeUI[]>([])

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [onClose])

  useEffect(() => {
    if (isOpen) {
      let cleanupTimer: number | null = null

      setSelectedSupplier(null)
      setSupplierProducts([])
      setItems([])
      setCharges([])
      setInvoiceNumber('')
      setInvoiceDate('')
      setDueDate('')
      setNotes('')
      setVatTreatment('DEFAULT')
      setDefaultChargeAllocation('BY_VALUE')
      setProductSearch('')
      setLinkedPoIds([])
      ;(async () => {
        const bs = await getBusinessSettings()
        const ccy = (bs as any)?.currency ? String((bs as any).currency) : 'USD'
        setBaseCurrency(ccy)
        setCurrencyCode(ccy)
        setExchangeRate(1)

        const alloc = (bs as any)?.supplier_invoice_charge_allocation_default
        if (alloc === 'BY_QTY' || alloc === 'BY_VALUE') setDefaultChargeAllocation(alloc)
      })()

      // Prefill from Purchase Order (if present)
      // NOTE: In Next.js dev (React StrictMode), effects can run twice (mount -> unmount -> mount).
      // Avoid removing the payload immediately.
      const storageKey = 'supplier_invoice_from_po'
      const raw = sessionStorage.getItem(storageKey)
      if (raw) {
        try {
          const data = JSON.parse(raw)
          if (data?.supplier_id) setSelectedSupplier(Number(data.supplier_id))
          if (data?.po_id) setLinkedPoIds([Number(data.po_id)])

          if (Array.isArray(data?.items)) {
            const mapped: InvoiceItemUI[] = data.items
              .map((it: any) => ({
                key: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
                product_id: it?.product_id != null ? Number(it.product_id) : null,
                variation_id: it?.variation_id != null ? Number(it.variation_id) : null,
                product_name: String(it?.product_name || ''),
                sku: String(it?.variation_sku || it?.product_sku || ''),
                description: '',
                quantity: Number(it?.quantity || 0),
                unit_price_net: Number(it?.unit_cost || 0),
                vat_rate: 0,
              }))
              .filter((x: InvoiceItemUI) => Number.isFinite(x.quantity) && x.quantity > 0)

            if (mapped.length > 0) setItems(mapped)
          }
        } catch (e) {
          console.error('Failed to parse supplier_invoice_from_po payload', e)
        }

        cleanupTimer = window.setTimeout(() => {
          try {
            if (sessionStorage.getItem(storageKey) === raw) sessionStorage.removeItem(storageKey)
          } catch {
            // ignore
          }
        }, 250)
      }

      return () => {
        if (cleanupTimer != null) window.clearTimeout(cleanupTimer)
      }
    }
  }, [isOpen])

  useEffect(() => {
    if (!selectedSupplier) {
      setSupplierProducts([])
      return
    }
    ;(async () => {
      setLoadingProducts(true)
      try {
        const prods = await getSupplierProducts(selectedSupplier)
        setSupplierProducts(prods)
      } catch {
        setSupplierProducts([])
      } finally {
        setLoadingProducts(false)
      }
    })()
  }, [selectedSupplier])

  const filteredProducts = supplierProducts.filter((p) => {
    if (!productSearch) return true
    const term = productSearch.toLowerCase()
    return (
      p.product_name.toLowerCase().includes(term) ||
      (p.product_sku || '').toLowerCase().includes(term) ||
      (p.variation_sku || '').toLowerCase().includes(term)
    )
  })

  const addItem = (product: SupplierProductItem) => {
    const productId = product.type === 'product' ? product.id : product.product_id
    const variationId = product.type === 'variation' ? product.id : null

    setItems((prev) => {
      const existingIndex = prev.findIndex((p) => p.product_id === productId && (p.variation_id ?? null) === (variationId ?? null))
      if (existingIndex >= 0) {
        const existing = prev[existingIndex]
        const nextQty = existing.quantity + 1
        const next = [...prev]
        next[existingIndex] = { ...existing, quantity: nextQty }
        return next
      }
      return [
        ...prev,
        {
          key: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
          product_id: productId,
          variation_id: variationId,
          product_name: product.product_name,
          sku: product.variation_sku || product.product_sku || '',
          description:
            product.type === 'variation'
              ? `${product.size || ''} ${product.color || ''} ${product.material || ''}`.trim()
              : '',
          quantity: 1,
          unit_price_net: product.cost,
          vat_rate: 0,
        },
      ]
    })
  }

  const removeItem = (key: string) => setItems((prev) => prev.filter((i) => i.key !== key))

  const updateItem = (key: string, patch: Partial<Pick<InvoiceItemUI, 'quantity' | 'unit_price_net' | 'vat_rate'>>) => {
    setItems((prev) =>
      prev.map((i) => {
        if (i.key !== key) return i
        return {
          ...i,
          quantity: patch.quantity ?? i.quantity,
          unit_price_net: patch.unit_price_net ?? i.unit_price_net,
          vat_rate: patch.vat_rate ?? i.vat_rate,
        }
      })
    )
  }

  const addCharge = () => {
    setCharges((prev) => [
      ...prev,
      {
        key: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        name: 'Shipping',
        amount_net: 0,
        vat_rate: 0,
        allocation_method: defaultChargeAllocation,
      },
    ])
  }

  const removeCharge = (key: string) => setCharges((prev) => prev.filter((c) => c.key !== key))

  const updateCharge = (key: string, patch: Partial<Omit<InvoiceChargeUI, 'key'>>) => {
    setCharges((prev) => prev.map((c) => (c.key !== key ? c : { ...c, ...patch })))
  }

  const totals = useMemo(() => {
    const subtotalNet = items.reduce((sum, it) => sum + it.quantity * it.unit_price_net, 0)
    const itemsVat = items.reduce((sum, it) => sum + it.quantity * it.unit_price_net * (it.vat_rate / 100), 0)
    const chargesNet = charges.reduce((sum, c) => sum + c.amount_net, 0)
    const chargesVat = charges.reduce((sum, c) => sum + c.amount_net * (c.vat_rate / 100), 0)
    const tax = itemsVat + chargesVat
    const total = subtotalNet + chargesNet + tax
    return {
      subtotalNet: round2(subtotalNet),
      chargesNet: round2(chargesNet),
      tax: round2(tax),
      total: round2(total),
    }
  }, [charges, items])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!selectedSupplier) {
      toast.warning('Please select a supplier')
      return
    }
    if (!invoiceNumber.trim()) {
      toast.warning('Invoice number is required')
      return
    }
    if (items.length === 0) {
      toast.warning('Please add at least one item')
      return
    }
    if (currencyCode.trim().length !== 3) {
      toast.warning('Currency code must be 3 letters')
      return
    }
    if (!Number.isFinite(exchangeRate) || exchangeRate <= 0) {
      toast.warning('Exchange rate must be > 0')
      return
    }

    setIsLoading(true)
    try {
      const result = await createSupplierInvoice({
        supplier_id: selectedSupplier,
        invoice_number: invoiceNumber,
        invoice_date: invoiceDate || null,
        due_date: dueDate || null,
        currency_code: currencyCode,
        exchange_rate_to_base: exchangeRate,
        notes,
        vat_reclaimable_override:
          vatTreatment === 'DEFAULT' ? null : vatTreatment === 'RECLAIMABLE',
        linked_purchase_order_ids: linkedPoIds,
        items: items.map((it) => ({
          product_id: it.product_id,
          variation_id: it.variation_id,
          description: it.description || null,
          quantity: it.quantity,
          unit_price_net: it.unit_price_net,
          vat_rate: it.vat_rate,
        })),
        charges: charges.map((c) => ({
          name: c.name,
          amount_net: c.amount_net,
          vat_rate: c.vat_rate,
          allocation_method: c.allocation_method,
        })),
      })

      toast.success('Supplier invoice created successfully')
      onClose()
      router.push(`/supplier-invoices/${(result as any).id}`)
    } catch (err: any) {
      toast.error(err?.message || 'Failed to create supplier invoice')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
            onClick={onClose}
          />

          {/* Slide-in Panel from Right */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="fixed top-0 right-0 h-full w-full max-w-2xl bg-white dark:bg-zinc-900 shadow-2xl z-50 flex flex-col"
          >
            {/* Panel Header */}
            <div className="flex-none px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <motion.div
                    initial={{ scale: 0, rotate: -180 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', delay: 0.1, stiffness: 200 }}
                    className="p-2 rounded-xl bg-white/15 backdrop-blur-sm"
                  >
                    <Receipt className="w-5 h-5 text-white" strokeWidth={1.5} />
                  </motion.div>
                  <div>
                    <motion.h2
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.15 }}
                      className="text-lg font-bold text-white tracking-tight"
                    >
                      New Supplier Invoice
                    </motion.h2>
                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.2 }}
                      className="text-xs text-purple-200/80"
                    >
                      Create an invoice, then convert to GRN
                    </motion.p>
                  </div>
                </div>
                <motion.button
                  whileHover={{ scale: 1.1, rotate: 90 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={onClose}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition-colors"
                >
                  <X className="w-5 h-5 text-white" />
                </motion.button>
              </div>
            </div>

            {/* Panel Body */}
            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto flex flex-col">
              <div className="flex-1 p-6 space-y-5 overflow-y-auto">
                {/* Invoice Details */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 }}
                >
                  <Section title="Invoice Details" icon={FileText}>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1.5">
                          Supplier *
                        </label>
                        <select
                          required
                          value={selectedSupplier || ''}
                          onChange={(e) => setSelectedSupplier(Number(e.target.value) || null)}
                          className={selectCls}
                        >
                          <option value="">Select a supplier</option>
                          {suppliers.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1.5">
                          <Hash className="inline w-3 h-3 mr-1" />
                          Invoice Number *
                        </label>
                        <input
                          value={invoiceNumber}
                          onChange={(e) => setInvoiceNumber(e.target.value)}
                          className={inputCls}
                          placeholder="INV-001"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1.5">
                          <Calendar className="inline w-3 h-3 mr-1" />
                          Invoice Date
                        </label>
                        <input
                          type="date"
                          value={invoiceDate}
                          onChange={(e) => setInvoiceDate(e.target.value)}
                          className={inputCls}
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1.5">
                          <Calendar className="inline w-3 h-3 mr-1" />
                          Due Date
                        </label>
                        <input
                          type="date"
                          value={dueDate}
                          onChange={(e) => setDueDate(e.target.value)}
                          className={inputCls}
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1.5">
                          <Banknote className="inline w-3 h-3 mr-1" />
                          Currency
                        </label>
                        <input
                          value={currencyCode}
                          onChange={(e) => {
                            const v = e.target.value.toUpperCase()
                            setCurrencyCode(v)
                            if (v === baseCurrency) setExchangeRate(1)
                          }}
                          className={inputCls}
                          placeholder={baseCurrency}
                        />
                        <p className="mt-1 text-[10px] text-zinc-400">Base: {baseCurrency}</p>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1.5">
                          <Percent className="inline w-3 h-3 mr-1" />
                          VAT Treatment (for stock cost)
                        </label>
                        <select value={vatTreatment} onChange={(e) => setVatTreatment(e.target.value as any)} className={selectCls}>
                          <option value="DEFAULT">Use global default</option>
                          <option value="RECLAIMABLE">VAT reclaimable (cost uses NET)</option>
                          <option value="NON_RECLAIMABLE">VAT not reclaimable (cost uses GROSS)</option>
                        </select>
                        <p className="mt-1 text-[10px] text-zinc-400">This affects Supplier Invoice → GRN unit cost.</p>
                      </div>

                      {currencyCode !== baseCurrency && (
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1.5">
                            Exchange Rate to Base
                          </label>
                          <input
                            type="number"
                            step="0.000001"
                            value={exchangeRate}
                            onChange={(e) => setExchangeRate(Number(e.target.value))}
                            className={inputCls}
                          />
                        </div>
                      )}

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1.5">
                          <ScrollText className="inline w-3 h-3 mr-1" />
                          Notes
                        </label>
                        <textarea
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          rows={2}
                          className={inputCls + ' resize-none'}
                          placeholder="Optional notes..."
                        />
                      </div>
                    </div>
                  </Section>
                </motion.div>

                {/* Add Products */}
                {selectedSupplier && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 }}
                  >
                    <Section title="Add Products" icon={Package} badge={supplierProducts.length}>
                      <div className="relative mb-3">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                        <input
                          type="text"
                          placeholder="Search products..."
                          value={productSearch}
                          onChange={(e) => setProductSearch(e.target.value)}
                          className={inputCls + ' !pl-9'}
                        />
                      </div>

                      {loadingProducts ? (
                        <div className="flex items-center justify-center py-8">
                          <Loader2 className="w-5 h-5 animate-spin text-violet-500" />
                          <span className="ml-2 text-sm text-zinc-500">Loading products...</span>
                        </div>
                      ) : filteredProducts.length === 0 ? (
                        <div className="text-center py-6 text-sm text-zinc-400">
                          No products found for this supplier
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                          {filteredProducts.map((product) => (
                            <motion.button
                              key={`${product.type}-${product.id}`}
                              type="button"
                              whileHover={{ scale: 1.02 }}
                              whileTap={{ scale: 0.98 }}
                              onClick={() => addItem(product)}
                              className="text-left p-3 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:border-violet-300 dark:hover:border-violet-700 hover:bg-violet-50/50 dark:hover:bg-violet-900/10 transition-all duration-200 group"
                            >
                              <div className="flex items-start justify-between">
                                <div className="flex-1 min-w-0">
                                  <div className="font-semibold text-zinc-900 dark:text-white text-xs truncate">{product.product_name}</div>
                                  {product.type === 'variation' && (
                                    <div className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                                      {[product.size, product.color, product.material].filter(Boolean).join(' · ')}
                                    </div>
                                  )}
                                  <div className="text-[10px] text-zinc-400 mt-0.5">SKU: {product.variation_sku || product.product_sku}</div>
                                </div>
                                <div className="flex flex-col items-end gap-1">
                                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{currencyCode} {product.cost.toFixed(2)}</span>
                                  <Plus className="w-3.5 h-3.5 text-zinc-300 group-hover:text-violet-500 transition-colors" />
                                </div>
                              </div>
                            </motion.button>
                          ))}
                        </div>
                      )}
                    </Section>
                  </motion.div>
                )}

                {/* Invoice Items */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                >
                  <Section title="Invoice Items" icon={Receipt} badge={items.length}>
                    <AnimatePresence mode="popLayout">
                      {items.length === 0 ? (
                        <motion.div
                          key="empty-items"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="flex flex-col items-center py-6 text-zinc-400"
                        >
                          <Package className="w-8 h-8 mb-2 opacity-40" />
                          <p className="text-sm">No items added yet</p>
                          <p className="text-xs text-zinc-400/70 mt-1">Select a supplier and add products above</p>
                        </motion.div>
                      ) : (
                        <div className="space-y-2">
                          {items.map((it, idx) => (
                            <motion.div
                              key={it.key}
                              layout
                              initial={{ opacity: 0, x: 20 }}
                              animate={{ opacity: 1, x: 0 }}
                              exit={{ opacity: 0, x: -20, height: 0 }}
                              transition={{ duration: 0.2, delay: idx * 0.02 }}
                              className="rounded-xl border border-zinc-200 dark:border-zinc-700 p-3 hover:border-violet-200 dark:hover:border-violet-800 transition-colors"
                            >
                              <div className="flex items-start justify-between mb-2">
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-semibold text-zinc-900 dark:text-white truncate">{it.product_name}</p>
                                  <p className="text-[10px] text-zinc-400">SKU: {it.sku} {it.description && `· ${it.description}`}</p>
                                </div>
                                <motion.button
                                  type="button"
                                  whileHover={{ scale: 1.15 }}
                                  whileTap={{ scale: 0.85 }}
                                  onClick={() => removeItem(it.key)}
                                  className="p-1.5 rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </motion.button>
                              </div>
                              <div className="grid grid-cols-4 gap-2">
                                <div>
                                  <label className="block text-[10px] text-zinc-400 mb-0.5">Qty</label>
                                  <input
                                    type="number"
                                    min={1}
                                    value={it.quantity}
                                    onChange={(e) => updateItem(it.key, { quantity: Number(e.target.value) })}
                                    className="w-full px-2 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-right outline-none focus:ring-1 focus:ring-violet-500/30 transition-all"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] text-zinc-400 mb-0.5">Unit Net</label>
                                  <input
                                    type="number"
                                    step="0.01"
                                    min={0}
                                    value={it.unit_price_net}
                                    onChange={(e) => updateItem(it.key, { unit_price_net: Number(e.target.value) })}
                                    className="w-full px-2 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-right outline-none focus:ring-1 focus:ring-violet-500/30 transition-all"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] text-zinc-400 mb-0.5">VAT %</label>
                                  <input
                                    type="number"
                                    step="0.01"
                                    min={0}
                                    value={it.vat_rate}
                                    onChange={(e) => updateItem(it.key, { vat_rate: Number(e.target.value) })}
                                    className="w-full px-2 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-right outline-none focus:ring-1 focus:ring-violet-500/30 transition-all"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] text-zinc-400 mb-0.5">Line Net</label>
                                  <div className="px-2 py-1.5 text-xs rounded-lg bg-violet-50 dark:bg-violet-900/10 text-violet-700 dark:text-violet-300 font-semibold text-right tabular-nums">
                                    {round2(it.quantity * it.unit_price_net).toFixed(2)}
                                  </div>
                                </div>
                              </div>
                            </motion.div>
                          ))}
                        </div>
                      )}
                    </AnimatePresence>
                  </Section>
                </motion.div>

                {/* Charges */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.25 }}
                >
                  <Section title="Charges" icon={CreditCard} defaultOpen={charges.length > 0} badge={charges.length || undefined}>
                    <AnimatePresence mode="popLayout">
                      {charges.map((c) => (
                        <motion.div
                          key={c.key}
                          layout
                          initial={{ opacity: 0, x: 20 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -20, height: 0 }}
                          transition={{ duration: 0.2 }}
                          className="rounded-xl border border-zinc-200 dark:border-zinc-700 p-3 mb-2"
                        >
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-end">
                            <div className="col-span-2 sm:col-span-2">
                              <label className="block text-[10px] text-zinc-400 mb-0.5">Name</label>
                              <input
                                value={c.name}
                                onChange={(e) => updateCharge(c.key, { name: e.target.value })}
                                className="w-full px-2 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 outline-none focus:ring-1 focus:ring-violet-500/30 transition-all"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-zinc-400 mb-0.5">Net</label>
                              <input
                                type="number"
                                step="0.01"
                                min={0}
                                value={c.amount_net}
                                onChange={(e) => updateCharge(c.key, { amount_net: Number(e.target.value) })}
                                className="w-full px-2 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-right outline-none focus:ring-1 focus:ring-violet-500/30 transition-all"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-zinc-400 mb-0.5">VAT %</label>
                              <input
                                type="number"
                                step="0.01"
                                min={0}
                                value={c.vat_rate}
                                onChange={(e) => updateCharge(c.key, { vat_rate: Number(e.target.value) })}
                                className="w-full px-2 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-right outline-none focus:ring-1 focus:ring-violet-500/30 transition-all"
                              />
                            </div>
                            <div className="flex gap-1.5 items-end">
                              <select
                                value={c.allocation_method}
                                onChange={(e) => updateCharge(c.key, { allocation_method: e.target.value as any })}
                                className="flex-1 px-2 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 outline-none focus:ring-1 focus:ring-violet-500/30 transition-all"
                              >
                                <option value="BY_VALUE">By value</option>
                                <option value="BY_QTY">By qty</option>
                              </select>
                              <motion.button
                                type="button"
                                whileHover={{ scale: 1.15 }}
                                whileTap={{ scale: 0.85 }}
                                onClick={() => removeCharge(c.key)}
                                className="p-1.5 rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </motion.button>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={addCharge}
                      className="w-full mt-1 px-4 py-2 text-xs font-medium text-violet-600 dark:text-violet-400 border border-dashed border-violet-300 dark:border-violet-700 rounded-xl hover:bg-violet-50 dark:hover:bg-violet-900/10 transition-all duration-200 inline-flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Charge
                    </motion.button>
                  </Section>
                </motion.div>

                {/* Totals */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                  className="rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-gradient-to-br from-zinc-50 to-white dark:from-zinc-800/50 dark:to-zinc-900 p-5"
                >
                  <div className="space-y-2.5 text-sm">
                    <div className="flex justify-between items-center">
                      <span className="text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                        <DollarSign className="w-3.5 h-3.5" />
                        Subtotal (net)
                      </span>
                      <span className="font-semibold text-zinc-900 dark:text-white tabular-nums">{currencyCode} {totals.subtotalNet.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5" />
                        Charges (net)
                      </span>
                      <span className="font-semibold text-zinc-900 dark:text-white tabular-nums">{currencyCode} {totals.chargesNet.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                        <Percent className="w-3.5 h-3.5" />
                        Tax (VAT)
                      </span>
                      <span className="font-semibold text-zinc-900 dark:text-white tabular-nums">{currencyCode} {totals.tax.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center pt-2.5 border-t border-zinc-200 dark:border-zinc-700">
                      <span className="font-bold text-zinc-900 dark:text-white">Total (gross)</span>
                      <span className="text-lg font-bold text-violet-600 dark:text-violet-400 tabular-nums">{currencyCode} {totals.total.toFixed(2)}</span>
                    </div>
                  </div>
                </motion.div>
              </div>

              {/* Sticky Footer */}
              <div className="flex-none px-6 py-4 border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
                <div className="flex items-center gap-3">
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={onClose}
                    className="flex-1 px-4 py-2.5 text-sm font-medium text-zinc-600 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800 rounded-xl hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-all duration-200"
                  >
                    Cancel
                  </motion.button>
                  <motion.button
                    type="submit"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    disabled={isLoading}
                    className="flex-[2] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 rounded-xl transition-all duration-200 shadow-lg shadow-violet-500/25 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      <>
                        Create Invoice
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </motion.button>
                </div>
              </div>
            </form>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
