'use client'

import { useState, useEffect, Fragment, useMemo } from 'react'
import { getOrders, GetOrdersParams, deleteOrder, getUsers } from '@/app/actions/orders'
import { MagnifyingGlassIcon, FunnelIcon, TrashIcon, EyeIcon, ViewColumnsIcon, ArrowUpTrayIcon } from '@heroicons/react/24/outline'
import OrderDetails from './OrderDetails'
import ImportSalesModal from './ImportSalesModal'
import { Menu, Transition, Popover } from '@headlessui/react'
import { ChevronDownIcon } from '@heroicons/react/20/solid'
import { toast } from 'sonner'
import { motion, AnimatePresence } from 'motion/react'
import {
  ShoppingCart,
  TrendingUp,
  DollarSign,
  Users,
  Search,
  SlidersHorizontal,
  Columns3,
  Upload,
  Trash2,
  Eye,
  ChevronLeft,
  ChevronRight,
  Loader2,
  PackageOpen,
  Check,
  RotateCcw,
  Clock,
  X,
} from 'lucide-react'

// ── Helpers ──────────────────────────────────────────────────────────
const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'LKR',
    minimumFractionDigits: 2,
  })
    .format(amount)
    .replace('LKR', '')

const formatDateTime = (dateString: string) =>
  new Date(dateString).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })

// ── Column config ────────────────────────────────────────────────────
const AVAILABLE_COLUMNS = [
  { id: 'subtotal', label: 'Subtotal', default: true },
  { id: 'tax_amount', label: 'Tax Amount', default: true },
  { id: 'discount_amount', label: 'Discount', default: true },
  { id: 'change_amount', label: 'Change', default: false },
  { id: 'commission', label: 'Commission', default: true },
  { id: 'net_revenue', label: 'Net Revenue', default: true },
  { id: 'payment_method', label: 'Payment', default: true },
  { id: 'status', label: 'Status', default: true },
  { id: 'created_at', label: 'Created', default: true },
  { id: 'updated_at', label: 'Updated', default: true },
]

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.06, delayChildren: 0.1 },
  },
}

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring' as const, stiffness: 300, damping: 24 },
  },
}

