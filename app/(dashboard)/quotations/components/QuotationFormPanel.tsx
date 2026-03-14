'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'motion/react'
import {
  X,
  Trash2,
  Search,
  Plus,
  FileText,
  User,
  CalendarDays,
  Tag,
  Receipt,
  ShoppingBag,
  ChevronDown,
  Loader2,
  Package,
  StickyNote,
  ScrollText,
} from 'lucide-react'
import { toast } from 'sonner'

import { createQuotation } from '@/app/actions/quotations'
import { getSalesCatalogItems, SalesCatalogItem } from '@/app/actions/sales-catalog'

type CustomerOption = { id: number; name: string; phone: string | null }

type LineItem = {
  client_id: string
  product_id: number | null
  variation_id: number | null
  product_name: string
  sku: string
  variant: string
  description: string
  quantity: number
  unit_price: number
  line_total: number
  discount_amount: number
  tax_amount: number
}

function toMoney(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return 0
  return Math.round(n * 100) / 100
}

function allocateAmountAcrossItems(
  items: LineItem[],
  totalAmount: number,
  getBase: (it: LineItem) => number,
  field: 'discount_amount' | 'tax_amount'
) {
  const totalCents = Math.max(0, Math.round(toMoney(totalAmount) * 100))
  const baseTotal = items.reduce(
    (sum, it) => sum + Math.max(0, Math.round(toMoney(getBase(it)) * 100)),
    0
  )
  if (items.length === 0) return items

  if (baseTotal <= 0) {
    const per = Math.floor(totalCents / items.length)
    let remainder = totalCents - per * items.length
    return items.map((it) => {
      const extra = remainder > 0 ? 1 : 0
      if (remainder > 0) remainder -= 1
      const cents = per + extra
      return { ...it, [field]: cents / 100 } as LineItem
    })
  }

  let allocated = 0
  const out: LineItem[] = items.map((it) => {
    const baseCents = Math.max(0, Math.round(toMoney(getBase(it)) * 100))
    const cents = Math.floor((totalCents * baseCents) / baseTotal)
    allocated += cents
    return { ...it, [field]: cents / 100 } as LineItem
  })

  const diff = totalCents - allocated
  if (diff !== 0) {
    const lastIdx = out.length - 1
    const last = out[lastIdx]
    const nextCents = Math.max(0, Math.round(toMoney((last as Record<string, unknown>)[field]) * 100) + diff)
    out[lastIdx] = { ...last, [field]: nextCents / 100 } as LineItem
  }

  return out
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)

