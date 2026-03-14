'use client'

import { useCallback, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { motion } from 'motion/react'
import {
  ArrowLeft,
  ArrowRightLeft,
  CheckCircle2,
  XCircle,
  Trash2,
  Receipt,
  FileText,
  DollarSign,
  Truck,
  Percent,
  Package,
  Calendar,
  CreditCard,
  ExternalLink,
  Loader2,
} from 'lucide-react'
import DeleteConfirmationModal from '@/app/components/DeleteConfirmationModal'
import {
  convertSupplierInvoiceToGRNData,
  deleteSupplierInvoice,
  postSupplierInvoice,
  setSupplierInvoiceVatReclaimableOverride,
  voidSupplierInvoice,
  type SupplierInvoiceCharge,
  type SupplierInvoiceHeader,
  type SupplierInvoiceItem,
} from '@/app/actions/supplier-invoices'

function formatDate(value: string) {
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

function money(n: number) {
  const x = Number(n)
  if (!Number.isFinite(x)) return '—'
  return new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(x)
}

const statusConfig: Record<string, { color: string; bg: string; icon: React.ElementType; label: string }> = {
  DRAFT: { color: 'text-zinc-600 dark:text-zinc-400', bg: 'bg-zinc-100 dark:bg-zinc-800 border-zinc-300 dark:border-zinc-600', icon: FileText, label: 'Draft' },
  POSTED: { color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-300 dark:border-emerald-700', icon: CheckCircle2, label: 'Posted' },
  VOID: { color: 'text-red-600 dark:text-red-400', bg: 'bg-red-50 dark:bg-red-900/20 border-red-300 dark:border-red-700', icon: XCircle, label: 'Void' },
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.06, delayChildren: 0.1 } },
} as const

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { type: 'spring' as const, stiffness: 300, damping: 24 } },
}

const cardVariants = {
  hidden: { opacity: 0, scale: 0.95, y: 10 },
  visible: { opacity: 1, scale: 1, y: 0, transition: { type: 'spring' as const, stiffness: 300, damping: 24 } },
}

