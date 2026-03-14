'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import { PurchaseOrderListRow } from '@/app/actions/purchase-orders'
import { motion, AnimatePresence } from 'motion/react'
import {
  Plus,
  Eye,
  Printer,
  Search,
  Package,
  Clock,
  CheckCircle2,
  XCircle,
  TruckIcon,
  FileText,
  ArrowUpDown,
  Filter,
  ChevronDown,
  ShoppingCart,
  BarChart3,
  DollarSign,
  ClipboardList,
} from 'lucide-react'
import PurchaseOrderFormModal from './components/PurchaseOrderForm'

interface PurchaseOrderClientProps {
  orders: PurchaseOrderListRow[]
  suppliers: Array<{ id: number; name: string }>
}

const statusConfig: Record<string, { color: string; bg: string; icon: React.ElementType; label: string }> = {
  DRAFT: {
    color: 'text-zinc-600 dark:text-zinc-400',
    bg: 'bg-zinc-100 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700',
    icon: FileText,
    label: 'Draft',
  },
  PENDING: {
    color: 'text-amber-600 dark:text-amber-400',
    bg: 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800/40',
    icon: Clock,
    label: 'Pending',
  },
  APPROVED: {
    color: 'text-blue-600 dark:text-blue-400',
    bg: 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800/40',
    icon: CheckCircle2,
    label: 'Approved',
  },
  PARTIALLY_RECEIVED: {
    color: 'text-purple-600 dark:text-purple-400',
    bg: 'bg-purple-50 dark:bg-purple-900/20 border-purple-200 dark:border-purple-800/40',
    icon: TruckIcon,
    label: 'Partially Received',
  },
  RECEIVED: {
    color: 'text-emerald-600 dark:text-emerald-400',
    bg: 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800/40',
    icon: CheckCircle2,
    label: 'Received',
  },
  CANCELLED: {
    color: 'text-red-600 dark:text-red-400',
    bg: 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800/40',
    icon: XCircle,
    label: 'Cancelled',
  },
}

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

const cardVariants = {
  hidden: { opacity: 0, scale: 0.95, y: 10 },
  visible: { opacity: 1, scale: 1, y: 0, transition: { type: 'spring' as const, stiffness: 300, damping: 24 } },
}

