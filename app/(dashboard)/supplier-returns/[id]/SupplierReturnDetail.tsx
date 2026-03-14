'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { motion, AnimatePresence } from 'motion/react'
import {
  deleteSupplierReturn,
  postSupplierReturn,
  updateSupplierReturnItems,
  voidSupplierReturn,
  type SupplierReturnHeader,
  type SupplierReturnItem,
} from '@/app/actions/supplier-returns'
import { getSupplierProducts, type SupplierProductItem } from '@/app/actions/purchase-orders'
import {
  ArrowUturnLeftIcon,
  CheckCircleIcon,
  PencilSquareIcon,
  TrashIcon,
  XCircleIcon,
  XMarkIcon,
  CheckIcon,
  PlusIcon,
  PrinterIcon,
  ClipboardDocumentListIcon,
  CurrencyDollarIcon,
  DocumentTextIcon,
  CalendarIcon,
  BuildingStorefrontIcon,
  TagIcon,
  ExclamationTriangleIcon,
  InboxIcon,
} from '@heroicons/react/24/outline'

type DraftItem = {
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

function formatDate(value: string) {
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

function money(n: number) {
  const x = Number(n)
  if (!Number.isFinite(x)) return '-'
  return x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

const statusConfig: Record<string, { label: string; bg: string; text: string; dot: string; icon: typeof CheckCircleIcon }> = {
  DRAFT: { label: 'Draft', bg: 'bg-amber-100 dark:bg-amber-900/30', text: 'text-amber-700 dark:text-amber-400', dot: 'bg-amber-500', icon: PencilSquareIcon },
  POSTED: { label: 'Posted', bg: 'bg-emerald-100 dark:bg-emerald-900/30', text: 'text-emerald-700 dark:text-emerald-400', dot: 'bg-emerald-500', icon: CheckCircleIcon },
  VOIDED: { label: 'Voided', bg: 'bg-red-100 dark:bg-red-900/30', text: 'text-red-700 dark:text-red-400', dot: 'bg-red-500', icon: XCircleIcon },
}

export default function SupplierReturnDetail({ header, items }: { header: SupplierReturnHeader; items: SupplierReturnItem[] }) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const canEdit = header.status === 'DRAFT'
  const [isEditing, setIsEditing] = useState(false)
  const [productSearch, setProductSearch] = useState('')

  const [supplierProducts, setSupplierProducts] = useState<SupplierProductItem[]>([])
  const [draftItems, setDraftItems] = useState<DraftItem[]>(() =>
    items.map((it) => ({
      key: String(it.id),
      product_id: it.product_id,
      variation_id: it.variation_id,
      product_name: it.product_name || '-',
      sku: it.variation_sku || '',
      description: '',
      quantity: it.quantity,
      unit_cost: it.unit_cost,
      reason: it.reason || '',
    }))
  )

  useEffect(() => {
    if (!canEdit) return

    ;(async () => {
      try {
        const prods = await getSupplierProducts(header.supplier_id)
        setSupplierProducts(prods)
      } catch {
        setSupplierProducts([])
      }
    })()
  }, [canEdit, header.supplier_id])

  const totals = useMemo(() => {
    const totalCost = draftItems.reduce((sum, it) => sum + it.quantity * it.unit_cost, 0)
    return { totalCost }
  }, [draftItems])

  const filteredProducts = useMemo(() => {
    if (!productSearch.trim()) return supplierProducts
    const q = productSearch.toLowerCase()
    return supplierProducts.filter(
      (p) =>
        p.product_name.toLowerCase().includes(q) ||
        (p.variation_sku || p.product_sku || '').toLowerCase().includes(q)
    )
  }, [supplierProducts, productSearch])

  const startEdit = () => {
    setDraftItems(
      items.map((it) => ({
        key: String(it.id),
        product_id: it.product_id,
        variation_id: it.variation_id,
        product_name: it.product_name || '-',
        sku: it.variation_sku || '',
        description: '',
        quantity: it.quantity,
        unit_cost: it.unit_cost,
        reason: it.reason || '',
      }))
    )
    setIsEditing(true)
  }

  const cancelEdit = () => {
    setIsEditing(false)
    setDraftItems(
      items.map((it) => ({
        key: String(it.id),
        product_id: it.product_id,
        variation_id: it.variation_id,
        product_name: it.product_name || '-',
        sku: it.variation_sku || '',
        description: '',
        quantity: it.quantity,
        unit_cost: it.unit_cost,
        reason: it.reason || '',
      }))
    )
  }

  const updateDraftItem = (key: string, patch: Partial<Pick<DraftItem, 'quantity' | 'unit_cost' | 'reason'>>) => {
    setDraftItems((prev) =>
      prev.map((it) => (it.key !== key ? it : { ...it, ...patch, quantity: patch.quantity ?? it.quantity, unit_cost: patch.unit_cost ?? it.unit_cost }))
    )
  }

  const removeDraftItem = (key: string) => setDraftItems((prev) => prev.filter((it) => it.key !== key))

  const addDraftItem = (product: SupplierProductItem) => {
    const productId = product.type === 'product' ? product.id : product.product_id
    const variationId = product.type === 'variation' ? product.id : null

    setDraftItems((prev) => {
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

  const saveItems = async () => {
    if (!confirm('Save item changes to this supplier return?')) return
    setLoading(true)
    try {
      await updateSupplierReturnItems(
        header.id,
        draftItems.map((it) => ({
          product_id: it.product_id,
          variation_id: it.variation_id,
          quantity: it.quantity,
          unit_cost: it.unit_cost,
          reason: it.reason || null,
        }))
      )
      setIsEditing(false)
      router.refresh()
      toast.success('Supplier return items updated')
    } catch (e: any) {
      toast.error(e?.message || 'Failed to update supplier return items')
    } finally {
      setLoading(false)
    }
  }

  const handlePost = async () => {
    if (!confirm('Post this supplier return? This will reduce stock.')) return
    setLoading(true)
    try {
      await postSupplierReturn(header.id)
      router.refresh()
      toast.success('Supplier return posted successfully')
    } catch (e: any) {
      toast.error(e?.message || 'Failed to post supplier return')
    } finally {
      setLoading(false)
    }
  }

  const handleVoid = async () => {
    if (!confirm('Void this supplier return?')) return
    setLoading(true)
    try {
      await voidSupplierReturn(header.id)
      router.refresh()
      toast.success('Supplier return voided')
    } catch (e: any) {
      toast.error(e?.message || 'Failed to void supplier return')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!confirm('Delete this supplier return? Only DRAFT returns can be deleted.')) return
    setLoading(true)
    try {
      await deleteSupplierReturn(header.id)
      toast.success('Supplier return deleted')
      router.push('/supplier-returns')
    } catch (e: any) {
      toast.error(e?.message || 'Failed to delete supplier return')
    } finally {
      setLoading(false)
    }
  }

  const status = statusConfig[header.status] || statusConfig.DRAFT
  const StatusIcon = status.icon
  const displayItems = isEditing
    ? draftItems
    : items.map((it) => ({
        key: String(it.id),
        product_id: it.product_id,
        variation_id: it.variation_id,
        product_name: it.product_name || '-',
        sku: it.variation_sku || '',
        description: '',
        quantity: it.quantity,
        unit_cost: it.unit_cost,
        reason: it.reason || '',
      }))

  const inputCls =
    'w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-white text-sm px-3 py-2 outline-none transition-all duration-200 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500/50 tabular-nums'

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="relative bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 rounded-2xl shadow-sm overflow-hidden"
      >
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-orange-400 to-amber-500" />
        <div className="p-6">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
            {/* Left: Title & Meta */}
            <div className="flex items-start gap-4">
              <div className="p-3 rounded-xl bg-orange-100 dark:bg-orange-900/30 shrink-0">
                <ArrowUturnLeftIcon className="w-6 h-6 text-orange-600 dark:text-orange-400" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-zinc-900 dark:text-white tracking-tight">
                  {header.return_number}
                </h1>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-sm text-zinc-500 dark:text-zinc-400">
                  <span className="inline-flex items-center gap-1.5">
                    <BuildingStorefrontIcon className="w-4 h-4 opacity-60" />
                    {header.supplier_name}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarIcon className="w-4 h-4 opacity-60" />
                    {formatDate(header.return_date)}
                  </span>
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${status.bg} ${status.text}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
                    {status.label}
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Actions */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
                <Link
                  href={`/supplier-returns/${header.id}/print`}
                  className="inline-flex items-center gap-2 px-4 py-2.5 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 text-sm font-medium rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-all duration-200"
                >
                  <PrinterIcon className="w-4 h-4" />
                  Print
                </Link>
              </motion.div>

              {canEdit && !isEditing && (
                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
                  onClick={startEdit}
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-4 py-2.5 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 text-sm font-medium rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-all duration-200"
                >
                  <PencilSquareIcon className="w-4 h-4" />
                  Edit Items
                </motion.button>
              )}

              <AnimatePresence>
                {canEdit && isEditing && (
                  <>
                    <motion.button
                      initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
                      whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
                      onClick={cancelEdit}
                      disabled={loading}
                      className="inline-flex items-center gap-2 px-4 py-2.5 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 text-sm font-medium rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-all duration-200"
                    >
                      <XMarkIcon className="w-4 h-4" />
                      Cancel
                    </motion.button>
                    <motion.button
                      initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
                      whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
                      onClick={saveItems}
                      disabled={loading}
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 disabled:opacity-50 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-500/20 transition-all duration-200"
                    >
                      <CheckIcon className="w-4 h-4" />
                      Save
                    </motion.button>
                  </>
                )}
              </AnimatePresence>

              {header.status === 'DRAFT' && (
                <>
                  <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
                    onClick={handlePost}
                    disabled={loading}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 disabled:opacity-50 text-white text-sm font-semibold rounded-xl shadow-lg shadow-blue-500/20 transition-all duration-200"
                  >
                    <CheckCircleIcon className="w-4 h-4" />
                    Post
                  </motion.button>
                  <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
                    onClick={handleVoid}
                    disabled={loading}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 disabled:opacity-50 text-white text-sm font-semibold rounded-xl shadow-lg shadow-red-500/20 transition-all duration-200"
                  >
                    <XCircleIcon className="w-4 h-4" />
                    Void
                  </motion.button>
                  <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
                    onClick={handleDelete}
                    disabled={loading}
                    className="inline-flex items-center gap-2 px-4 py-2.5 border border-red-200 dark:border-red-800/50 text-red-600 dark:text-red-400 text-sm font-medium rounded-xl hover:bg-red-50 dark:hover:bg-red-900/20 transition-all duration-200"
                  >
                    <TrashIcon className="w-4 h-4" />
                    Delete
                  </motion.button>
                </>
              )}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Info Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            label: 'Total Cost',
            value: money(isEditing ? totals.totalCost : header.total_cost),
            icon: CurrencyDollarIcon,
            gradient: 'from-emerald-400 to-emerald-600',
            iconBg: 'bg-emerald-100 dark:bg-emerald-900/30',
            iconClr: 'text-emerald-600 dark:text-emerald-400',
            valueClr: 'text-emerald-600 dark:text-emerald-400',
            span: 1,
          },
          {
            label: 'Items',
            value: String(displayItems.length),
            icon: ClipboardDocumentListIcon,
            gradient: 'from-blue-400 to-blue-600',
            iconBg: 'bg-blue-100 dark:bg-blue-900/30',
            iconClr: 'text-blue-600 dark:text-blue-400',
            valueClr: 'text-blue-600 dark:text-blue-400',
            span: 1,
          },
          {
            label: 'Notes',
            value: header.notes || 'No notes',
            icon: DocumentTextIcon,
            gradient: 'from-violet-400 to-violet-600',
            iconBg: 'bg-violet-100 dark:bg-violet-900/30',
            iconClr: 'text-violet-600 dark:text-violet-400',
            valueClr: '',
            span: 1,
            isText: true,
          },
        ].map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 + i * 0.06 }}
            className={`relative bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-700/80 p-5 overflow-hidden shadow-sm ${
              card.span > 1 ? `md:col-span-${card.span}` : ''
            }`}
          >
            <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${card.gradient}`} />
            <div className="flex items-start gap-3">
              <div className={`p-2.5 rounded-xl ${card.iconBg} shrink-0`}>
                <card.icon className={`w-5 h-5 ${card.iconClr}`} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">{card.label}</p>
                {card.isText ? (
                  <p className="text-sm text-zinc-700 dark:text-zinc-300 mt-1 break-words">{card.value}</p>
                ) : (
                  <p className={`text-xl font-bold tabular-nums mt-0.5 ${card.valueClr || 'text-zinc-900 dark:text-white'}`}>{card.value}</p>
                )}
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Add Items Panel (editing mode) */}
      <AnimatePresence>
        {isEditing && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 rounded-2xl shadow-sm overflow-hidden">
              <div className="p-5 border-b border-zinc-200 dark:border-zinc-700">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-orange-100 dark:bg-orange-900/30">
                      <PlusIcon className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Add Items</h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">Click a product to add it to the return</p>
                    </div>
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Search products..."
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      className="pl-8 pr-4 py-2 w-56 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500/50 placeholder-zinc-400"
                    />
                    <TagIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-400" />
                  </div>
                </div>
              </div>

              {filteredProducts.length === 0 ? (
                <div className="p-8 text-center text-sm text-zinc-500">No supplier products found.</div>
              ) : (
                <div className="max-h-64 overflow-auto divide-y divide-zinc-100 dark:divide-zinc-800">
                  {filteredProducts.map((p, i) => (
                    <motion.button
                      key={`${p.type}-${p.id}`}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.02 }}
                      type="button"
                      onClick={() => addDraftItem(p)}
                      className="w-full text-left px-5 py-3 hover:bg-orange-50/60 dark:hover:bg-orange-900/10 transition-colors duration-150 group"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-sm font-semibold text-zinc-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                            {p.product_name}
                          </span>
                          <p className="text-xs text-zinc-400 mt-0.5">
                            {p.variation_sku || p.product_sku || ''}
                            {p.type === 'variation' ? ` · ${[p.size, p.color, p.material].filter(Boolean).join(' / ')}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">{money(p.cost)}</span>
                          <PlusIcon className="w-4 h-4 text-zinc-300 dark:text-zinc-600 group-hover:text-orange-500 dark:group-hover:text-orange-400 transition-colors" />
                        </div>
                      </div>
                    </motion.button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Items Table */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 rounded-2xl shadow-sm overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-700 flex items-center gap-3">
          <div className="p-2 rounded-xl bg-orange-100 dark:bg-orange-900/30">
            <ClipboardDocumentListIcon className="w-4 h-4 text-orange-600 dark:text-orange-400" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-zinc-900 dark:text-white">Return Items</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{displayItems.length} item{displayItems.length !== 1 ? 's' : ''} in this return</p>
          </div>
        </div>

        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b-2 border-zinc-200 dark:border-zinc-700 bg-zinc-50/60 dark:bg-zinc-800/40">
                <th className="px-5 py-4 text-left text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider w-10">#</th>
                <th className="px-5 py-4 text-left text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Product</th>
                <th className="px-5 py-4 text-left text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">SKU</th>
                <th className="px-5 py-4 text-right text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Qty</th>
                <th className="px-5 py-4 text-right text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Unit Cost</th>
                <th className="px-5 py-4 text-right text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">Total</th>
                <th className="px-5 py-4 text-left text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Reason</th>
                {isEditing && <th className="px-5 py-4 w-12" />}
              </tr>
            </thead>
            <tbody>
              <AnimatePresence>
                {displayItems.length === 0 ? (
                  <tr>
                    <td colSpan={isEditing ? 8 : 7} className="px-5 py-16 text-center">
                      <div className="flex flex-col items-center gap-3">
                        <div className="p-3 rounded-full bg-zinc-100 dark:bg-zinc-800">
                          <InboxIcon className="w-6 h-6 text-zinc-400" />
                        </div>
                        <p className="text-sm text-zinc-500">No items in this return</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  displayItems.map((it, idx) => (
                    <motion.tr
                      key={it.key}
                      layout
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 12, height: 0 }}
                      transition={{ duration: 0.25, delay: idx * 0.03 }}
                      className="group border-b border-zinc-100 dark:border-zinc-800 last:border-0 hover:bg-orange-50/40 dark:hover:bg-orange-900/10 transition-colors duration-200"
                    >
                      <td className="px-5 py-4 text-zinc-400 text-xs font-medium tabular-nums">{idx + 1}</td>
                      <td className="px-5 py-4">
                        <span className="font-semibold text-zinc-900 dark:text-white">{it.product_name}</span>
                      </td>
                      <td className="px-5 py-4">
                        <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400 px-2 py-1 bg-zinc-100 dark:bg-zinc-800 rounded-md">
                          {it.sku || it.description || '-'}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        {isEditing ? (
                          <input
                            type="number"
                            min={1}
                            value={it.quantity}
                            onChange={(e) => updateDraftItem(it.key, { quantity: Number(e.target.value || 0) })}
                            className={`${inputCls} w-20 text-right`}
                          />
                        ) : (
                          <span className="font-semibold text-zinc-900 dark:text-white tabular-nums">{it.quantity}</span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {isEditing ? (
                          <input
                            type="number"
                            min={0}
                            step={0.01}
                            value={it.unit_cost}
                            onChange={(e) => updateDraftItem(it.key, { unit_cost: Number(e.target.value || 0) })}
                            className={`${inputCls} w-28 text-right`}
                          />
                        ) : (
                          <span className="text-zinc-700 dark:text-zinc-300 tabular-nums">{money(it.unit_cost)}</span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">{money(it.quantity * it.unit_cost)}</span>
                      </td>
                      <td className="px-5 py-4">
                        {isEditing ? (
                          <input
                            type="text"
                            value={it.reason}
                            onChange={(e) => updateDraftItem(it.key, { reason: e.target.value })}
                            className={`${inputCls} text-left`}
                            placeholder="Reason..."
                          />
                        ) : (
                          <span className="text-sm text-zinc-600 dark:text-zinc-400">{it.reason || '-'}</span>
                        )}
                      </td>
                      {isEditing && (
                        <td className="px-5 py-4 text-center">
                          <motion.button
                            whileHover={{ scale: 1.15 }}
                            whileTap={{ scale: 0.85 }}
                            type="button"
                            onClick={() => removeDraftItem(it.key)}
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </motion.button>
                        </td>
                      )}
                    </motion.tr>
                  ))
                )}
              </AnimatePresence>
            </tbody>
            {displayItems.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-zinc-200 dark:border-zinc-700 bg-zinc-50/40 dark:bg-zinc-800/20">
                  <td colSpan={isEditing ? 4 : 3} className="px-5 py-4">
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">
                      {displayItems.length} item{displayItems.length !== 1 ? 's' : ''} · {displayItems.reduce((s, it) => s + it.quantity, 0)} total qty
                    </span>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <span className="text-sm font-bold text-zinc-900 dark:text-white">Grand Total</span>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {money(isEditing ? totals.totalCost : header.total_cost)}
                    </span>
                  </td>
                  <td colSpan={isEditing ? 2 : 1} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </motion.div>
    </div>
  )
}
