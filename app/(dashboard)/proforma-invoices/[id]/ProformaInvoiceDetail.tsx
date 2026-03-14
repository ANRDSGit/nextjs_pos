'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { motion, AnimatePresence } from 'motion/react'
import {
  ArrowLeft,
  CheckCircle2,
  Pencil,
  Printer,
  Trash2,
  XCircle,
  X,
  Check,
  FileText,
  CalendarDays,
  User,
  Clock,
  Save,
  Search,
  Package,
  DollarSign,
  Receipt,
  Minus,
  Plus,
  ShieldCheck,
  StickyNote,
  Loader2,
} from 'lucide-react'
import {
  addProformaInvoiceItem,
  ProformaInvoiceHeader,
  ProformaInvoiceItem,
  removeProformaInvoiceItem,
  setProformaInvoiceStatus,
  updateProformaInvoiceHeader,
  updateProformaInvoiceItem,
} from '@/app/actions/proforma-invoices'
import { getSalesCatalogItems, SalesCatalogItem } from '@/app/actions/sales-catalog'

type CustomerOption = { id: number; name: string; phone: string | null }

/* ─── Status config ─── */
const statusConfig: Record<string, { label: string; color: string; bg: string; icon: typeof FileText; gradient: string }> = {
  DRAFT: {
    label: 'Draft',
    color: 'text-zinc-700 dark:text-zinc-300',
    bg: 'bg-zinc-100 dark:bg-zinc-800',
    icon: Clock,
    gradient: 'from-zinc-500 to-zinc-400',
  },
  ISSUED: {
    label: 'Issued',
    color: 'text-blue-700 dark:text-blue-300',
    bg: 'bg-blue-50 dark:bg-blue-900/20',
    icon: CheckCircle2,
    gradient: 'from-blue-500 to-cyan-400',
  },
  CANCELLED: {
    label: 'Cancelled',
    color: 'text-red-700 dark:text-red-300',
    bg: 'bg-red-50 dark:bg-red-900/20',
    icon: XCircle,
    gradient: 'from-red-500 to-rose-400',
  },
}

function formatDateLong(dateStr: string) {
  const date = new Date(dateStr)
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
}

function formatMoney(amount: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
}

/* ─── Input field styles ─── */
const inputClass =
  'w-full px-4 py-2.5 border border-zinc-200 dark:border-zinc-700 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-white text-sm focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500/50 outline-none transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed'

const textareaClass =
  'w-full px-4 py-2.5 border border-zinc-200 dark:border-zinc-700 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-white text-sm focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500/50 outline-none transition-all duration-200 resize-none disabled:opacity-50 disabled:cursor-not-allowed'

