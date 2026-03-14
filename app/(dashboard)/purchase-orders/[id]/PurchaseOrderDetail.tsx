'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { motion, AnimatePresence } from 'motion/react'
import { 
  PurchaseOrderHeader, 
  PurchaseOrderItem,
  updatePurchaseOrderStatus,
  updatePurchaseOrderItems,
} from '@/app/actions/purchase-orders'
import DeleteConfirmationModal from '@/app/components/DeleteConfirmationModal'
import {
  ArrowLeft,
  Printer,
  CheckCircle2,
  XCircle,
  Trash2,
  PencilLine,
  X,
  Check,
  FileText,
  ClipboardList,
  Truck,
  Calendar,
  MapPin,
  Phone,
  User,
  Package,
  Hash,
  DollarSign,
  ScrollText,
  StickyNote,
  Loader2,
  ShieldCheck,
  Clock,
  Ban,
  Receipt,
  Minus,
  Plus,
} from 'lucide-react'

interface PurchaseOrderDetailProps {
  header: PurchaseOrderHeader
  items: PurchaseOrderItem[]
}

const statusConfig: Record<string, { color: string; bg: string; border: string; icon: React.ElementType; label: string; glow?: string }> = {
  DRAFT: {
    color: 'text-zinc-600 dark:text-zinc-400',
    bg: 'bg-zinc-100 dark:bg-zinc-800',
    border: 'border-zinc-200 dark:border-zinc-700',
    icon: FileText,
    label: 'Draft',
  },
  PENDING: {
    color: 'text-amber-600 dark:text-amber-400',
    bg: 'bg-amber-50 dark:bg-amber-900/20',
    border: 'border-amber-200 dark:border-amber-800/40',
    icon: Clock,
    label: 'Pending',
    glow: 'shadow-amber-500/10',
  },
  APPROVED: {
    color: 'text-blue-600 dark:text-blue-400',
    bg: 'bg-blue-50 dark:bg-blue-900/20',
    border: 'border-blue-200 dark:border-blue-800/40',
    icon: ShieldCheck,
    label: 'Approved',
    glow: 'shadow-blue-500/10',
  },
  PARTIALLY_RECEIVED: {
    color: 'text-purple-600 dark:text-purple-400',
    bg: 'bg-purple-50 dark:bg-purple-900/20',
    border: 'border-purple-200 dark:border-purple-800/40',
    icon: Truck,
    label: 'Partially Received',
    glow: 'shadow-purple-500/10',
  },
  RECEIVED: {
    color: 'text-emerald-600 dark:text-emerald-400',
    bg: 'bg-emerald-50 dark:bg-emerald-900/20',
    border: 'border-emerald-200 dark:border-emerald-800/40',
    icon: CheckCircle2,
    label: 'Received',
    glow: 'shadow-emerald-500/10',
  },
  CANCELLED: {
    color: 'text-red-600 dark:text-red-400',
    bg: 'bg-red-50 dark:bg-red-900/20',
    border: 'border-red-200 dark:border-red-800/40',
    icon: Ban,
    label: 'Cancelled',
    glow: 'shadow-red-500/10',
  },
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.05 },
  },
}

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { type: 'spring' as const, stiffness: 300, damping: 24 } },
}