// ── Status badge helper ──────────────────────────────────────────────
function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { bg: string; text: string; dot: string; icon: typeof Check }> = {
    completed: { bg: 'bg-emerald-500/10 border-emerald-500/20', text: 'text-emerald-400', dot: 'bg-emerald-400', icon: Check },
    refunded: { bg: 'bg-red-500/10 border-red-500/20', text: 'text-red-400', dot: 'bg-red-400', icon: RotateCcw },
    pending: { bg: 'bg-amber-500/10 border-amber-500/20', text: 'text-amber-400', dot: 'bg-amber-400', icon: Clock },
  }
  const c = config[status] || config.pending
  const Icon = c.icon

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${c.bg} ${c.text} capitalize`}>
      <span className={`w-1.5 h-1.5 rounded-full ${c.dot} animate-pulse`} />
      <Icon className="w-3 h-3" />
      {status}
    </span>
  )
}

// ── Stat Card ────────────────────────────────────────────────────────
function StatCard({ label, value, icon: Icon, gradient, lightBg, index }: { label: string; value: string | number; icon: any; gradient: string; lightBg: string; index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: index * 0.08, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -2, transition: { duration: 0.2 } }}
      className={`relative overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-700/50 ${lightBg} p-4 shadow-sm group hover:shadow-md transition-shadow duration-300`}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">{label}</p>
          <p className="text-2xl font-bold text-zinc-900 dark:text-white mt-1">{value}</p>
        </div>
        <div className={`p-2.5 rounded-xl bg-gradient-to-br ${gradient} shadow-lg`}>
          <Icon className="w-5 h-5 text-white" strokeWidth={2} />
        </div>
      </div>
      <div className={`absolute -bottom-4 -right-4 w-20 h-20 rounded-full bg-gradient-to-br ${gradient} opacity-[0.07]`} />
    </motion.div>
  )
}

// ── Skeleton Row ─────────────────────────────────────────────────────
function SkeletonRow() {
  return (
    <tr className="border-b border-zinc-800/50">
      {Array.from({ length: 8 }).map((_, i) => (
        <td key={i} className="px-4 py-4">
          <div
            className="h-4 rounded-md bg-zinc-800 animate-pulse"
            style={{ width: `${50 + ((i * 37) % 51)}%` }}
          />
        </td>
      ))}
    </tr>
  )
}

// ── Empty state ──────────────────────────────────────────────────────
function EmptyState() {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5 }}
      className="flex flex-col items-center justify-center py-20"
    >
      <motion.div
        animate={{ y: [0, -8, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
        className="w-20 h-20 rounded-2xl bg-zinc-800/80 border border-zinc-700 flex items-center justify-center mb-5"
      >
        <PackageOpen className="w-10 h-10 text-zinc-500" />
      </motion.div>
      <h3 className="text-lg font-semibold text-zinc-300 mb-1">No orders found</h3>
      <p className="text-sm text-zinc-500 max-w-xs text-center">Try adjusting your search or filters to find what you&apos;re looking for.</p>
    </motion.div>
  )
}

// ═══════════════════════════════════════════════════════════════════
//  MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════
export default function OrdersTable() {
  const [orders, setOrders] = useState<any[]>([])
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState<GetOrdersParams>({ page: 1, limit: 10, search: '', status: '', userId: undefined })
  const [searchTerm, setSearchTerm] = useState('')
  const [users, setUsers] = useState<any[]>([])
  const [visibleColumns, setVisibleColumns] = useState<string[]>(AVAILABLE_COLUMNS.filter((c) => c.default).map((c) => c.id))
  const [selectedOrder, setSelectedOrder] = useState<any>(null)
  const [isDetailsOpen, setIsDetailsOpen] = useState(false)
  const [isImportModalOpen, setIsImportModalOpen] = useState(false)
  const [selectedOrderIds, setSelectedOrderIds] = useState<number[]>([])

  // ── Stats derived from current page data ──
  const stats = useMemo(() => {
    const totalRevenue = orders.reduce((a, o) => a + Number(o.total_amount || 0), 0)
    const completed = orders.filter((o) => o.status === 'completed').length
    const uniqueCustomers = new Set(orders.map((o) => o.customers?.name || 'walk-in')).size
    return { totalRevenue, completed, uniqueCustomers }
  }, [orders])

  // ── Fetch users on mount ──
  useEffect(() => {
    getUsers().then((res) => {
      if (res.success && res.users) setUsers(res.users)
    })
  }, [])

  // ── Debounced search ──
  useEffect(() => {
    const t = setTimeout(() => setFilters((p) => ({ ...p, search: searchTerm, page: 1 })), 500)
    return () => clearTimeout(t)
  }, [searchTerm])

  // ── Fetch orders ──
  const fetchOrders = async () => {
    setLoading(true)
    try {
      const result = await getOrders(filters)
      if (result.success && result.orders) {
        setOrders(result.orders)
        if (result.pagination) setPagination(result.pagination)
        setSelectedOrderIds([])
      }
    } catch (error) {
      console.error('Failed to fetch orders', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchOrders()
  }, [filters])

  const handlePageChange = (p: number) => {
    if (p > 0 && p <= pagination.totalPages) setFilters((prev) => ({ ...prev, page: p }))
  }

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this order?')) return
    try {
      const res = await deleteOrder(id)
      if (res.success) {
        toast.success('Order deleted successfully')
        fetchOrders()
      } else toast.error('Failed to delete order')
    } catch {
      toast.error('Error deleting order')
    }
  }

  const toggleColumn = (id: string) => setVisibleColumns((p) => (p.includes(id) ? p.filter((c) => c !== id) : [...p, id]))
  const isColVisible = (id: string) => visibleColumns.includes(id)

  const toggleSelectAll = () => {
    if (selectedOrderIds.length === orders.length && orders.length > 0) setSelectedOrderIds([])
    else setSelectedOrderIds(orders.map((o) => o.id))
  }

  const toggleSelectRow = (id: number) => setSelectedOrderIds((p) => (p.includes(id) ? p.filter((i) => i !== id) : [...p, id]))

  const handleBulkDelete = async () => {
    if (!confirm(`Are you sure you want to delete ${selectedOrderIds.length} orders?`)) return
    try {
      const { bulkDeleteOrders } = await import('@/app/actions/orders')
      const res = await bulkDeleteOrders(selectedOrderIds)
      if (res.success) {
        toast.success(`${selectedOrderIds.length} order(s) deleted`)
        fetchOrders()
      } else toast.error('Failed to delete selected orders')
    } catch {
      toast.error('Error performing bulk delete')
    }
  }

  // ── Pagination page numbers ──
  const pageNumbers = useMemo(() => {
    const pages: (number | string)[] = []
    const total = pagination.totalPages
    const current = pagination.page

    if (total <= 7) {
      for (let i = 1; i <= total; i++) pages.push(i)
    } else {
      pages.push(1)
      if (current > 3) pages.push('...')
      for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) pages.push(i)
      if (current < total - 2) pages.push('...')
      pages.push(total)
    }
    return pages
  }, [pagination.page, pagination.totalPages])

  // ═════════════════════════ RENDER ═════════════════════════════════
  return (
    <motion.div
      className="flex flex-col h-full gap-6"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Hero Header */}
      <motion.div
        variants={itemVariants}
        className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-700 p-6 shadow-xl shadow-blue-500/10"
      >
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wNSI+PHBhdGggZD0iTTM2IDM0djItSDJ2LTJoMzR6bTAtMzBoMnYyOGgtMlY0em0tNCA0aDJ2MjRoLTJWOHptLTQgNGgydjE2aC0yVjEyem0tNCAwaDJ2MTZoLTJWMTJ6Ii8+PC9nPjwvZz48L3N2Zz4=')] opacity-30" />
        <div className="relative flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <motion.div
              initial={{ scale: 0, rotate: -180 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', delay: 0.2, stiffness: 200 }}
              className="p-3 rounded-xl bg-white/15 backdrop-blur-sm shadow-inner"
            >
              <ShoppingCart className="w-7 h-7 text-white" strokeWidth={1.5} />
            </motion.div>
            <div>
              <motion.h1
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.15 }}
                className="text-2xl font-bold text-white"
              >
                Orders
              </motion.h1>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.25 }}
                className="text-blue-100/80 text-sm mt-0.5"
              >
                Manage and track all your sales orders
              </motion.p>
            </div>
          </div>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setIsImportModalOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/20 text-white text-sm font-semibold backdrop-blur-sm transition-all duration-200 shadow-lg shadow-black/10"
          >
            <Upload className="w-4 h-4" />
            Import Sales
          </motion.button>
        </div>
      </motion.div>

      {/* Stats Row */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Orders" value={pagination.total.toLocaleString()} icon={ShoppingCart} gradient="from-blue-500 to-blue-600" lightBg="bg-blue-50 dark:bg-blue-900/20" index={0} />
        <StatCard label="Page Revenue" value={`Rs.${formatCurrency(stats.totalRevenue)}`} icon={DollarSign} gradient="from-emerald-500 to-emerald-600" lightBg="bg-emerald-50 dark:bg-emerald-900/20" index={1} />
        <StatCard label="Completed" value={stats.completed} icon={TrendingUp} gradient="from-violet-500 to-violet-600" lightBg="bg-violet-50 dark:bg-violet-900/20" index={2} />
        <StatCard label="Customers" value={stats.uniqueCustomers} icon={Users} gradient="from-amber-500 to-amber-600" lightBg="bg-amber-50 dark:bg-amber-900/20" index={3} />
      </motion.div>

      {/* Table card */}
      <motion.div
        variants={itemVariants}
        className="bg-zinc-900/80 backdrop-blur-sm border border-zinc-800 rounded-2xl shadow-xl shadow-black/20 flex flex-col flex-1 min-h-0 overflow-hidden"
      >
        {/* Toolbar */}
        <div className="p-4 border-b border-zinc-800/80 flex flex-col lg:flex-row gap-3 justify-between items-start lg:items-center bg-gradient-to-r from-blue-500/5 via-indigo-500/5 to-violet-500/5">
          {/* Left: Search / Bulk actions */}
          <div className="flex items-center gap-2 w-full lg:w-auto">
            <AnimatePresence mode="wait">
              {selectedOrderIds.length > 0 ? (
                <motion.button
                  key="bulk-delete"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  onClick={handleBulkDelete}
                  className="flex items-center gap-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 px-4 py-2.5 rounded-xl transition-all duration-200 text-sm font-semibold whitespace-nowrap"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete ({selectedOrderIds.length})
                </motion.button>
              ) : (
                <motion.div key="search" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="relative w-full lg:w-80">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                  <input
                    type="text"
                    placeholder="Search orders..."
                    className="pl-10 pr-4 py-2.5 w-full rounded-xl border border-zinc-700/80 bg-zinc-800/50 text-zinc-200 text-sm focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500/50 outline-none transition-all duration-200 placeholder-zinc-600"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                  {searchTerm && (
                    <button onClick={() => setSearchTerm('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 transition-colors">
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Right: Filters */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Status filter */}
            <div className="relative">
              <select
                className="appearance-none pl-3 pr-8 py-2.5 rounded-xl border border-zinc-700/80 bg-zinc-800/50 text-zinc-300 text-sm outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500/50 transition-all duration-200 cursor-pointer"
                value={filters.status}
                onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value, page: 1 }))}
              >
                <option value="">All Statuses</option>
                <option value="completed">Completed</option>
                <option value="refunded">Refunded</option>
              </select>
              <ChevronDownIcon className="w-4 h-4 absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none" />
            </div>

            {/* User filter */}
            <div className="relative">
              <select
                className="appearance-none pl-3 pr-8 py-2.5 rounded-xl border border-zinc-700/80 bg-zinc-800/50 text-zinc-300 text-sm outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500/50 transition-all duration-200 cursor-pointer"
                value={filters.userId || ''}
                onChange={(e) => setFilters((p) => ({ ...p, userId: e.target.value ? Number(e.target.value) : undefined, page: 1 }))}
              >
                <option value="">All Users</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
              <ChevronDownIcon className="w-4 h-4 absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none" />
            </div>

            {/* Column Visibility */}
            <Popover className="relative">
              {({ open }) => (
                <>
                  <Popover.Button
                    className={`p-2.5 rounded-xl border transition-all duration-200 ${
                      open ? 'border-blue-500/50 bg-blue-500/10 text-blue-400' : 'border-zinc-700/80 bg-zinc-800/50 text-zinc-400 hover:text-zinc-200 hover:border-zinc-600'
                    }`}
                  >
                    <Columns3 className="w-4 h-4" />
                  </Popover.Button>
                  <Transition
                    as={Fragment}
                    enter="transition ease-out duration-200"
                    enterFrom="opacity-0 translate-y-2 scale-95"
                    enterTo="opacity-100 translate-y-0 scale-100"
                    leave="transition ease-in duration-150"
                    leaveFrom="opacity-100 translate-y-0 scale-100"
                    leaveTo="opacity-0 translate-y-2 scale-95"
                  >
                    <Popover.Panel className="absolute right-0 z-10 mt-2 w-56 origin-top-right rounded-xl bg-zinc-900 shadow-xl ring-1 ring-zinc-700/80 border border-zinc-700/50 backdrop-blur-xl">
                      <div className="p-2 space-y-0.5">
                        <h3 className="px-3 py-2 text-xs font-semibold text-zinc-400 uppercase tracking-wider">Toggle Columns</h3>
                        {AVAILABLE_COLUMNS.map((col) => (
                          <label
                            key={col.id}
                            className="flex items-center px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-800/80 rounded-lg cursor-pointer transition-colors duration-150 gap-3"
                          >
                            <div className={`w-4 h-4 rounded border transition-all duration-200 flex items-center justify-center ${
                              isColVisible(col.id) ? 'bg-blue-500 border-blue-500' : 'border-zinc-600 bg-zinc-800'
                            }`}>
                              {isColVisible(col.id) && <Check className="w-3 h-3 text-white" />}
                            </div>
                            <span>{col.label}</span>
                          </label>
                        ))}
                      </div>
                    </Popover.Panel>
                  </Transition>
                </>
              )}
            </Popover>
          </div>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-auto scrollbar-thin scrollbar-thumb-zinc-700/50 scrollbar-track-transparent">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-zinc-900/90 backdrop-blur-sm text-zinc-500 text-xs font-semibold uppercase tracking-wider border-b border-zinc-800 sticky top-0 z-10">
              <tr>
                <th className="px-4 py-3.5 w-10">
                  <input
                    type="checkbox"
                    className="rounded border-zinc-600 bg-zinc-800 text-blue-500 focus:ring-blue-500 focus:ring-offset-zinc-900 cursor-pointer transition-all"
                    checked={orders.length > 0 && selectedOrderIds.length === orders.length}
                    onChange={toggleSelectAll}
                  />
                </th>
                <th className="px-4 py-3.5">Order #</th>
                <th className="px-4 py-3.5">Customer</th>
                <th className="px-4 py-3.5">User</th>
                <th className="px-4 py-3.5">Total</th>
                <th className="px-4 py-3.5">Paid</th>
                {isColVisible('subtotal') && <th className="px-4 py-3.5">Subtotal</th>}
                {isColVisible('tax_amount') && <th className="px-4 py-3.5">Tax</th>}
                {isColVisible('discount_amount') && <th className="px-4 py-3.5">Discount</th>}
                {isColVisible('commission') && <th className="px-4 py-3.5">Commission</th>}
                {isColVisible('net_revenue') && <th className="px-4 py-3.5">Net Rev.</th>}
                {isColVisible('payment_method') && <th className="px-4 py-3.5">Payment</th>}
                {isColVisible('status') && <th className="px-4 py-3.5">Status</th>}
                <th className="px-4 py-3.5">Date</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/50">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => <SkeletonRow key={i} />)
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={20}>
                    <EmptyState />
                  </td>
                </tr>
              ) : (
                orders.map((order, idx) => (
                  <motion.tr
                    key={order.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.03, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    onClick={() => {
                      setSelectedOrder(order)
                      setIsDetailsOpen(true)
                    }}
                    className={`group cursor-pointer transition-all duration-200 ${
                      selectedOrderIds.includes(order.id)
                        ? 'bg-blue-500/5 hover:bg-blue-500/10'
                        : 'hover:bg-zinc-800/60'
                    }`}
                  >
                    <td className="px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        className="rounded border-zinc-600 bg-zinc-800 text-blue-500 focus:ring-blue-500 focus:ring-offset-zinc-900 cursor-pointer transition-all"
                        checked={selectedOrderIds.includes(order.id)}
                        onChange={() => toggleSelectRow(order.id)}
                      />
                    </td>

                    {/* Order # */}
                    <td className="px-4 py-3.5">
                      <span className="font-mono font-semibold text-blue-400 group-hover:text-blue-300 transition-colors">
                        {order.order_number}
                      </span>
                    </td>

                    {/* Customer */}
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-zinc-700 to-zinc-800 flex items-center justify-center text-[10px] font-bold text-zinc-400 flex-shrink-0 uppercase">
                          {(order.customers?.name || 'WC')[0]}
                        </div>
                        <span className="text-zinc-300 group-hover:text-white transition-colors truncate max-w-[140px]">
                          {order.customers?.name || 'Walk-in'}
                        </span>
                      </div>
                    </td>

                    {/* User */}
                    <td className="px-4 py-3.5 text-zinc-400">{order.users?.name || 'Unknown'}</td>

                    {/* Total */}
                    <td className="px-4 py-3.5">
                      <span className="font-semibold text-white tabular-nums">{formatCurrency(Number(order.total_amount))}</span>
                    </td>

                    {/* Paid */}
                    <td className="px-4 py-3.5 text-zinc-400 tabular-nums">{formatCurrency(Number(order.paid_amount))}</td>

                    {/* Dynamic cols */}
                    {isColVisible('subtotal') && <td className="px-4 py-3.5 text-zinc-400 tabular-nums">{formatCurrency(Number(order.subtotal))}</td>}
                    {isColVisible('tax_amount') && <td className="px-4 py-3.5 text-zinc-400 tabular-nums">{formatCurrency(Number(order.tax_amount))}</td>}
                    {isColVisible('discount_amount') && (
                      <td className="px-4 py-3.5 tabular-nums">
                        {Number(order.discount_amount) > 0 ? (
                          <span className="text-orange-400">-{formatCurrency(Number(order.discount_amount))}</span>
                        ) : (
                          <span className="text-zinc-600">—</span>
                        )}
                      </td>
                    )}
                    {isColVisible('commission') && <td className="px-4 py-3.5 text-zinc-400 tabular-nums">{formatCurrency(Number(order.commission))}</td>}
                    {isColVisible('net_revenue') && (
                      <td className="px-4 py-3.5">
                        <span className="font-medium text-emerald-400 tabular-nums">{formatCurrency(Number(order.net_revenue))}</span>
                      </td>
                    )}
                    {isColVisible('payment_method') && (
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-zinc-800 border border-zinc-700/50 text-xs font-medium text-zinc-300">
                          {order.payment_method?.split('-')[0]?.trim()}
                        </span>
                      </td>
                    )}
                    {isColVisible('status') && (
                      <td className="px-4 py-3.5">
                        <StatusBadge status={order.status} />
                      </td>
                    )}

                    {/* Date */}
                    <td className="px-4 py-3.5 text-zinc-500 text-xs tabular-nums">{formatDateTime(order.created_at)}</td>

                    {/* Actions */}
                    <td className="px-4 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all duration-200">
                        <button
                          className="p-2 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition-all duration-200"
                          onClick={() => handleDelete(order.id)}
                          title="Delete order"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <button
                          className="p-2 rounded-lg text-zinc-400 hover:text-blue-400 hover:bg-blue-500/10 transition-all duration-200"
                          onClick={() => {
                            setSelectedOrder(order)
                            setIsDetailsOpen(true)
                          }}
                          title="View details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="p-4 border-t border-zinc-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 bg-zinc-900/50">
          <div className="flex items-center gap-3">
            <span className="text-sm text-zinc-500">
              Showing{' '}
              <span className="font-medium text-zinc-300">
                {Math.min((pagination.page - 1) * pagination.limit + 1, pagination.total)}–{Math.min(pagination.page * pagination.limit, pagination.total)}
              </span>{' '}
              of <span className="font-medium text-zinc-300">{pagination.total}</span>
            </span>
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-zinc-500 ml-2">
              <span>Per page</span>
              <select
                value={pagination.limit}
                onChange={(e) => setFilters((p) => ({ ...p, limit: Number(e.target.value), page: 1 }))}
                className="bg-zinc-800 border border-zinc-700 rounded-lg px-2 py-1 text-zinc-300 outline-none focus:border-zinc-500 transition-colors cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => handlePageChange(pagination.page - 1)}
              disabled={pagination.page <= 1}
              className="p-2 rounded-lg border border-zinc-700/80 bg-zinc-800/50 text-zinc-400 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-zinc-700 hover:text-white transition-all duration-200"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            {pageNumbers.map((p, i) =>
              p === '...' ? (
                <span key={`dots-${i}`} className="px-2 text-zinc-600 text-sm">
                  ⋯
                </span>
              ) : (
                <button
                  key={p}
                  onClick={() => handlePageChange(p as number)}
                  className={`min-w-[36px] h-9 rounded-lg text-sm font-medium transition-all duration-200 ${
                    pagination.page === p
                      ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
                      : 'text-zinc-400 hover:bg-zinc-800 hover:text-white border border-transparent'
                  }`}
                >
                  {p}
                </button>
              )
            )}
            <button
              onClick={() => handlePageChange(pagination.page + 1)}
              disabled={pagination.page >= pagination.totalPages}
              className="p-2 rounded-lg border border-zinc-700/80 bg-zinc-800/50 text-zinc-400 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-zinc-700 hover:text-white transition-all duration-200"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </motion.div>

      {/* Modals */}
      <OrderDetails isOpen={isDetailsOpen} onClose={() => setIsDetailsOpen(false)} order={selectedOrder} onDelete={handleDelete} />
      <ImportSalesModal isOpen={isImportModalOpen} onClose={() => setIsImportModalOpen(false)} onImportSuccess={fetchOrders} userId={1} />
    </motion.div>
  )
}
