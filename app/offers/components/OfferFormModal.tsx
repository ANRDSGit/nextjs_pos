'use client'

import { useState, useEffect, useRef } from 'react'
import { createOffer, updateOffer } from '@/app/actions/offers'
import { AnimatedInput } from '@/components/ui/animated-input'
import { motion, AnimatePresence } from 'motion/react'
import {
  X,
  Trash2,
  Package,
  Tag,
  ChevronDown,
  Search,
  Check,
  AlertCircle,
  Gift,
  Percent,
  DollarSign,
  Calendar,
  FileText,
  Sparkles,
  Loader2,
} from 'lucide-react'

interface OfferFormModalProps {
  isOpen: boolean
  onClose: () => void
  offer?: any
  products: any[]
  categories: any[]
}

const inputCls =
  'w-full rounded-xl border border-zinc-200 dark:border-zinc-600 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-zinc-100 text-sm px-3.5 py-2.5 outline-none transition-all duration-200 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 placeholder-zinc-400 dark:placeholder-zinc-500'

/* Collapsible Section (matches Product form) */
function Section({
  title,
  icon: Icon,
  children,
  defaultOpen = true,
}: {
  title: string
  icon: React.ElementType
  children: React.ReactNode
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="border border-zinc-200 dark:border-zinc-700 rounded-2xl">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-3 px-5 py-3.5 bg-zinc-50/50 dark:bg-zinc-800/30 hover:bg-zinc-100/50 dark:hover:bg-zinc-800/50 transition-colors rounded-2xl"
      >
        <div className="p-1.5 rounded-lg bg-emerald-500/10">
          <Icon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" strokeWidth={1.8} />
        </div>
        <span className="text-sm font-semibold text-zinc-900 dark:text-white flex-1 text-left">{title}</span>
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

/* Custom combo-box (replaces headlessui) */
function InlineCombo({
  items,
  selected,
  onSelect,
  placeholder,
  icon: Icon,
}: {
  items: any[]
  selected: number[]
  onSelect: (item: any) => void
  placeholder: string
  icon: React.ElementType
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const filtered = query.trim()
    ? items.filter((i) => {
        const q = query.toLowerCase()
        return (
          String(i.name || '').toLowerCase().includes(q) ||
          String(i.sku || '').toLowerCase().includes(q) ||
          String(i.slug || '').toLowerCase().includes(q) ||
          String(i.barcode || '').toLowerCase().includes(q)
        )
      })
    : items

  return (
    <div ref={ref} className="relative">
      <div
        className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-600 bg-zinc-50 dark:bg-zinc-800/50 cursor-text transition-all duration-200 focus-within:ring-2 focus-within:ring-emerald-500/30 focus-within:border-emerald-500 shadow-sm"
        onClick={() => setOpen(true)}
      >
        <Icon className="w-4 h-4 text-zinc-400 flex-shrink-0" />
        <input
          type="text"
          className="flex-1 bg-transparent text-sm text-zinc-900 dark:text-white placeholder-zinc-500 outline-none"
          placeholder={placeholder}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
        />
        <ChevronDown className={`w-4 h-4 text-zinc-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute z-50 mt-1.5 w-full max-h-52 overflow-auto rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-600 shadow-xl shadow-black/10"
          >
            {filtered.length === 0 ? (
              <div className="px-4 py-3 text-sm text-zinc-500 dark:text-zinc-400 text-center">Nothing found</div>
            ) : (
              filtered.slice(0, 50).map((item) => {
                const isSelected = selected.includes(item.id)
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isSelected}
                    onClick={() => {
                      onSelect(item)
                      setQuery('')
                      setOpen(false)
                    }}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left transition-colors ${
                      isSelected
                        ? 'opacity-40 cursor-not-allowed bg-zinc-50 dark:bg-zinc-800'
                        : 'hover:bg-emerald-50 dark:hover:bg-emerald-900/20 text-zinc-900 dark:text-white'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />}
                    <span className="truncate font-medium">{item.name}</span>
                    {item.sku && <span className="text-xs text-zinc-500 ml-auto flex-shrink-0">{item.sku}</span>}
                  </button>
                )
              })
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default function OfferFormModal({ isOpen, onClose, offer, products, categories }: OfferFormModalProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [offerType, setOfferType] = useState<'percentage' | 'fixed'>('percentage')

  // Selection State
  const [selectedProducts, setSelectedProducts] = useState<any[]>([])
  const [selectedCategories, setSelectedCategories] = useState<any[]>([])

  // Default Discount State (for visual inheritance)
  const [defaultDiscount, setDefaultDiscount] = useState<string>('')

  const toLocalDateTimeInputValue = (value: unknown) => {
    const d = value instanceof Date ? value : value ? new Date(String(value)) : null
    if (!d || Number.isNaN(d.getTime())) return ''
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
  }

  const availableProducts = (products || []).filter((p) => p && p.is_active !== false)
  const availableCategories = (categories || []).filter((c) => c && c.is_active !== false)

  // Initialize state when offer prop changes
  useEffect(() => {
    if (offer) {
      setSelectedProducts(
        offer.offer_product?.map((op: any) => ({
          id: op.product_id,
          name: op.products.name,
          offer_amount: op.offer_amount,
        })) || []
      )

      setSelectedCategories(
        offer.offer_product_category?.map((oc: any) => ({
          id: oc.product_category_id,
          name: oc.product_categories.name,
          offer_amount: oc.offer_amount,
        })) || []
      )
      setDefaultDiscount(offer.bulk_offer?.toString() || '')
      setOfferType(offer.offer_type === 'fixed' ? 'fixed' : 'percentage')
    } else {
      setSelectedProducts([])
      setSelectedCategories([])
      setDefaultDiscount('')
      setOfferType('percentage')
    }
  }, [offer])

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [onClose])

  if (!isOpen) return null

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    const formData = new FormData(e.currentTarget)

    // Append JSON data for relations
    formData.append('products_json', JSON.stringify(selectedProducts))
    formData.append('categories_json', JSON.stringify(selectedCategories))

    try {
      let result
      if (offer) {
        result = await updateOffer(offer.id, formData)
      } else {
        result = await createOffer(formData)
      }

      if (result.success) {
        onClose()
      } else {
        setError(result.error || 'Something went wrong')
      }
    } catch {
      setError('An unexpected error occurred')
    } finally {
      setIsLoading(false)
    }
  }

  const addProduct = (product: any) => {
    if (!product || selectedProducts.find((sp) => sp.id === product.id)) return
    setSelectedProducts([...selectedProducts, { id: product.id, name: product.name, offer_amount: '' }])
  }

  const removeProduct = (id: number) => {
    setSelectedProducts(selectedProducts.filter((p) => p.id !== id))
  }

  const updateProductAmount = (id: number, amount: string) => {
    setSelectedProducts(selectedProducts.map((p) => (p.id === id ? { ...p, offer_amount: amount } : p)))
  }

  const addCategory = (category: any) => {
    if (!category || selectedCategories.find((sc) => sc.id === category.id)) return
    setSelectedCategories([...selectedCategories, { id: category.id, name: category.name, offer_amount: '' }])
  }

  const removeCategory = (id: number) => {
    setSelectedCategories(selectedCategories.filter((c) => c.id !== id))
  }

  const updateCategoryAmount = (id: number, amount: string) => {
    setSelectedCategories(selectedCategories.map((c) => (c.id === id ? { ...c, offer_amount: amount } : c)))
  }

  // Unified list for rendering
  const mixedItems = [
    ...selectedProducts.map((p) => ({ ...p, type: 'product' })),
    ...selectedCategories.map((c) => ({ ...c, type: 'category' })),
  ].sort((a, b) => a.name.localeCompare(b.name))

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Slide-over Panel */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="relative w-full max-w-2xl bg-white dark:bg-zinc-900 shadow-2xl flex flex-col h-full"
          >
            {/* Header */}
            <div className="flex-shrink-0 px-6 py-5 border-b border-zinc-200 dark:border-zinc-700">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <motion.div
                    initial={{ scale: 0, rotate: -180 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', delay: 0.15 }}
                    className="p-2.5 rounded-xl bg-gradient-to-br from-violet-500 to-purple-500 shadow-lg shadow-violet-500/20"
                  >
                    <Gift className="w-5 h-5 text-white" />
                  </motion.div>
                  <div>
                    <motion.h2
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.1 }}
                      className="text-lg font-bold text-zinc-900 dark:text-white"
                    >
                      {offer ? 'Edit Offer' : 'New Offer'}
                    </motion.h2>
                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.2 }}
                      className="text-xs text-zinc-500 dark:text-zinc-300"
                    >
                      {offer ? 'Update offer details below' : 'Create discounts for products and categories'}
                    </motion.p>
                  </div>
                </div>
                <motion.button
                  whileHover={{ scale: 1.1, rotate: 90 }}
                  whileTap={{ scale: 0.9 }}
                  type="button"
                  onClick={onClose}
                  className="p-2 rounded-xl text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  <X className="w-5 h-5" />
                </motion.button>
              </div>
            </div>

            {/* Scrollable Body */}
            <form onSubmit={handleCreate} className="flex flex-col flex-1 min-h-0">
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">

                {/* Error Banner */}
                <AnimatePresence>
                  {error && (
                    <motion.div
                      initial={{ opacity: 0, y: -10, height: 0 }}
                      animate={{ opacity: 1, y: 0, height: 'auto' }}
                      exit={{ opacity: 0, y: -10, height: 0 }}
                      className="flex items-start gap-3 p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/60"
                    >
                      <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-red-700 dark:text-red-400">{error}</p>
                      </div>
                      <button type="button" onClick={() => setError(null)} className="text-red-400 hover:text-red-600">
                        <X className="w-4 h-4" />
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* ── Offer Details Section ── */}
                <Section title="Offer Details" icon={FileText} defaultOpen>
                  <div className="space-y-4">
                    {/* Title */}
                    <div>
                      <label htmlFor="title" className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                        Title <span className="text-red-400">*</span>
                      </label>
                      <AnimatedInput
                        type="text"
                        name="title"
                        id="title"
                        required
                        defaultValue={offer?.title}
                        placeholders={[
                          "e.g. Summer Sale 2024",
                          "Spring Clearance",
                          "Black Friday Deals",
                          "Holiday Special Offer"
                        ]}
                        className={inputCls}
                      />
                    </div>

                    {/* Type & Default Discount Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="offer_type" className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                          Type <span className="text-red-400">*</span>
                        </label>
                        <div className="relative">
                          <select
                            name="offer_type"
                            id="offer_type"
                            required
                            value={offerType}
                            onChange={(e) => setOfferType(e.target.value === 'fixed' ? 'fixed' : 'percentage')}
                            className={inputCls + ' pr-10 appearance-none'}
                          >
                            <option value="percentage">Percentage (%)</option>
                            <option value="fixed">Fixed Amount</option>
                          </select>
                          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="bulk_offer" className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                          Default {offerType === 'percentage' ? '(%)' : '(Amt)'}
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            {offerType === 'percentage' ? (
                              <Percent className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
                            ) : (
                              <DollarSign className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
                            )}
                          </div>
                          <input
                            type="number"
                            step="0.01"
                            name="bulk_offer"
                            id="bulk_offer"
                            defaultValue={offer?.bulk_offer}
                            onChange={(e) => setDefaultDiscount(e.target.value)}
                            min={0}
                            max={offerType === 'percentage' ? 100 : undefined}
                            placeholder="0.00"
                            className={inputCls + ' pl-9'}
                          />
                        </div>
                        <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">Leave per-item blank to inherit.</p>
                      </div>
                    </div>

                    {/* Dates Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="start_date" className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                          <span className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 opacity-60" />
                            Start Date <span className="text-red-400">*</span>
                          </span>
                        </label>
                        <input
                          type="datetime-local"
                          name="start_date"
                          id="start_date"
                          required
                          defaultValue={toLocalDateTimeInputValue(offer?.start_date)}
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label htmlFor="expiration_date" className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                          <span className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 opacity-60" />
                            End Date
                          </span>
                        </label>
                        <div className="relative">
                          <input
                            type="datetime-local"
                            name="expiration_date"
                            id="expiration_date"
                            defaultValue={toLocalDateTimeInputValue(offer?.expiration_date)}
                            className={inputCls + ' pr-9'}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const el = document.getElementById('expiration_date') as HTMLInputElement | null
                              if (el) el.value = ''
                            }}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors"
                            title="Clear end date"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Description */}
                    <div>
                      <label htmlFor="description" className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                        Description
                      </label>
                      <textarea
                        name="description"
                        id="description"
                        rows={3}
                        defaultValue={offer?.description}
                        placeholder="Optional description for this offer..."
                        className={inputCls + ' resize-none'}
                      />
                    </div>

                    {/* Active Status Toggle */}
                    <label htmlFor="is_active" className="flex items-center gap-3 pt-1 cursor-pointer group">
                      <div className="relative">
                        <input
                          id="is_active"
                          name="is_active"
                          type="checkbox"
                          defaultChecked={offer?.is_active ?? true}
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-zinc-200 dark:bg-zinc-700 rounded-full peer-checked:bg-emerald-500 transition-colors duration-200" />
                        <div className="absolute left-0.5 top-0.5 w-5 h-5 bg-white rounded-full shadow-sm peer-checked:translate-x-5 transition-transform duration-200" />
                      </div>
                      <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300 select-none">
                        Active
                      </span>
                    </label>
                  </div>
                </Section>

                {/* ── Included Items Section ── */}
                <Section title="Included Items" icon={Sparkles} defaultOpen>
                  <div className="space-y-4">
                    {/* Add combos */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <InlineCombo
                        items={availableProducts}
                        selected={selectedProducts.map((p) => p.id)}
                        onSelect={addProduct}
                        placeholder="Search products..."
                        icon={Package}
                      />
                      <InlineCombo
                        items={availableCategories}
                        selected={selectedCategories.map((c) => c.id)}
                        onSelect={addCategory}
                        placeholder="Search categories..."
                        icon={Tag}
                      />
                    </div>

                    {/* Items list */}
                    <div className="bg-white dark:bg-zinc-800/40 rounded-xl border border-zinc-200 dark:border-zinc-700 overflow-hidden">
                      {mixedItems.length === 0 ? (
                        <div className="py-10 flex flex-col items-center justify-center text-zinc-400">
                          <Gift className="w-9 h-9 mb-3 opacity-30" />
                          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">No items added yet</p>
                          <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-1">Add products or categories above</p>
                        </div>
                      ) : (
                        <>
                          {/* Table header */}
                          <div className="flex items-center gap-3 px-4 py-2.5 bg-zinc-100/80 dark:bg-zinc-800/40 text-[10px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-widest border-b border-zinc-200 dark:border-zinc-700">
                            <div className="w-7" />
                            <div className="flex-1">Name</div>
                            <div className="w-24 text-right">Override {offerType === 'percentage' ? '(%)' : '(Amt)'}</div>
                            <div className="w-8" />
                          </div>

                          {/* Items */}
                          <div className="divide-y divide-zinc-100 dark:divide-zinc-700/50 max-h-72 overflow-y-auto">
                            <AnimatePresence mode="popLayout">
                              {mixedItems.map((item) => (
                                <motion.div
                                  key={`${item.type}-${item.id}`}
                                  layout
                                  initial={{ opacity: 0, x: -8 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  exit={{ opacity: 0, x: 8, height: 0 }}
                                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                                  className="flex items-center gap-3 px-4 py-2.5 hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition-colors group"
                                >
                                  {/* Type icon */}
                                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${
                                    item.type === 'product'
                                      ? 'bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700/40'
                                      : 'bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-700/40'
                                  }`}>
                                    {item.type === 'product' ? (
                                      <Package className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                                    ) : (
                                      <Tag className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                    )}
                                  </div>

                                  {/* Name */}
                                  <div className="flex-1 min-w-0">
                                    <span className="text-sm font-medium text-zinc-900 dark:text-white truncate block">{item.name}</span>
                                    <span className="text-[10px] text-zinc-500 uppercase tracking-wider">{item.type}</span>
                                  </div>

                                  {/* Override input */}
                                  <div className="w-24">
                                    <input
                                      type="number"
                                      step="0.01"
                                      placeholder={defaultDiscount || 'Inherit'}
                                      title={defaultDiscount ? `Inherits ${defaultDiscount} if empty` : 'No default discount set'}
                                      value={item.offer_amount || ''}
                                      onChange={(e) =>
                                        item.type === 'product'
                                          ? updateProductAmount(item.id, e.target.value)
                                          : updateCategoryAmount(item.id, e.target.value)
                                      }
                                      min={0}
                                      max={offerType === 'percentage' ? 100 : undefined}
                                      className="w-full rounded-lg border border-zinc-200 dark:border-zinc-600 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-white text-sm px-2 py-1.5 text-right focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all duration-200 placeholder-zinc-400"
                                    />
                                  </div>

                                  {/* Delete */}
                                  <button
                                    type="button"
                                    onClick={() => (item.type === 'product' ? removeProduct(item.id) : removeCategory(item.id))}
                                    className="w-8 flex items-center justify-center p-1.5 rounded-lg text-zinc-300 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors opacity-0 group-hover:opacity-100"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </motion.div>
                              ))}
                            </AnimatePresence>
                          </div>

                          {/* Summary footer */}
                          <div className="px-4 py-2 bg-zinc-50 dark:bg-zinc-800/30 border-t border-zinc-200 dark:border-zinc-700 text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-3">
                            <span className="inline-flex items-center gap-1">
                              <Package className="w-3 h-3" />
                              {selectedProducts.length} product{selectedProducts.length !== 1 ? 's' : ''}
                            </span>
                            <span className="text-zinc-300 dark:text-zinc-600">|</span>
                            <span className="inline-flex items-center gap-1">
                              <Tag className="w-3 h-3" />
                              {selectedCategories.length} categor{selectedCategories.length !== 1 ? 'ies' : 'y'}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </Section>
              </div>

              {/* Footer */}
              <div className="flex-shrink-0 px-6 py-4 border-t border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900">
                <div className="flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={isLoading}
                    className="px-5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-600 text-sm font-semibold text-zinc-700 dark:text-zinc-300 bg-white dark:bg-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors"
                  >
                    Cancel
                  </button>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="submit"
                    disabled={isLoading}
                    className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-xl shadow-md shadow-emerald-500/15 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      'Save Offer'
                    )}
                  </motion.button>
                </div>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
