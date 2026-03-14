'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import { motion, AnimatePresence, type Variants } from 'motion/react'
import {
  Plus,
  Eye,
  Search,
  Undo2,
  Package,
  AlertTriangle,
  CheckCircle2,
  FileX2,
  TrendingDown,
  Filter,
} from 'lucide-react'
import type { SupplierReturnListRow } from '@/app/actions/supplier-returns'
import SupplierReturnFormPanel from './components/SupplierReturnFormPanel'

type SupplierRow = { id: number; name: string }

const statusConfig: Record<string, { label: string; bg: string; text: string; dot: string; icon: React.ElementType }> = {
  DRAFT: {
    label: 'Draft',
    bg: 'bg-zinc-100 dark:bg-zinc-800',
    text: 'text-zinc-700 dark:text-zinc-300',
    dot: 'bg-zinc-400',
    icon: FileX2,
  },
  POSTED: {
    label: 'Posted',
    bg: 'bg-emerald-50 dark:bg-emerald-900/20',
    text: 'text-emerald-700 dark:text-emerald-400',
    dot: 'bg-emerald-500',
    icon: CheckCircle2,
  },
  VOID: {
    label: 'Void',
    bg: 'bg-red-50 dark:bg-red-900/20',
    text: 'text-red-700 dark:text-red-400',
    dot: 'bg-red-500',
    icon: AlertTriangle,
  },
}

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.04 },
  },
}

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring' as const, stiffness: 300, damping: 24 },
  },
}