export default function PurchaseOrderClient({ orders, suppliers }: PurchaseOrderClientProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [showFilters, setShowFilters] = useState(false)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [sortField, setSortField] = useState<'order_date' | 'total_amount' | 'po_number'>('order_date')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')

  const filteredOrders = useMemo(() => {
    let result = orders.filter(order =>
      order.po_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      order.supplier_name.toLowerCase().includes(searchTerm.toLowerCase())
    )
    if (statusFilter !== 'ALL') {
      result = result.filter(o => o.status === statusFilter)
    }
    result.sort((a, b) => {
      let cmp = 0
      if (sortField === 'order_date') cmp = new Date(a.order_date).getTime() - new Date(b.order_date).getTime()
      else if (sortField === 'total_amount') cmp = a.total_amount - b.total_amount
      else cmp = a.po_number.localeCompare(b.po_number)
      return sortDir === 'desc' ? -cmp : cmp
    })
    return result
  }, [orders, searchTerm, statusFilter, sortField, sortDir])

  // Stats
  const stats = useMemo(() => {
    const total = orders.length
    const totalValue = orders.reduce((s, o) => s + o.total_amount, 0)
    const pending = orders.filter(o => o.status === 'PENDING' || o.status === 'DRAFT').length
    const received = orders.filter(o => o.status === 'RECEIVED').length
    return { total, totalValue, pending, received }
  }, [orders])

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
  }

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)

  const toggleSort = (field: typeof sortField) => {
    if (sortField === field) setSortDir(d => (d === 'asc' ? 'desc' : 'asc'))
    else { setSortField(field); setSortDir('desc') }
  }

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    orders.forEach(o => { counts[o.status] = (counts[o.status] || 0) + 1 })
    return counts
  }, [orders])

  return (
    <>
      <motion.div
        className="space-y-6"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {/* Hero Header */}
        <motion.div variants={itemVariants} className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-700 p-6 shadow-xl shadow-emerald-500/10">
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wNSI+PHBhdGggZD0iTTM2IDM0djItSDJ2LTJoMzR6bTAtMzBoMnYyOGgtMlY0em0tNCA0aDJ2MjRoLTJWOHptLTQgNGgydjE2aC0yVjEyem0tNCAwaDJ2MTZoLTJWMTJ6Ii8+PC9nPjwvZz48L3N2Zz4=')] opacity-30" />
          <div className="relative flex items-center justify-between">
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
                  Purchase Orders
                </motion.h1>
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.25 }}
                  className="text-emerald-100/80 text-sm mt-0.5"
                >
                  Manage and track your supplier purchase orders
                </motion.p>
              </div>
            </div>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setIsFormOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white text-sm font-semibold rounded-xl transition-all duration-200 border border-white/20 shadow-lg shadow-black/10"
            >
              <Plus className="w-4.5 h-4.5" strokeWidth={2} />
              New Purchase Order
            </motion.button>
          </div>
        </motion.div>

        {/* Stats Cards */}
        <motion.div variants={itemVariants} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Orders', value: stats.total, icon: ShoppingCart, color: 'from-blue-500 to-blue-600', lightBg: 'bg-blue-50 dark:bg-blue-900/20' },
            { label: 'Total Value', value: formatCurrency(stats.totalValue), icon: DollarSign, color: 'from-emerald-500 to-emerald-600', lightBg: 'bg-emerald-50 dark:bg-emerald-900/20' },
            { label: 'Pending', value: stats.pending, icon: Clock, color: 'from-amber-500 to-amber-600', lightBg: 'bg-amber-50 dark:bg-amber-900/20' },
            { label: 'Received', value: stats.received, icon: CheckCircle2, color: 'from-purple-500 to-purple-600', lightBg: 'bg-purple-50 dark:bg-purple-900/20' },
          ].map((stat) => (
            <motion.div
              key={stat.label}
              variants={cardVariants}
              whileHover={{ y: -2, transition: { duration: 0.2 } }}
              className={`relative overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-700/50 ${stat.lightBg} p-4 shadow-sm`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">{stat.label}</p>
                  <p className="text-2xl font-bold text-zinc-900 dark:text-white mt-1">{stat.value}</p>
                </div>
                <div className={`p-2 rounded-lg bg-gradient-to-br ${stat.color} shadow-lg`}>
                  <stat.icon className="w-4 h-4 text-white" strokeWidth={2} />
                </div>
              </div>
              <div className={`absolute -bottom-4 -right-4 w-20 h-20 rounded-full bg-gradient-to-br ${stat.color} opacity-[0.07]`} />
            </motion.div>
          ))}
        </motion.div>

        {/* Search & Filters Bar */}
        <motion.div variants={itemVariants} className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-700/50 p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
              <input
                type="text"
                placeholder="Search by PO number or supplier..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-zinc-200 dark:border-zinc-700 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 transition-all duration-200 text-sm outline-none"
              />
            </div>

            {/* Filter Button */}
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setShowFilters(!showFilters)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition-all duration-200 ${
                showFilters
                  ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-400'
                  : 'bg-zinc-50 dark:bg-zinc-800/50 border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              <Filter className="w-4 h-4" />
              Filters
              <motion.div animate={{ rotate: showFilters ? 180 : 0 }} transition={{ duration: 0.2 }}>
                <ChevronDown className="w-3.5 h-3.5" />
              </motion.div>
            </motion.button>

            {/* Sort */}
            <div className="flex items-center gap-1.5">
              {[
                { field: 'order_date' as const, label: 'Date' },
                { field: 'total_amount' as const, label: 'Amount' },
              ].map(s => (
                <button
                  key={s.field}
                  onClick={() => toggleSort(s.field)}
                  className={`inline-flex items-center gap-1 px-3 py-2.5 rounded-xl border text-xs font-medium transition-all duration-200 ${
                    sortField === s.field
                      ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-400'
                      : 'bg-zinc-50 dark:bg-zinc-800/50 border-zinc-200 dark:border-zinc-700 text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300'
                  }`}
                >
                  <ArrowUpDown className="w-3 h-3" />
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Status Filter Chips */}
          <AnimatePresence>
            {showFilters && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                style={{ overflow: 'hidden' }}
              >
                <div className="flex flex-wrap gap-2 pt-4 mt-4 border-t border-zinc-100 dark:border-zinc-800">
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setStatusFilter('ALL')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all duration-200 ${
                      statusFilter === 'ALL'
                        ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 border-transparent'
                        : 'bg-zinc-50 dark:bg-zinc-800/50 border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    All ({orders.length})
                  </motion.button>
                  {Object.entries(statusConfig).map(([key, config]) => {
                    const count = statusCounts[key] || 0
                    const StatusIcon = config.icon
                    return (
                      <motion.button
                        key={key}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setStatusFilter(key)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all duration-200 ${
                          statusFilter === key
                            ? `${config.bg} ${config.color} border`
                            : 'bg-zinc-50 dark:bg-zinc-800/50 border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400'
                        }`}
                      >
                        <StatusIcon className="w-3 h-3" />
                        {config.label} ({count})
                      </motion.button>
                    )
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Table */}
        <motion.div
          variants={itemVariants}
          className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-700/50 overflow-hidden"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-zinc-50/80 dark:bg-zinc-800/50">
                  <th className="px-6 py-3.5 text-left text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">PO Number</th>
                  <th className="px-6 py-3.5 text-left text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Supplier</th>
                  <th className="px-6 py-3.5 text-left text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Order Date</th>
                  <th className="px-6 py-3.5 text-left text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Expected Date</th>
                  <th className="px-6 py-3.5 text-left text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3.5 text-right text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Total Amount</th>
                  <th className="px-6 py-3.5 text-right text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                <AnimatePresence mode="popLayout">
                  {filteredOrders.length === 0 ? (
                    <motion.tr
                      key="empty"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                    >
                      <td colSpan={7} className="px-6 py-16 text-center">
                        <motion.div
                          initial={{ scale: 0.8, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ type: 'spring', stiffness: 200 }}
                          className="flex flex-col items-center gap-3"
                        >
                          <div className="p-4 rounded-2xl bg-zinc-100 dark:bg-zinc-800">
                            <Package className="w-8 h-8 text-zinc-400" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">No purchase orders found</p>
                            <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-1">
                              {searchTerm || statusFilter !== 'ALL'
                                ? 'Try adjusting your search or filters'
                                : 'Create your first purchase order to get started'}
                            </p>
                          </div>
                          {!searchTerm && statusFilter === 'ALL' && (
                            <motion.button
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              onClick={() => setIsFormOpen(true)}
                              className="mt-2 inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-xl transition-colors"
                            >
                              <Plus className="w-4 h-4" />
                              Create Purchase Order
                            </motion.button>
                          )}
                        </motion.div>
                      </td>
                    </motion.tr>
                  ) : (
                    filteredOrders.map((order, index) => {
                      const sc = statusConfig[order.status] || statusConfig.DRAFT
                      const StatusIcon = sc.icon
                      return (
                        <motion.tr
                          key={order.id}
                          layout
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: 10 }}
                          transition={{ duration: 0.2, delay: index * 0.02 }}
                          className="group hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition-colors duration-150"
                        >
                          <td className="px-6 py-4">
                            <span className="font-semibold text-zinc-900 dark:text-white text-sm">
                              {order.po_number}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white text-xs font-bold shadow-sm">
                                {order.supplier_name.charAt(0).toUpperCase()}
                              </div>
                              <span className="text-sm text-zinc-600 dark:text-zinc-300">{order.supplier_name}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-sm text-zinc-500 dark:text-zinc-400">
                            {formatDate(order.order_date)}
                          </td>
                          <td className="px-6 py-4 text-sm text-zinc-500 dark:text-zinc-400">
                            {order.expected_date ? formatDate(order.expected_date) : (
                              <span className="text-zinc-300 dark:text-zinc-600">—</span>
                            )}
                          </td>
                          <td className="px-6 py-4">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border ${sc.bg} ${sc.color}`}>
                              <StatusIcon className="w-3 h-3" />
                              {sc.label}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <span className="font-semibold text-zinc-900 dark:text-white text-sm tabular-nums">
                              {formatCurrency(order.total_amount)}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex justify-end gap-1">
                              <Link
                                href={`/purchase-orders/${order.id}`}
                                className="p-2 rounded-lg text-zinc-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all duration-150"
                                title="View Details"
                              >
                                <Eye className="w-4 h-4" />
                              </Link>
                              <Link
                                href={`/purchase-orders/${order.id}/print`}
                                className="p-2 rounded-lg text-zinc-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-all duration-150"
                                title="Print"
                              >
                                <Printer className="w-4 h-4" />
                              </Link>
                            </div>
                          </td>
                        </motion.tr>
                      )
                    })
                  )}
                </AnimatePresence>
              </tbody>
            </table>
          </div>

          {/* Footer with count */}
          {filteredOrders.length > 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="px-6 py-3 bg-zinc-50/50 dark:bg-zinc-800/30 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between"
            >
              <p className="text-xs text-zinc-400 dark:text-zinc-500">
                Showing <span className="font-semibold text-zinc-600 dark:text-zinc-300">{filteredOrders.length}</span> of{' '}
                <span className="font-semibold text-zinc-600 dark:text-zinc-300">{orders.length}</span> orders
              </p>
              <div className="flex items-center gap-1.5 text-xs text-zinc-400 dark:text-zinc-500">
                <BarChart3 className="w-3.5 h-3.5" />
                Total: <span className="font-semibold text-zinc-600 dark:text-zinc-300">{formatCurrency(filteredOrders.reduce((s, o) => s + o.total_amount, 0))}</span>
              </div>
            </motion.div>
          )}
        </motion.div>
      </motion.div>

      {/* Slide-over Form */}
      <PurchaseOrderFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        suppliers={suppliers}
      />
    </>
  )
}