export default function SupplierInvoiceDetail({
  header,
  items,
  charges,
  linkedPurchaseOrders,
}: {
  header: SupplierInvoiceHeader
  items: SupplierInvoiceItem[]
  charges: SupplierInvoiceCharge[]
  linkedPurchaseOrders: Array<{ purchase_order_id: number; po_number: string; po_status: string; order_date: string }>
}) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [confirmAction, setConfirmAction] = useState<'post' | 'void' | 'delete' | null>(null)

  const initialVatTreatment: 'DEFAULT' | 'RECLAIMABLE' | 'NON_RECLAIMABLE' =
    header.vat_reclaimable_override == null
      ? 'DEFAULT'
      : header.vat_reclaimable_override
        ? 'RECLAIMABLE'
        : 'NON_RECLAIMABLE'
  const [vatTreatment, setVatTreatment] = useState<'DEFAULT' | 'RECLAIMABLE' | 'NON_RECLAIMABLE'>(initialVatTreatment)
  const [savingVatTreatment, setSavingVatTreatment] = useState(false)

  const canPost = header.status === 'DRAFT'
  const sc = statusConfig[header.status] || statusConfig.DRAFT
  const StatusIcon = sc.icon

  const confirmActionConfig = {
    post: {
      title: 'Post Supplier Invoice',
      message: `Post invoice ${header.invoice_number}? This will lock it from further edits.`,
      confirmText: 'Post Invoice',
      confirmingText: 'Posting...',
      variant: 'success' as const,
      handler: async () => {
        await postSupplierInvoice(header.id)
        router.refresh()
        toast.success('Supplier invoice posted successfully')
      },
    },
    void: {
      title: 'Void Supplier Invoice',
      message: `Are you sure you want to void invoice ${header.invoice_number}? This action cannot be undone.`,
      confirmText: 'Void Invoice',
      confirmingText: 'Voiding...',
      variant: 'warning' as const,
      handler: async () => {
        await voidSupplierInvoice(header.id)
        router.refresh()
        toast.success('Supplier invoice voided')
      },
    },
    delete: {
      title: 'Delete Supplier Invoice',
      message: `Permanently delete invoice ${header.invoice_number}? Only DRAFT invoices can be deleted. This cannot be undone.`,
      confirmText: 'Delete Invoice',
      confirmingText: 'Deleting...',
      variant: 'danger' as const,
      handler: async () => {
        await deleteSupplierInvoice(header.id)
        toast.success('Supplier invoice deleted')
        router.push('/supplier-invoices')
      },
    },
  }

  const handleConfirmAction = useCallback(async () => {
    if (!confirmAction) return
    try {
      await confirmActionConfig[confirmAction].handler()
    } catch (e: any) {
      toast.error(e?.message || `Failed to ${confirmAction} supplier invoice`)
    }
    setConfirmAction(null)
  }, [confirmAction])

  const handleConvertToGRN = async () => {
    setLoading(true)
    try {
      const grnData = await convertSupplierInvoiceToGRNData(header.id)
      sessionStorage.setItem('grn_from_invoice', JSON.stringify(grnData))
      router.push(`/grn/create?supplier_invoice_id=${header.id}`)
    } catch (e: any) {
      toast.error(e?.message || 'Failed to convert invoice to GRN')
    } finally {
      setLoading(false)
    }
  }

  const canEditCosting = header.status === 'DRAFT'

  const handleSaveVatTreatment = async () => {
    if (!canEditCosting) return
    setSavingVatTreatment(true)
    try {
      await setSupplierInvoiceVatReclaimableOverride(
        header.id,
        vatTreatment === 'DEFAULT' ? null : vatTreatment === 'RECLAIMABLE'
      )
      router.refresh()
      toast.success('VAT treatment updated')
    } catch (e: any) {
      toast.error(e?.message || 'Failed to update VAT treatment')
    } finally {
      setSavingVatTreatment(false)
    }
  }

  return (
    <motion.div className="space-y-6" variants={containerVariants} initial="hidden" animate="visible">
      {/* Back Link */}
      <motion.div variants={itemVariants}>
        <Link
          href="/supplier-invoices"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-violet-600 hover:text-violet-700 dark:text-violet-400 dark:hover:text-violet-300 transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
          Back to Supplier Invoices
        </Link>
      </motion.div>

      {/* Hero Header */}
      <motion.div
        variants={itemVariants}
        className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-violet-600 via-purple-600 to-indigo-700 p-6 shadow-xl shadow-violet-500/10"
      >
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wNSI+PHBhdGggZD0iTTM2IDM0djItSDJ2LTJoMzR6bTAtMzBoMnYyOGgtMlY0em0tNCA0aDJ2MjRoLTJWOHptLTQgNGgydjE2aC0yVjEyem0tNCAwaDJ2MTZoLTJWMTJ6Ii8+PC9nPjwvZz48L3N2Zz4=')] opacity-30" />
        <div className="relative">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div className="flex items-start gap-4">
              <motion.div
                initial={{ scale: 0, rotate: -180 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', delay: 0.2, stiffness: 200 }}
                className="p-3 rounded-xl bg-white/15 backdrop-blur-sm shadow-inner"
              >
                <Receipt className="w-7 h-7 text-white" strokeWidth={1.5} />
              </motion.div>
              <div>
                <motion.h1
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.15 }}
                  className="text-2xl font-bold text-white tracking-tight"
                >
                  {header.invoice_number}
                </motion.h1>
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.2 }}
                  className="text-purple-100/80 text-sm mt-0.5"
                >
                  {header.supplier_name}
                </motion.p>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.25 }}
                  className="flex items-center gap-3 mt-2"
                >
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border bg-white/10 border-white/20 text-white">
                    <StatusIcon className="w-3 h-3" />
                    {sc.label}
                  </span>
                  <span className="text-white/60 text-xs flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {formatDate(header.invoice_date)}
                  </span>
                  {header.due_date && (
                    <span className="text-white/60 text-xs">
                      Due: {formatDate(header.due_date)}
                    </span>
                  )}
                </motion.div>
              </div>
            </div>

            {/* Action Buttons */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3 }}
              className="flex items-center gap-2 flex-wrap"
            >
              {!header.has_grn && items.length > 0 && (
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={handleConvertToGRN}
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white text-sm font-semibold rounded-xl transition-all duration-200 border border-white/20 disabled:opacity-50"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRightLeft className="w-4 h-4" />}
                  Convert to GRN
                </motion.button>
              )}
              {canPost && (
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setConfirmAction('post')}
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white text-sm font-semibold rounded-xl transition-all duration-200 border border-white/20 disabled:opacity-50"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  Post
                </motion.button>
              )}
              {header.status === 'DRAFT' && (
                <>
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setConfirmAction('void')}
                    disabled={loading}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-red-500/20 hover:bg-red-500/30 backdrop-blur-sm text-white text-sm font-semibold rounded-xl transition-all duration-200 border border-red-400/30 disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4" />
                    Void
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setConfirmAction('delete')}
                    disabled={loading}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 backdrop-blur-sm text-white/80 text-sm font-medium rounded-xl transition-all duration-200 border border-white/10 disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete
                  </motion.button>
                </>
              )}
            </motion.div>
          </div>
        </div>
      </motion.div>

      {/* Linked POs */}
      {linkedPurchaseOrders.length > 0 && (
        <motion.div variants={itemVariants} className="rounded-2xl border border-zinc-200 dark:border-zinc-700/50 bg-white dark:bg-zinc-900 p-4">
          <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
            <ExternalLink className="w-3.5 h-3.5" />
            Linked Purchase Orders
          </h2>
          <div className="flex flex-wrap gap-2">
            {linkedPurchaseOrders.map((po) => (
              <Link
                key={po.purchase_order_id}
                href={`/purchase-orders/${po.purchase_order_id}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:border-violet-300 dark:hover:border-violet-700 hover:bg-violet-50/50 dark:hover:bg-violet-900/10 text-sm font-medium text-zinc-700 dark:text-zinc-300 transition-all duration-200"
              >
                <FileText className="w-3 h-3 text-violet-500" />
                {po.po_number}
              </Link>
            ))}
          </div>
        </motion.div>
      )}

      {/* Summary Cards */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Subtotal (net)', value: money(header.subtotal_net), icon: DollarSign, color: 'from-blue-500 to-blue-600', lightBg: 'bg-blue-50 dark:bg-blue-900/20' },
          { label: 'Charges (net)', value: money(header.charges_net), icon: Truck, color: 'from-amber-500 to-amber-600', lightBg: 'bg-amber-50 dark:bg-amber-900/20' },
          { label: 'Tax (VAT)', value: money(header.tax_amount), icon: Percent, color: 'from-purple-500 to-purple-600', lightBg: 'bg-purple-50 dark:bg-purple-900/20' },
          { label: 'Total (gross)', value: money(header.total_gross), icon: CreditCard, color: 'from-emerald-500 to-emerald-600', lightBg: 'bg-emerald-50 dark:bg-emerald-900/20' },
        ].map((stat) => (
          <motion.div
            key={stat.label}
            variants={cardVariants}
            whileHover={{ y: -2, transition: { duration: 0.2 } }}
            className={`relative overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-700/50 ${stat.lightBg} p-4 shadow-sm`}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">{stat.label}</p>
                <p className="text-xl font-bold text-zinc-900 dark:text-white mt-1 tabular-nums">
                  <span className="text-xs font-medium text-zinc-400 mr-1">{header.currency_code}</span>
                  {stat.value}
                </p>
              </div>
              <div className={`p-2 rounded-lg bg-gradient-to-br ${stat.color} shadow-lg`}>
                <stat.icon className="w-4 h-4 text-white" strokeWidth={2} />
              </div>
            </div>
            <div className={`absolute -bottom-4 -right-4 w-20 h-20 rounded-full bg-gradient-to-br ${stat.color} opacity-[0.07]`} />
          </motion.div>
        ))}
      </motion.div>

      {/* Costing Controls */}
      <motion.div variants={itemVariants} className="rounded-2xl border border-zinc-200 dark:border-zinc-700/50 bg-white dark:bg-zinc-900 p-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <Percent className="w-3.5 h-3.5" />
              VAT Treatment (for stock cost)
            </h2>
            <p className="text-sm text-zinc-700 dark:text-zinc-300">Used when converting this invoice to a GRN.</p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={vatTreatment}
              onChange={(e) => setVatTreatment(e.target.value as any)}
              disabled={!canEditCosting || savingVatTreatment}
              className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-zinc-100 text-sm px-3.5 py-2.5 outline-none transition-all duration-200 focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500/50 disabled:opacity-60"
            >
              <option value="DEFAULT">Use global default</option>
              <option value="RECLAIMABLE">VAT reclaimable (cost uses NET)</option>
              <option value="NON_RECLAIMABLE">VAT not reclaimable (cost uses GROSS)</option>
            </select>
            <motion.button
              whileHover={{ scale: canEditCosting ? 1.03 : 1 }}
              whileTap={{ scale: canEditCosting ? 0.97 : 1 }}
              onClick={handleSaveVatTreatment}
              disabled={!canEditCosting || savingVatTreatment}
              className="inline-flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold rounded-xl transition-all duration-200 disabled:opacity-50"
            >
              {savingVatTreatment ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Save
            </motion.button>
          </div>
        </div>
        {!canEditCosting && (
          <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">This invoice is locked (not DRAFT).</p>
        )}
      </motion.div>

      {/* Items Table */}
      <motion.div variants={itemVariants} className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-700/50 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-700 flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-violet-500/10">
            <Package className="w-4 h-4 text-violet-600 dark:text-violet-400" strokeWidth={1.8} />
          </div>
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">Items</h2>
          <span className="ml-auto px-2 py-0.5 text-xs font-bold rounded-full bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-400">
            {items.length}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-zinc-50/80 dark:bg-zinc-800/50">
                <th className="px-5 py-3 text-left text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Product</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">SKU</th>
                <th className="px-5 py-3 text-right text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Qty</th>
                <th className="px-5 py-3 text-right text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Unit (net)</th>
                <th className="px-5 py-3 text-right text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">VAT %</th>
                <th className="px-5 py-3 text-right text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Net</th>
                <th className="px-5 py-3 text-right text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Gross</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <div className="p-3 rounded-2xl bg-zinc-100 dark:bg-zinc-800">
                        <Package className="w-6 h-6 text-zinc-400" />
                      </div>
                      <p className="text-sm text-zinc-400">No items</p>
                    </div>
                  </td>
                </tr>
              ) : (
                items.map((it, idx) => (
                  <motion.tr
                    key={it.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.03 }}
                    className="group hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition-colors duration-150"
                  >
                    <td className="px-5 py-3.5">
                      <span className="font-semibold text-zinc-900 dark:text-white text-sm">{it.product_name ?? it.description ?? '—'}</span>
                    </td>
                    <td className="px-5 py-3.5 text-zinc-500 dark:text-zinc-400 text-xs font-mono">{it.variation_sku ?? '—'}</td>
                    <td className="px-5 py-3.5 text-right font-medium text-zinc-700 dark:text-zinc-300 tabular-nums">{it.quantity}</td>
                    <td className="px-5 py-3.5 text-right text-zinc-500 dark:text-zinc-400 tabular-nums">{money(it.unit_price_net)}</td>
                    <td className="px-5 py-3.5 text-right text-zinc-500 dark:text-zinc-400 tabular-nums">{money(it.vat_rate)}%</td>
                    <td className="px-5 py-3.5 text-right text-zinc-700 dark:text-zinc-300 tabular-nums">{money(it.line_total_net)}</td>
                    <td className="px-5 py-3.5 text-right font-semibold text-zinc-900 dark:text-white tabular-nums">{money(it.line_total_gross)}</td>
                  </motion.tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </motion.div>

      {/* Charges Table */}
      <motion.div variants={itemVariants} className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-700/50 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-700 flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-amber-500/10">
            <CreditCard className="w-4 h-4 text-amber-600 dark:text-amber-400" strokeWidth={1.8} />
          </div>
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">Charges</h2>
          <span className="ml-auto px-2 py-0.5 text-xs font-bold rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400">
            {charges.length}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-zinc-50/80 dark:bg-zinc-800/50">
                <th className="px-5 py-3 text-left text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Name</th>
                <th className="px-5 py-3 text-right text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Net</th>
                <th className="px-5 py-3 text-right text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">VAT %</th>
                <th className="px-5 py-3 text-right text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">VAT Amount</th>
                <th className="px-5 py-3 text-right text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Allocation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {charges.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <div className="p-3 rounded-2xl bg-zinc-100 dark:bg-zinc-800">
                        <CreditCard className="w-6 h-6 text-zinc-400" />
                      </div>
                      <p className="text-sm text-zinc-400">No charges</p>
                    </div>
                  </td>
                </tr>
              ) : (
                charges.map((c, idx) => (
                  <motion.tr
                    key={c.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.03 }}
                    className="group hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition-colors duration-150"
                  >
                    <td className="px-5 py-3.5 font-semibold text-zinc-900 dark:text-white">{c.name}</td>
                    <td className="px-5 py-3.5 text-right text-zinc-700 dark:text-zinc-300 tabular-nums">{money(c.amount_net)}</td>
                    <td className="px-5 py-3.5 text-right text-zinc-500 dark:text-zinc-400 tabular-nums">{money(c.vat_rate)}%</td>
                    <td className="px-5 py-3.5 text-right text-zinc-700 dark:text-zinc-300 tabular-nums">{money(c.vat_amount)}</td>
                    <td className="px-5 py-3.5 text-right">
                      <span className="px-2 py-0.5 text-xs font-medium rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
                        {c.allocation_method === 'BY_VALUE' ? 'By Value' : 'By Quantity'}
                      </span>
                    </td>
                  </motion.tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </motion.div>

      {/* Notes */}
      {header.notes && (
        <motion.div variants={itemVariants} className="rounded-2xl border border-zinc-200 dark:border-zinc-700/50 bg-white dark:bg-zinc-900 p-5">
          <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-2">Notes</h2>
          <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap">{header.notes}</p>
        </motion.div>
      )}

      {/* Confirmation Modal */}
      {confirmAction && (
        <DeleteConfirmationModal
          isOpen={!!confirmAction}
          onClose={() => setConfirmAction(null)}
          onConfirm={handleConfirmAction}
          title={confirmActionConfig[confirmAction].title}
          message={confirmActionConfig[confirmAction].message}
          confirmText={confirmActionConfig[confirmAction].confirmText}
          confirmingText={confirmActionConfig[confirmAction].confirmingText}
          variant={confirmActionConfig[confirmAction].variant}
        />
      )}
    </motion.div>
  )
}
