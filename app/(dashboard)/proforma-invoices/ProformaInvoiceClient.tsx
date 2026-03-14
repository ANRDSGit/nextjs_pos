'use client'

import { useMemo, useState, useCallback } from 'react'
import Link from 'next/link'
import { motion, AnimatePresence } from 'motion/react'
import {
  Search,
  Plus,
  Eye,
  Printer,
  FileText,
  CheckCircle2,
  Clock,
  XCircle,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  SlidersHorizontal,
  Filter,
  CalendarDays,
  TrendingUp,
} from 'lucide-react'
import { AnimatedInput } from '@/components/ui/animated-input'

import { ProformaInvoiceListRow } from '@/app/actions/proforma-invoices'

/* ─── Types ─── */
interface ProformaInvoiceClientProps {
  invoices: ProformaInvoiceListRow[]
  meta?: { total: number; page: number; limit: number; totalPages: number }
}

interface ProformaStats {
  total: number
  draft: number
  issued: number
  cancelled: number
  totalValue: number
}

/* ─── Helpers ─── */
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

function formatDate(dateStr: string) {
  const date = new Date(dateStr)
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
}

function isExpired(validUntil: string | null): boolean {
  if (!validUntil) return false
  return new Date(validUntil) < new Date()
}

/* ─── Stats Card ─── */
function StatsCard({
  label,
  value,
  icon: Icon,
  gradient,
  prefix,
  index,
}: {
  label: string
  value: string | number
  icon: typeof FileText
  gradient: string
  prefix?: string
  index: number
}) {
  const cardVariants = {
    hidden: { opacity: 0, scale: 0.95, y: 10 },
    visible: {
      opacity: 1,
      scale: 1,
      y: 0,
      transition: { type: 'spring' as const, stiffness: 300, damping: 24, delay: index * 0.06 },
    },
  }

  return (
    <motion.div
      variants={cardVariants}
      whileHover={{ y: -2, transition: { duration: 0.2 } }}
      className="relative overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-700/50 bg-white dark:bg-zinc-900 p-4 shadow-sm"
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
            {label}
          </p>
          <p className="text-2xl font-bold text-zinc-900 dark:text-white mt-1">
            {prefix}
            {typeof value === 'number' ? value.toLocaleString() : value}
          </p>
        </div>
        <div className={`p-2 rounded-lg bg-gradient-to-br ${gradient} shadow-lg`}>
          <Icon className="w-4 h-4 text-white" strokeWidth={2} />
        </div>
      </div>
      <div
        className={`absolute -bottom-4 -right-4 w-20 h-20 rounded-full bg-gradient-to-br ${gradient} opacity-[0.07]`}
      />
    </motion.div>
  )
}

