'use client'

import { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  ShieldCheck,
  ShieldAlert,
  ShieldX,
  ShieldOff,
  Package,
  User,
  CalendarDays,
  Clock,
  ChevronLeft,
  ChevronRight,
  Shield,
  Hash,
  FileText,
  AlertTriangle,
} from 'lucide-react'
import DeleteConfirmationModal from '@/app/components/DeleteConfirmationModal'
import WarrantyFormModal from './WarrantyFormModal'
import { deleteWarranty, getWarranties, type WarrantyScope } from '@/app/actions/warranties'
import { toast } from 'sonner'

type WarrantyRow = {
  id: number
  warranty_number: string
  sale_reference: string | null
  product_id: number
  customer_id: number | null
  start_date: string | null
  end_date: string | null
  status: string | null
  claimed_at: string | null
  notes: string | null
  product_name: string
  product_sku: string | null
  customer_name: string | null
  customer_phone: string | null
}

type WarrantyPagination = {
  total: number
  page: number
  limit: number
  totalPages: number
}

type WarrantyListResponse =
  | { success: true; warranties: WarrantyRow[]; pagination: WarrantyPagination }
  | { success: false; error?: string }

/* ─── Status config ─── */
const statusConfig: Record<string, { label: string; color: string; bg: string; icon: typeof ShieldCheck; gradient: string }> = {
  ACTIVE: {
    label: 'Active',
    color: 'text-emerald-700 dark:text-emerald-300',
    bg: 'bg-emerald-50 dark:bg-emerald-900/20',
    icon: ShieldCheck,
    gradient: 'from-emerald-500 to-teal-400',
  },
  EXPIRED: {
    label: 'Expired',
    color: 'text-amber-700 dark:text-amber-300',
    bg: 'bg-amber-50 dark:bg-amber-900/20',
    icon: ShieldAlert,
    gradient: 'from-amber-500 to-orange-400',
  },
  CLAIMED: {
    label: 'Claimed',
    color: 'text-blue-700 dark:text-blue-300',
    bg: 'bg-blue-50 dark:bg-blue-900/20',
    icon: ShieldCheck,
    gradient: 'from-blue-500 to-cyan-400',
  },
  VOID: {
    label: 'Void',
    color: 'text-red-700 dark:text-red-300',
    bg: 'bg-red-50 dark:bg-red-900/20',
    icon: ShieldX,
    gradient: 'from-red-500 to-rose-400',
  },
}

function getStatusConfig(status: string | null) {
  return statusConfig[status || 'ACTIVE'] || statusConfig.ACTIVE
}