export default function ProformaInvoiceDetail({
  header,
  items,
  customers,
}: {
  header: ProformaInvoiceHeader
  items: ProformaInvoiceItem[]
  customers: CustomerOption[]
}) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)

  const [isEditingItems, setIsEditingItems] = useState(false)
  const [draftItems, setDraftItems] = useState<ProformaInvoiceItem[]>(items)

  const [customerId, setCustomerId] = useState<number | ''>(header.customer_id ?? '')
  const [validUntil, setValidUntil] = useState(header.valid_until ? String(header.valid_until).slice(0, 10) : '')
  const [discountAmount, setDiscountAmount] = useState<number>(Number(header.discount_amount ?? 0))
  const [taxAmount, setTaxAmount] = useState<number>(Number(header.tax_amount ?? 0))
  const [notes, setNotes] = useState(header.notes ?? '')
  const [terms, setTerms] = useState(header.terms ?? '')

  const canEdit = header.status === 'DRAFT'
  const config = statusConfig[header.status] || statusConfig.DRAFT
  const StatusIcon = config.icon

  useEffect(() => {
    setDraftItems(items)
  }, [items])

  const startEditItems = () => {
    setDraftItems(items)
    setIsEditingItems(true)
  }

  const cancelEditItems = () => {
    setDraftItems(items)
    setIsEditingItems(false)
  }

  const updateDraftItem = (id: number, patch: Partial<Pick<ProformaInvoiceItem, 'quantity' | 'unit_price' | 'description'>>) => {
    setDraftItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it
        const nextQty = patch.quantity ?? it.quantity
        const nextPrice = patch.unit_price ?? it.unit_price
        const nextDesc = patch.description ?? it.description
        return { ...it, quantity: nextQty, unit_price: nextPrice, description: nextDesc, line_total: nextQty * nextPrice }
      }),
    )
  }

  const removeDraftItemLocal = (id: number) => {
    setDraftItems((prev) => prev.filter((it) => it.id !== id))
  }

  const saveItems = async () => {
    if (!confirm('Save item changes to this proforma invoice?')) return
    setIsLoading(true)
    try {
      const originalById = new Map(items.map((it) => [it.id, it]))
      const draftIds = new Set(draftItems.map((it) => it.id))

      const removed = items.filter((it) => !draftIds.has(it.id))
      for (const it of removed) {
        await removeProformaInvoiceItem(header.id, it.id)
      }

      for (const it of draftItems) {
        const prev = originalById.get(it.id)
        if (!prev) continue
        if (prev.quantity !== it.quantity || prev.unit_price !== it.unit_price || (prev.description ?? '') !== (it.description ?? '')) {
          await updateProformaInvoiceItem(header.id, it.id, {
            quantity: it.quantity,
            unit_price: it.unit_price,
            description: it.description,
          })
        }
      }

      setIsEditingItems(false)
      router.refresh()
      toast.success('Proforma invoice items updated')
    } catch (e) {
      console.error(e)
      toast.error('Failed to update items')
    } finally {
      setIsLoading(false)
    }
  }

  const saveHeader = async () => {
    setIsLoading(true)
    try {
      await updateProformaInvoiceHeader(header.id, {
        customer_id: customerId === '' ? null : Number(customerId),
        valid_until: validUntil || null,
        notes,
        terms,
        discount_amount: discountAmount,
        tax_amount: taxAmount,
        updated_by_user_id: null,
      })
      router.refresh()
      toast.success('Proforma invoice header updated')
    } catch (e) {
      console.error(e)
      toast.error('Failed to update header')
    } finally {
      setIsLoading(false)
    }
  }

  const issue = async () => {
    if (!confirm('Mark this proforma invoice as ISSUED?')) return
    setIsLoading(true)
    try {
      await setProformaInvoiceStatus(header.id, 'ISSUED', null)
      router.refresh()
      toast.success('Proforma invoice issued')
    } catch {
      toast.error('Failed to issue proforma invoice')
    } finally {
      setIsLoading(false)
    }
  }

  const cancelInvoice = async () => {
    if (!confirm('Cancel this proforma invoice?')) return
    setIsLoading(true)
    try {
      await setProformaInvoiceStatus(header.id, 'CANCELLED', null)
      router.refresh()
      toast.success('Proforma invoice cancelled')
    } catch {
      toast.error('Failed to cancel proforma invoice')
    } finally {
      setIsLoading(false)
    }
  }

  const [catalog, setCatalog] = useState<SalesCatalogItem[]>([])
  const [catalogSearch, setCatalogSearch] = useState('')

  useEffect(() => {
    ;(async () => {
      try {
        const res = await getSalesCatalogItems({ limit: 1000 })
        setCatalog(res as any)
      } catch (e) {
        console.error(e)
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

  const addFromCatalog = async (c: SalesCatalogItem) => {
    if (!canEdit) return
    setIsLoading(true)
    try {
      await addProformaInvoiceItem(header.id, {
        product_id: c.product_id,
        variation_id: c.variation_id,
        description: null,
        quantity: 1,
        unit_price: Number(c.price ?? 0),
      })
      router.refresh()
      toast.success('Item added to proforma invoice')
    } catch (e) {
      console.error(e)
      toast.error('Failed to add item')
    } finally {
      setIsLoading(false)
    }
  }

  const displayedItems = isEditingItems ? draftItems : items

  const computedSubtotal = useMemo(() => {
    return displayedItems.reduce((sum, it) => sum + Number(it.line_total ?? it.quantity * it.unit_price), 0)
  }, [displayedItems])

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
    <motion.div
      className="space-y-6"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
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
                {header.proforma_number}
              </motion.h1>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.25 }}
                className="text-purple-100/80 text-sm mt-0.5"
              >
                Created on {formatDateLong(header.created_at)}
              </motion.p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            {canEdit && !isEditingItems && (
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={startEditItems}
                disabled={isLoading}
                className="inline-flex items-center gap-2 px-4 py-2 bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white text-sm font-semibold rounded-xl transition-all duration-200 border border-white/20 disabled:opacity-50"
              >
                <Pencil className="w-4 h-4" />
                Edit Items
              </motion.button>
            )}

            {canEdit && isEditingItems && (
              <>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={saveItems}
                  disabled={isLoading}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-500/80 hover:bg-emerald-500 backdrop-blur-sm text-white text-sm font-semibold rounded-xl transition-all duration-200 border border-emerald-400/30 disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  Save Items
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={cancelEditItems}
                  disabled={isLoading}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white text-sm font-semibold rounded-xl transition-all duration-200 border border-white/20 disabled:opacity-50"
                >
                  <X className="w-4 h-4" />
                  Cancel Edit
                </motion.button>
              </>
            )}

            {header.status === 'DRAFT' && (
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={issue}
                disabled={isLoading}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-500/80 hover:bg-blue-500 backdrop-blur-sm text-white text-sm font-semibold rounded-xl transition-all duration-200 border border-blue-400/30 disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4" />
                Issue
              </motion.button>
            )}

            {header.status !== 'CANCELLED' && (
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={cancelInvoice}
                disabled={isLoading}
                className="inline-flex items-center gap-2 px-4 py-2 bg-red-500/80 hover:bg-red-500 backdrop-blur-sm text-white text-sm font-semibold rounded-xl transition-all duration-200 border border-red-400/30 disabled:opacity-50"
              >
                <XCircle className="w-4 h-4" />
                Cancel
              </motion.button>
            )}

            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
              <Link
                href={`/proforma-invoices/${header.id}/print`}
                className="inline-flex items-center gap-2 px-4 py-2 bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white text-sm font-semibold rounded-xl transition-all duration-200 border border-white/20"
              >
                <Printer className="w-4 h-4" />
                Print
              </Link>
            </motion.div>
          </div>
        </div>
      </motion.div>

      {/* ── Status Info Cards ── */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Status',
            value: config.label,
            icon: StatusIcon,
            gradient: config.gradient,
            badge: true,
          },
          {
            label: 'Issue Date',
            value: formatDateLong(header.issue_date),
            icon: CalendarDays,
            gradient: 'from-blue-500 to-cyan-400',
          },
          {
            label: 'Valid Until',
            value: header.valid_until ? formatDateLong(header.valid_until) : '—',
            icon: Clock,
            gradient: 'from-amber-500 to-orange-400',
          },
          {
            label: 'Customer',
            value: header.customer_name || '—',
            subtitle: header.customer_phone || undefined,
            icon: User,
            gradient: 'from-violet-500 to-purple-400',
          },
        ].map((card, idx) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 24, delay: idx * 0.06 }}
            whileHover={{ y: -2, transition: { duration: 0.2 } }}
            className="relative overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-700/50 bg-white dark:bg-zinc-900 p-4 shadow-sm"
          >
            <div className="flex items-start justify-between">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                  {card.label}
                </p>
                {'badge' in card && card.badge ? (
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 mt-1.5 text-xs font-semibold rounded-lg ${config.bg} ${config.color}`}
                  >
                    <StatusIcon className="w-3.5 h-3.5" />
                    {card.value}
                  </span>
                ) : (
                  <p className="text-sm font-bold text-zinc-900 dark:text-white mt-1 truncate" title={String(card.value)}>
                    {card.value}
                  </p>
                )}
                {'subtitle' in card && card.subtitle && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{card.subtitle}</p>
                )}
              </div>
              <div className={`p-2 rounded-lg bg-gradient-to-br ${card.gradient} shadow-lg flex-shrink-0`}>
                <card.icon className="w-4 h-4 text-white" strokeWidth={2} />
              </div>
            </div>
            <div className={`absolute -bottom-4 -right-4 w-20 h-20 rounded-full bg-gradient-to-br ${card.gradient} opacity-[0.07]`} />
          </motion.div>
        ))}
      </motion.div>

      {/* ── Header Edit Section ── */}
      <motion.div
        variants={itemVariants}
        className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-700/50 overflow-hidden"
      >
        <div className="flex items-center justify-between p-6 border-b border-zinc-100 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-gradient-to-br from-purple-500 to-violet-400 shadow-lg">
              <Receipt className="w-4 h-4 text-white" strokeWidth={2} />
            </div>
            <h3 className="text-lg font-bold text-zinc-900 dark:text-white">Invoice Details</h3>
          </div>
          {canEdit && (
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={saveHeader}
              disabled={isLoading}
              className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-zinc-400 text-white text-sm font-semibold rounded-xl transition-colors shadow-lg shadow-purple-500/20"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save Header
            </motion.button>
          )}
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                <User className="w-3 h-3 text-purple-500" />
                Customer
              </label>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value ? Number(e.target.value) : '')}
                disabled={!canEdit}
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
                disabled={!canEdit}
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
                disabled={!canEdit}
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
                disabled={!canEdit}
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
                disabled={!canEdit}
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
                disabled={!canEdit}
                rows={4}
                className={textareaClass}
              />
            </div>
          </div>
        </div>
      </motion.div>

      {/* ── Add Items (Catalog) ── */}
      {canEdit && (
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
                  disabled={isLoading}
                  onClick={() => addFromCatalog(c)}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.02, duration: 0.25 }}
                  whileHover={{ y: -2, transition: { duration: 0.15 } }}
                  className="text-left p-3.5 border border-zinc-200 dark:border-zinc-700 rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-800/50 hover:border-emerald-300 dark:hover:border-emerald-700 transition-all duration-200 disabled:opacity-50 group"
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
      )}

      {/* ── Items Table ── */}
      <motion.div
        variants={itemVariants}
        className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200 dark:border-zinc-700 overflow-hidden shadow-sm"
      >
        <div className="p-6 flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-400 shadow-lg">
              <Receipt className="w-4 h-4 text-white" strokeWidth={2} />
            </div>
            <h3 className="text-lg font-bold text-zinc-900 dark:text-white">Items</h3>
          </div>
          <div className="text-sm text-zinc-600 dark:text-zinc-300">
            Subtotal:{' '}
            <span className="font-bold text-emerald-600 dark:text-emerald-400">{formatMoney(computedSubtotal)}</span>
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
                <th className="px-6 py-3.5 text-right">Total</th>
                {isEditingItems && <th className="px-6 py-3.5 text-center">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              <AnimatePresence mode="popLayout">
                {displayedItems.map((it, idx) => (
                  <motion.tr
                    key={it.id}
                    layout
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    transition={{ delay: idx * 0.03, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    className="group hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition-colors"
                  >
                    <td className="px-6 py-4 text-zinc-400 dark:text-zinc-500 font-mono text-xs">{idx + 1}</td>
                    <td className="px-6 py-4">
                      <div className="font-semibold text-zinc-900 dark:text-white">{it.product_name || 'Item'}</div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {it.variation_sku || it.product_sku ? `SKU: ${it.variation_sku || it.product_sku}` : ''}
                        {[it.variation_size, it.variation_color, it.variation_material].filter(Boolean).length
                          ? ` | ${[it.variation_size, it.variation_color, it.variation_material].filter(Boolean).join(' / ')}`
                          : ''}
                      </div>
                      {isEditingItems ? (
                        <input
                          type="text"
                          value={it.description ?? ''}
                          onChange={(e) => updateDraftItem(it.id, { description: e.target.value })}
                          placeholder="Description (optional)"
                          className="mt-2 w-full px-3 py-2 border border-zinc-200 dark:border-zinc-700 rounded-lg bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-white text-sm focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500/50 outline-none transition-all"
                        />
                      ) : it.description ? (
                        <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 italic">{it.description}</div>
                      ) : null}
                    </td>
                    <td className="px-6 py-4 text-center font-medium text-zinc-900 dark:text-white">
                      {isEditingItems ? (
                        <input
                          type="number"
                          min={1}
                          step="1"
                          value={it.quantity}
                          onChange={(e) => updateDraftItem(it.id, { quantity: Number(e.target.value || 1) || 1 })}
                          className="w-20 px-2 py-1.5 border border-zinc-200 dark:border-zinc-700 rounded-lg bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-white text-center text-sm focus:ring-2 focus:ring-purple-500/20 outline-none"
                        />
                      ) : (
                        it.quantity
                      )}
                    </td>
                    <td className="px-6 py-4 text-right text-zinc-900 dark:text-white">
                      {isEditingItems ? (
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={it.unit_price}
                          onChange={(e) => updateDraftItem(it.id, { unit_price: Number(e.target.value || 0) || 0 })}
                          className="w-28 px-2 py-1.5 border border-zinc-200 dark:border-zinc-700 rounded-lg bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-white text-right text-sm focus:ring-2 focus:ring-purple-500/20 outline-none"
                        />
                      ) : (
                        formatMoney(it.unit_price)
                      )}
                    </td>
                    <td className="px-6 py-4 text-right font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {formatMoney(it.line_total)}
                    </td>
                    {isEditingItems && (
                      <td className="px-6 py-4 text-center">
                        <motion.button
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          type="button"
                          onClick={() => removeDraftItemLocal(it.id)}
                          className="p-2 rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </motion.button>
                      </td>
                    )}
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
            <tfoot className="bg-zinc-50/80 dark:bg-zinc-800/50 border-t border-zinc-200 dark:border-zinc-700">
              {[
                { label: 'Subtotal', value: computedSubtotal, bold: false },
                { label: 'Discount', value: header.discount_amount, bold: false },
                { label: 'Tax', value: header.tax_amount, bold: false },
                { label: 'Total', value: header.total_amount, bold: true },
              ].map((row) => (
                <tr key={row.label}>
                  <td colSpan={4} className={`px-6 py-3 text-right ${row.bold ? 'font-bold' : 'font-medium'} text-zinc-900 dark:text-white`}>
                    {row.label}:
                  </td>
                  <td className={`px-6 py-3 text-right tabular-nums ${row.bold ? 'font-bold text-lg text-emerald-600 dark:text-emerald-400' : 'font-medium text-zinc-900 dark:text-white'}`}>
                    {formatMoney(row.value)}
                  </td>
                  {isEditingItems && <td />}
                </tr>
              ))}
            </tfoot>
          </table>
        </div>
      </motion.div>
    </motion.div>
  )
}