/* ─── Invoice Row (animated) ─── */
function InvoiceRow({ inv, index }: { inv: ProformaInvoiceListRow; index: number }) {
  const config = statusConfig[inv.status] || statusConfig.DRAFT
  const StatusIcon = config.icon
  const expired = inv.status === 'ISSUED' && isExpired(inv.valid_until)

  return (
    <motion.tr
      layout
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      transition={{ delay: index * 0.03, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="group bg-white dark:bg-zinc-900/80 hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition-colors duration-200"
    >
      {/* Proforma # */}
      <td className="px-6 py-4">
        <div className="flex items-center gap-3">
          <div
            className={`p-2 rounded-lg bg-gradient-to-br ${config.gradient} shadow-sm flex-shrink-0`}
          >
            <FileText className="w-4 h-4 text-white" />
          </div>
          <div>
            <span className="font-bold text-sm text-zinc-900 dark:text-white group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">
              {inv.proforma_number}
            </span>
          </div>
        </div>
      </td>

      {/* Customer */}
      <td className="px-6 py-4">
        <div>
          <div className="text-sm font-medium text-zinc-900 dark:text-white">
            {inv.customer_name || '—'}
          </div>
          {inv.customer_phone && (
            <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{inv.customer_phone}</div>
          )}
        </div>
      </td>

      {/* Issue Date */}
      <td className="px-6 py-4">
        <div className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-300">
          <CalendarDays className="w-3.5 h-3.5 text-zinc-400" />
          {formatDate(inv.issue_date)}
        </div>
      </td>

      {/* Valid Until */}
      <td className="px-6 py-4">
        {inv.valid_until ? (
          <div className={`flex items-center gap-2 text-sm ${expired ? 'text-red-500 dark:text-red-400' : 'text-zinc-600 dark:text-zinc-300'}`}>
            <CalendarDays className={`w-3.5 h-3.5 ${expired ? 'text-red-400' : 'text-zinc-400'}`} />
            {formatDate(inv.valid_until)}
            {expired && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400">
                EXPIRED
              </span>
            )}
          </div>
        ) : (
          <span className="text-sm text-zinc-400 dark:text-zinc-500">—</span>
        )}
      </td>

      {/* Status */}
      <td className="px-6 py-4">
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg ${config.bg} ${config.color}`}
        >
          <StatusIcon className="w-3.5 h-3.5" />
          {config.label}
        </span>
      </td>

      {/* Total */}
      <td className="px-6 py-4 text-right">
        <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
          {formatCurrency(inv.total_amount)}
        </span>
      </td>

      {/* Actions */}
      <td className="px-6 py-4 text-right">
        <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          <Link
            href={`/proforma-invoices/${inv.id}`}
            className="p-2 rounded-lg text-zinc-400 hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors"
            title="View Details"
          >
            <Eye className="w-4 h-4" />
          </Link>
          <Link
            href={`/proforma-invoices/${inv.id}/print`}
            className="p-2 rounded-lg text-zinc-400 hover:text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors"
            title="Print"
          >
            <Printer className="w-4 h-4" />
          </Link>
        </div>
      </td>
    </motion.tr>
  )
}

/* ─── Main Component ─── */
export default function ProformaInvoiceClient({ invoices, meta }: ProformaInvoiceClientProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [statusFilter, setStatusFilter] = useState('')
  const [showFilters, setShowFilters] = useState(false)

  /* Compute stats */
  const stats = useMemo<ProformaStats>(() => {
    return {
      total: invoices.length,
      draft: invoices.filter((i) => i.status === 'DRAFT').length,
      issued: invoices.filter((i) => i.status === 'ISSUED').length,
      cancelled: invoices.filter((i) => i.status === 'CANCELLED').length,
      totalValue: invoices.reduce((sum, i) => sum + i.total_amount, 0),
    }
  }, [invoices])

  /* Filtered list */
  const filtered = useMemo(() => {
    let list = invoices
    const q = searchTerm.trim().toLowerCase()
    if (q) {
      list = list.filter(
        (inv) =>
          inv.proforma_number.toLowerCase().includes(q) ||
          (inv.customer_name || '').toLowerCase().includes(q) ||
          (inv.customer_phone || '').toLowerCase().includes(q),
      )
    }
    if (statusFilter) {
      list = list.filter((inv) => inv.status === statusFilter)
    }
    return list
  }, [invoices, searchTerm, statusFilter])

  const activeFilterCount = [statusFilter].filter(Boolean).length

  const clearFilters = useCallback(() => {
    setStatusFilter('')
    setSearchTerm('')
  }, [])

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
        <div className="relative flex items-center justify-between">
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
                Proforma Invoices
              </motion.h1>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.25 }}
                className="text-purple-100/80 text-sm mt-0.5"
              >
                Generate and manage proforma invoices for customers
              </motion.p>
            </div>
          </div>
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
            <Link
              href="/proforma-invoices/create"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white text-sm font-semibold rounded-xl transition-all duration-200 border border-white/20 shadow-lg shadow-black/10"
            >
              <Plus className="w-4.5 h-4.5" strokeWidth={2} />
              New Proforma
            </Link>
          </motion.div>
        </div>
      </motion.div>

      {/* ── Stats Cards ── */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatsCard
          label="Total Invoices"
          value={stats.total}
          icon={FileText}
          gradient="from-violet-500 to-purple-400"
          index={0}
        />
        <StatsCard
          label="Drafts"
          value={stats.draft}
          icon={Clock}
          gradient="from-zinc-500 to-zinc-400"
          index={1}
        />
        <StatsCard
          label="Issued"
          value={stats.issued}
          icon={CheckCircle2}
          gradient="from-blue-500 to-cyan-400"
          index={2}
        />
        <StatsCard
          label="Cancelled"
          value={stats.cancelled}
          icon={XCircle}
          gradient="from-red-500 to-rose-400"
          index={3}
        />
        <StatsCard
          label="Total Value"
          value={formatCurrency(stats.totalValue)}
          icon={TrendingUp}
          gradient="from-emerald-500 to-teal-400"
          index={4}
        />
      </motion.div>

      {/* ── Search & Toolbar ── */}
      <motion.div
        variants={itemVariants}
        className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-700/50 p-4"
      >
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
          {/* Animated Search */}
          <div
            className={`relative transition-all duration-300 ease-out ${searchFocused ? 'sm:w-96' : 'sm:w-72'} w-full`}
          >
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none z-20">
              <Search
                className={`w-4 h-4 transition-colors duration-200 ${searchFocused ? 'text-purple-500' : 'text-zinc-400'}`}
              />
            </div>
            <AnimatedInput
              type="text"
              placeholders={[
                'Search by proforma number...',
                'Find by customer name...',
                'Search by phone number...',
                'Filter invoices...',
              ]}
              className="pl-10 pr-10 py-2.5 w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-white text-sm focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500/50 outline-none transition-all duration-200"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 z-20"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Filter Toggle */}
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition-all duration-200 ${
              showFilters || activeFilterCount > 0
                ? 'bg-purple-50 dark:bg-purple-900/20 border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-400'
                : 'border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filters
            {activeFilterCount > 0 && (
              <span className="w-5 h-5 flex items-center justify-center text-[10px] font-bold bg-purple-500 text-white rounded-full">
                {activeFilterCount}
              </span>
            )}
          </motion.button>

          {/* Spacer */}
          <div className="flex-1" />

          {/* Result count badge */}
          <div className="flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">{filtered.length}</span>
            {filtered.length !== invoices.length && (
              <span>of {invoices.length}</span>
            )}
            <span>invoice{filtered.length !== 1 ? 's' : ''}</span>
          </div>
        </div>

        {/* Expandable Filter Panel */}
        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className="pt-4 mt-4 border-t border-zinc-200 dark:border-zinc-700">
                <div className="flex flex-wrap gap-3 items-end">
                  {/* Status Filter */}
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 }}
                    className="flex flex-col gap-1.5"
                  >
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                      <CheckCircle2 className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                      Status
                    </label>
                    <div className="relative group">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Filter className="w-4 h-4 text-zinc-400 group-focus-within:text-purple-500 transition-colors" />
                      </div>
                      <select
                        className={`pl-9 pr-9 py-2.5 rounded-xl border ${
                          statusFilter
                            ? 'border-purple-500/50 bg-purple-50/50 dark:bg-purple-900/10 text-purple-700 dark:text-purple-300 ring-2 ring-purple-500/20'
                            : 'border-zinc-200 dark:border-zinc-600 bg-white dark:bg-zinc-800/50 text-zinc-900 dark:text-white'
                        } text-sm font-medium outline-none focus:ring-2 focus:ring-purple-500/30 focus:border-purple-500 min-w-[180px] appearance-none cursor-pointer transition-all duration-200 hover:border-purple-400 dark:hover:border-purple-500 shadow-sm`}
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                      >
                        <option value="">All Statuses</option>
                        <option value="DRAFT">Draft</option>
                        <option value="ISSUED">Issued</option>
                        <option value="CANCELLED">Cancelled</option>
                      </select>
                      <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                        <ChevronDown
                          className={`w-4 h-4 transition-colors ${statusFilter ? 'text-purple-600 dark:text-purple-400' : 'text-zinc-400'}`}
                        />
                      </div>
                    </div>
                  </motion.div>

                  {/* Clear Filters */}
                  {activeFilterCount > 0 && (
                    <motion.button
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={clearFilters}
                      className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 border border-red-200 dark:border-red-800/50 rounded-xl transition-all duration-200 shadow-sm"
                    >
                      <X className="w-4 h-4" />
                      Clear Filters
                    </motion.button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* ── Invoice Table ── */}
      <motion.div
        variants={itemVariants}
        className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200 dark:border-zinc-700 overflow-hidden shadow-sm"
      >
        {filtered.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center justify-center py-24 text-zinc-500 dark:text-zinc-400"
          >
            <FileText className="w-16 h-16 mb-4 opacity-30" />
            <p className="text-lg font-medium text-zinc-600 dark:text-zinc-300">
              No proforma invoices found
            </p>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              {searchTerm || statusFilter
                ? 'Try adjusting your search or filters'
                : 'Create your first proforma invoice to get started'}
            </p>
            {!searchTerm && !statusFilter && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="mt-6"
              >
                <Link
                  href="/proforma-invoices/create"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold rounded-xl transition-colors shadow-lg shadow-purple-500/20"
                >
                  <Plus className="w-4 h-4" />
                  Create Proforma Invoice
                </Link>
              </motion.div>
            )}
          </motion.div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider bg-zinc-50/80 dark:bg-zinc-800/50 border-b border-zinc-200 dark:border-zinc-700">
                  <th className="px-6 py-3.5">Proforma #</th>
                  <th className="px-6 py-3.5">Customer</th>
                  <th className="px-6 py-3.5">Issue Date</th>
                  <th className="px-6 py-3.5">Valid Until</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Total</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                <AnimatePresence mode="popLayout">
                  {filtered.map((inv, index) => (
                    <InvoiceRow key={inv.id} inv={inv} index={index} />
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        )}
      </motion.div>

      {/* ── Pagination (if meta is provided) ── */}
      {meta && meta.totalPages > 1 && (
        <motion.div
          variants={itemVariants}
          className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-700/50 px-5 py-3.5 flex items-center justify-between"
        >
          <span className="text-sm text-zinc-600 dark:text-zinc-300">
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">{meta.total}</span> invoices
            {' · '}
            Page{' '}
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">{meta.page}</span> of{' '}
            {meta.totalPages}
          </span>
          <div className="flex gap-2 items-center">
            <button
              disabled={meta.page <= 1}
              className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 py-1.5 text-sm font-semibold bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-400 rounded-lg min-w-[2.5rem] text-center">
              {meta.page}
            </span>
            <button
              disabled={meta.page >= meta.totalPages}
              className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}
    </motion.div>
  )
}
