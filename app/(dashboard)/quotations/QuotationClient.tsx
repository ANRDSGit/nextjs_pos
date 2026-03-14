'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { motion, AnimatePresence } from 'motion/react'
import {
  FileText,
  Plus,
  Search,
  Eye,
  Printer,
  DollarSign,
  Clock,
  CheckCircle2,
  XCircle,
  Send,
  ArrowRightLeft,
  X,
  CalendarDays,
  User,
  Hash,
  ChevronLeft,
  ChevronRight,
  PackageOpen,
} from 'lucide-react'

import { QuotationListRow } from '@/app/actions/quotations'
import QuotationFormPanel from './components/QuotationFormPanel'

/* Helpers */
const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)

const STATUS_ALL = 'ALL' as const

type CustomerOption = { id: number; name: string; phone: string | null }

/* Status config */
const statusConfig: Record<
  string,
  { bg: string; text: string; dot: string; icon: typeof CheckCircle2; label: string }
> = {
  DRAFT: {
    bg: 'bg-zinc-500/10 border-zinc-500/20 dark:bg-zinc-400/10 dark:border-zinc-400/20',
    text: 'text-zinc-600 dark:text-zinc-300',
    dot: 'bg-zinc-400 dark:bg-zinc-500',
    icon: FileText,
    label: 'Draft',
  },
  SENT: {
    bg: 'bg-blue-500/10 border-blue-500/20',
    text: 'text-blue-600 dark:text-blue-400',
    dot: 'bg-blue-500 dark:bg-blue-400',
    icon: Send,
    label: 'Sent',
  },
  ACCEPTED: {
    bg: 'bg-emerald-500/10 border-emerald-500/20',
    text: 'text-emerald-600 dark:text-emerald-400',
    dot: 'bg-emerald-500 dark:bg-emerald-400',
    icon: CheckCircle2,
    label: 'Accepted',
  },
  REJECTED: {
    bg: 'bg-red-500/10 border-red-500/20',
    text: 'text-red-600 dark:text-red-400',
    dot: 'bg-red-500 dark:bg-red-400',
    icon: XCircle,
    label: 'Rejected',
  },
  EXPIRED: {
    bg: 'bg-amber-500/10 border-amber-500/20',
    text: 'text-amber-600 dark:text-amber-400',
    dot: 'bg-amber-500 dark:bg-amber-400',
    icon: Clock,
    label: 'Expired',
  },
  CANCELLED: {
    bg: 'bg-rose-500/10 border-rose-500/20',
    text: 'text-rose-600 dark:text-rose-400',
    dot: 'bg-rose-500 dark:bg-rose-400',
    icon: XCircle,
    label: 'Cancelled',
  },
  CONVERTED: {
    bg: 'bg-violet-500/10 border-violet-500/20',
    text: 'text-violet-600 dark:text-violet-400',
    dot: 'bg-violet-500 dark:bg-violet-400',
    icon: ArrowRightLeft,
    label: 'Converted',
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
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring' as const, stiffness: 300, damping: 24 },
  },
}

