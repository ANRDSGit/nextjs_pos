'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'motion/react'
import {
  X,
  Undo2,
  Loader2,
  AlertCircle,
  Package,
  CalendarDays,
  StickyNote,
  Search,
  Trash2,
  ChevronDown,
  Plus,
  ShoppingCart,
} from 'lucide-react'
import { createSupplierReturn } from '@/app/actions/supplier-returns'
import { getSupplierProducts, type SupplierProductItem } from '@/app/actions/purchase-orders'
import { toast } from 'sonner'

type SupplierRow = { id: number; name: string }

type ReturnItemUI = {
  key: string
  product_id: number | null
  variation_id: number | null
  product_name: string
  sku: string
  description: string
  quantity: number
  unit_cost: number
  reason: string
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

const inputCls =
  'w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-zinc-100 text-sm px-3.5 py-2.5 outline-none transition-all duration-200 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500/50 placeholder-zinc-400 dark:placeholder-zinc-500'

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
    <div className="border border-zinc-200 dark:border-zinc-700 rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-3 px-5 py-3.5 bg-zinc-50/50 dark:bg-zinc-800/30 hover:bg-zinc-100/50 dark:hover:bg-zinc-800/50 transition-colors"
      >
        <div className="p-1.5 rounded-lg bg-orange-500/10">
          <Icon className="w-4 h-4 text-orange-600 dark:text-orange-400" strokeWidth={1.8} />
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

interface SupplierReturnFormPanelProps {
  isOpen: boolean
  onClose: () => void
  suppliers: SupplierRow[]
}

export default function SupplierReturnFormPanel({ isOpen, onClose, suppliers }: SupplierReturnFormPanelProps) {
  const router = useRouter()

  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedSupplier, setSelectedSupplier] = useState<number | null>(null)
  const [supplierSearch, setSupplierSearch] = useState('')

  const [returnDate, setReturnDate] = useState(() => {
    const d = new Date()
    const yyyy = d.getFullYear()
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    const dd = String(d.getDate()).padStart(2, '0')
    return `${yyyy}-${mm}-${dd}`
  })

  const [notes, setNotes] = useState('')
  const [supplierProducts, setSupplierProducts] = useState<SupplierProductItem[]>([])
  const [productSearch, setProductSearch] = useState('')
  const [items, setItems] = useState<ReturnItemUI[]>([])

  // Reset form when opened
  useEffect(() => {
    if (isOpen) {
      setSelectedSupplier(null)
      setSupplierSearch('')
      setReturnDate(() => {
        const d = new Date()
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      })
      setNotes('')
      setSupplierProducts([])
      setProductSearch('')
      setItems([])
      setError(null)
    }
  }, [isOpen])

  // ESC handler
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [onClose])

  // Load supplier products
  useEffect(() => {
    if (!selectedSupplier) {
      setSupplierProducts([])
      setItems([])
      return
    }
    ;(async () => {
      try {
        const prods = await getSupplierProducts(selectedSupplier)
        setSupplierProducts(prods)
      } catch {
        setSupplierProducts([])
      }
    })()
  }, [selectedSupplier])

  const filteredSupplierProducts = supplierProducts.filter((p) => {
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
        const next = [...prev]
        next[existingIndex] = { ...existing, quantity: existing.quantity + 1 }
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
          unit_cost: product.cost,
          reason: '',
        },
      ]
    })
  }

  const removeItem = (key: string) => setItems((prev) => prev.filter((i) => i.key !== key))

  const updateItem = (key: string, patch: Partial<Pick<ReturnItemUI, 'quantity' | 'unit_cost' | 'reason'>>) => {
    setItems((prev) =>
      prev.map((i) => {
        if (i.key !== key) return i
        return {
          ...i,
          quantity: patch.quantity ?? i.quantity,
          unit_cost: patch.unit_cost ?? i.unit_cost,
          reason: patch.reason ?? i.reason,
        }
      })
    )
  }

  const totals = useMemo(() => {
    const totalCost = items.reduce((sum, it) => sum + it.quantity * it.unit_cost, 0)
    return { totalCost: round2(totalCost), itemCount: items.length }
  }, [items])

  const money = (n: number) => {
    const x = Number(n)
    if (!Number.isFinite(x)) return '-'
    return x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!selectedSupplier) {
      setError('Please select a supplier')
      return
    }
    if (items.length === 0) {
      setError('Please add at least one item')
      return
    }

    setIsLoading(true)
    setError(null)
    try {
      const result = await createSupplierReturn({
        supplier_id: selectedSupplier,
        return_date: returnDate || null,
        notes,
        items: items.map((it) => ({
          product_id: it.product_id,
          variation_id: it.variation_id,
          quantity: it.quantity,
          unit_cost: it.unit_cost,
          reason: it.reason || null,
        })),
      })

      toast.success('Supplier return created successfully')
      onClose()
      router.push(`/supplier-returns/${(result as any).id}`)
    } catch (err: any) {
      setError(err?.message || 'Failed to create supplier return')
    } finally {
      setIsLoading(false)
    }
  }

  const selectedSupplierName = suppliers.find((s) => s.id === selectedSupplier)?.name || ''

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
            <div className="flex-shrink-0 px-6 py-5 border-b border-zinc-200 dark:border-zinc-700 bg-gradient-to-r from-orange-50 to-amber-50 dark:from-orange-950/20 dark:to-amber-950/20">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <motion.div
                    initial={{ scale: 0, rotate: -180 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', delay: 0.15 }}
                    className="p-2.5 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 shadow-lg shadow-orange-500/20"
                  >
                    <Undo2 className="w-5 h-5 text-white" />
                  </motion.div>
                  <div>
                    <motion.h2
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.1 }}
                      className="text-lg font-bold text-zinc-900 dark:text-white"
                    >
                      New Supplier Return
                    </motion.h2>
                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.2 }}
                      className="text-xs text-zinc-500 dark:text-zinc-400"
                    >
                      Create a return to send stock back to supplier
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
            <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
              <div className="flex-1 overflow-y-auto main-scrollbar px-6 py-5 space-y-4">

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
                      <p className="text-sm font-medium text-red-700 dark:text-red-400 flex-1">{error}</p>
                      <button type="button" onClick={() => setError(null)} className="text-red-400 hover:text-red-600">
                        <X className="w-4 h-4" />
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Supplier & Date Section */}
                <Section title="Return Details" icon={Package} defaultOpen>
                  <div className="space-y-4">
                    {/* Supplier Select */}
                    <div>
                      <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                        Supplier <span className="text-red-400">*</span>
                      </label>
                      <select
                        value={selectedSupplier ?? ''}
                        onChange={(e) => setSelectedSupplier(e.target.value ? Number(e.target.value) : null)}
                        className={inputCls}
                      >
                        <option value="">Select supplier...</option>
                        {suppliers.map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                    </div>

                    {/* Date */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                          <CalendarDays className="w-3.5 h-3.5 inline mr-1 -mt-0.5" />
                          Return Date
                        </label>
                        <input
                          type="date"
                          value={returnDate}
                          onChange={(e) => setReturnDate(e.target.value)}
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                          Total Cost
                        </label>
                        <div className="flex items-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 px-3.5 py-2.5 text-sm">
                          <span className="text-zinc-400">Rs.</span>
                          <span className="font-semibold text-zinc-900 dark:text-white">{money(totals.totalCost)}</span>
                          {totals.itemCount > 0 && (
                            <span className="ml-auto text-xs text-zinc-400">{totals.itemCount} item{totals.itemCount !== 1 ? 's' : ''}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </Section>

                {/* Notes Section */}
                <Section title="Notes" icon={StickyNote} defaultOpen={false}>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={3}
                    placeholder="Optional notes about this return..."
                    className={inputCls + ' resize-none'}
                  />
                </Section>

                {/* Product Picker Section */}
                <Section title="Add Products" icon={ShoppingCart} defaultOpen>
                  <div className="space-y-3">
                    {!selectedSupplier ? (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="flex flex-col items-center py-8 text-zinc-400"
                      >
                        <Package className="w-10 h-10 mb-2 opacity-40" />
                        <p className="text-sm">Select a supplier to browse their products</p>
                      </motion.div>
                    ) : (
                      <>
                        {/* Product Search */}
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                          <input
                            type="text"
                            placeholder="Search products..."
                            value={productSearch}
                            onChange={(e) => setProductSearch(e.target.value)}
                            className={inputCls + ' pl-9'}
                          />
                        </div>

                        {/* Products List */}
                        <div className="max-h-56 overflow-y-auto main-scrollbar rounded-xl border border-zinc-200 dark:border-zinc-700 divide-y divide-zinc-100 dark:divide-zinc-800">
                          {filteredSupplierProducts.length === 0 ? (
                            <div className="px-4 py-6 text-center text-sm text-zinc-400">
                              {supplierProducts.length === 0 ? 'No products found for this supplier.' : 'No matching products.'}
                            </div>
                          ) : (
                            filteredSupplierProducts.map((p) => (
                              <motion.button
                                key={`${p.type}-${p.id}`}
                                type="button"
                                whileHover={{ backgroundColor: 'rgba(249, 115, 22, 0.05)' }}
                                whileTap={{ scale: 0.98 }}
                                onClick={() => addItem(p)}
                                className="w-full text-left px-4 py-3 flex items-center gap-3 transition-colors group"
                              >
                                <div className="p-1.5 rounded-lg bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400 group-hover:bg-orange-200 dark:group-hover:bg-orange-900/50 transition-colors">
                                  <Plus className="w-3.5 h-3.5" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="text-sm font-medium text-zinc-900 dark:text-white truncate">{p.product_name}</div>
                                  <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                                    {p.variation_sku || p.product_sku || ''}
                                    {p.type === 'variation'
                                      ? ` · ${[p.size, p.color, p.material].filter(Boolean).join(' ')}`
                                      : ''}
                                  </div>
                                </div>
                                <span className="text-xs font-medium text-zinc-400">Rs. {Number(p.cost).toFixed(2)}</span>
                              </motion.button>
                            ))
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </Section>

                {/* Return Items Section */}
                <div className="border border-zinc-200 dark:border-zinc-700 rounded-2xl overflow-hidden">
                  <div className="flex items-center gap-3 px-5 py-3.5 bg-zinc-50/50 dark:bg-zinc-800/30">
                    <div className="p-1.5 rounded-lg bg-orange-500/10">
                      <Undo2 className="w-4 h-4 text-orange-600 dark:text-orange-400" strokeWidth={1.8} />
                    </div>
                    <span className="text-sm font-semibold text-zinc-900 dark:text-white">
                      Return Items
                    </span>
                    {items.length > 0 && (
                      <span className="ml-auto px-2 py-0.5 bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300 text-xs font-medium rounded-full">
                        {items.length}
                      </span>
                    )}
                  </div>

                  <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    <AnimatePresence>
                      {items.length === 0 ? (
                        <motion.div
                          key="empty"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="flex flex-col items-center py-10 text-zinc-400"
                        >
                          <Undo2 className="w-8 h-8 mb-2 opacity-30" />
                          <p className="text-sm">No items added yet</p>
                          <p className="text-xs mt-1">Click on products above to add them</p>
                        </motion.div>
                      ) : (
                        items.map((it, idx) => (
                          <motion.div
                            key={it.key}
                            initial={{ opacity: 0, x: 30 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -30, height: 0 }}
                            transition={{ duration: 0.25, delay: idx * 0.02 }}
                            className="px-5 py-3 space-y-2"
                          >
                            <div className="flex items-start gap-3">
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-zinc-900 dark:text-white truncate">{it.product_name}</p>
                                <p className="text-xs text-zinc-400 truncate">{it.sku || it.description || ''}</p>
                              </div>
                              <div className="text-right flex-shrink-0">
                                <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                                  Rs. {money(it.quantity * it.unit_cost)}
                                </p>
                              </div>
                              <motion.button
                                type="button"
                                whileHover={{ scale: 1.2 }}
                                whileTap={{ scale: 0.8 }}
                                onClick={() => removeItem(it.key)}
                                className="p-1 rounded-lg text-zinc-300 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </motion.button>
                            </div>

                            <div className="grid grid-cols-3 gap-2">
                              <div>
                                <label className="block text-[10px] font-medium text-zinc-400 uppercase mb-0.5">Qty</label>
                                <input
                                  type="number"
                                  min={1}
                                  value={it.quantity}
                                  onChange={(e) => updateItem(it.key, { quantity: Number(e.target.value || 0) })}
                                  className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-zinc-100 text-sm px-2.5 py-1.5 text-center outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500/50"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-medium text-zinc-400 uppercase mb-0.5">Unit Cost</label>
                                <input
                                  type="number"
                                  min={0}
                                  step={0.01}
                                  value={it.unit_cost}
                                  onChange={(e) => updateItem(it.key, { unit_cost: Number(e.target.value || 0) })}
                                  className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-zinc-100 text-sm px-2.5 py-1.5 text-center outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500/50"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-medium text-zinc-400 uppercase mb-0.5">Reason</label>
                                <input
                                  type="text"
                                  value={it.reason}
                                  onChange={(e) => updateItem(it.key, { reason: e.target.value })}
                                  placeholder="Optional"
                                  className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-zinc-100 text-sm px-2.5 py-1.5 outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500/50"
                                />
                              </div>
                            </div>
                          </motion.div>
                        ))
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="flex-shrink-0 px-6 py-4 border-t border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-800/30">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm text-zinc-500">Total Return Value</span>
                  <span className="text-lg font-bold text-zinc-900 dark:text-white">Rs. {money(totals.totalCost)}</span>
                </div>
                <div className="flex gap-3">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={onClose}
                    className="flex-1 px-4 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-600 text-zinc-700 dark:text-zinc-300 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    Cancel
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="submit"
                    disabled={isLoading}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 disabled:from-gray-400 disabled:to-gray-500 text-white text-sm font-semibold shadow-lg shadow-orange-500/20 transition-all"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      <>
                        <Undo2 className="w-4 h-4" />
                        Create Return
                      </>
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
