'use client'

import { useEffect, useState, Fragment } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  Search,
  Plus,
  FileText,
  Columns3,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Package,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  Inbox,
  SlidersHorizontal,
  X,
  TrendingUp,
  DollarSign,
  Layers,
} from 'lucide-react'
import { Popover, Transition } from '@headlessui/react'
import { getGRNs, type GetGRNsParams, type GRNStats } from '@/app/actions/grn'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

const AVAILABLE_COLUMNS = [
  { id: 'received_date', label: 'Received Date', default: true },
  { id: 'status', label: 'Status', default: true },
  { id: 'created_at', label: 'Created', default: true },
]

type SupplierRow = { id: number; name: string }

export default function GRNsTable({ stats, suppliers }: { stats: GRNStats; suppliers: SupplierRow[] }) {
  const router = useRouter()

  const [rows, setRows] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  })

  const [filters, setFilters] = useState<GetGRNsParams>({
    page: 1,
    search: '',
  })

  const [searchTerm, setSearchTerm] = useState('')
  const [showFilters, setShowFilters] = useState(false)
  const [statusFilter, setStatusFilter] = useState('')
  const [supplierFilter, setSupplierFilter] = useState<number | undefined>(undefined)

  const [visibleColumns, setVisibleColumns] = useState<string[]>(
    AVAILABLE_COLUMNS.filter((c) => c.default).map((c) => c.id)
  )

  const activeFilterCount = (statusFilter ? 1 : 0) + (supplierFilter ? 1 : 0)

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      setFilters((prev) => ({ ...prev, search: searchTerm, status: statusFilter || undefined, supplierId: supplierFilter, page: 1 }))
    }, 400)
    return () => clearTimeout(delayDebounceFn)
  }, [searchTerm, statusFilter, supplierFilter])

  const [fetchError, setFetchError] = useState<string | null>(null)

  const fetchGRNs = async () => {
    setLoading(true)
    setFetchError(null)
    try {
      const result = await getGRNs(filters)
      if (result.success) {
        setRows((result as any).grns ?? [])
        if ((result as any).pagination) setPagination((result as any).pagination)
      } else {
        const msg = (result as any).error || 'Failed to load GRNs'
        setFetchError(msg)
        toast.error(msg)
        setRows([])
      }
    } catch (e: any) {
      const msg = e?.message || 'Failed to fetch GRNs'
      console.error('Failed to fetch GRNs', e)
      setFetchError(msg)
      toast.error(msg)
      setRows([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchGRNs()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.page, filters.limit, filters.search, filters.status, filters.supplierId])

  const handlePageChange = (newPage: number) => {
    if (newPage > 0 && newPage <= pagination.totalPages) {
      setFilters((prev) => ({ ...prev, page: newPage }))
    }
  }

  const toggleColumn = (columnId: string) => {
    setVisibleColumns((prev) => (prev.includes(columnId) ? prev.filter((c) => c !== columnId) : [...prev, columnId]))
  }

  const isColVisible = (id: string) => visibleColumns.includes(id)

  const formatDateTime = (value: any) => {
    if (!value) return '-'
    const d = new Date(value)
    if (Number.isNaN(d.getTime())) return String(value)
    return d.toLocaleString()
  }

  const renderStatus = (status: any) => {
    const s = String(status || '').toUpperCase()
    const isComplete = s === 'COMPLETE'
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-full transition-colors ${
          isComplete
            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
            : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
        }`}
      >
        {isComplete ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
        {isComplete ? 'Complete' : 'Partial'}
      </span>
    )
  }

  const clearFilters = () => { setStatusFilter(''); setSupplierFilter(undefined) }

  // Animation variants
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

  return (
    <motion.div
      className="space-y-6"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Hero Header */}
      <motion.div variants={itemVariants} className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-orange-600 via-amber-600 to-yellow-700 p-6 shadow-xl shadow-orange-500/10">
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
                Goods Received Notes
              </motion.h1>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.25 }}
                className="text-orange-100/80 text-sm mt-0.5"
              >
                Track and manage incoming inventory shipments
              </motion.p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/grn/drafts"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/15 backdrop-blur-sm text-white text-sm font-medium rounded-xl transition-all duration-200 border border-white/20">
              <FileText className="w-4 h-4" /> Drafts
            </Link>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => router.push('/grn/create')}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white text-sm font-semibold rounded-xl transition-all duration-200 border border-white/20 shadow-lg shadow-black/10"
            >
              <Plus className="w-4.5 h-4.5" strokeWidth={2} />
              New GRN
            </motion.button>
          </div>
        </div>
      </motion.div>

      {/* Stats Cards */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total GRNs', value: stats.total, icon: ClipboardList, gradient: 'from-emerald-400 to-emerald-600', iconWrap: 'bg-emerald-100 dark:bg-emerald-900/30', iconClr: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'This Month', value: stats.thisMonth, icon: Calendar, gradient: 'from-blue-400 to-blue-600', iconWrap: 'bg-blue-100 dark:bg-blue-900/30', iconClr: 'text-blue-600 dark:text-blue-400' },
          { label: 'Complete', value: stats.complete, icon: CheckCircle2, gradient: 'from-violet-400 to-violet-600', iconWrap: 'bg-violet-100 dark:bg-violet-900/30', iconClr: 'text-violet-600 dark:text-violet-400' },
          { label: 'Drafts', value: stats.drafts, icon: Clock, gradient: 'from-amber-400 to-amber-600', iconWrap: 'bg-amber-100 dark:bg-amber-900/30', iconClr: 'text-amber-600 dark:text-amber-400' },
        ].map((stat) => (
          <motion.div key={stat.label} variants={cardVariants} whileHover={{ y: -2, transition: { duration: 0.2 } }}
            className="relative bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-700/50 p-4 overflow-hidden shadow-sm">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">{stat.label}</p>
                <p className="text-2xl font-bold text-zinc-900 dark:text-white mt-1">{stat.value}</p>
              </div>
              <div className={`p-2 rounded-lg bg-gradient-to-br ${stat.gradient} shadow-lg`}>
                <stat.icon className="w-4 h-4 text-white" strokeWidth={2} />
              </div>
            </div>
            <div className={`absolute -bottom-4 -right-4 w-20 h-20 rounded-full bg-gradient-to-br ${stat.gradient} opacity-[0.07]`} />
          </motion.div>
        ))}
      </motion.div>

      {/* Main Table Card */}
      <motion.div variants={itemVariants} className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/50 rounded-2xl shadow-sm flex flex-col backdrop-blur-xl">

        {/* Toolbar */}
        <div className="p-4 sm:p-5 border-b border-zinc-200 dark:border-zinc-700">
          <div className="flex flex-col sm:flex-row gap-3 justify-between items-start sm:items-center">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              {/* Search */}
              <div className="relative flex-1 sm:flex-initial">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                <input type="text" placeholder="Search GRNs..."
                  className="pl-9 pr-4 py-2 w-full sm:w-64 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-zinc-100 text-sm outline-none transition-all duration-200 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 placeholder-zinc-400 dark:placeholder-zinc-500"
                  value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
              </div>

              {/* Filter Toggle */}
              <motion.button whileTap={{ scale: 0.95 }}
                onClick={() => setShowFilters(!showFilters)}
                className={`relative p-2.5 border rounded-xl transition-all duration-200 ${
                  showFilters || activeFilterCount > 0
                    ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400'
                    : 'border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-500 hover:text-zinc-700 dark:text-zinc-400'
                }`}>
                <SlidersHorizontal className="w-4 h-4" />
                {activeFilterCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 w-4 h-4 flex items-center justify-center text-[9px] font-bold text-white bg-emerald-500 rounded-full">{activeFilterCount}</span>
                )}
              </motion.button>

              {/* Column Toggle */}
              <Popover className="relative">
                <Popover.Button className="p-2.5 text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200 border border-zinc-200 dark:border-zinc-700 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 hover:bg-zinc-100 dark:hover:bg-zinc-700/50 transition-all duration-200">
                  <Columns3 className="w-4 h-4" />
                </Popover.Button>
                <Transition as={Fragment} enter="transition ease-out duration-200" enterFrom="opacity-0 translate-y-1 scale-95" enterTo="opacity-100 translate-y-0 scale-100" leave="transition ease-in duration-150" leaveFrom="opacity-100 translate-y-0 scale-100" leaveTo="opacity-0 translate-y-1 scale-95">
                  <Popover.Panel className="absolute right-0 z-10 mt-2 w-56 origin-top-right rounded-xl bg-white dark:bg-zinc-900 shadow-xl ring-1 ring-zinc-200 dark:ring-zinc-700 border border-zinc-100 dark:border-zinc-700 overflow-hidden">
                    <div className="p-2 space-y-0.5">
                      <h3 className="px-3 py-2 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Toggle Columns</h3>
                      {AVAILABLE_COLUMNS.map((col) => (
                        <label key={col.id} className="flex items-center px-3 py-2 text-sm text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-lg cursor-pointer transition-colors">
                          <input type="checkbox" className="h-4 w-4 rounded-md border-zinc-300 dark:border-zinc-600 text-emerald-600 focus:ring-emerald-500 focus:ring-offset-0 transition-colors"
                            checked={isColVisible(col.id)} onChange={() => toggleColumn(col.id)} />
                          <span className="ml-3">{col.label}</span>
                        </label>
                      ))}
                    </div>
                  </Popover.Panel>
                </Transition>
              </Popover>
            </div>
          </div>

          {/* Expandable Filter Panel */}
          <AnimatePresence>
            {showFilters && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
                <div className="pt-4 mt-4 border-t border-zinc-200 dark:border-zinc-700 flex flex-wrap gap-3 items-end">
                  <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="flex flex-col gap-1.5">
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> Status
                    </label>
                    <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
                      className={`pl-3 pr-8 py-2.5 rounded-xl border text-sm font-medium outline-none min-w-[150px] appearance-none cursor-pointer transition-all duration-200 ${
                        statusFilter ? 'border-emerald-500/50 bg-emerald-50/50 dark:bg-emerald-900/10 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500/20'
                          : 'border-zinc-200 dark:border-zinc-600 bg-white dark:bg-zinc-800/50 text-zinc-900 dark:text-white'
                      }`}>
                      <option value="">All Status</option>
                      <option value="COMPLETE">Complete</option>
                      <option value="PARTIAL">Partial</option>
                    </select>
                  </motion.div>

                  <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="flex flex-col gap-1.5">
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                      <Package className="w-3 h-3 text-blue-600 dark:text-blue-400" /> Supplier
                    </label>
                    <select value={supplierFilter ?? ''} onChange={(e) => setSupplierFilter(Number(e.target.value) || undefined)}
                      className={`pl-3 pr-8 py-2.5 rounded-xl border text-sm font-medium outline-none min-w-[180px] appearance-none cursor-pointer transition-all duration-200 ${
                        supplierFilter ? 'border-blue-500/50 bg-blue-50/50 dark:bg-blue-900/10 text-blue-700 dark:text-blue-300 ring-2 ring-blue-500/20'
                          : 'border-zinc-200 dark:border-zinc-600 bg-white dark:bg-zinc-800/50 text-zinc-900 dark:text-white'
                      }`}>
                      <option value="">All Suppliers</option>
                      {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </motion.div>

                  {activeFilterCount > 0 && (
                    <motion.button initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                      onClick={clearFilters}
                      className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 border border-red-200 dark:border-red-800/50 rounded-xl transition-all duration-200">
                      <X className="w-4 h-4" /> Clear
                    </motion.button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-zinc-50/80 dark:bg-zinc-800/60 text-zinc-600 dark:text-zinc-300 text-xs font-semibold uppercase tracking-wider border-b border-zinc-200 dark:border-zinc-700 sticky top-0 backdrop-blur-sm">
            <tr>
              <th className="px-5 py-3.5">GRN #</th>
              <th className="px-5 py-3.5">Supplier</th>
              {isColVisible('received_date') && <th className="px-5 py-3.5">Received</th>}
              {isColVisible('status') && <th className="px-5 py-3.5">Status</th>}
              {isColVisible('created_at') && <th className="px-5 py-3.5">Created</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-6 py-16 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <Loader2 className="w-6 h-6 text-emerald-500 animate-spin" />
                    <span className="text-sm text-zinc-500">Loading GRNs...</span>
                  </div>
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-16 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <div className="p-3 rounded-full bg-zinc-100 dark:bg-zinc-800">
                      <Inbox className="w-6 h-6 text-zinc-400" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">No GRNs found</p>
                      <p className="text-xs text-zinc-500 mt-0.5">Create a new GRN to get started</p>
                    </div>
                  </div>
                </td>
              </tr>
            ) : (
              <AnimatePresence>
                {rows.map((r, index) => (
                  <motion.tr
                    key={r.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: index * 0.03 }}
                    className="group hover:bg-emerald-50/60 dark:hover:bg-emerald-900/15 transition-colors duration-200"
                  >
                    <td className="px-5 py-4">
                      <Link
                        href={`/grn/${r.id}`}
                        className="inline-flex items-center gap-2 font-semibold text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 transition-colors"
                      >
                        <Package className="w-4 h-4 opacity-60" />
                        {r.grn_number}
                      </Link>
                    </td>
                    <td className="px-5 py-4 text-zinc-700 dark:text-zinc-200 font-medium">{r.supplier_name ?? '-'}</td>
                    {isColVisible('received_date') && (
                      <td className="px-5 py-4 text-zinc-600 dark:text-zinc-300">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 opacity-60" />
                          {formatDateTime(r.received_date)}
                        </span>
                      </td>
                    )}
                    {isColVisible('status') && <td className="px-5 py-4">{renderStatus(r.status)}</td>}
                    {isColVisible('created_at') && (
                      <td className="px-5 py-4 text-zinc-600 dark:text-zinc-300 text-xs">{formatDateTime(r.created_at)}</td>
                    )}
                  </motion.tr>
                ))}
              </AnimatePresence>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="p-4 border-t border-zinc-200 dark:border-zinc-700 flex flex-col sm:flex-row items-center justify-between gap-3">
        <span className="text-xs text-zinc-500">
          Showing{' '}
          <span className="font-semibold text-zinc-700 dark:text-zinc-300">
            {Math.min((pagination.page - 1) * pagination.limit + 1, pagination.total)}
          </span>{' '}
          to{' '}
          <span className="font-semibold text-zinc-700 dark:text-zinc-300">
            {Math.min(pagination.page * pagination.limit, pagination.total)}
          </span>{' '}
          of{' '}
          <span className="font-semibold text-zinc-700 dark:text-zinc-300">{pagination.total}</span> results
        </span>

        <div className="flex gap-2 items-center">
          <div className="text-xs text-zinc-500 flex items-center gap-2">
            Per page
            <select
              value={pagination.limit}
              onChange={(e) => setFilters((prev) => ({ ...prev, limit: Number(e.target.value), page: 1 }))}
              className="bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-600 rounded-lg px-2 py-1.5 text-xs text-zinc-700 dark:text-zinc-200 outline-none focus:ring-2 focus:ring-emerald-500/20"
            >
              {[10, 20, 50].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1 ml-2">
            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={() => handlePageChange(pagination.page - 1)}
              disabled={pagination.page <= 1}
              className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-600 bg-zinc-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-200 disabled:opacity-40 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-all duration-200"
            >
              <ChevronLeft className="w-4 h-4" />
            </motion.button>
            <span className="px-3 text-xs font-medium text-zinc-600 dark:text-zinc-200">
              {pagination.page} / {pagination.totalPages}
            </span>
            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={() => handlePageChange(pagination.page + 1)}
              disabled={pagination.page >= pagination.totalPages}
              className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-600 bg-zinc-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-200 disabled:opacity-40 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-all duration-200"
            >
              <ChevronRight className="w-4 h-4" />
            </motion.button>
          </div>
        </div>
      </div>
    </motion.div>
  </motion.div>
  )
}