/* StatusBadge */
function StatusBadge({ status }: { status: string }) {
  const c = statusConfig[status] || statusConfig.DRAFT
  const Icon = c.icon
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${c.bg} ${c.text}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${c.dot}`} />
      <Icon className="w-3 h-3" />
      {c.label}
    </span>
  )
}

/* StatCard */
function StatCard({
  label,
  value,
  icon: Icon,
  gradient,
  delay = 0,
}: {
  label: string
  value: string | number
  icon: typeof DollarSign
  gradient: string
  delay?: number
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.5, delay, ease: [0.23, 1, 0.32, 1] }}
      className="group relative overflow-hidden rounded-2xl bg-white dark:bg-zinc-900/80 border border-zinc-200 dark:border-zinc-800
                 p-5 backdrop-blur-sm hover:shadow-lg hover:shadow-zinc-200/50 dark:hover:shadow-zinc-900/50
                 hover:-translate-y-0.5 transition-all duration-300"
    >
      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
        <div className={`absolute -top-12 -right-12 w-32 h-32 rounded-full blur-3xl ${gradient} opacity-20`} />
      </div>
      <div className="relative flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">{label}</p>
          <p className="text-2xl font-bold text-zinc-900 dark:text-white tabular-nums">{value}</p>
        </div>
        <div className={`p-2.5 rounded-xl ${gradient}`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
      </div>
    </motion.div>
  )
}

/* EmptyState */
function EmptyState({ onCreateNew }: { onCreateNew: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex flex-col items-center justify-center py-20"
    >
      <motion.div
        animate={{ y: [0, -8, 0] }}
        transition={{ repeat: Infinity, duration: 3, ease: 'easeInOut' }}
        className="w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-500/10 to-violet-500/10 dark:from-blue-500/20 dark:to-violet-500/20
                   flex items-center justify-center mb-6 border border-blue-500/10 dark:border-blue-500/20"
      >
        <PackageOpen className="w-10 h-10 text-blue-500/60 dark:text-blue-400/60" />
      </motion.div>
      <h3 className="text-lg font-semibold text-zinc-900 dark:text-white mb-1">No quotations found</h3>
      <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-6 text-center max-w-sm">
        Create your first quotation or adjust your search filters.
      </p>
      <button
        onClick={onCreateNew}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600
                   hover:from-blue-500 hover:to-violet-500 text-white text-sm font-medium shadow-lg shadow-blue-600/25
                   transition-all duration-200 hover:shadow-xl hover:shadow-blue-600/30 hover:-translate-y-0.5"
      >
        <Plus className="w-4 h-4" />
        Create Quotation
      </button>
    </motion.div>
  )
}

/* ITEMS_PER_PAGE */
const ITEMS_PER_PAGE = 15

/* QuotationClient */
export default function QuotationClient({
  quotations,
  customers = [],
}: {
  quotations: QuotationListRow[]
  customers?: CustomerOption[]
}) {
  const [searchTerm, setSearchTerm] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>(STATUS_ALL)
  const [page, setPage] = useState(1)
  const [showFormPanel, setShowFormPanel] = useState(false)

  // Debounced search
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchTerm)
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [searchTerm])

  /* Stats */
  const stats = useMemo(() => {
    const total = quotations.length
    const totalValue = quotations.reduce((acc, q) => acc + Number(q.total_amount || 0), 0)
    const accepted = quotations.filter((q) => q.status === 'ACCEPTED').length
    const pending = quotations.filter((q) => q.status === 'SENT' || q.status === 'DRAFT').length
    return { total, totalValue, accepted, pending }
  }, [quotations])

  /* Filtering */
  const filtered = useMemo(() => {
    let result = quotations
    if (statusFilter !== STATUS_ALL) {
      result = result.filter((q) => q.status === statusFilter)
    }
    const q = debouncedSearch.trim().toLowerCase()
    if (q) {
      result = result.filter(
        (quo) =>
          quo.quotation_number.toLowerCase().includes(q) ||
          (quo.customer_name || '').toLowerCase().includes(q) ||
          (quo.customer_phone || '').toLowerCase().includes(q)
      )
    }
    return result
  }, [quotations, debouncedSearch, statusFilter])

  /* Pagination */
  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE))
  const paged = useMemo(() => {
    const start = (page - 1) * ITEMS_PER_PAGE
    return filtered.slice(start, start + ITEMS_PER_PAGE)
  }, [filtered, page])

  const handleOpenNew = useCallback(() => setShowFormPanel(true), [])
  const handleClosePanel = useCallback(() => setShowFormPanel(false), [])

  const statusFilters = [
    STATUS_ALL,
    'DRAFT',
    'SENT',
    'ACCEPTED',
    'REJECTED',
    'EXPIRED',
    'CANCELLED',
    'CONVERTED',
  ] as const

  return (
    <>
      <motion.div
        className="space-y-6"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {/* Hero Header */}
        <motion.div
          variants={itemVariants}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 via-violet-600 to-fuchsia-700 p-6 shadow-xl shadow-blue-500/10"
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
                <FileText className="w-7 h-7 text-white" strokeWidth={1.5} />
              </motion.div>
              <div>
                <motion.h1
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.15 }}
                  className="text-2xl font-bold text-white"
                >
                  Quotations
                </motion.h1>
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.25 }}
                  className="text-blue-100/80 text-sm mt-0.5"
                >
                  Create and manage customer quotations
                </motion.p>
              </div>
            </div>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleOpenNew}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/20 text-white text-sm font-semibold backdrop-blur-sm transition-all duration-200 shadow-lg shadow-black/10"
            >
              <Plus className="w-4 h-4" />
              New Quotation
            </motion.button>
          </div>
        </motion.div>

        {/* Stat Cards */}
        <motion.div variants={itemVariants} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Total Quotations"
            value={stats.total}
            icon={FileText}
            gradient="bg-gradient-to-br from-blue-500 to-blue-600"
            delay={0.05}
          />
          <StatCard
            label="Total Value"
            value={formatCurrency(stats.totalValue)}
            icon={DollarSign}
            gradient="bg-gradient-to-br from-emerald-500 to-emerald-600"
            delay={0.1}
          />
          <StatCard
            label="Accepted"
            value={stats.accepted}
            icon={CheckCircle2}
            gradient="bg-gradient-to-br from-green-500 to-green-600"
            delay={0.15}
          />
          <StatCard
            label="Pending"
            value={stats.pending}
            icon={Clock}
            gradient="bg-gradient-to-br from-amber-500 to-amber-600"
            delay={0.2}
          />
        </motion.div>

        {/* Table Card */}
        <motion.div
          variants={itemVariants}
          className="rounded-2xl bg-white dark:bg-zinc-900/80 border border-zinc-200 dark:border-zinc-800
                     backdrop-blur-sm shadow-sm overflow-hidden"
        >
          {/* Toolbar */}
          <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 bg-gradient-to-r from-blue-500/5 via-violet-500/5 to-fuchsia-500/5">
            <div className="flex flex-col sm:flex-row gap-3">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                <input
                  type="text"
                  placeholder="Search by quotation number, customer name or phone..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700
                           bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-white placeholder-zinc-400
                           focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 dark:focus:border-blue-500
                           transition-all duration-200 text-sm"
                />
                <AnimatePresence>
                  {searchTerm && (
                    <motion.button
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      onClick={() => setSearchTerm('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                    >
                      <X className="w-4 h-4" />
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>

              {/* Status filter chips */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {statusFilters.map((s) => {
                  const isActive = statusFilter === s
                  const conf = s === STATUS_ALL ? null : statusConfig[s]
                  return (
                    <button
                      key={s}
                      onClick={() => {
                        setStatusFilter(s)
                        setPage(1)
                      }}
                      className={`whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-medium border transition-all duration-200
                        ${
                          isActive
                            ? 'bg-blue-600 text-white border-blue-600 shadow-sm shadow-blue-600/25'
                            : 'bg-zinc-50 dark:bg-zinc-800/50 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-700/50'
                        }`}
                    >
                      {s === STATUS_ALL ? 'All' : conf?.label || s}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-800/40">
                  <th className="px-5 py-3 text-left text-xs font-semibold tracking-wider text-zinc-500 dark:text-zinc-400 uppercase">
                    <div className="flex items-center gap-1.5">
                      <Hash className="w-3.5 h-3.5" /> Quotation
                    </div>
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-semibold tracking-wider text-zinc-500 dark:text-zinc-400 uppercase">
                    <div className="flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5" /> Customer
                    </div>
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-semibold tracking-wider text-zinc-500 dark:text-zinc-400 uppercase">
                    <div className="flex items-center gap-1.5">
                      <CalendarDays className="w-3.5 h-3.5" /> Date
                    </div>
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-semibold tracking-wider text-zinc-500 dark:text-zinc-400 uppercase">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" /> Expires
                    </div>
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-semibold tracking-wider text-zinc-500 dark:text-zinc-400 uppercase">
                    Status
                  </th>
                  <th className="px-5 py-3 text-right text-xs font-semibold tracking-wider text-zinc-500 dark:text-zinc-400 uppercase">
                    <div className="flex items-center justify-end gap-1.5">
                      <DollarSign className="w-3.5 h-3.5" /> Total
                    </div>
                  </th>
                  <th className="px-5 py-3 text-right text-xs font-semibold tracking-wider text-zinc-500 dark:text-zinc-400 uppercase">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/60">
                <AnimatePresence mode="popLayout">
                  {paged.length === 0 ? (
                    <tr>
                      <td colSpan={7}>
                        <EmptyState onCreateNew={handleOpenNew} />
                      </td>
                    </tr>
                  ) : (
                    paged.map((q, i) => (
                      <motion.tr
                        key={q.id}
                        layout
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{
                          duration: 0.3,
                          delay: i * 0.03,
                          ease: [0.23, 1, 0.32, 1],
                        }}
                        className="group hover:bg-blue-50/50 dark:hover:bg-blue-500/5 transition-colors duration-200"
                      >
                        <td className="px-5 py-4">
                          <span className="font-semibold text-zinc-900 dark:text-white">
                            {q.quotation_number}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <div>
                            <span className="text-zinc-900 dark:text-white font-medium">
                              {q.customer_name || '\u2014'}
                            </span>
                            {q.customer_phone && (
                              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                                {q.customer_phone}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-4 text-zinc-500 dark:text-zinc-400 tabular-nums">
                          {formatDate(q.quotation_date)}
                        </td>
                        <td className="px-5 py-4 text-zinc-500 dark:text-zinc-400 tabular-nums">
                          {q.valid_until ? formatDate(q.valid_until) : '\u2014'}
                        </td>
                        <td className="px-5 py-4">
                          <StatusBadge status={q.status} />
                        </td>
                        <td className="px-5 py-4 text-right font-semibold text-zinc-900 dark:text-white tabular-nums">
                          {formatCurrency(q.total_amount)}
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                            <Link
                              href={`/quotations/${q.id}`}
                              className="p-2 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-500/10 text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 transition-all duration-200"
                              title="View Details"
                            >
                              <Eye className="w-4 h-4" />
                            </Link>
                            <Link
                              href={`/quotations/${q.id}/print`}
                              className="p-2 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-500/10 text-zinc-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-all duration-200"
                              title="Print"
                            >
                              <Printer className="w-4 h-4" />
                            </Link>
                          </div>
                        </td>
                      </motion.tr>
                    ))
                  )}
                </AnimatePresence>
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {filtered.length > ITEMS_PER_PAGE && (
            <div className="p-4 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Showing{' '}
                <span className="font-medium text-zinc-900 dark:text-white">
                  {(page - 1) * ITEMS_PER_PAGE + 1}
                </span>
                {' \u2013 '}
                <span className="font-medium text-zinc-900 dark:text-white">
                  {Math.min(page * ITEMS_PER_PAGE, filtered.length)}
                </span>
                {' of '}
                <span className="font-medium text-zinc-900 dark:text-white">{filtered.length}</span>
              </p>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400
                           hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    className={`min-w-[36px] h-9 rounded-lg text-xs font-medium transition-all duration-200
                      ${
                        page === p
                          ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/25'
                          : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                      }`}
                  >
                    {p}
                  </button>
                ))}
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400
                           hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </motion.div>

      {/* Slide-in Form Panel */}
      <QuotationFormPanel open={showFormPanel} onClose={handleClosePanel} customers={customers} />
    </>
  )
}