function formatDate(d: string | null) {
  if (!d) return '—'
  const date = new Date(d)
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

type Props = {
  scope: WarrantyScope
  title: string
}

export default function WarrantiesTable({ scope, title }: Props) {
  const [rows, setRows] = useState<WarrantyRow[]>([])
  const [pagination, setPagination] = useState<WarrantyPagination>({ total: 0, page: 1, limit: 10, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [filters, setFilters] = useState({ page: 1, limit: 10, search: '' })

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [selectedWarranty, setSelectedWarranty] = useState<WarrantyRow | null>(null)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)

  useEffect(() => {
    const delay = setTimeout(() => {
      setFilters((prev) => ({ ...prev, search: searchTerm, page: 1 }))
    }, 500)
    return () => clearTimeout(delay)
  }, [searchTerm])

  const fetchData = async () => {
    setLoading(true)
    try {
      const res = (await getWarranties({
        scope,
        page: filters.page,
        limit: filters.limit,
        search: filters.search,
      })) as WarrantyListResponse

      if (res.success) {
        setRows(res.warranties || [])
        if (res.pagination) setPagination(res.pagination)
      }
    } catch (e) {
      console.error('Failed to fetch warranties', e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, filters.page, filters.limit, filters.search])

  const handlePageChange = (newPage: number) => {
    if (newPage > 0 && newPage <= pagination.totalPages) {
      setFilters((prev) => ({ ...prev, page: newPage }))
    }
  }

  const handleCreate = () => {
    setSelectedWarranty(null)
    setIsFormOpen(true)
  }

  const handleEdit = (warranty: WarrantyRow) => {
    setSelectedWarranty(warranty)
    setIsFormOpen(true)
  }

  const handleDeleteClick = (warranty: WarrantyRow) => {
    setSelectedWarranty(warranty)
    setIsDeleteOpen(true)
  }

  const handleDeleteConfirm = async () => {
    if (!selectedWarranty?.id) return
    const res = await deleteWarranty(Number(selectedWarranty.id))
    if (res.success) {
      toast.success('Warranty deleted successfully')
      setIsDeleteOpen(false)
      setSelectedWarranty(null)
      fetchData()
    } else {
      toast.error('Failed to delete warranty')
    }
  }

  const handleCloseForm = () => {
    setIsFormOpen(false)
    setSelectedWarranty(null)
    fetchData()
  }

  const tableColSpan = scope === 'expired' ? 9 : 8
  const isActive = scope === 'active'

  /* ─── Stats ─── */
  const stats = useMemo(() => {
    const active = rows.filter((r) => (r.status || 'ACTIVE') === 'ACTIVE').length
    const expired = rows.filter((r) => r.status === 'EXPIRED').length
    const claimed = rows.filter((r) => r.status === 'CLAIMED').length
    const voided = rows.filter((r) => r.status === 'VOID').length
    return { active, expired, claimed, voided, total: pagination.total }
  }, [rows, pagination.total])

  /* ─── Animation variants ─── */
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.06, delayChildren: 0.1 } },
  }

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { type: 'spring' as const, stiffness: 300, damping: 24 } },
  }

  const heroGradient = isActive
    ? 'from-emerald-600 via-teal-600 to-cyan-700'
    : 'from-amber-600 via-orange-600 to-red-700'
  const heroShadow = isActive ? 'shadow-emerald-500/10' : 'shadow-amber-500/10'

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* ── Hero Header ── */}
      <motion.div
        variants={itemVariants}
        className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${heroGradient} p-6 shadow-xl ${heroShadow}`}
      >
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wNSI+PHBhdGggZD0iTTM2IDM0djItSDJ2LTJoMzR6bTAtMzBoMnYyOGgtMlY0em0tNCA0aDJ2MjRoLTJWOHptLTQgNGgydjE2aC0yVjEyem0tNCAwaDJ2MTZoLTJWMTJ6Ii8+PC9nPjwvZz48L3N2Zz4=')] opacity-30" />
        <div className="relative flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <motion.div
              initial={{ scale: 0, rotate: -180 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', delay: 0.2, stiffness: 200 }}
              className="p-3 rounded-xl bg-white/15 backdrop-blur-sm shadow-inner"
            >
              {isActive ? (
                <ShieldCheck className="w-7 h-7 text-white" strokeWidth={1.5} />
              ) : (
                <ShieldAlert className="w-7 h-7 text-white" strokeWidth={1.5} />
              )}
            </motion.div>
            <div>
              <motion.h2
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.15 }}
                className="text-2xl font-bold text-white"
              >
                {title}
              </motion.h2>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.25 }}
                className="text-white/70 text-sm mt-0.5"
              >
                {isActive ? 'Currently valid warranties' : 'Expired and claimed warranties'}
              </motion.p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Search */}
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="w-4 h-4 text-white/60" />
              </div>
              <input
                type="text"
                placeholder="Search warranties..."
                className="pl-9 pr-4 py-2.5 w-56 max-w-full border border-white/20 rounded-xl bg-white/10 backdrop-blur-sm text-white text-sm placeholder-white/50 focus:ring-2 focus:ring-white/30 focus:border-white/40 outline-none transition-all duration-200"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            {isActive && (
              <motion.button
                onClick={handleCreate}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/20 hover:bg-white/30 backdrop-blur-sm text-white text-sm font-semibold rounded-xl transition-all duration-200 border border-white/25 shadow-lg"
              >
                <Plus className="w-4 h-4" />
                New Warranty
              </motion.button>
            )}
          </div>
        </div>
      </motion.div>

      {/* ── Stats Cards ── */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total', value: stats.total, icon: Shield, gradient: 'from-zinc-500 to-zinc-400' },
          { label: 'Active', value: stats.active, icon: ShieldCheck, gradient: 'from-emerald-500 to-teal-400' },
          { label: 'Expired', value: stats.expired, icon: ShieldAlert, gradient: 'from-amber-500 to-orange-400' },
          { label: isActive ? 'Claimed' : 'Voided', value: isActive ? stats.claimed : stats.voided, icon: isActive ? ShieldCheck : ShieldX, gradient: isActive ? 'from-blue-500 to-cyan-400' : 'from-red-500 to-rose-400' },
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
              <div>
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">{card.label}</p>
                <p className="text-2xl font-bold text-zinc-900 dark:text-white mt-1">{card.value}</p>
              </div>
              <div className={`p-2 rounded-lg bg-gradient-to-br ${card.gradient} shadow-lg`}>
                <card.icon className="w-4 h-4 text-white" strokeWidth={2} />
              </div>
            </div>
            <div className={`absolute -bottom-4 -right-4 w-20 h-20 rounded-full bg-gradient-to-br ${card.gradient} opacity-[0.07]`} />
          </motion.div>
        ))}
      </motion.div>

      {/* ── Table ── */}
      <motion.div
        variants={itemVariants}
        className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200 dark:border-zinc-700 overflow-hidden shadow-sm"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider bg-zinc-50/80 dark:bg-zinc-800/50 border-b border-zinc-200 dark:border-zinc-700">
                <th className="px-6 py-3.5 text-left">Warranty #</th>
                <th className="px-6 py-3.5 text-left">Product</th>
                <th className="px-6 py-3.5 text-left">Customer</th>
                <th className="px-6 py-3.5 text-left">Start</th>
                <th className="px-6 py-3.5 text-left">End</th>
                <th className="px-6 py-3.5 text-left">Status</th>
                {scope === 'expired' && <th className="px-6 py-3.5 text-left">Claimed</th>}
                <th className="px-6 py-3.5 text-left">Ref</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              <AnimatePresence mode="popLayout">
                {loading ? (
                  <motion.tr key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <td colSpan={tableColSpan} className="px-6 py-16 text-center">
                      <div className="flex flex-col items-center gap-3">
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{ repeat: Infinity, duration: 1.5, ease: 'linear' }}
                          className="p-3 rounded-xl bg-zinc-100 dark:bg-zinc-800"
                        >
                          <Shield className="w-6 h-6 text-zinc-400" />
                        </motion.div>
                        <p className="text-sm text-zinc-500 dark:text-zinc-400 font-medium">Loading warranties…</p>
                      </div>
                    </td>
                  </motion.tr>
                ) : rows.length === 0 ? (
                  <motion.tr key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <td colSpan={tableColSpan} className="px-6 py-16 text-center">
                      <div className="flex flex-col items-center gap-3">
                        <div className="p-3 rounded-xl bg-zinc-100 dark:bg-zinc-800">
                          <ShieldOff className="w-6 h-6 text-zinc-400" />
                        </div>
                        <p className="text-sm text-zinc-500 dark:text-zinc-400 font-medium">No warranties found</p>
                        {isActive && (
                          <motion.button
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={handleCreate}
                            className="mt-1 inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl transition-colors shadow-lg shadow-emerald-500/20"
                          >
                            <Plus className="w-4 h-4" />
                            Create First Warranty
                          </motion.button>
                        )}
                      </div>
                    </td>
                  </motion.tr>
                ) : (
                  rows.map((w, idx) => {
                    const sc = getStatusConfig(w.status)
                    const StatusIcon = sc.icon
                    return (
                      <motion.tr
                        key={w.id}
                        layout
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        transition={{ delay: idx * 0.03, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                        className="group hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition-colors"
                      >
                        <td className="px-6 py-4">
                          <span className="font-semibold text-zinc-900 dark:text-white">{w.warranty_number}</span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2.5">
                            <div className="p-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800">
                              <Package className="w-3.5 h-3.5 text-zinc-400" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-medium text-zinc-900 dark:text-white text-sm truncate">{w.product_name}</div>
                              <div className="text-[11px] text-zinc-400 dark:text-zinc-500">{w.product_sku || '—'}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <div className="p-1 rounded-md bg-zinc-100 dark:bg-zinc-800">
                              <User className="w-3 h-3 text-zinc-400" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm text-zinc-900 dark:text-white truncate">{w.customer_name || '—'}</div>
                              {w.customer_phone && <div className="text-[11px] text-zinc-400">{w.customer_phone}</div>}
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm text-zinc-600 dark:text-zinc-400">
                          {formatDate(w.start_date)}
                        </td>
                        <td className="px-6 py-4 text-sm text-zinc-600 dark:text-zinc-400">
                          {formatDate(w.end_date)}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg ${sc.bg} ${sc.color}`}>
                            <StatusIcon className="w-3.5 h-3.5" />
                            {sc.label}
                          </span>
                        </td>
                        {scope === 'expired' && (
                          <td className="px-6 py-4 text-sm text-zinc-600 dark:text-zinc-400">
                            {formatDate(w.claimed_at)}
                          </td>
                        )}
                        <td className="px-6 py-4 text-sm text-zinc-500 dark:text-zinc-400 truncate max-w-[10rem]">
                          {w.sale_reference || '—'}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                            <motion.button
                              whileHover={{ scale: 1.1 }}
                              whileTap={{ scale: 0.9 }}
                              onClick={() => handleEdit(w)}
                              className="p-2 rounded-lg text-zinc-400 hover:text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors"
                              title="Edit"
                            >
                              <Pencil className="w-4 h-4" />
                            </motion.button>
                            <motion.button
                              whileHover={{ scale: 1.1 }}
                              whileTap={{ scale: 0.9 }}
                              onClick={() => handleDeleteClick(w)}
                              className="p-2 rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </motion.button>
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

        {/* ── Pagination ── */}
        <div className="px-6 py-4 border-t border-zinc-100 dark:border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="text-sm text-zinc-500 dark:text-zinc-400">
            Showing{' '}
            <span className="font-semibold text-zinc-900 dark:text-white">
              {pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1}
            </span>{' '}
            to{' '}
            <span className="font-semibold text-zinc-900 dark:text-white">
              {Math.min(pagination.page * pagination.limit, pagination.total)}
            </span>{' '}
            of{' '}
            <span className="font-semibold text-zinc-900 dark:text-white">{pagination.total}</span> results
          </span>

          <div className="flex items-center gap-2">
            <div className="text-sm text-zinc-500 dark:text-zinc-400 flex items-center gap-2 mr-3">
              Per page
              <select
                value={pagination.limit}
                onChange={(e) => setFilters((prev) => ({ ...prev, limit: Number(e.target.value), page: 1 }))}
                className="bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg px-2.5 py-1.5 outline-none focus:ring-2 focus:ring-purple-500/20 text-zinc-900 dark:text-white text-sm"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>

            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => handlePageChange(pagination.page - 1)}
              disabled={pagination.page <= 1}
              className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </motion.button>

            <span className="px-3.5 py-1.5 text-sm font-semibold rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-700">
              {pagination.page}
            </span>

            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => handlePageChange(pagination.page + 1)}
              disabled={pagination.page >= pagination.totalPages}
              className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </motion.button>
          </div>
        </div>
      </motion.div>

      {/* ── Form slide-in panel ── */}
      <WarrantyFormModal isOpen={isFormOpen} onClose={handleCloseForm} warranty={selectedWarranty} />

      <DeleteConfirmationModal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleDeleteConfirm}
        title="Delete Warranty"
        message={`Are you sure you want to delete warranty ${selectedWarranty?.warranty_number || ''}? This action cannot be undone.`}
      />
    </motion.div>
  )
}