export default function PurchaseOrderDetail({ header, items }: PurchaseOrderDetailProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [isEditingItems, setIsEditingItems] = useState(false)
  const [draftItems, setDraftItems] = useState<PurchaseOrderItem[]>(items)
  const [confirmAction, setConfirmAction] = useState<'save' | 'approve' | 'cancel' | null>(null)

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount)
  }

  const canEditItems = header.status === 'APPROVED' || header.status === 'DRAFT'

  const startEditItems = () => {
    setDraftItems(items)
    setIsEditingItems(true)
  }

  const cancelEditItems = () => {
    setDraftItems(items)
    setIsEditingItems(false)
  }

  const updateDraftItem = (id: number, patch: Partial<Pick<PurchaseOrderItem, 'quantity' | 'unit_cost'>>) => {
    setDraftItems(prev =>
      prev.map(it => {
        if (it.id !== id) return it
        const nextQty = patch.quantity ?? it.quantity
        const nextCost = patch.unit_cost ?? it.unit_cost
        return { ...it, quantity: nextQty, unit_cost: nextCost, total_cost: nextQty * nextCost }
      })
    )
  }

  const removeDraftItem = (id: number) => {
    setDraftItems(prev => prev.filter(it => it.id !== id))
  }

  const saveItems = async () => {
    setIsLoading(true)
    try {
      await updatePurchaseOrderItems(
        header.id,
        draftItems.map(it => ({
          product_id: it.product_id,
          variation_id: it.variation_id,
          quantity: it.quantity,
          unit_cost: it.unit_cost,
        }))
      )
      setIsEditingItems(false)
      router.refresh()
      toast.success('Purchase order items updated')
    } catch (error) {
      toast.error('Failed to update PO items')
    } finally {
      setIsLoading(false)
    }
  }

  const handleApprove = async () => {
    setIsLoading(true)
    try {
      await updatePurchaseOrderStatus(header.id, 'APPROVED')
      router.refresh()
      toast.success('Purchase order approved')
    } catch (error) {
      toast.error('Failed to approve purchase order')
    } finally {
      setIsLoading(false)
    }
  }

  const handleCancel = async () => {
    setIsLoading(true)
    try {
      await updatePurchaseOrderStatus(header.id, 'CANCELLED')
      router.refresh()
      toast.success('Purchase order cancelled')
    } catch (error) {
      toast.error('Failed to cancel purchase order')
    } finally {
      setIsLoading(false)
    }
  }

  const confirmActionConfig = {
    save: {
      title: 'Save Item Changes',
      message: `Save all item changes to purchase order ${header.po_number}? This will update quantities, costs, and removed items.`,
      confirmText: 'Save Changes',
      confirmingText: 'Saving...',
      variant: 'primary' as const,
      handler: saveItems,
    },
    approve: {
      title: 'Approve Purchase Order',
      message: `Are you sure you want to approve ${header.po_number}? This will mark the order as approved and ready for processing.`,
      confirmText: 'Approve Order',
      confirmingText: 'Approving...',
      variant: 'success' as const,
      handler: handleApprove,
    },
    cancel: {
      title: 'Cancel Purchase Order',
      message: `Are you sure you want to cancel ${header.po_number}? This action cannot be easily undone.`,
      confirmText: 'Cancel Order',
      confirmingText: 'Cancelling...',
      variant: 'danger' as const,
      handler: handleCancel,
    },
  }

  const handleConfirmAction = useCallback(async () => {
    if (!confirmAction) return
    await confirmActionConfig[confirmAction].handler()
    setConfirmAction(null)
  }, [confirmAction])

  const handleCreateSupplierInvoice = () => {
    const payload = {
      po_id: header.id,
      supplier_id: header.supplier_id,
      items: items.map((it) => ({
        product_id: it.product_id,
        variation_id: it.variation_id,
        quantity: it.quantity,
        unit_cost: it.unit_cost,
        product_name: it.product_name,
        product_sku: it.product_sku,
        variation_sku: it.variation_sku,
      })),
    }
    sessionStorage.setItem('supplier_invoice_from_po', JSON.stringify(payload))
    router.push('/supplier-invoices')
  }

  const sc = statusConfig[header.status] || statusConfig.DRAFT
  const StatusIcon = sc.icon
  const displayItems = isEditingItems ? draftItems : items
  const draftSubtotal = draftItems.reduce((sum, it) => sum + (it.quantity * it.unit_cost), 0)

  return (
    <motion.div
      className="space-y-6"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Hero Header */}
      <motion.div variants={itemVariants} className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-700 p-6 shadow-xl shadow-emerald-500/10">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wNSI+PHBhdGggZD0iTTM2IDM0djItSDJ2LTJoMzR6bTAtMzBoMnYyOGgtMlY0em0tNCA0aDJ2MjRoLTJWOHptLTQgNGgydjE2aC0yVjEyem0tNCAwaDJ2MTZoLTJWMTJ6Ii8+PC9nPjwvZz48L3N2Zz4=')] opacity-30" />
        <div className="relative">
          {/* Top row: back + actions */}
          <div className="flex items-center justify-between mb-4">
            <motion.div whileHover={{ x: -3 }} whileTap={{ scale: 0.95 }}>
              <Link
                href="/purchase-orders"
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 hover:text-white text-sm font-medium backdrop-blur-sm transition-all duration-200 border border-white/10"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Orders
              </Link>
            </motion.div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2">
              <AnimatePresence mode="popLayout">
                {canEditItems && !isEditingItems && (
                  <motion.button
                    key="edit"
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={startEditItems}
                    disabled={isLoading}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-medium backdrop-blur-sm transition-all duration-200 border border-white/15 disabled:opacity-50"
                  >
                    <PencilLine className="w-4 h-4" />
                    Edit Items
                  </motion.button>
                )}

                {canEditItems && isEditingItems && (
                  <>
                    <motion.button
                      key="save"
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setConfirmAction('save')}
                      disabled={isLoading}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-emerald-700 text-sm font-semibold shadow-lg shadow-black/10 transition-all duration-200 disabled:opacity-50"
                    >
                      {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                      Save Changes
                    </motion.button>
                    <motion.button
                      key="cancel-edit"
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={cancelEditItems}
                      disabled={isLoading}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-medium backdrop-blur-sm transition-all duration-200 border border-white/15 disabled:opacity-50"
                    >
                      <X className="w-4 h-4" />
                      Discard
                    </motion.button>
                  </>
                )}

                {header.status === 'DRAFT' && !isEditingItems && (
                  <motion.button
                    key="approve"
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    whileHover={{ scale: 1.05, boxShadow: '0 0 20px rgba(59,130,246,0.3)' }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setConfirmAction('approve')}
                    disabled={isLoading}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-sm font-semibold shadow-lg shadow-blue-500/30 transition-all duration-200 disabled:opacity-50"
                  >
                    {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    Approve
                  </motion.button>
                )}

                {(header.status === 'APPROVED' || header.status === 'PENDING') && !header.has_posted_supplier_invoice && !isEditingItems && (
                  <motion.button
                    key="invoice"
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={handleCreateSupplierInvoice}
                    disabled={isLoading || items.length === 0}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-emerald-700 text-sm font-semibold shadow-lg shadow-black/10 transition-all duration-200 disabled:opacity-50"
                    title={items.length === 0 ? 'No items on this PO' : 'Create supplier invoice from this PO'}
                  >
                    <Receipt className="w-4 h-4" />
                    Create Invoice
                  </motion.button>
                )}

                {header.status !== 'CANCELLED' && header.status !== 'RECEIVED' && !header.has_posted_supplier_invoice && !isEditingItems && (
                  <motion.button
                    key="cancel-po"
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setConfirmAction('cancel')}
                    disabled={isLoading}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-white text-sm font-medium backdrop-blur-sm transition-all duration-200 border border-red-400/30 disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4" />
                    Cancel PO
                  </motion.button>
                )}
              </AnimatePresence>

              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Link
                  href={`/purchase-orders/${header.id}/print`}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-medium backdrop-blur-sm transition-all duration-200 border border-white/15"
                >
                  <Printer className="w-4 h-4" />
                  Print
                </Link>
              </motion.div>
            </div>
          </div>

          {/* PO Title */}
          <div className="flex items-center gap-4">
            <motion.div
              initial={{ scale: 0, rotate: -180 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', delay: 0.2, stiffness: 200 }}
              className="p-3 rounded-xl bg-white/15 backdrop-blur-sm shadow-inner"
            >
              <ClipboardList className="w-7 h-7 text-white" strokeWidth={1.5} />
            </motion.div>
            <div>
              <motion.h1
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.15 }}
                className="text-2xl font-bold text-white"
              >
                {header.po_number}
              </motion.h1>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.25 }}
                className="text-emerald-100/80 text-sm mt-0.5"
              >
                Created on {formatDate(header.created_at)}
              </motion.p>
            </div>
            {/* Status Badge in header */}
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', delay: 0.3 }}
            >
              <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-semibold border ${sc.bg} ${sc.color} ${sc.border} shadow-sm ${sc.glow || ''}`}>
                <StatusIcon className="w-4 h-4" />
                {sc.label}
              </span>
            </motion.div>
          </div>
        </div>
      </motion.div>

      {/* Info Cards Row */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Supplier Card */}
        <motion.div
          whileHover={{ y: -2, transition: { duration: 0.2 } }}
          className="bg-white dark:bg-zinc-900 rounded-2xl p-5 shadow-sm border border-zinc-200 dark:border-zinc-700/50"
        >
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 shadow-lg shadow-blue-500/20">
              <User className="w-4 h-4 text-white" />
            </div>
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Supplier</span>
          </div>
          <p className="text-base font-bold text-zinc-900 dark:text-white">{header.supplier_name}</p>
          {header.supplier_phone && (
            <div className="flex items-center gap-1.5 mt-1.5">
              <Phone className="w-3 h-3 text-zinc-400" />
              <span className="text-xs text-zinc-500 dark:text-zinc-400">{header.supplier_phone}</span>
            </div>
          )}
          {header.supplier_email && (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">{header.supplier_email}</p>
          )}
        </motion.div>

        {/* Order Date Card */}
        <motion.div
          whileHover={{ y: -2, transition: { duration: 0.2 } }}
          className="bg-white dark:bg-zinc-900 rounded-2xl p-5 shadow-sm border border-zinc-200 dark:border-zinc-700/50"
        >
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 rounded-lg bg-gradient-to-br from-emerald-500 to-emerald-600 shadow-lg shadow-emerald-500/20">
              <Calendar className="w-4 h-4 text-white" />
            </div>
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Order Date</span>
          </div>
          <p className="text-base font-bold text-zinc-900 dark:text-white">{formatDate(header.order_date)}</p>
        </motion.div>

        {/* Expected Date Card */}
        <motion.div
          whileHover={{ y: -2, transition: { duration: 0.2 } }}
          className="bg-white dark:bg-zinc-900 rounded-2xl p-5 shadow-sm border border-zinc-200 dark:border-zinc-700/50"
        >
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 rounded-lg bg-gradient-to-br from-amber-500 to-amber-600 shadow-lg shadow-amber-500/20">
              <Truck className="w-4 h-4 text-white" />
            </div>
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Expected Date</span>
          </div>
          <p className="text-base font-bold text-zinc-900 dark:text-white">
            {header.expected_date ? formatDate(header.expected_date) : (
              <span className="text-zinc-400 dark:text-zinc-500 font-normal text-sm">Not specified</span>
            )}
          </p>
        </motion.div>

        {/* Total Amount Card */}
        <motion.div
          whileHover={{ y: -2, transition: { duration: 0.2 } }}
          className="bg-white dark:bg-zinc-900 rounded-2xl p-5 shadow-sm border border-zinc-200 dark:border-zinc-700/50 relative overflow-hidden"
        >
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 rounded-lg bg-gradient-to-br from-purple-500 to-purple-600 shadow-lg shadow-purple-500/20">
              <DollarSign className="w-4 h-4 text-white" />
            </div>
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Total Amount</span>
          </div>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {formatCurrency(header.total_amount)}
          </p>
          <div className="absolute -bottom-4 -right-4 w-20 h-20 rounded-full bg-gradient-to-br from-purple-500 to-purple-600 opacity-[0.06]" />
        </motion.div>
      </motion.div>

      {/* Supplier Address (if present) */}
      <AnimatePresence>
        {header.supplier_address && (
          <motion.div
            variants={itemVariants}
            className="bg-white dark:bg-zinc-900 rounded-2xl p-5 shadow-sm border border-zinc-200 dark:border-zinc-700/50"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-zinc-100 dark:bg-zinc-800">
                <MapPin className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
              </div>
              <div>
                <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Supplier Address</span>
                <p className="text-sm font-medium text-zinc-900 dark:text-white mt-0.5">{header.supplier_address}</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Order Items */}
      <motion.div
        variants={itemVariants}
        className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-700/50 overflow-hidden"
      >
        {/* Section Header */}
        <div className="px-6 py-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-900/20">
              <Package className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <h3 className="text-base font-bold text-zinc-900 dark:text-white">Order Items</h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{items.length} item{items.length !== 1 ? 's' : ''} in this order</p>
            </div>
          </div>
          <AnimatePresence>
            {isEditingItems && (
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40"
              >
                <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">Editing Mode</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-zinc-50/80 dark:bg-zinc-800/50">
                <th className="px-6 py-3.5 text-left text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider w-12">#</th>
                <th className="px-6 py-3.5 text-left text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Item Description</th>
                <th className="px-6 py-3.5 text-center text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Quantity</th>
                <th className="px-6 py-3.5 text-right text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Unit Cost</th>
                <th className="px-6 py-3.5 text-right text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Total</th>
                {isEditingItems && <th className="px-6 py-3.5 text-center text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider w-16"></th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              <AnimatePresence mode="popLayout">
                {displayItems.map((item, index) => (
                  <motion.tr
                    key={item.id}
                    layout
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20, height: 0 }}
                    transition={{ duration: 0.2, delay: index * 0.03 }}
                    className="group hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition-colors duration-150"
                  >
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-xs font-bold text-zinc-500 dark:text-zinc-400">
                        {index + 1}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white font-bold text-sm shadow-sm flex-shrink-0">
                          {(item.product_name || 'P').charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-zinc-900 dark:text-white text-sm">{item.product_name}</p>
                          {(item.variation_sku || item.product_sku) && (
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
                                <Hash className="w-2.5 h-2.5" />
                                {item.variation_sku || item.product_sku}
                              </span>
                              {item.variation_size && (
                                <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-900/20 text-[10px] font-medium text-blue-600 dark:text-blue-400">
                                  Size: {item.variation_size}
                                </span>
                              )}
                              {item.variation_color && (
                                <span className="px-1.5 py-0.5 rounded bg-purple-50 dark:bg-purple-900/20 text-[10px] font-medium text-purple-600 dark:text-purple-400">
                                  Color: {item.variation_color}
                                </span>
                              )}
                              {item.variation_material && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-900/20 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                                  Material: {item.variation_material}
                                </span>
                              )}
                            </div>
                          )}
                          {item.notes && (
                            <p className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-1 italic">Note: {item.notes}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      {isEditingItems ? (
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateDraftItem(item.id, { quantity: Math.max(1, item.quantity - 1) })}
                            className="p-1 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-500 hover:text-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            value={item.quantity}
                            onChange={(e) => updateDraftItem(item.id, { quantity: Number.parseInt(e.target.value || '1', 10) || 1 })}
                            className="w-16 px-2 py-1.5 text-center text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/20"
                          />
                          <button
                            type="button"
                            onClick={() => updateDraftItem(item.id, { quantity: item.quantity + 1 })}
                            className="p-1 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-500 hover:text-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <span className="inline-flex items-center justify-center px-3 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 font-semibold text-zinc-700 dark:text-zinc-300 text-sm tabular-nums">
                          {item.quantity}
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      {isEditingItems ? (
                        <div className="relative inline-block">
                          <DollarSign className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-zinc-400" />
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            value={item.unit_cost}
                            onChange={(e) => updateDraftItem(item.id, { unit_cost: Number.parseFloat(e.target.value || '0') || 0 })}
                            className="w-28 pl-6 pr-2 py-1.5 text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/20 text-right"
                          />
                        </div>
                      ) : (
                        <span className="font-medium text-zinc-700 dark:text-zinc-300 tabular-nums">{formatCurrency(item.unit_cost)}</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className="font-bold text-zinc-900 dark:text-white tabular-nums">{formatCurrency(item.total_cost)}</span>
                    </td>
                    {isEditingItems && (
                      <td className="px-6 py-4 text-center">
                        <motion.button
                          whileHover={{ scale: 1.15 }}
                          whileTap={{ scale: 0.9 }}
                          type="button"
                          onClick={() => removeDraftItem(item.id)}
                          className="p-2 rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all duration-150"
                        >
                          <Trash2 className="w-4 h-4" />
                        </motion.button>
                      </td>
                    )}
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>
        </div>

        {/* Totals Footer */}
        <div className="border-t border-zinc-200 dark:border-zinc-700 bg-zinc-50/80 dark:bg-zinc-800/30">
          <div className="px-6 py-3 flex items-center justify-end gap-8">
            <div className="text-right">
              <p className="text-xs text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-0.5">Subtotal</p>
              <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 tabular-nums">
                {isEditingItems ? formatCurrency(draftSubtotal) : formatCurrency(header.subtotal)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-0.5">Tax</p>
              <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 tabular-nums">
                {isEditingItems ? formatCurrency(0) : formatCurrency(header.tax_amount)}
              </p>
            </div>
            <div className="text-right pl-4 border-l border-zinc-200 dark:border-zinc-700">
              <p className="text-xs text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-0.5">Total</p>
              <motion.p
                key={isEditingItems ? draftSubtotal : header.total_amount}
                initial={{ scale: 1.05 }}
                animate={{ scale: 1 }}
                className="text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums"
              >
                {isEditingItems ? formatCurrency(draftSubtotal) : formatCurrency(header.total_amount)}
              </motion.p>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Notes & Terms */}
      {(header.notes || header.terms) && (
        <motion.div variants={itemVariants} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {header.notes && (
            <motion.div
              whileHover={{ y: -2, transition: { duration: 0.2 } }}
              className="bg-white dark:bg-zinc-900 rounded-2xl p-5 shadow-sm border border-zinc-200 dark:border-zinc-700/50"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-900/20">
                  <StickyNote className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                </div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Notes</h3>
              </div>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 whitespace-pre-wrap leading-relaxed">
                {header.notes}
              </p>
            </motion.div>
          )}

          {header.terms && (
            <motion.div
              whileHover={{ y: -2, transition: { duration: 0.2 } }}
              className="bg-white dark:bg-zinc-900 rounded-2xl p-5 shadow-sm border border-zinc-200 dark:border-zinc-700/50"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-900/20">
                  <ScrollText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                </div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Terms & Conditions</h3>
              </div>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 whitespace-pre-wrap leading-relaxed">
                {header.terms}
              </p>
            </motion.div>
          )}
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
