'use client'

import { Fragment, useEffect, useState } from 'react'
import Link from 'next/link'
import { motion, AnimatePresence } from 'motion/react'
import { Popover, Transition } from '@headlessui/react'
import {
  Search,
  Trash2,
  Columns3,
  Plus,
  ChevronLeft,
  ChevronRight,
  FileEdit,
  Clock,
  Package,
  ArrowRight,
  Loader2,
  Inbox,
  AlertTriangle,
} from 'lucide-react'
import { deleteMyGRNDraft, getMyGRNDrafts, type GetGRNDraftsParams } from '@/app/actions/grn-drafts'
import { toast } from 'sonner'

const AVAILABLE_COLUMNS = [
  { id: 'received_date', label: 'Received Date', default: true },
  { id: 'item_count', label: 'Items', default: true },
  { id: 'last_saved_at', label: 'Last Saved', default: true },
]

export default function GRNDraftsTable() {
  const [rows, setRows] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<number | null>(null)

  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  })

  const [filters, setFilters] = useState<GetGRNDraftsParams>({
    page: 1,
    limit: 10,
    search: '',
  })

  const [searchTerm, setSearchTerm] = useState('')

  const [visibleColumns, setVisibleColumns] = useState<string[]>(
    AVAILABLE_COLUMNS.filter((c) => c.default).map((c) => c.id)
  )

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      setFilters((prev) => ({ ...prev, search: searchTerm, page: 1 }))
    }, 400)
    return () => clearTimeout(delayDebounceFn)
  }, [searchTerm])

  const fetchDrafts = async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await getMyGRNDrafts(filters)
      if ((result as any).success) {
        setRows((result as any).drafts ?? [])
        if ((result as any).pagination) setPagination((result as any).pagination)
      } else {
        setRows([])
        setError((result as any).error || 'Failed to load drafts')
      }
    } catch (e: any) {
      console.error('Failed to fetch drafts', e)
      setRows([])
      setError(e?.message || 'Failed to load drafts')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDrafts()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.page, filters.limit, filters.search])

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

  const handleDelete = async (id: number) => {
    if (!id) return

    toast('Delete this draft?', {
      description: 'This action cannot be undone.',
      action: {
        label: 'Delete',
        onClick: async () => {
          setDeletingId(id)
          try {
            const res = await deleteMyGRNDraft(id)
            if ((res as any).success) {
              toast.success('Draft deleted successfully', {
                icon: <Trash2 className="w-4 h-4" />,
              })
              fetchDrafts()
            } else {
              toast.error((res as any).error || 'Failed to delete draft')
            }
          } finally {
            setDeletingId(null)
          }
        },
      },
      cancel: {
        label: 'Cancel',
        onClick: () => {},
      },
    })
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 rounded-2xl shadow-sm flex flex-col h-full backdrop-blur-xl"
    >
      {/* Header */}
      <div className="p-4 sm:p-5 border-b border-zinc-200 dark:border-zinc-700">
        <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-900/30">
              <FileEdit className="w-5 h-5 text-amber-600 dark:text-amber-400" strokeWidth={1.8} />
            </div>
            <div>
              <h1 className="text-lg font-bold text-zinc-900 dark:text-white">GRN Drafts</h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {pagination.total} saved draft{pagination.total !== 1 ? 's' : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
              <input
                type="text"
                placeholder="Search drafts..."
                className="pl-9 pr-4 py-2 w-full sm:w-64 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-zinc-100 text-sm outline-none transition-all duration-200 focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500/50 placeholder-zinc-400 dark:placeholder-zinc-500"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <Popover className="relative">
              <Popover.Button className="p-2.5 text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200 border border-zinc-200 dark:border-zinc-700 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 hover:bg-zinc-100 dark:hover:bg-zinc-700/50 transition-all duration-200">
                <Columns3 className="w-4 h-4" />
              </Popover.Button>
              <Transition
                as={Fragment}
                enter="transition ease-out duration-200"
                enterFrom="opacity-0 translate-y-1 scale-95"
                enterTo="opacity-100 translate-y-0 scale-100"
                leave="transition ease-in duration-150"
                leaveFrom="opacity-100 translate-y-0 scale-100"
                leaveTo="opacity-0 translate-y-1 scale-95"
              >
                <Popover.Panel className="absolute right-0 z-10 mt-2 w-56 origin-top-right rounded-xl bg-white dark:bg-zinc-900 shadow-xl ring-1 ring-zinc-200 dark:ring-zinc-700 border border-zinc-100 dark:border-zinc-800 overflow-hidden">
                  <div className="p-2 space-y-0.5">
                    <h3 className="px-3 py-2 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                      Toggle Columns
                    </h3>
                    {AVAILABLE_COLUMNS.map((col) => (
                      <label
                        key={col.id}
                        className="flex items-center px-3 py-2 text-sm text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-lg cursor-pointer transition-colors"
                      >
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded-md border-zinc-300 dark:border-zinc-600 text-amber-600 focus:ring-amber-500 focus:ring-offset-0 transition-colors"
                          checked={isColVisible(col.id)}
                          onChange={() => toggleColumn(col.id)}
                        />
                        <span className="ml-3">{col.label}</span>
                      </label>
                    ))}
                  </div>
                </Popover.Panel>
              </Transition>
            </Popover>

            <Link
              href="/grn"
              className="inline-flex items-center gap-2 px-3.5 py-2.5 border border-zinc-200 dark:border-zinc-700 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 text-zinc-700 dark:text-zinc-200 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-700/50 transition-all duration-200 whitespace-nowrap"
            >
              <ArrowRight className="w-4 h-4 rotate-180" />
              Back to GRNs
            </Link>

            <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
              <Link
                href="/grn"
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-500/20 transition-all duration-200 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" strokeWidth={2.5} />
                New GRN
              </Link>
            </motion.div>
          </div>
        </div>
      </div>

      {/* Error banner */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mx-4 mt-3"
          >
            <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-sm text-red-700 dark:text-red-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-zinc-50/80 dark:bg-zinc-800/60 text-zinc-600 dark:text-zinc-300 text-xs font-semibold uppercase tracking-wider border-b border-zinc-200 dark:border-zinc-700 sticky top-0 backdrop-blur-sm">
            <tr>
              <th className="px-5 py-3.5">Draft #</th>
              <th className="px-5 py-3.5">Supplier</th>
              {isColVisible('received_date') && <th className="px-5 py-3.5">Received</th>}
              {isColVisible('item_count') && <th className="px-5 py-3.5">Items</th>}
              {isColVisible('last_saved_at') && <th className="px-5 py-3.5">Last Saved</th>}
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-6 py-16 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <Loader2 className="w-6 h-6 text-amber-500 animate-spin" />
                    <span className="text-sm text-zinc-500">Loading drafts...</span>
                  </div>
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-16 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <div className="p-3 rounded-full bg-zinc-100 dark:bg-zinc-800">
                      <Inbox className="w-6 h-6 text-zinc-400" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">No drafts found</p>
                      <p className="text-xs text-zinc-500 mt-0.5">Your saved GRN drafts will appear here</p>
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
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.25, delay: index * 0.03 }}
                    className="group hover:bg-amber-50/60 dark:hover:bg-amber-900/15 transition-colors duration-200"
                  >
                    <td className="px-5 py-4">
                      <span className="inline-flex items-center gap-2 font-semibold text-zinc-800 dark:text-zinc-100">
                        <FileEdit className="w-4 h-4 text-amber-500 opacity-60" />
                        {r.draft_number}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-zinc-700 dark:text-zinc-200 font-medium">{r.supplier_name ?? '-'}</td>
                    {isColVisible('received_date') && (
                      <td className="px-5 py-4 text-zinc-600 dark:text-zinc-300 text-xs">{formatDateTime(r.received_date)}</td>
                    )}
                    {isColVisible('item_count') && (
                      <td className="px-5 py-4">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                          <Package className="w-3 h-3" />
                          {r.item_count ?? 0}
                        </span>
                      </td>
                    )}
                    {isColVisible('last_saved_at') && (
                      <td className="px-5 py-4 text-zinc-500 dark:text-zinc-400">
                        <span className="inline-flex items-center gap-1.5 text-xs">
                          <Clock className="w-3 h-3 opacity-50" />
                          {formatDateTime(r.last_saved_at || r.updated_at || r.created_at)}
                        </span>
                      </td>
                    )}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2 justify-end">
                        <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.95 }}>
                          <Link
                            href={`/grn/create?draftId=${r.id}`}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-400 text-xs font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-900/30 transition-all duration-200"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                            Resume
                          </Link>
                        </motion.div>
                        <motion.button
                          whileHover={{ scale: 1.08 }}
                          whileTap={{ scale: 0.9 }}
                          onClick={() => handleDelete(Number(r.id))}
                          disabled={deletingId === Number(r.id)}
                          className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-400 hover:text-red-500 hover:border-red-200 dark:hover:border-red-800 hover:bg-red-50 dark:hover:bg-red-900/10 transition-all duration-200 disabled:opacity-40"
                          title="Delete"
                        >
                          {deletingId === Number(r.id) ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </motion.button>
                      </div>
                    </td>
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
              className="bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-600 rounded-lg px-2 py-1.5 text-xs text-zinc-700 dark:text-zinc-200 outline-none focus:ring-2 focus:ring-amber-500/20"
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
  )
}