export default function SupplierReturnClient({
  returns,
  suppliers,
}: {
  returns: SupplierReturnListRow[]
  suppliers: SupplierRow[]
}) {
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [isFormOpen, setIsFormOpen] = useState(false)

  const filtered = useMemo(() => {
    return returns.filter((sr) => {
      const matchSearch =
        sr.return_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
        sr.supplier_name.toLowerCase().includes(searchTerm.toLowerCase())
      const matchStatus = !statusFilter || sr.status === statusFilter
      return matchSearch && matchStatus
    })
  }, [returns, searchTerm, statusFilter])

  const stats = useMemo(() => {
    const draft = returns.filter((r) => r.status === 'DRAFT').length
    const posted = returns.filter((r) => r.status === 'POSTED').length
    const voided = returns.filter((r) => r.status === 'VOID').length
    const totalValue = returns
      .filter((r) => r.status === 'POSTED')
      .reduce((sum, r) => sum + Number(r.total_cost || 0), 0)
    return { draft, posted, voided, totalValue, total: returns.length }
  }, [returns])

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr)
    return Number.isNaN(d.getTime())
      ? dateStr
      : d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
  }

  const money = (amount: number) => {
    const n = Number(amount)
    if (!Number.isFinite(n)) return '-'
    return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }

  const statCards = [
    {
      label: 'Total Returns',
      value: stats.total,
      icon: Undo2,
      color: 'from-orange-500 to-amber-500',
      bgLight: 'bg-orange-50 dark:bg-orange-900/10',
      filter: '',
    },
    {
      label: 'Drafts',
      value: stats.draft,
      icon: FileX2,
      color: 'from-zinc-400 to-zinc-500',
      bgLight: 'bg-zinc-50 dark:bg-zinc-800/50',
      filter: 'DRAFT',
    },
    {
      label: 'Posted',
      value: stats.posted,
      icon: CheckCircle2,
      color: 'from-emerald-500 to-teal-500',
      bgLight: 'bg-emerald-50 dark:bg-emerald-900/10',
      filter: 'POSTED',
    },
    {
      label: 'Posted Value',
      value: `Rs. ${money(stats.totalValue)}`,
      icon: TrendingDown,
      color: 'from-blue-500 to-indigo-500',
      bgLight: 'bg-blue-50 dark:bg-blue-900/10',
      filter: null,
    },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white dark:bg-zinc-900 p-5 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-700"
      >
        <div className="flex items-center gap-3">
          <motion.div
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', delay: 0.2 }}
            className="p-2.5 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 shadow-lg shadow-orange-500/20"
          >
            <Undo2 className="w-5 h-5 text-white" />
          </motion.div>
          <div>
            <motion.h2
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 }}
              className="text-xl font-bold text-zinc-900 dark:text-white"
            >
              Supplier Returns
            </motion.h2>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="text-sm text-zinc-500 dark:text-zinc-400"
            >
              Return stock back to suppliers
            </motion.p>
          </div>
        </div>
        <motion.button
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3, type: 'spring' }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setIsFormOpen(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-sm font-semibold rounded-xl shadow-lg shadow-orange-500/20 transition-all"
        >
          <Plus className="w-4 h-4" />
          New Return
        </motion.button>
      </motion.div>

      {/* Stats Cards */}
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3"
      >
        {statCards.map((card, idx) => (
          <motion.div
            key={card.label}
            variants={itemVariants}
            whileHover={{ y: -2, transition: { duration: 0.2 } }}
            onClick={() => card.filter !== null ? setStatusFilter(statusFilter === card.filter ? '' : card.filter) : undefined}
            className={`relative overflow-hidden rounded-xl border transition-all cursor-pointer ${
              card.filter !== null && statusFilter === card.filter
                ? 'border-orange-400 dark:border-orange-600 ring-2 ring-orange-400/20'
                : 'border-zinc-200 dark:border-zinc-700'
            } ${card.bgLight} p-4`}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">{card.label}</p>
                <p className="text-xl font-bold text-zinc-900 dark:text-white mt-1">{card.value}</p>
              </div>
              <div className={`p-2 rounded-lg bg-gradient-to-br ${card.color} shadow-sm`}>
                <card.icon className="w-4 h-4 text-white" />
              </div>
            </div>
            {/* Decorative gradient */}
            <div className={`absolute -bottom-4 -right-4 w-20 h-20 rounded-full bg-gradient-to-br ${card.color} opacity-5`} />
          </motion.div>
        ))}
      </motion.div>

      {/* Search & Filter */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25 }}
        className="flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
          <input
            type="text"
            placeholder="Search by return number or supplier..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white text-sm placeholder-zinc-400 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500/50 outline-none transition-all"
          />
        </div>
        <div className="relative">
          <Filter className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="pl-10 pr-8 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500/50 transition-all appearance-none min-w-[150px]"
          >
            <option value="">All Status</option>
            <option value="DRAFT">Draft</option>
            <option value="POSTED">Posted</option>
            <option value="VOID">Void</option>
          </select>
        </div>
      </motion.div>

      {/* Table */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-700 overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-700">
                <th className="px-6 py-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Return #</th>
                <th className="px-6 py-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Supplier</th>
                <th className="px-6 py-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Date</th>
                <th className="px-6 py-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider text-right">Total Cost</th>
                <th className="px-6 py-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              <AnimatePresence mode="popLayout">
                {filtered.length === 0 ? (
                  <motion.tr
                    key="empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    <td colSpan={6} className="px-6 py-16 text-center">
                      <motion.div
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ delay: 0.1 }}
                        className="flex flex-col items-center"
                      >
                        <div className="p-4 rounded-full bg-zinc-100 dark:bg-zinc-800 mb-3">
                          <Package className="w-8 h-8 text-zinc-300 dark:text-zinc-600" />
                        </div>
                        <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">No supplier returns found</p>
                        <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-1">
                          {searchTerm || statusFilter ? 'Try adjusting your search or filter' : 'Create one to get started'}
                        </p>
                        {!searchTerm && !statusFilter && (
                          <motion.button
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={() => setIsFormOpen(true)}
                            className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white text-sm font-medium rounded-lg transition-colors"
                          >
                            <Plus className="w-4 h-4" />
                            Create First Return
                          </motion.button>
                        )}
                      </motion.div>
                    </td>
                  </motion.tr>
                ) : (
                  filtered.map((sr, index) => {
                    const config = statusConfig[sr.status] || statusConfig.DRAFT
                    return (
                      <motion.tr
                        key={sr.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{
                          duration: 0.3,
                          delay: index * 0.03,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="border-b border-zinc-100 dark:border-zinc-800 last:border-0 group hover:bg-orange-50/40 dark:hover:bg-orange-900/5 transition-colors duration-200"
                      >
                        <td className="px-6 py-4">
                          <span className="font-semibold text-zinc-900 dark:text-white">
                            {sr.return_number}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-orange-400 to-amber-400 flex items-center justify-center text-white text-xs font-bold shadow-sm">
                              {sr.supplier_name.charAt(0).toUpperCase()}
                            </div>
                            <span className="text-zinc-600 dark:text-zinc-300">{sr.supplier_name}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-zinc-500 dark:text-zinc-400">
                          {formatDate(sr.return_date)}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg ${config.bg} ${config.text}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
                            {config.label}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <span className="font-semibold text-zinc-900 dark:text-white">
                            Rs. {money(sr.total_cost)}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <Link
                            href={`/supplier-returns/${sr.id}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-500 hover:text-orange-600 dark:hover:text-orange-400 bg-zinc-100 dark:bg-zinc-800 hover:bg-orange-50 dark:hover:bg-orange-900/20 rounded-lg transition-all duration-200"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View
                          </Link>
                        </td>
                      </motion.tr>
                    )
                  })
                )}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
      </motion.div>

      {/* Results info */}
      {filtered.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="text-xs text-zinc-400 dark:text-zinc-500 text-center"
        >
          Showing {filtered.length} of {returns.length} supplier return{returns.length !== 1 ? 's' : ''}
        </motion.div>
      )}

      {/* Slide-in Form Panel */}
      <SupplierReturnFormPanel
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        suppliers={suppliers}
      />
    </div>
  )
}
