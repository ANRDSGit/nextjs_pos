'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'motion/react'
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  Users,
  User,
  Mail,
  Phone,
  MapPin,
  CreditCard,
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  UserX,
  DollarSign,
  ExternalLink,
} from 'lucide-react'
import CustomerFormModal from './CustomerFormModal'
import DeleteConfirmationModal from '@/app/components/DeleteConfirmationModal'
import { getCustomers, deleteCustomer, setCustomerActiveStatus } from '@/app/actions/customers'
import { toast } from 'sonner'

type CustomerRow = {
  id: number
  name: string
  email: string | null
  phone: string | null
  address: string | null
  notes: string | null
  is_active: boolean
  credit_enabled: boolean
  credit_limit: number | null
  credit_balance: number | null
  latitude: number | null
  longitude: number | null
  place_id: string | null
  map_url: string | null
}

type Pagination = {
  total: number
  page: number
  limit: number
  totalPages: number
}

export default function CustomersTable() {
  const router = useRouter()
  const [rows, setRows] = useState<CustomerRow[]>([])
  const [pagination, setPagination] = useState<Pagination>({ total: 0, page: 1, limit: 10, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [filters, setFilters] = useState({ page: 1, limit: 10, search: '' })

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerRow | null>(null)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [togglingId, setTogglingId] = useState<number | null>(null)

  useEffect(() => {
    const delay = setTimeout(() => {
      setFilters((prev) => ({ ...prev, search: searchTerm, page: 1 }))
    }, 500)
    return () => clearTimeout(delay)
  }, [searchTerm])

  const fetchData = async () => {
    setLoading(true)
    try {
      const res = await getCustomers({ page: filters.page, limit: filters.limit, search: filters.search })
      if (res.success) {
        setRows((res.customers as CustomerRow[]) || [])
        if (res.pagination) setPagination(res.pagination)
      }
    } catch (e) {
      console.error('Failed to fetch customers', e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.page, filters.limit, filters.search])

  const handlePageChange = (newPage: number) => {
    if (newPage > 0 && newPage <= pagination.totalPages) {
      setFilters((prev) => ({ ...prev, page: newPage }))
    }
  }

  const handleCreate = () => {
    setSelectedCustomer(null)
    setIsFormOpen(true)
  }

  const handleEdit = (c: CustomerRow) => {
    setSelectedCustomer(c)
    setIsFormOpen(true)
  }

  const handleDeleteClick = (c: CustomerRow) => {
    setSelectedCustomer(c)
    setIsDeleteOpen(true)
  }

  const handleDeleteConfirm = async () => {
    if (!selectedCustomer) return
    await deleteCustomer(selectedCustomer.id)
    toast.success('Customer deleted successfully')
    setIsDeleteOpen(false)
    setSelectedCustomer(null)
    fetchData()
  }

  const handleToggleActive = async (c: CustomerRow) => {
    setTogglingId(c.id)
    try {
      const res = await setCustomerActiveStatus(c.id, !c.is_active)
      if (!res.success) {
        toast.error((res as any).error || 'Failed to update status')
        return
      }
      toast.success(`Customer ${c.is_active ? 'deactivated' : 'activated'}`)
      fetchData()
    } finally {
      setTogglingId(null)
    }
  }

  const handleCloseForm = () => {
    setIsFormOpen(false)
    setSelectedCustomer(null)
    fetchData()
  }

  /* ─── Stats ─── */
  const stats = useMemo(() => {
    const active = rows.filter((r) => r.is_active).length
    const inactive = rows.filter((r) => !r.is_active).length
    const withCredit = rows.filter((r) => r.credit_enabled).length
    return { total: pagination.total, active, inactive, withCredit }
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

  return (
    <motion.div className="space-y-5" variants={containerVariants} initial="hidden" animate="visible">
      {/* ── Hero Header ── */}
      <motion.div
        variants={itemVariants}
        className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-600 p-6 shadow-xl shadow-indigo-500/10"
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
              <Users className="w-7 h-7 text-white" strokeWidth={1.5} />
            </motion.div>
            <div>
              <motion.h1
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.15 }}
                className="text-2xl font-bold text-white"
              >
                Customers
              </motion.h1>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.25 }}
                className="text-white/70 text-sm mt-0.5"
              >
                Manage your customer base
              </motion.p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="w-4 h-4 text-white/60" />
              </div>
              <input
                type="text"
                placeholder="Search customers..."
                className="pl-9 pr-4 py-2.5 w-56 max-w-full border border-white/20 rounded-xl bg-white/10 backdrop-blur-sm text-white text-sm placeholder-white/50 focus:ring-2 focus:ring-white/30 focus:border-white/40 outline-none transition-all duration-200"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <motion.button
              onClick={handleCreate}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/20 hover:bg-white/30 backdrop-blur-sm text-white text-sm font-semibold rounded-xl transition-all duration-200 border border-white/25 shadow-lg"
            >
              <Plus className="w-4 h-4" />
              New Customer
            </motion.button>
          </div>
        </div>
      </motion.div>

      {/* ── Stats Cards ── */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total', value: stats.total, icon: Users, gradient: 'from-indigo-500 to-purple-400' },
          { label: 'Active', value: stats.active, icon: UserCheck, gradient: 'from-emerald-500 to-teal-400' },
          { label: 'Inactive', value: stats.inactive, icon: UserX, gradient: 'from-red-500 to-rose-400' },
          { label: 'With Credit', value: stats.withCredit, icon: CreditCard, gradient: 'from-blue-500 to-cyan-400' },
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
                <th className="px-6 py-3.5 text-left">Customer</th>
                <th className="px-6 py-3.5 text-left">Contact</th>
                <th className="px-6 py-3.5 text-left">Location</th>
                <th className="px-6 py-3.5 text-left">Credit</th>
                <th className="px-6 py-3.5 text-center">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              <AnimatePresence mode="popLayout">
                {loading ? (
                  <motion.tr key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <td colSpan={6} className="px-6 py-16 text-center">
                      <div className="flex flex-col items-center gap-3">
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{ repeat: Infinity, duration: 1.5, ease: 'linear' }}
                          className="p-3 rounded-xl bg-zinc-100 dark:bg-zinc-800"
                        >
                          <Users className="w-6 h-6 text-zinc-400" />
                        </motion.div>
                        <p className="text-sm text-zinc-500 dark:text-zinc-400 font-medium">Loading customers…</p>
                      </div>
                    </td>
                  </motion.tr>
                ) : rows.length === 0 ? (
                  <motion.tr key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <td colSpan={6} className="px-6 py-16 text-center">
                      <div className="flex flex-col items-center gap-3">
                        <div className="p-3 rounded-xl bg-zinc-100 dark:bg-zinc-800">
                          <UserX className="w-6 h-6 text-zinc-400" />
                        </div>
                        <p className="text-sm text-zinc-500 dark:text-zinc-400 font-medium">No customers found</p>
                        <motion.button
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={handleCreate}
                          className="mt-1 inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl transition-colors shadow-lg shadow-indigo-500/20"
                        >
                          <Plus className="w-4 h-4" />
                          Add First Customer
                        </motion.button>
                      </div>
                    </td>
                  </motion.tr>
                ) : (
                  rows.map((c, idx) => (
                    <motion.tr
                      key={c.id}
                      layout
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      transition={{ delay: idx * 0.03, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                      className="group hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition-colors"
                    >
                      {/* Customer */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white font-bold text-sm shadow-lg shadow-indigo-500/20">
                            {c.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-zinc-900 dark:text-white truncate">{c.name}</div>
                            {c.notes && (
                              <div className="text-[11px] text-zinc-400 dark:text-zinc-500 mt-0.5 truncate max-w-[12rem]">{c.notes}</div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Contact */}
                      <td className="px-6 py-4">
                        <div className="space-y-1">
                          {c.email && (
                            <div className="flex items-center gap-1.5 text-sm text-zinc-600 dark:text-zinc-400">
                              <Mail className="w-3 h-3 text-zinc-400" />
                              <span className="truncate max-w-[10rem]">{c.email}</span>
                            </div>
                          )}
                          {c.phone && (
                            <div className="flex items-center gap-1.5 text-sm text-zinc-600 dark:text-zinc-400">
                              <Phone className="w-3 h-3 text-zinc-400" />
                              <span>{c.phone}</span>
                            </div>
                          )}
                          {!c.email && !c.phone && <span className="text-sm text-zinc-400">—</span>}
                        </div>
                      </td>

                      {/* Location */}
                      <td className="px-6 py-4">
                        <div className="min-w-0">
                          <div className="flex items-start gap-1.5">
                            <MapPin className="w-3 h-3 text-zinc-400 mt-0.5 flex-shrink-0" />
                            <span className="text-sm text-zinc-900 dark:text-white truncate max-w-[10rem]">{c.address || '—'}</span>
                          </div>
                          {c.map_url ? (
                            <a
                              href={c.map_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 mt-0.5 text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline"
                            >
                              <ExternalLink className="w-2.5 h-2.5" />
                              Open map
                            </a>
                          ) : c.latitude != null && c.longitude != null ? (
                            <span className="text-[11px] text-zinc-400 mt-0.5 block">
                              {Number(c.latitude).toFixed(5)}, {Number(c.longitude).toFixed(5)}
                            </span>
                          ) : null}
                        </div>
                      </td>

                      {/* Credit */}
                      <td className="px-6 py-4">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <DollarSign className="w-3 h-3 text-emerald-500" />
                            <span className="font-semibold text-sm text-zinc-900 dark:text-white">
                              Rs. {Number(c.credit_balance ?? 0).toLocaleString()}
                            </span>
                          </div>
                          <span className="text-[11px] text-zinc-400">
                            {c.credit_enabled
                              ? c.credit_limit != null
                                ? `Limit: Rs. ${Number(c.credit_limit).toLocaleString()}`
                                : 'Limit: none'
                              : 'Credit disabled'}
                          </span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg ${
                            c.is_active
                              ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300'
                              : 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300'
                          }`}
                        >
                          {c.is_active ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5" />
                          )}
                          {c.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                          <motion.button
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                            onClick={() => handleToggleActive(c)}
                            disabled={togglingId === c.id}
                            className={`p-2 rounded-lg transition-colors disabled:opacity-50 ${
                              c.is_active
                                ? 'text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20'
                                : 'text-zinc-400 hover:text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-900/20'
                            }`}
                            title={c.is_active ? 'Deactivate' : 'Activate'}
                          >
                            {c.is_active ? <XCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                          </motion.button>
                          <motion.button
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                            onClick={() => handleEdit(c)}
                            className="p-2 rounded-lg text-zinc-400 hover:text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors"
                            title="Edit"
                          >
                            <Pencil className="w-4 h-4" />
                          </motion.button>
                          <motion.button
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                            onClick={() => handleDeleteClick(c)}
                            className="p-2 rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </motion.button>
                        </div>
                      </td>
                    </motion.tr>
                  ))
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
                className="bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg px-2.5 py-1.5 outline-none focus:ring-2 focus:ring-indigo-500/20 text-zinc-900 dark:text-white text-sm"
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

      {/* ── Slide-in Form ── */}
      <CustomerFormModal isOpen={isFormOpen} onClose={handleCloseForm} customer={selectedCustomer} />

      <DeleteConfirmationModal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleDeleteConfirm}
        title="Delete Customer"
        message={`Are you sure you want to delete ${selectedCustomer?.name || ''}? This action cannot be undone.`}
      />
    </motion.div>
  )
}
