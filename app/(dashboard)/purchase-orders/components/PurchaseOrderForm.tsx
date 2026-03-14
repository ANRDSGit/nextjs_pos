'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { 
  createPurchaseOrder, 
  getSupplierProducts, 
  SupplierProductItem 
} from '@/app/actions/purchase-orders'
import { toast } from 'sonner'
import { motion, AnimatePresence } from 'motion/react'
import {
  X,
  ClipboardList,
  Truck,
  Calendar,
  Package,
  Plus,
  Minus,
  Trash2,
  ChevronDown,
  FileText,
  ScrollText,
  DollarSign,
  Search,
  ShoppingCart,
  Loader2,
  AlertCircle,
  Check,
  Hash,
} from 'lucide-react'

interface PurchaseOrderFormModalProps {
  isOpen: boolean
  onClose: () => void
  suppliers: Array<{ id: number; name: string }>
}

interface OrderItem {
  id: string
  type: 'product' | 'variation'
  product_id?: number
  variation_id?: number
  product_name: string
  sku: string
  description: string
  quantity: number
  unit_cost: number
  total_cost: number
}

const inputCls =
  'w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-zinc-100 text-sm px-3.5 py-2.5 outline-none transition-all duration-200 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 placeholder-zinc-400 dark:placeholder-zinc-500'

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
        <div className="p-1.5 rounded-lg bg-emerald-500/10">
          <Icon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" strokeWidth={1.8} />
        </div>
        <span className="text-sm font-semibold text-zinc-900 dark:text-white flex-1 text-left">{title}</span>
        {badge !== undefined && (
          <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400">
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

export default function PurchaseOrderFormModal({ isOpen, onClose, suppliers }: PurchaseOrderFormModalProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedSupplier, setSelectedSupplier] = useState<number | null>(null)
  const [supplierProducts, setSupplierProducts] = useState<SupplierProductItem[]>([])
  const [loadingProducts, setLoadingProducts] = useState(false)
  const [productSearch, setProductSearch] = useState('')
  const [items, setItems] = useState<OrderItem[]>([])
  const [expectedDate, setExpectedDate] = useState('')
  const [notes, setNotes] = useState('')
  const [terms, setTerms] = useState('Payment due within 30 days')

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [onClose])

  useEffect(() => {
    if (isOpen) {
      setSelectedSupplier(null)
      setSupplierProducts([])
      setItems([])
      setExpectedDate('')
      setNotes('')
      setTerms('Payment due within 30 days')
      setError(null)
      setProductSearch('')
    }
  }, [isOpen])

  useEffect(() => {
    if (selectedSupplier) {
      loadSupplierProducts(selectedSupplier)
    } else {
      setSupplierProducts([])
      setItems([])
    }
  }, [selectedSupplier])

  const loadSupplierProducts = async (supplierId: number) => {
    setLoadingProducts(true)
    try {
      const products = await getSupplierProducts(supplierId)
      setSupplierProducts(products)
    } catch (error) {
      console.error('Error loading supplier products:', error)
    } finally {
      setLoadingProducts(false)
    }
  }

  const filteredProducts = supplierProducts.filter(p => {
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
    const variationId = product.type === 'variation' ? product.id : undefined

    setItems(prevItems => {
      const existingIndex = prevItems.findIndex(item => {
        const itemVariationId = item.variation_id ?? null
        const incomingVariationId = variationId ?? null
        return item.product_id === productId && itemVariationId === incomingVariationId
      })

      if (existingIndex >= 0) {
        const existing = prevItems[existingIndex]
        const nextQty = existing.quantity + 1
        const updated: OrderItem = {
          ...existing,
          quantity: nextQty,
          total_cost: nextQty * existing.unit_cost
        }
        const next = [...prevItems]
        next[existingIndex] = updated
        return next
      }

      const newItem: OrderItem = {
        id: Math.random().toString(36).substr(2, 9),
        type: product.type,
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
        total_cost: product.cost
      }

      return [...prevItems, newItem]
    })
  }

  const updateItemQuantity = (id: string, quantity: number) => {
    setItems(prevItems =>
      prevItems.map(item =>
        item.id === id ? { ...item, quantity, total_cost: quantity * item.unit_cost } : item
      )
    )
  }

  const updateItemCost = (id: string, cost: number) => {
    setItems(prevItems =>
      prevItems.map(item =>
        item.id === id ? { ...item, unit_cost: cost, total_cost: item.quantity * cost } : item
      )
    )
  }

  const removeItem = (id: string) => {
    setItems(prevItems => prevItems.filter(item => item.id !== id))
  }

  const calculateTotals = () => {
    const subtotal = items.reduce((sum, item) => sum + item.total_cost, 0)
    const tax = 0
    const total = subtotal + tax
    return { subtotal, tax, total }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!selectedSupplier) {
      setError('Please select a supplier')
      return
    }

    if (items.length === 0) {
      setError('Please add at least one item')
      return
    }

    setIsLoading(true)

    try {
      const result = await createPurchaseOrder({
        supplier_id: selectedSupplier,
        expected_date: expectedDate || undefined,
        items: items.map(item => ({
          product_id: item.product_id,
          variation_id: item.variation_id,
          quantity: item.quantity,
          unit_cost: item.unit_cost
        })),
        notes,
        terms
      })

      toast.success('Purchase order created successfully')
      onClose()
      router.push(`/purchase-orders/${result.id}`)
    } catch (error) {
      console.error('Error creating purchase order:', error)
      setError('Failed to create purchase order')
    } finally {
      setIsLoading(false)
    }
  }

  const totals = calculateTotals()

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
                    className="p-2.5 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 shadow-lg shadow-emerald-500/20"
                  >
                    <ClipboardList className="w-5 h-5 text-white" />
                  </motion.div>
                  <div>
                    <motion.h2
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.1 }}
                      className="text-lg font-bold text-zinc-900 dark:text-white"
                    >
                      New Purchase Order
                    </motion.h2>
                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.2 }}
                      className="text-xs text-zinc-500 dark:text-zinc-400"
                    >
                      Create a new purchase order for a supplier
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
                      <div className="flex-1">
                        <p className="text-sm font-medium text-red-700 dark:text-red-400">{error}</p>
                      </div>
                      <button type="button" onClick={() => setError(null)} className="text-red-400 hover:text-red-600">
                        <X className="w-4 h-4" />
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Order Details Section */}
                <Section title="Order Details" icon={ClipboardList} defaultOpen>
                  <div className="space-y-4">
                    {/* Supplier */}
                    <div>
                      <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                        Supplier <span className="text-red-400">*</span>
                      </label>
                      <select
                        required
                        value={selectedSupplier || ''}
                        onChange={(e) => setSelectedSupplier(Number(e.target.value) || null)}
                        className={inputCls}
                      >
                        <option value="">Select a supplier</option>
                        {suppliers.map(supplier => (
                          <option key={supplier.id} value={supplier.id}>
                            {supplier.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Expected Delivery Date */}
                    <div>
                      <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5" />
                          Expected Delivery Date
                        </span>
                      </label>
                      <input
                        type="date"
                        value={expectedDate}
                        onChange={(e) => setExpectedDate(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                </Section>

                {/* Add Items Section */}
                <AnimatePresence>
                  {selectedSupplier && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                    >
                      <Section title="Add Items" icon={Package} defaultOpen badge={supplierProducts.length}>
                        {loadingProducts ? (
                          <div className="flex items-center justify-center py-8 gap-3">
                            <Loader2 className="w-5 h-5 text-emerald-500 animate-spin" />
                            <span className="text-sm text-zinc-500 dark:text-zinc-400">Loading products...</span>
                          </div>
                        ) : supplierProducts.length === 0 ? (
                          <div className="text-center py-8">
                            <Package className="w-8 h-8 text-zinc-300 dark:text-zinc-600 mx-auto mb-2" />
                            <p className="text-sm text-zinc-500 dark:text-zinc-400">No products found for this supplier</p>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {/* Product Search */}
                            <div className="relative">
                              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                              <input
                                type="text"
                                placeholder="Search products..."
                                value={productSearch}
                                onChange={(e) => setProductSearch(e.target.value)}
                                className={`${inputCls} !pl-9`}
                              />
                            </div>

                            {/* Product Grid */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1 main-scrollbar">
                              {filteredProducts.map((product, idx) => (
                                <motion.button
                                  key={`${product.type}-${product.id}`}
                                  type="button"
                                  initial={{ opacity: 0, scale: 0.95 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  transition={{ delay: idx * 0.02 }}
                                  whileHover={{ scale: 1.02 }}
                                  whileTap={{ scale: 0.98 }}
                                  onClick={() => addItem(product)}
                                  className="text-left p-3 border border-zinc-200 dark:border-zinc-700 rounded-xl hover:border-emerald-300 dark:hover:border-emerald-700 hover:bg-emerald-50/50 dark:hover:bg-emerald-900/10 transition-all duration-150 group"
                                >
                                  <div className="flex items-start gap-2.5">
                                    <div className="p-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 group-hover:bg-emerald-100 dark:group-hover:bg-emerald-900/30 transition-colors flex-shrink-0">
                                      <Package className="w-3.5 h-3.5 text-zinc-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <div className="font-medium text-zinc-900 dark:text-white text-xs truncate">
                                        {product.product_name}
                                      </div>
                                      {product.type === 'variation' && (
                                        <div className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
                                          {[product.size, product.color, product.material].filter(Boolean).join(' · ')}
                                        </div>
                                      )}
                                      <div className="flex items-center justify-between mt-1">
                                        <span className="text-[10px] text-zinc-400 dark:text-zinc-500 font-mono">
                                          {product.variation_sku || product.product_sku}
                                        </span>
                                        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                                          ${product.cost.toFixed(2)}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                </motion.button>
                              ))}
                            </div>
                          </div>
                        )}
                      </Section>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Order Items Section */}
                <AnimatePresence>
                  {items.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                    >
                      <Section title="Order Items" icon={ShoppingCart} defaultOpen badge={items.length}>
                        <div className="space-y-2">
                          <AnimatePresence mode="popLayout">
                            {items.map((item, idx) => (
                              <motion.div
                                key={item.id}
                                layout
                                initial={{ opacity: 0, x: -20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: 20, scale: 0.95 }}
                                transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                                className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-800/30 group"
                              >
                                <div className="flex items-start gap-3">
                                  {/* Item Number */}
                                  <div className="w-6 h-6 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center flex-shrink-0 mt-0.5">
                                    <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">{idx + 1}</span>
                                  </div>

                                  {/* Item Info */}
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="min-w-0">
                                        <p className="text-sm font-semibold text-zinc-900 dark:text-white truncate">{item.product_name}</p>
                                        {item.description && (
                                          <p className="text-[10px] text-zinc-500 dark:text-zinc-400">{item.description}</p>
                                        )}
                                        <p className="text-[10px] text-zinc-400 dark:text-zinc-500 font-mono mt-0.5">SKU: {item.sku}</p>
                                      </div>
                                      <motion.button
                                        whileHover={{ scale: 1.15 }}
                                        whileTap={{ scale: 0.9 }}
                                        type="button"
                                        onClick={() => removeItem(item.id)}
                                        className="p-1.5 rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all opacity-0 group-hover:opacity-100"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </motion.button>
                                    </div>

                                    {/* Quantity and Cost */}
                                    <div className="flex items-center gap-3 mt-2">
                                      <div className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => updateItemQuantity(item.id, Math.max(1, item.quantity - 1))}
                                          className="p-1 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-500 hover:text-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                                        >
                                          <Minus className="w-3 h-3" />
                                        </button>
                                        <input
                                          type="number"
                                          min="1"
                                          value={item.quantity}
                                          onChange={(e) => updateItemQuantity(item.id, parseInt(e.target.value) || 1)}
                                          className="w-14 px-2 py-1 text-center text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/20"
                                        />
                                        <button
                                          type="button"
                                          onClick={() => updateItemQuantity(item.id, item.quantity + 1)}
                                          className="p-1 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-500 hover:text-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                                        >
                                          <Plus className="w-3 h-3" />
                                        </button>
                                      </div>
                                      <span className="text-zinc-300 dark:text-zinc-600">×</span>
                                      <div className="relative">
                                        <DollarSign className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-zinc-400" />
                                        <input
                                          type="number"
                                          step="0.01"
                                          min="0"
                                          value={item.unit_cost}
                                          onChange={(e) => updateItemCost(item.id, parseFloat(e.target.value) || 0)}
                                          className="w-24 pl-6 pr-2 py-1 text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/20 text-right"
                                        />
                                      </div>
                                      <span className="text-zinc-300 dark:text-zinc-600">=</span>
                                      <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                        ${item.total_cost.toFixed(2)}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              </motion.div>
                            ))}
                          </AnimatePresence>
                        </div>
                      </Section>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Notes & Terms */}
                <AnimatePresence>
                  {selectedSupplier && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ type: 'spring', stiffness: 300, damping: 24, delay: 0.05 }}
                    >
                      <Section title="Notes & Terms" icon={ScrollText} defaultOpen={false}>
                        <div className="space-y-4">
                          <div>
                            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                              <span className="inline-flex items-center gap-1.5">
                                <FileText className="w-3.5 h-3.5" />
                                Notes
                              </span>
                            </label>
                            <textarea
                              rows={3}
                              value={notes}
                              onChange={(e) => setNotes(e.target.value)}
                              placeholder="Additional notes for this order..."
                              className={`${inputCls} resize-none`}
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                              <span className="inline-flex items-center gap-1.5">
                                <ScrollText className="w-3.5 h-3.5" />
                                Terms & Conditions
                              </span>
                            </label>
                            <textarea
                              rows={3}
                              value={terms}
                              onChange={(e) => setTerms(e.target.value)}
                              className={`${inputCls} resize-none`}
                            />
                          </div>
                        </div>
                      </Section>
                    </motion.div>
                  )}
                </AnimatePresence>

              </div>

              {/* Footer - Fixed at bottom */}
              <div className="flex-shrink-0 border-t border-zinc-200 dark:border-zinc-700 bg-zinc-50/80 dark:bg-zinc-800/50 backdrop-blur-sm">
                {/* Totals */}
                {items.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="px-6 pt-4 pb-2 space-y-1"
                  >
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-zinc-500 dark:text-zinc-400">Subtotal</span>
                      <span className="font-medium text-zinc-700 dark:text-zinc-300 tabular-nums">${totals.subtotal.toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-zinc-500 dark:text-zinc-400">Tax</span>
                      <span className="font-medium text-zinc-700 dark:text-zinc-300 tabular-nums">${totals.tax.toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-zinc-200 dark:border-zinc-700">
                      <span className="text-base font-bold text-zinc-900 dark:text-white">Total</span>
                      <motion.span
                        key={totals.total}
                        initial={{ scale: 1.1 }}
                        animate={{ scale: 1 }}
                        className="text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums"
                      >
                        ${totals.total.toFixed(2)}
                      </motion.span>
                    </div>
                  </motion.div>
                )}

                {/* Action Buttons */}
                <div className="px-6 py-4 flex items-center gap-3">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={onClose}
                    className="flex-1 px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all duration-200"
                  >
                    Cancel
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="submit"
                    disabled={isLoading || items.length === 0 || !selectedSupplier}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:from-zinc-400 disabled:to-zinc-500 text-white text-sm font-semibold shadow-lg shadow-emerald-500/20 disabled:shadow-none transition-all duration-200"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        Create Purchase Order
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
