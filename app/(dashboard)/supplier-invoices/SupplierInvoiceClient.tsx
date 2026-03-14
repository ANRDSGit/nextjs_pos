'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { motion, AnimatePresence } from 'motion/react'
import {
  Plus,
  Eye,
  Search,
  FileText,
  CheckCircle2,
  XCircle,
  Filter,
  ChevronDown,
  ArrowUpDown,
  DollarSign,
  Clock,
  BarChart3,
  Receipt,
  FileCheck,
  TrendingUp,
} from 'lucide-react'
import type { SupplierInvoiceListRow } from '@/app/actions/supplier-invoices'
import SupplierInvoiceFormModal from './components/SupplierInvoiceForm'

interface SupplierInvoiceClientProps {
  invoices: SupplierInvoiceListRow[]
  suppliers: Array<{ id: number; name: string }>
}

const statusConfig: Record<string, { color: string; bg: string; icon: React.ElementType; label: string }> = {
  DRAFT: {
    color: 'text-zinc-600 dark:text-zinc-400',
    bg: 'bg-zinc-100 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700',
    icon: FileText,
    label: 'Draft',
  },
  POSTED: {
    color: 'text-emerald-600 dark:text-emerald-400',
    bg: 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800/40',
    icon: CheckCircle2,
    label: 'Posted',
  },
  VOID: {
    color: 'text-red-600 dark:text-red-400',
    bg: 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800/40',
    icon: XCircle,
    label: 'Void',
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

export default function SupplierInvoiceClient({ invoices, suppliers }: SupplierInvoiceClientProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [showFilters, setShowFilters] = useState(false)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [sortField, setSortField] = useState<'invoice_date' | 'total_gross' | 'invoice_number'>('invoice_date')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')

  useEffect(() => {
    // If we were routed here from a Purchase Order, auto-open the create modal.
    // NOTE: In Next.js dev (React StrictMode), effects can run twice (mount -> unmount -> mount).
    const storageKey = 'supplier_invoice_from_po'
    const raw = sessionStorage.getItem(storageKey)
    if (!raw) return

    setIsFormOpen(true)
  }, [])

  const filteredInvoices = useMemo(() => {
    let result = invoices.filter(
      (inv) =>
        inv.invoice_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
        inv.supplier_name.toLowerCase().includes(searchTerm.toLowerCase())
    )
    if (statusFilter !== 'ALL') {
      result = result.filter((inv) => inv.status === statusFilter)
    }
    result.sort((a, b) => {
      let cmp = 0
      if (sortField === 'invoice_date') cmp = new Date(a.invoice_date).getTime() - new Date(b.invoice_date).getTime()
      else if (sortField === 'total_gross') cmp = a.total_gross - b.total_gross
      else cmp = a.invoice_number.localeCompare(b.invoice_number)
      return sortDir === 'desc' ? -cmp : cmp
    })
    return result
  }, [invoices, searchTerm, statusFilter, sortField, sortDir])

  const stats = useMemo(() => {
    const total = invoices.length
    const totalValue = invoices.reduce((s, inv) => s + inv.total_gross, 0)
    const draft = invoices.filter((inv) => inv.status === 'DRAFT').length
    const posted = invoices.filter((inv) => inv.status === 'POSTED').length
    return { total, totalValue, draft, posted }
  }, [invoices])

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    invoices.forEach((inv) => {
      counts[inv.status] = (counts[inv.status] || 0) + 1
    })
    return counts
  }, [invoices])

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr)
    return Number.isNaN(d.getTime()) ? dateStr : d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
  }

  const money = (amount: number) => {
    const n = Number(amount)
    if (!Number.isFinite(n)) return '—'
    return new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)
  }

  const toggleSort = (field: typeof sortField) => {
    if (sortField === field) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSortField(field)
      setSortDir('desc')
    }
  }

  return (
    <>
      <motion.div className="space-y-6" variants={containerVariants} initial="hidden" animate="visible">
        {/* Hero Header */}
        <motion.div
          variants={itemVariants}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-violet-600 via-purple-600 to-indigo-700 p-6 shadow-xl shadow-violet-500/10"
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
                <Receipt className="w-7 h-7 text-white" strokeWidth={1.5} />
              </motion.div>
              <div>
                <motion.h1
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.15 }}
                  className="text-2xl font-bold text-white tracking-tight"
                >
                  Supplier Invoices
                </motion.h1>
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.25 }}
                  className="text-purple-100/80 text-sm mt-0.5"
                >
                  Record supplier invoices with VAT, charges & multi-currency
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
              New Invoice
            </motion.button>
          </div>
        </motion.div>

        {/* Stats Cards */}
        <motion.div variants={itemVariants} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Invoices', value: stats.total, icon: Receipt, color: 'from-blue-500 to-blue-600', lightBg: 'bg-blue-50 dark:bg-blue-900/20' },
            { label: 'Total Value', value: money(stats.totalValue), icon: DollarSign, color: 'from-emerald-500 to-emerald-600', lightBg: 'bg-emerald-50 dark:bg-emerald-900/20' },
            { label: 'Draft', value: stats.draft, icon: Clock, color: 'from-amber-500 to-amber-600', lightBg: 'bg-amber-50 dark:bg-amber-900/20' },
            { label: 'Posted', value: stats.posted, icon: FileCheck, color: 'from-purple-500 to-purple-600', lightBg: 'bg-purple-50 dark:bg-purple-900/20' },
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
                  <p className="text-2xl font-bold text-zinc-900 dark:text-white mt-1 tabular-nums">{stat.value}</p>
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
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
              <input
                type="text"
                placeholder="Search by invoice number or supplier..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-zinc-200 dark:border-zinc-700 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500/50 transition-all duration-200 text-sm outline-none"
              />
            </div>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setShowFilters(!showFilters)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition-all duration-200 ${
                showFilters
                  ? 'bg-violet-50 dark:bg-violet-900/20 border-violet-300 dark:border-violet-700 text-violet-700 dark:text-violet-400'
                  : 'bg-zinc-50 dark:bg-zinc-800/50 border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              <Filter className="w-4 h-4" />
              Filters
              <motion.div animate={{ rotate: showFilters ? 180 : 0 }} transition={{ duration: 0.2 }}>
                <ChevronDown className="w-3.5 h-3.5" />
              </motion.div>
            </motion.button>

            <div className="flex items-center gap-1.5">
              {[
                { field: 'invoice_date' as const, label: 'Date' },
                { field: 'total_gross' as const, label: 'Amount' },
              ].map((s) => (
                <button
                  key={s.field}
                  onClick={() => toggleSort(s.field)}
                  className={`inline-flex items-center gap-1 px-3 py-2.5 rounded-xl border text-xs font-medium transition-all duration-200 ${
                    sortField === s.field
                      ? 'bg-violet-50 dark:bg-violet-900/20 border-violet-300 dark:border-violet-700 text-violet-700 dark:text-violet-400'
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
                    All ({invoices.length})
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
                  <th className="px-6 py-3.5 text-left text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Invoice #</th>
                  <th className="px-6 py-3.5 text-left text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Supplier</th>
                  <th className="px-6 py-3.5 text-left text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Date</th>
                  <th className="px-6 py-3.5 text-left text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3.5 text-right text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Total</th>
                  <th className="px-6 py-3.5 text-right text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                <AnimatePresence mode="popLayout">
                  {filteredInvoices.length === 0 ? (
                    <motion.tr key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                      <td colSpan={6} className="px-6 py-16 text-center">
                        <motion.div
                          initial={{ scale: 0.8, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ type: 'spring', stiffness: 200 }}
                          className="flex flex-col items-center gap-3"
                        >
                          <div className="p-4 rounded-2xl bg-zinc-100 dark:bg-zinc-800">
                            <Receipt className="w-8 h-8 text-zinc-400" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">No supplier invoices found</p>
                            <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-1">
                              {searchTerm || statusFilter !== 'ALL'
                                ? 'Try adjusting your search or filters'
                                : 'Create your first supplier invoice to get started'}
                            </p>
                          </div>
                          {!searchTerm && statusFilter === 'ALL' && (
                            <motion.button
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              onClick={() => setIsFormOpen(true)}
                              className="mt-2 inline-flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white text-sm font-medium rounded-xl transition-colors"
                            >
                              <Plus className="w-4 h-4" />
                              Create Invoice
                            </motion.button>
                          )}
                        </motion.div>
                      </td>
                    </motion.tr>
                  ) : (
                    filteredInvoices.map((inv, index) => {
                      const sc = statusConfig[inv.status] || statusConfig.DRAFT
                      const StatusIcon = sc.icon
                      return (
                        <motion.tr
                          key={inv.id}
                          layout
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: 10 }}
                          transition={{ duration: 0.2, delay: index * 0.02 }}
                          className="group hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition-colors duration-150"
                        >
                          <td className="px-6 py-4">
                            <span className="font-semibold text-zinc-900 dark:text-white text-sm tracking-tight">
                              {inv.invoice_number}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-400 to-purple-500 flex items-center justify-center text-white text-xs font-bold shadow-sm">
                                {inv.supplier_name.charAt(0).toUpperCase()}
                              </div>
                              <span className="text-sm text-zinc-600 dark:text-zinc-300 font-medium">{inv.supplier_name}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-sm text-zinc-500 dark:text-zinc-400">
                            {formatDate(inv.invoice_date)}
                          </td>
                          <td className="px-6 py-4">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border ${sc.bg} ${sc.color}`}>
                              <StatusIcon className="w-3 h-3" />
                              {sc.label}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex flex-col items-end">
                              <span className="font-semibold text-zinc-900 dark:text-white text-sm tabular-nums">
                                {money(inv.total_gross)}
                              </span>
                              <span className="text-[10px] text-zinc-400 dark:text-zinc-500 font-medium tracking-wider">
                                {inv.currency_code}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex justify-end">
                              <Link
                                href={`/supplier-invoices/${inv.id}`}
                                className="p-2 rounded-lg text-zinc-400 hover:text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-900/20 transition-all duration-150"
                                title="View Details"
                              >
                                <Eye className="w-4 h-4" />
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

          {/* Footer */}
          {filteredInvoices.length > 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="px-6 py-3 bg-zinc-50/50 dark:bg-zinc-800/30 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between"
            >
              <p className="text-xs text-zinc-400 dark:text-zinc-500">
                Showing <span className="font-semibold text-zinc-600 dark:text-zinc-300">{filteredInvoices.length}</span> of{' '}
                <span className="font-semibold text-zinc-600 dark:text-zinc-300">{invoices.length}</span> invoices
              </p>
              <div className="flex items-center gap-1.5 text-xs text-zinc-400 dark:text-zinc-500">
                <TrendingUp className="w-3.5 h-3.5" />
                Total: <span className="font-semibold text-zinc-600 dark:text-zinc-300">{money(filteredInvoices.reduce((s, inv) => s + inv.total_gross, 0))}</span>
              </div>
            </motion.div>
          )}
        </motion.div>
      </motion.div>

      {/* Slide-over Form */}
      <SupplierInvoiceFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        suppliers={suppliers}
      />
    </>
  )
}