/* QuotationFormPanel — Slide-in from right */
export default function QuotationFormPanel({
  open,
  onClose,
  customers,
}: {
  open: boolean
  onClose: () => void
  customers: CustomerOption[]
}) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)

  const [selectedCustomer, setSelectedCustomer] = useState<number | ''>('')
  const [validUntil, setValidUntil] = useState('')
  const [discountAmount, setDiscountAmount] = useState<number>(0)
  const [taxAmount, setTaxAmount] = useState<number>(0)
  const [discountAppliedToItems, setDiscountAppliedToItems] = useState(false)
  const [taxAppliedToItems, setTaxAppliedToItems] = useState(false)
  const [notes, setNotes] = useState('')
  const [terms, setTerms] = useState('Payment due within 30 days')

  const [catalog, setCatalog] = useState<SalesCatalogItem[]>([])
  const [catalogSearch, setCatalogSearch] = useState('')
  const [items, setItems] = useState<LineItem[]>([])

  const dropdownRef = useRef<HTMLDivElement | null>(null)
  const [isCatalogOpen, setIsCatalogOpen] = useState(false)
  const panelRef = useRef<HTMLDivElement | null>(null)

  /* Load catalog */
  useEffect(() => {
    if (!open) return
    ;(async () => {
      try {
        const res = await getSalesCatalogItems({ limit: 1000 })
        setCatalog(res as SalesCatalogItem[])
      } catch (e) {
        console.error('Failed to load catalog', e)
      }
    })()
  }, [open])

  /* Lock body scroll */
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase()
    if (!q) return catalog
    return catalog.filter((c) => {
      const sku = (c.variation_sku || c.product_sku || '').toLowerCase()
      return c.product_name.toLowerCase().includes(q) || sku.includes(q)
    })
  }, [catalog, catalogSearch])

  const catalogOptions = useMemo(() => {
    if (!isCatalogOpen) return []
    const list = filteredCatalog
    if (catalogSearch.trim().length === 0) return list.slice(0, 12)
    return list.slice(0, 20)
  }, [filteredCatalog, isCatalogOpen, catalogSearch])

  const addItem = (catalogItem: SalesCatalogItem) => {
    const productId = catalogItem.product_id
    const variationId = catalogItem.variation_id
    const sku = catalogItem.variation_sku || catalogItem.product_sku || ''
    const variant = [catalogItem.size, catalogItem.color, catalogItem.material].filter(Boolean).join(' / ')

    setItems((prev) => {
      const existingIndex = prev.findIndex(
        (it) => it.product_id === productId && (it.variation_id ?? null) === (variationId ?? null)
      )
      if (existingIndex >= 0) {
        const existing = prev[existingIndex]
        const nextQty = existing.quantity + 1
        const updated: LineItem = {
          ...existing,
          quantity: nextQty,
          line_total: nextQty * existing.unit_price,
        }
        const next = [...prev]
        next[existingIndex] = updated
        return next
      }

      const unit = Number(catalogItem.price ?? 0)
      return [
        ...prev,
        {
          client_id: Math.random().toString(36).slice(2),
          product_id: productId ?? null,
          variation_id: variationId ?? null,
          product_name: catalogItem.product_name,
          sku,
          variant,
          description: '',
          quantity: 1,
          unit_price: unit,
          line_total: unit,
          discount_amount: 0,
          tax_amount: 0,
        },
      ]
    })
  }

  const updateItem = (
    client_id: string,
    patch: Partial<Pick<LineItem, 'quantity' | 'unit_price' | 'description' | 'discount_amount' | 'tax_amount'>>
  ) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.client_id !== client_id) return it
        const nextQty = patch.quantity ?? it.quantity
        const nextPrice = patch.unit_price ?? it.unit_price
        const nextDesc = patch.description ?? it.description
        const nextDiscount = patch.discount_amount ?? it.discount_amount
        const nextTax = patch.tax_amount ?? it.tax_amount
        return {
          ...it,
          quantity: nextQty,
          unit_price: nextPrice,
          description: nextDesc,
          discount_amount: Math.max(0, toMoney(nextDiscount)),
          tax_amount: Math.max(0, toMoney(nextTax)),
          line_total: nextQty * nextPrice,
        }
      })
    )
  }

  const removeItem = (client_id: string) => {
    setItems((prev) => prev.filter((it) => it.client_id !== client_id))
  }

  const totals = useMemo(() => {
    const subtotal = items.reduce((sum, it) => sum + toMoney(it.line_total), 0)
    const itemsDiscount = items.reduce((sum, it) => sum + toMoney(it.discount_amount), 0)
    const itemsTax = items.reduce((sum, it) => sum + toMoney(it.tax_amount), 0)

    const discount = discountAppliedToItems ? itemsDiscount : toMoney(discountAmount)
    const tax = taxAppliedToItems ? itemsTax : toMoney(taxAmount)
    const total = subtotal - discount + tax
    return { subtotal, discount, tax, total, itemsDiscount, itemsTax }
  }, [items, discountAmount, taxAmount, discountAppliedToItems, taxAppliedToItems])

  useEffect(() => {
    if (!discountAppliedToItems) return
    setDiscountAmount(toMoney(totals.itemsDiscount))
  }, [discountAppliedToItems, totals.itemsDiscount])

  useEffect(() => {
    if (!taxAppliedToItems) return
    setTaxAmount(toMoney(totals.itemsTax))
  }, [taxAppliedToItems, totals.itemsTax])

  const applyDiscountToItems = () => {
    if (items.length === 0) return
    setItems((prev) =>
      allocateAmountAcrossItems(prev, discountAmount, (it) => it.line_total, 'discount_amount')
    )
    setDiscountAppliedToItems(true)
  }

  const applyTaxToItems = () => {
    if (items.length === 0) return
    setItems((prev) =>
      allocateAmountAcrossItems(prev, taxAmount, (it) => it.line_total, 'tax_amount')
    )
    setTaxAppliedToItems(true)
  }

  const netLineTotal = (it: LineItem) =>
    toMoney(it.line_total) - toMoney(it.discount_amount) + toMoney(it.tax_amount)

  const resetForm = () => {
    setSelectedCustomer('')
    setValidUntil('')
    setDiscountAmount(0)
    setTaxAmount(0)
    setDiscountAppliedToItems(false)
    setTaxAppliedToItems(false)
    setNotes('')
    setTerms('Payment due within 30 days')
    setItems([])
    setCatalogSearch('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (items.length === 0) {
      toast.warning('Please add at least one item')
      return
    }

    setIsLoading(true)
    try {
      let itemsToSubmit = items
      if (!discountAppliedToItems && toMoney(discountAmount) > 0) {
        itemsToSubmit = allocateAmountAcrossItems(
          itemsToSubmit,
          discountAmount,
          (it) => it.line_total,
          'discount_amount'
        )
      }
      if (!taxAppliedToItems && toMoney(taxAmount) > 0) {
        itemsToSubmit = allocateAmountAcrossItems(
          itemsToSubmit,
          taxAmount,
          (it) => it.line_total,
          'tax_amount'
        )
      }

      const result = await createQuotation({
        customer_id: selectedCustomer === '' ? null : Number(selectedCustomer),
        valid_until: validUntil || null,
        notes,
        terms,
        discount_amount: null,
        tax_amount: null,
        items: itemsToSubmit.map((it) => ({
          product_id: it.product_id,
          variation_id: it.variation_id,
          description: it.description || null,
          quantity: it.quantity,
          unit_price: it.unit_price,
          discount_amount: toMoney(it.discount_amount),
          tax_amount: toMoney(it.tax_amount),
        })),
        created_by_user_id: null,
      })

      toast.success('Quotation created successfully')
      resetForm()
      onClose()
      router.push(`/quotations/${result.id}`)
    } catch (e) {
      console.error(e)
      toast.error('Failed to create quotation')
    } finally {
      setIsLoading(false)
    }
  }

  /* Section label helper */
  const SectionLabel = ({
    icon: Icon,
    label,
  }: {
    icon: typeof FileText
    label: string
  }) => (
    <div className="flex items-center gap-2 mb-4">
      <div className="p-1.5 rounded-lg bg-blue-500/10 dark:bg-blue-500/20">
        <Icon className="w-4 h-4 text-blue-600 dark:text-blue-400" />
      </div>
      <h3 className="text-sm font-semibold text-zinc-900 dark:text-white uppercase tracking-wider">
        {label}
      </h3>
      <div className="flex-1 h-px bg-zinc-200 dark:bg-zinc-700/60" />
    </div>
  )

  /* Input styling */
  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-white placeholder-zinc-400 focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 dark:focus:border-blue-500 transition-all duration-200 text-sm'

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Panel */}
          <motion.div
            ref={panelRef}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-2xl flex flex-col
                       bg-white dark:bg-zinc-900 border-l border-zinc-200 dark:border-zinc-800
                       shadow-2xl shadow-black/10 dark:shadow-black/30"
          >
            {/* Panel Header */}
            <div className="flex-shrink-0 flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 bg-gradient-to-r from-blue-600/5 to-violet-600/5 dark:from-blue-600/10 dark:to-violet-600/10">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 shadow-lg shadow-blue-600/25">
                  <FileText className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                    New Quotation
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Create a new customer quotation
                  </p>
                </div>
              </div>
              <motion.button
                whileHover={{ scale: 1.1, rotate: 90 }}
                whileTap={{ scale: 0.9 }}
                onClick={onClose}
                className="p-2 rounded-xl text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200
                         hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors duration-200"
              >
                <X className="w-5 h-5" />
              </motion.button>
            </div>

            {/* Scrollable form body */}
            <form
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto px-6 py-5 space-y-6 main-scrollbar"
            >
              {/* Quotation Details */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
              >
                <SectionLabel icon={Receipt} label="Details" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                      <User className="w-3.5 h-3.5" /> Customer
                    </label>
                    <select
                      value={selectedCustomer}
                      onChange={(e) =>
                        setSelectedCustomer(e.target.value ? Number(e.target.value) : '')
                      }
                      className={inputCls}
                    >
                      <option value="">Select a customer (optional)</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                          {c.phone ? ` (${c.phone})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                      <CalendarDays className="w-3.5 h-3.5" /> Valid Until
                    </label>
                    <input
                      type="date"
                      value={validUntil}
                      onChange={(e) => setValidUntil(e.target.value)}
                      className={inputCls}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                      <Tag className="w-3.5 h-3.5" /> Discount Amount
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        value={discountAmount}
                        onChange={(e) => {
                          setDiscountAmount(Number(e.target.value || 0))
                          if (discountAppliedToItems) setDiscountAppliedToItems(false)
                        }}
                        disabled={discountAppliedToItems}
                        className={`${inputCls} disabled:opacity-50`}
                      />
                      <button
                        type="button"
                        onClick={applyDiscountToItems}
                        disabled={items.length === 0 || isLoading}
                        className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium
                                 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800
                                 disabled:opacity-40 whitespace-nowrap transition-all duration-200"
                      >
                        Apply
                      </button>
                    </div>
                    {discountAppliedToItems && (
                      <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                        Applied to items. Edit per-item discounts below.
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                      <Receipt className="w-3.5 h-3.5" /> Tax Amount
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        value={taxAmount}
                        onChange={(e) => {
                          setTaxAmount(Number(e.target.value || 0))
                          if (taxAppliedToItems) setTaxAppliedToItems(false)
                        }}
                        disabled={taxAppliedToItems}
                        className={`${inputCls} disabled:opacity-50`}
                      />
                      <button
                        type="button"
                        onClick={applyTaxToItems}
                        disabled={items.length === 0 || isLoading}
                        className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium
                                 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800
                                 disabled:opacity-40 whitespace-nowrap transition-all duration-200"
                      >
                        Apply
                      </button>
                    </div>
                    {taxAppliedToItems && (
                      <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                        Applied to items. Edit per-item taxes below.
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                      <ScrollText className="w-3.5 h-3.5" /> Terms
                    </label>
                    <textarea
                      value={terms}
                      onChange={(e) => setTerms(e.target.value)}
                      rows={3}
                      className={inputCls}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                      <StickyNote className="w-3.5 h-3.5" /> Notes
                    </label>
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      rows={3}
                      className={inputCls}
                    />
                  </div>
                </div>
              </motion.div>

              {/* Product Search */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
              >
                <SectionLabel icon={ShoppingBag} label="Add Products" />
                <div ref={dropdownRef} className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                  <input
                    type="text"
                    placeholder="Type to search products..."
                    value={catalogSearch}
                    onChange={(e) => {
                      setCatalogSearch(e.target.value)
                      setIsCatalogOpen(true)
                    }}
                    onFocus={() => setIsCatalogOpen(true)}
                    onBlur={() => {
                      window.setTimeout(() => setIsCatalogOpen(false), 150)
                    }}
                    className={`${inputCls} pl-10`}
                  />

                  <AnimatePresence>
                    {isCatalogOpen && catalogOptions.length > 0 && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.15 }}
                        className="absolute z-30 mt-2 w-full max-h-72 overflow-auto rounded-xl border border-zinc-200 dark:border-zinc-700
                                 bg-white dark:bg-zinc-900 shadow-xl shadow-black/10 dark:shadow-black/30"
                      >
                        {catalogOptions.map((c) => {
                          const sku = c.variation_sku || c.product_sku || ''
                          const variant =
                            c.type === 'variation'
                              ? [c.size, c.color, c.material].filter(Boolean).join(' | ')
                              : ''
                          return (
                            <button
                              key={`${c.type}-${c.id}`}
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => {
                                addItem(c)
                                setCatalogSearch('')
                                setIsCatalogOpen(false)
                              }}
                              className="w-full text-left px-4 py-3 hover:bg-blue-50 dark:hover:bg-blue-500/10
                                       border-b border-zinc-100 dark:border-zinc-800 last:border-b-0 transition-colors duration-150"
                            >
                              <div className="flex items-center justify-between gap-3">
                                <div className="min-w-0 flex items-center gap-3">
                                  <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
                                    <Package className="w-4 h-4 text-zinc-400" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-sm font-medium text-zinc-900 dark:text-white truncate">
                                      {c.product_name}
                                    </div>
                                    <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                                      {variant ? variant : c.type === 'product' ? 'Product' : 'Variation'}
                                      {sku ? ` \u2022 SKU: ${sku}` : ''}
                                    </div>
                                  </div>
                                </div>
                                <div className="text-sm font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                  ${Number(c.price || 0).toFixed(2)}
                                </div>
                              </div>
                            </button>
                          )
                        })}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>

              {/* Selected Items */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
              >
                <SectionLabel icon={FileText} label={`Selected Items (${items.length})`} />

                {items.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-10 rounded-xl border-2 border-dashed border-zinc-200 dark:border-zinc-700/60">
                    <Package className="w-10 h-10 text-zinc-300 dark:text-zinc-600 mb-3" />
                    <p className="text-sm text-zinc-400 dark:text-zinc-500">
                      Search and add products above
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <AnimatePresence>
                      {items.map((it, idx) => (
                        <motion.div
                          key={it.client_id}
                          layout
                          initial={{ opacity: 0, x: 30, scale: 0.95 }}
                          animate={{ opacity: 1, x: 0, scale: 1 }}
                          exit={{ opacity: 0, x: -30, scale: 0.95 }}
                          transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
                          className="group relative rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-800/30
                                   p-4 hover:border-blue-200 dark:hover:border-blue-800 transition-colors duration-200"
                        >
                          {/* Remove button */}
                          <motion.button
                            whileHover={{ scale: 1.15 }}
                            whileTap={{ scale: 0.9 }}
                            type="button"
                            onClick={() => removeItem(it.client_id)}
                            className="absolute top-3 right-3 p-1.5 rounded-lg text-zinc-300 dark:text-zinc-600
                                     opacity-0 group-hover:opacity-100 hover:bg-red-50 dark:hover:bg-red-500/10
                                     hover:text-red-500 dark:hover:text-red-400 transition-all duration-200"
                            aria-label="Remove item"
                          >
                            <Trash2 className="w-4 h-4" />
                          </motion.button>

                          {/* Product info */}
                          <div className="flex items-start gap-3 mb-3">
                            <div className="w-9 h-9 flex-shrink-0 rounded-lg bg-gradient-to-br from-blue-500/10 to-violet-500/10 dark:from-blue-500/20 dark:to-violet-500/20 flex items-center justify-center">
                              <Package className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                            </div>
                            <div className="min-w-0 flex-1 pr-8">
                              <p className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                                {it.product_name}
                              </p>
                              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                                {it.sku ? `SKU: ${it.sku}` : ''}
                                {it.variant ? `${it.sku ? ' | ' : ''}${it.variant}` : ''}
                              </p>
                            </div>
                          </div>

                          {/* Fields grid */}
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            <div className="space-y-1">
                              <label className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 uppercase">
                                Qty
                              </label>
                              <input
                                type="number"
                                min={1}
                                step="1"
                                value={it.quantity}
                                onChange={(e) =>
                                  updateItem(it.client_id, {
                                    quantity: Number(e.target.value || 1) || 1,
                                  })
                                }
                                className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white text-sm text-center tabular-nums focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all duration-200"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 uppercase">
                                Price
                              </label>
                              <input
                                type="number"
                                min={0}
                                step="0.01"
                                value={it.unit_price}
                                onChange={(e) =>
                                  updateItem(it.client_id, {
                                    unit_price: Number(e.target.value || 0) || 0,
                                  })
                                }
                                className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white text-sm text-right tabular-nums focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all duration-200"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 uppercase">
                                Discount
                              </label>
                              <input
                                type="number"
                                min={0}
                                step="0.01"
                                value={it.discount_amount}
                                onChange={(e) => {
                                  if (!discountAppliedToItems) return
                                  updateItem(it.client_id, {
                                    discount_amount: Number(e.target.value || 0) || 0,
                                  })
                                }}
                                disabled={!discountAppliedToItems}
                                className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white text-sm text-right tabular-nums disabled:opacity-40 focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all duration-200"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 uppercase">
                                Tax
                              </label>
                              <input
                                type="number"
                                min={0}
                                step="0.01"
                                value={it.tax_amount}
                                onChange={(e) => {
                                  if (!taxAppliedToItems) return
                                  updateItem(it.client_id, {
                                    tax_amount: Number(e.target.value || 0) || 0,
                                  })
                                }}
                                disabled={!taxAppliedToItems}
                                className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white text-sm text-right tabular-nums disabled:opacity-40 focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all duration-200"
                              />
                            </div>
                          </div>

                          {/* Description */}
                          <input
                            type="text"
                            value={it.description}
                            onChange={(e) =>
                              updateItem(it.client_id, { description: e.target.value })
                            }
                            placeholder="Description (optional)"
                            className="mt-3 w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white text-sm placeholder-zinc-400 focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all duration-200"
                          />

                          {/* Line total */}
                          <div className="mt-3 flex justify-end">
                            <span className="text-xs text-zinc-500 dark:text-zinc-400 mr-2">
                              Line Total:
                            </span>
                            <span className="text-sm font-bold text-zinc-900 dark:text-white tabular-nums">
                              {formatCurrency(netLineTotal(it))}
                            </span>
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                )}
              </motion.div>
            </form>

            {/* ── Panel Footer \u2014 Totals & Submit ───────────────── */}
            <div className="flex-shrink-0 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-800/40 px-6 py-4">
              {/* Totals summary */}
              <div className="grid grid-cols-4 gap-3 mb-4">
                {[
                  { label: 'Subtotal', value: totals.subtotal, color: 'text-zinc-900 dark:text-white' },
                  { label: 'Discount', value: totals.discount, color: 'text-red-600 dark:text-red-400' },
                  { label: 'Tax', value: totals.tax, color: 'text-amber-600 dark:text-amber-400' },
                  { label: 'Total', value: totals.total, color: 'text-emerald-600 dark:text-emerald-400' },
                ].map((t) => (
                  <div
                    key={t.label}
                    className="rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-3 text-center"
                  >
                    <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                      {t.label}
                    </p>
                    <p className={`text-sm font-bold tabular-nums mt-0.5 ${t.color}`}>
                      {formatCurrency(t.value)}
                    </p>
                  </div>
                ))}
              </div>

              {/* Submit */}
              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                type="submit"
                form=""
                disabled={isLoading || items.length === 0}
                onClick={handleSubmit}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600
                         hover:from-blue-500 hover:to-violet-500 disabled:from-zinc-400 disabled:to-zinc-500
                         text-white text-sm font-semibold shadow-lg shadow-blue-600/25
                         disabled:shadow-none disabled:cursor-not-allowed
                         transition-all duration-200 flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    Create Quotation
                  </>
                )}
              </motion.button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
