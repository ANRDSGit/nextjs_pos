'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { motion, AnimatePresence } from 'motion/react'
import {
  ArrowLeft,
  CalendarDays,
  DollarSign,
  FileText,
  Loader2,
  Minus,
  Package,
  Plus,
  Receipt,
  Search,
  ShieldCheck,
  StickyNote,
  Trash2,
  User,
} from 'lucide-react'

import { createProformaInvoice } from '@/app/actions/proforma-invoices'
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
}

function formatMoney(amount: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
}

const inputClass =
  'w-full px-4 py-2.5 border border-zinc-200 dark:border-zinc-700 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-white text-sm focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500/50 outline-none transition-all duration-200'

const textareaClass =
  'w-full px-4 py-2.5 border border-zinc-200 dark:border-zinc-700 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-white text-sm focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500/50 outline-none transition-all duration-200 resize-none'

export default function ProformaInvoiceForm({ customers }: { customers: CustomerOption[] }) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)

  const [selectedCustomer, setSelectedCustomer] = useState<number | ''>('')
  const [validUntil, setValidUntil] = useState('')
  const [discountAmount, setDiscountAmount] = useState<number>(0)
  const [taxAmount, setTaxAmount] = useState<number>(0)
  const [notes, setNotes] = useState('')
  const [terms, setTerms] = useState('Payment due within 30 days')

  const [catalog, setCatalog] = useState<SalesCatalogItem[]>([])
  const [catalogSearch, setCatalogSearch] = useState('')
  const [items, setItems] = useState<LineItem[]>([])

  useEffect(() => {
    ;(async () => {
      try {
        const res = await getSalesCatalogItems({ limit: 1000 })
        setCatalog(res as any)
      } catch (e) {
        console.error('Failed to load catalog', e)
      }
    })()
  }, [])

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase()
    if (!q) return catalog
    return catalog.filter((c) => {
      const sku = (c.variation_sku || c.product_sku || '').toLowerCase()
      return c.product_name.toLowerCase().includes(q) || sku.includes(q)
    })
  }, [catalog, catalogSearch])

  const addItem = (catalogItem: SalesCatalogItem) => {
    const productId = catalogItem.product_id
    const variationId = catalogItem.variation_id
    const sku = catalogItem.variation_sku || catalogItem.product_sku || ''
    const variant = [catalogItem.size, catalogItem.color, catalogItem.material].filter(Boolean).join(' / ')

    setItems((prev) => {
      const existingIndex = prev.findIndex(
        (it) => it.product_id === productId && (it.variation_id ?? null) === (variationId ?? null),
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
      const newItem: LineItem = {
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
      }

      return [...prev, newItem]
    })
  }

  const updateItem = (client_id: string, patch: Partial<Pick<LineItem, 'quantity' | 'unit_price' | 'description'>>) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.client_id !== client_id) return it
        const nextQty = patch.quantity ?? it.quantity
        const nextPrice = patch.unit_price ?? it.unit_price
        const nextDesc = patch.description ?? it.description
        return {
          ...it,
          quantity: nextQty,
          unit_price: nextPrice,
          description: nextDesc,
          line_total: nextQty * nextPrice,
        }
      }),
    )
  }

  const removeItem = (client_id: string) => {
    setItems((prev) => prev.filter((it) => it.client_id !== client_id))
  }

  const totals = useMemo(() => {
    const subtotal = items.reduce((sum, it) => sum + it.line_total, 0)
    const total = subtotal - (discountAmount || 0) + (taxAmount || 0)
    return { subtotal, total }
  }, [items, discountAmount, taxAmount])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (items.length === 0) {
      toast.warning('Please add at least one item')
      return
    }

    setIsLoading(true)
    try {
      const result = await createProformaInvoice({
        customer_id: selectedCustomer === '' ? null : Number(selectedCustomer),
        valid_until: validUntil || null,
        notes,
        terms,
        discount_amount: discountAmount,
        tax_amount: taxAmount,
        items: items.map((it) => ({
          product_id: it.product_id,
          variation_id: it.variation_id,
          description: it.description || null,
          quantity: it.quantity,
          unit_price: it.unit_price,
        })),
        created_by_user_id: null,
      })

      toast.success('Proforma invoice created successfully')
      router.push(`/proforma-invoices/${result.id}`)
    } catch (err) {
      console.error(err)
      toast.error('Failed to create proforma invoice')
    } finally {
      setIsLoading(false)
    }
  }

  /* Animation variants */
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.06, delayChildren: 0.1 },
    },
  }

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { type: 'spring' as const, stiffness: 300, damping: 24 } },
  }

  return (
    <form onSubmit={handleSubmit}>
      <motion.div className="space-y-6" variants={containerVariants} initial="hidden" animate="visible">
        {/* ── Hero Header ── */}
        <motion.div
          variants={itemVariants}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-violet-600 via-purple-600 to-indigo-700 p-6 shadow-xl shadow-purple-500/10"
        >
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wNSI+PHBhdGggZD0iTTM2IDM0djItSDJ2LTJoMzR6bTAtMzBoMnYyOGgtMlY0em0tNCA0aDJ2MjRoLTJWOHptLTQgNGgydjE2aC0yVjEyem0tNCAwaDJ2MTZoLTJWMTJ6Ii8+PC9nPjwvZz48L3N2Zz4=')] opacity-30" />
          <div className="relative flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Link
                href="/proforma-invoices"
                className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 backdrop-blur-sm transition-colors"
              >
                <ArrowLeft className="w-5 h-5 text-white" />
              </Link>
              <motion.div
                initial={{ scale: 0, rotate: -180 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', delay: 0.2, stiffness: 200 }}
                className="p-3 rounded-xl bg-white/15 backdrop-blur-sm shadow-inner"
              >
                <FileText className="w-7 h-7 text-white" strokeWidth={1.5} />
              </motion.div>
              <div>
                <motion.h1
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.15 }}
                  className="text-2xl font-bold text-white"
                >
                  New Proforma Invoice
                </motion.h1>
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.25 }}
                  className="text-purple-100/80 text-sm mt-0.5"
                >
                  Create a new proforma invoice for a customer
                </motion.p>
              </div>
            </div>

            <motion.button
              type="submit"
              disabled={isLoading}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="inline-flex items-center gap-2.5 px-6 py-2.5 bg-white/20 hover:bg-white/30 disabled:bg-white/10 backdrop-blur-sm text-white font-bold rounded-xl transition-all duration-200 border border-white/25 shadow-lg disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Creating…
                </>
              ) : (
                <>
                  <Plus className="w-5 h-5" />
                  Create Invoice
                </>
              )}
            </motion.button>
          </div>
        </motion.div>

        {/* ── Invoice Details ── */}
        <motion.div
          variants={itemVariants}
          className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-700/50 overflow-hidden"
        >
          <div className="flex items-center gap-3 p-6 border-b border-zinc-100 dark:border-zinc-800">
            <div className="p-2 rounded-lg bg-gradient-to-br from-purple-500 to-violet-400 shadow-lg">
              <Receipt className="w-4 h-4 text-white" strokeWidth={2} />
            </div>
            <h3 className="text-lg font-bold text-zinc-900 dark:text-white">Invoice Details</h3>
          </div>

          <div className="p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                  <User className="w-3 h-3 text-purple-500" />
                  Customer
                </label>
                <select
                  value={selectedCustomer}
                  onChange={(e) => setSelectedCustomer(e.target.value ? Number(e.target.value) : '')}
                  className={inputClass}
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
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                  <CalendarDays className="w-3 h-3 text-amber-500" />
                  Valid Until
                </label>
                <input
                  type="date"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                  <Minus className="w-3 h-3 text-red-500" />
                  Discount Amount
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(Number(e.target.value || 0))}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                  <DollarSign className="w-3 h-3 text-emerald-500" />
                  Tax Amount
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={taxAmount}
                  onChange={(e) => setTaxAmount(Number(e.target.value || 0))}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                  <ShieldCheck className="w-3 h-3 text-blue-500" />
                  Terms
                </label>
                <textarea
                  value={terms}
                  onChange={(e) => setTerms(e.target.value)}
                  rows={4}
                  className={textareaClass}
                />
              </div>
              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                  <StickyNote className="w-3 h-3 text-violet-500" />
                  Notes
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={4}
                  className={textareaClass}
                />
              </div>
            </div>
          </div>
        </motion.div>

        {/* ── Add Items (Catalog) ── */}
        <motion.div
          variants={itemVariants}
          className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-700/50 overflow-hidden"
        >
          <div className="flex items-center justify-between gap-4 p-6 border-b border-zinc-100 dark:border-zinc-800">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-400 shadow-lg">
                <Plus className="w-4 h-4 text-white" strokeWidth={2} />
              </div>
              <h3 className="text-lg font-bold text-zinc-900 dark:text-white">Add Items</h3>
            </div>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="w-4 h-4 text-zinc-400" />
              </div>
              <input
                type="text"
                placeholder="Search catalog..."
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                className="pl-9 pr-4 py-2.5 w-64 max-w-full border border-zinc-200 dark:border-zinc-700 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-white text-sm placeholder-zinc-400 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 outline-none transition-all duration-200"
              />
            </div>
          </div>

          <div className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-60 overflow-y-auto pr-1">
              {filteredCatalog.map((c, idx) => (
                <motion.button
                  key={`${c.type}-${c.id}`}
                  type="button"
                  onClick={() => addItem(c)}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.02, duration: 0.25 }}
                  whileHover={{ y: -2, transition: { duration: 0.15 } }}
                  className="text-left p-3.5 border border-zinc-200 dark:border-zinc-700 rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-800/50 hover:border-emerald-300 dark:hover:border-emerald-700 transition-all duration-200 group"
                >
                  <div className="flex items-start gap-3">
                    <div className="p-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 group-hover:bg-emerald-50 dark:group-hover:bg-emerald-900/20 transition-colors">
                      <Package className="w-4 h-4 text-zinc-400 group-hover:text-emerald-500 transition-colors" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-zinc-900 dark:text-white text-sm truncate">{c.product_name}</div>
                      {c.type === 'variation' && (
                        <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                          {[c.size, c.color, c.material].filter(Boolean).join(' | ') || 'Variation'}
                        </div>
                      )}
                      <div className="text-[11px] text-zinc-400 dark:text-zinc-500 mt-0.5">
                        SKU: {c.variation_sku || c.product_sku || '—'}
                      </div>
                      <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                        ${Number(c.price || 0).toFixed(2)}
                      </div>
                    </div>
                  </div>
                </motion.button>
              ))}
            </div>
          </div>
        </motion.div>

        {/* ── Selected Items Table ── */}
        <motion.div
          variants={itemVariants}
          className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200 dark:border-zinc-700 overflow-hidden shadow-sm"
        >
          <div className="p-6 flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-400 shadow-lg">
                <Receipt className="w-4 h-4 text-white" strokeWidth={2} />
              </div>
              <h3 className="text-lg font-bold text-zinc-900 dark:text-white">Selected Items</h3>
            </div>
            <div className="text-sm text-zinc-600 dark:text-zinc-300">
              Subtotal:{' '}
              <span className="font-bold text-emerald-600 dark:text-emerald-400">{formatMoney(totals.subtotal)}</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider bg-zinc-50/80 dark:bg-zinc-800/50 border-b border-zinc-200 dark:border-zinc-700">
                  <th className="px-6 py-3.5 text-left">#</th>
                  <th className="px-6 py-3.5 text-left">Item</th>
                  <th className="px-6 py-3.5 text-center">Qty</th>
                  <th className="px-6 py-3.5 text-right">Unit Price</th>
                  <th className="px-6 py-3.5 text-right">Line Total</th>
                  <th className="px-6 py-3.5 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                <AnimatePresence mode="popLayout">
                  {items.length === 0 ? (
                    <motion.tr
                      key="empty"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                    >
                      <td colSpan={6} className="px-6 py-12 text-center">
                        <div className="flex flex-col items-center gap-3">
                          <div className="p-3 rounded-xl bg-zinc-100 dark:bg-zinc-800">
                            <Package className="w-6 h-6 text-zinc-400" />
                          </div>
                          <p className="text-sm text-zinc-500 dark:text-zinc-400 font-medium">
                            No items selected yet. Browse the catalog above to add items.
                          </p>
                        </div>
                      </td>
                    </motion.tr>
                  ) : (
                    items.map((it, idx) => (
                      <motion.tr
                        key={it.client_id}
                        layout
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        transition={{ delay: idx * 0.03, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                        className="group hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition-colors"
                      >
                        <td className="px-6 py-4 text-zinc-400 dark:text-zinc-500 font-mono text-xs">{idx + 1}</td>
                        <td className="px-6 py-4">
                          <div className="font-semibold text-zinc-900 dark:text-white">{it.product_name}</div>
                          <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                            {it.sku ? `SKU: ${it.sku}` : ''}
                            {it.variant ? `${it.sku ? ' | ' : ''}${it.variant}` : ''}
                          </div>
                          <input
                            type="text"
                            value={it.description}
                            onChange={(e) => updateItem(it.client_id, { description: e.target.value })}
                            placeholder="Description (optional)"
                            className="mt-2 w-full px-3 py-2 border border-zinc-200 dark:border-zinc-700 rounded-lg bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-white text-sm focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500/50 outline-none transition-all"
                          />
                        </td>
                        <td className="px-6 py-4 text-center">
                          <input
                            type="number"
                            min={1}
                            step="1"
                            value={it.quantity}
                            onChange={(e) => updateItem(it.client_id, { quantity: Number(e.target.value || 1) || 1 })}
                            className="w-20 px-2 py-1.5 border border-zinc-200 dark:border-zinc-700 rounded-lg bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-white text-center text-sm focus:ring-2 focus:ring-purple-500/20 outline-none"
                          />
                        </td>
                        <td className="px-6 py-4 text-right">
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={it.unit_price}
                            onChange={(e) => updateItem(it.client_id, { unit_price: Number(e.target.value || 0) || 0 })}
                            className="w-28 px-2 py-1.5 border border-zinc-200 dark:border-zinc-700 rounded-lg bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-white text-right text-sm focus:ring-2 focus:ring-purple-500/20 outline-none"
                          />
                        </td>
                        <td className="px-6 py-4 text-right font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {formatMoney(it.line_total)}
                        </td>
                        <td className="px-6 py-4 text-center">
                          <motion.button
                            type="button"
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                            onClick={() => removeItem(it.client_id)}
                            className="p-2 rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                            aria-label="Remove item"
                          >
                            <Trash2 className="w-4 h-4" />
                          </motion.button>
                        </td>
                      </motion.tr>
                    ))
                  )}
                </AnimatePresence>
              </tbody>
              <tfoot className="bg-zinc-50/80 dark:bg-zinc-800/50 border-t border-zinc-200 dark:border-zinc-700">
                {[
                  { label: 'Subtotal', value: totals.subtotal, bold: false },
                  { label: 'Discount', value: discountAmount, bold: false },
                  { label: 'Tax', value: taxAmount, bold: false },
                  { label: 'Total', value: totals.total, bold: true },
                ].map((row) => (
                  <tr key={row.label}>
                    <td
                      colSpan={4}
                      className={`px-6 py-3 text-right ${row.bold ? 'font-bold' : 'font-medium'} text-zinc-900 dark:text-white`}
                    >
                      {row.label}:
                    </td>
                    <td
                      className={`px-6 py-3 text-right tabular-nums ${
                        row.bold
                          ? 'font-bold text-lg text-emerald-600 dark:text-emerald-400'
                          : 'font-medium text-zinc-900 dark:text-white'
                      }`}
                    >
                      {formatMoney(row.value)}
                    </td>
                    <td />
                  </tr>
                ))}
              </tfoot>
            </table>
          </div>
        </motion.div>
      </motion.div>
    </form>
  )
}
