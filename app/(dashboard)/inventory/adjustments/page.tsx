'use client'

import { useState, useEffect, useMemo } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  PlusIcon,
  MagnifyingGlassIcon,
} from '@heroicons/react/24/outline'
import {
  ClipboardList,
  TrendingUp,
  TrendingDown,
  Package,
  Calendar,
  ArrowUpCircle,
  ArrowDownCircle,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
} from 'lucide-react'
import { getAdjustments } from '@/app/actions/adjustments'
import { format } from 'date-fns'
import CreateAdjustmentPanel from '@/components/Inventory/CreateAdjustmentModal'

interface Adjustment {
    id: number
    created_at: string
    quantity: number
    movement_type: string
    reference_type: string
    unit_cost: number
    reason?: string
    product_name?: string
    batch_reference?: string
    stock_batch_id?: number
}

const ITEMS_PER_PAGE = 15

export default function AdjustmentsPage() {
    const [adjustments, setAdjustments] = useState<Adjustment[]>([])
    const [loading, setLoading] = useState(true)
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [refreshKey, setRefreshKey] = useState(0)
    const [searchTerm, setSearchTerm] = useState('')
    const [currentPage, setCurrentPage] = useState(1)

    useEffect(() => {
        const fetchAdjustments = async () => {
            setLoading(true)
            const res = await getAdjustments()
            if(res.success) setAdjustments(res.data)
            setLoading(false)
        }
        fetchAdjustments()
    }, [refreshKey])

    const handleCloseModal = () => {
        setIsModalOpen(false)
        setRefreshKey(prev => prev + 1)
    }

    // Filtered
    const filtered = useMemo(() => {
        if (!searchTerm.trim()) return adjustments
        const q = searchTerm.toLowerCase()
        return adjustments.filter(
            (a) =>
                a.product_name?.toLowerCase().includes(q) ||
                a.reason?.toLowerCase().includes(q) ||
                a.batch_reference?.toLowerCase().includes(q) ||
                a.movement_type?.toLowerCase().includes(q)
        )
    }, [adjustments, searchTerm])

    // Pagination
    const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE)
    const paginated = filtered.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE)

    // Stats
    const stats = useMemo(() => {
        const additions = adjustments.filter((a) => a.movement_type === 'adjustment_add')
        const removals = adjustments.filter((a) => a.movement_type !== 'adjustment_add')
        const addQty = additions.reduce((s, a) => s + Math.abs(a.quantity), 0)
        const removeQty = removals.reduce((s, a) => s + Math.abs(a.quantity), 0)
        const totalImpact = adjustments.reduce((s, a) => s + Math.abs(a.quantity) * Number(a.unit_cost), 0)
        return { total: adjustments.length, addCount: additions.length, removeCount: removals.length, addQty, removeQty, totalImpact }
    }, [adjustments])

    // Animation variants
    const containerVariants = {
        hidden: { opacity: 0 },
        visible: { opacity: 1, transition: { staggerChildren: 0.06, delayChildren: 0.1 } },
    }
    const itemVariants = {
        hidden: { opacity: 0, y: 20 },
        visible: { opacity: 1, y: 0, transition: { type: 'spring' as const, stiffness: 300, damping: 24 } },
    }
    const rowVariants = {
        hidden: { opacity: 0, x: -12 },
        visible: (i: number) => ({
            opacity: 1,
            x: 0,
            transition: { type: 'spring' as const, stiffness: 300, damping: 26, delay: i * 0.03 },
        }),
        exit: { opacity: 0, x: 12, transition: { duration: 0.15 } },
    }

    const statCards = [
        {
            label: 'Total Adjustments',
            value: stats.total.toLocaleString(),
            icon: ClipboardList,
            color: 'from-blue-500 to-cyan-400',
            bg: 'bg-blue-500/10 dark:bg-blue-400/10',
            text: 'text-blue-600 dark:text-blue-400',
        },
        {
            label: 'Additions',
            value: `+${stats.addQty}`,
            sub: `${stats.addCount} entries`,
            icon: TrendingUp,
            color: 'from-emerald-500 to-teal-400',
            bg: 'bg-emerald-500/10 dark:bg-emerald-400/10',
            text: 'text-emerald-600 dark:text-emerald-400',
        },
        {
            label: 'Removals',
            value: `-${stats.removeQty}`,
            sub: `${stats.removeCount} entries`,
            icon: TrendingDown,
            color: 'from-rose-500 to-pink-400',
            bg: 'bg-rose-500/10 dark:bg-rose-400/10',
            text: 'text-rose-600 dark:text-rose-400',
        },
        {
            label: 'Cost Impact',
            value: `Rs. ${stats.totalImpact.toLocaleString('en-US', { maximumFractionDigits: 0 })}`,
            icon: SlidersHorizontal,
            color: 'from-amber-500 to-orange-400',
            bg: 'bg-amber-500/10 dark:bg-amber-400/10',
            text: 'text-amber-600 dark:text-amber-400',
        },
    ]

    return (
        <motion.div
            className="space-y-5"
            variants={containerVariants}
            initial="hidden"
            animate="visible"
        >
            <CreateAdjustmentPanel isOpen={isModalOpen} onClose={handleCloseModal} />

            {/* Hero Header */}
            <motion.div
                variants={itemVariants}
                className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-700 p-6 shadow-xl shadow-purple-500/10"
            >
                <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wNSI+PHBhdGggZD0iTTM2IDM0djItSDJ2LTJoMzR6bTAtMzBoMnYyOGgtMlY0em0tNCA0aDJ2MjRoLTJWOHptLTQgNGgydjE2aC0yVjEyem0tNCAwaDJ2MTZoLTJWMTJ6Ii8+PC9nPjwvZz48L3N2Zz4=')] opacity-30" />
                <div className="absolute -top-24 -right-24 w-64 h-64 bg-white/5 rounded-full blur-3xl" />
                <div className="absolute -bottom-16 -left-16 w-48 h-48 bg-white/5 rounded-full blur-2xl" />

                <div className="relative flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-white/15 backdrop-blur-sm ring-1 ring-white/20">
                            <SlidersHorizontal className="w-6 h-6 text-white" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold text-white tracking-tight">Stock Adjustments</h1>
                            <p className="text-purple-100/80 text-sm mt-0.5">
                                Manage manual stock corrections and view history
                            </p>
                        </div>
                    </div>
                    <motion.button
                        whileHover={{ scale: 1.04 }}
                        whileTap={{ scale: 0.96 }}
                        onClick={() => setIsModalOpen(true)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/15 backdrop-blur-sm text-white text-sm font-semibold ring-1 ring-white/20 hover:bg-white/25 transition-colors"
                    >
                        <PlusIcon className="w-4 h-4" />
                        New Adjustment
                    </motion.button>
                </div>
            </motion.div>

            {/* Stat Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {statCards.map((stat) => (
                    <motion.div
                        key={stat.label}
                        variants={itemVariants}
                        whileHover={{ y: -2, transition: { type: 'spring', stiffness: 400, damping: 20 } }}
                        className="group relative overflow-hidden rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 p-4 shadow-sm hover:shadow-md transition-shadow"
                    >
                        <div className={`absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r ${stat.color}`} />
                        <div className="flex items-center gap-3">
                            <div className={`flex-shrink-0 w-10 h-10 rounded-lg ${stat.bg} flex items-center justify-center`}>
                                <stat.icon className={`w-5 h-5 ${stat.text}`} />
                            </div>
                            <div className="min-w-0">
                                <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">{stat.label}</p>
                                <p className="text-lg font-bold text-zinc-900 dark:text-white">{stat.value}</p>
                                {'sub' in stat && stat.sub && (
                                    <p className="text-[10px] text-zinc-400 dark:text-zinc-500">{stat.sub}</p>
                                )}
                            </div>
                        </div>
                    </motion.div>
                ))}
            </div>

            {/* Search Bar */}
            <motion.div variants={itemVariants}>
                <div className="relative">
                    <MagnifyingGlassIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
                    <input
                        type="text"
                        placeholder="Search by product, reason, batch reference..."
                        value={searchTerm}
                        onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1) }}
                        className="w-full pl-12 pr-4 py-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-sm text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-500 transition-all"
                    />
                    {searchTerm && (
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-zinc-400">
                            {filtered.length} result{filtered.length !== 1 ? 's' : ''}
                        </span>
                    )}
                </div>
            </motion.div>

            {/* Table */}
            <motion.div
                variants={itemVariants}
                className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-700/80 overflow-hidden"
            >
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                        <thead>
                            <tr className="border-b border-zinc-200 dark:border-zinc-700">
                                <th className="px-5 py-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                                    <span className="inline-flex items-center gap-1.5"><Calendar className="w-3 h-3" /> Date</span>
                                </th>
                                <th className="px-5 py-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                                    <span className="inline-flex items-center gap-1.5"><Package className="w-3 h-3" /> Product</span>
                                </th>
                                <th className="px-5 py-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Type</th>
                                <th className="px-5 py-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider text-right">Quantity</th>
                                <th className="px-5 py-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider text-right">Cost Impact</th>
                                <th className="px-5 py-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Reason</th>
                            </tr>
                        </thead>
                        <tbody>
                            <AnimatePresence mode="popLayout" initial={false}>
                                {loading ? (
                                    <motion.tr key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                                        <td colSpan={6} className="px-6 py-16 text-center">
                                            <div className="flex flex-col items-center gap-3">
                                                <div className="w-8 h-8 rounded-full border-2 border-purple-500 border-t-transparent animate-spin" />
                                                <p className="text-sm text-zinc-500 dark:text-zinc-400">Loading adjustments...</p>
                                            </div>
                                        </td>
                                    </motion.tr>
                                ) : paginated.length === 0 ? (
                                    <motion.tr key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                                        <td colSpan={6} className="px-6 py-16 text-center">
                                            <div className="flex flex-col items-center gap-3">
                                                <div className="w-12 h-12 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
                                                    <ClipboardList className="w-6 h-6 text-zinc-400" />
                                                </div>
                                                <div>
                                                    <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">No adjustments found</p>
                                                    <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-1">
                                                        {searchTerm ? 'Try adjusting your search terms' : 'Create a new adjustment to get started'}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                    </motion.tr>
                                ) : (
                                    paginated.map((adj, i) => {
                                        const isAdd = adj.movement_type === 'adjustment_add'
                                        return (
                                            <motion.tr
                                                key={adj.id}
                                                custom={i}
                                                variants={rowVariants}
                                                initial="hidden"
                                                animate="visible"
                                                exit="exit"
                                                layout="position"
                                                className="group border-b border-zinc-100 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors"
                                            >
                                                <td className="px-5 py-3.5 text-zinc-500 dark:text-zinc-400 whitespace-nowrap text-xs">
                                                    {format(new Date(adj.created_at), 'MMM d, yyyy')}
                                                    <div className="text-[10px] text-zinc-400 dark:text-zinc-500">
                                                        {format(new Date(adj.created_at), 'h:mm a')}
                                                    </div>
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <div className="flex items-center gap-3">
                                                        <div className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${
                                                            isAdd
                                                                ? 'bg-emerald-100 dark:bg-emerald-900/30'
                                                                : 'bg-rose-100 dark:bg-rose-900/30'
                                                        }`}>
                                                            {isAdd ? (
                                                                <ArrowUpCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                                                            ) : (
                                                                <ArrowDownCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                                                            )}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <span className="font-medium text-zinc-900 dark:text-white truncate block max-w-[180px]">
                                                                {adj.product_name || '\u2014'}
                                                            </span>
                                                            <span className="text-[10px] text-zinc-400 dark:text-zinc-500">
                                                                Batch: {adj.batch_reference || (adj.stock_batch_id ? `#${adj.stock_batch_id}` : 'N/A')}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ring-1 ${
                                                        isAdd
                                                            ? 'bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-900/20 dark:to-teal-900/20 text-emerald-700 dark:text-emerald-300 ring-emerald-200/60 dark:ring-emerald-800/40'
                                                            : 'bg-gradient-to-r from-rose-50 to-pink-50 dark:from-rose-900/20 dark:to-pink-900/20 text-rose-700 dark:text-rose-300 ring-rose-200/60 dark:ring-rose-800/40'
                                                    }`}>
                                                        <span className={`h-1.5 w-1.5 rounded-full ${isAdd ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                                                        {isAdd ? 'Addition' : 'Removal'}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3.5 text-right">
                                                    <span className={`font-mono font-bold text-base ${
                                                        adj.quantity > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                                                    }`}>
                                                        {adj.quantity > 0 ? '+' : ''}{adj.quantity}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3.5 text-right font-mono text-zinc-500 dark:text-zinc-400 text-xs">
                                                    Rs. {(Math.abs(adj.quantity) * Number(adj.unit_cost)).toLocaleString()}
                                                </td>
                                                <td className="px-5 py-3.5 text-zinc-500 dark:text-zinc-400 max-w-[200px]">
                                                    <span className="truncate block text-xs" title={adj.reason || 'Manual Adjustment'}>
                                                        {adj.reason || 'Manual Adjustment'}
                                                    </span>
                                                </td>
                                            </motion.tr>
                                        )
                                    })
                                )}
                            </AnimatePresence>
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                    <div className="flex items-center justify-between px-5 py-3.5 border-t border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-800/30">
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            Showing <span className="font-semibold text-zinc-700 dark:text-zinc-300">{(currentPage - 1) * ITEMS_PER_PAGE + 1}</span>
                            {' \u2013 '}
                            <span className="font-semibold text-zinc-700 dark:text-zinc-300">{Math.min(currentPage * ITEMS_PER_PAGE, filtered.length)}</span>
                            {' of '}
                            <span className="font-semibold text-zinc-700 dark:text-zinc-300">{filtered.length}</span>
                        </p>
                        <div className="flex items-center gap-1.5">
                            <motion.button
                                whileHover={{ scale: 1.06 }}
                                whileTap={{ scale: 0.94 }}
                                disabled={currentPage === 1}
                                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                            >
                                <ChevronLeft className="w-4 h-4" />
                            </motion.button>
                            {Array.from({ length: Math.min(totalPages, 5) }, (_, idx) => {
                                let page: number
                                if (totalPages <= 5) {
                                    page = idx + 1
                                } else if (currentPage <= 3) {
                                    page = idx + 1
                                } else if (currentPage >= totalPages - 2) {
                                    page = totalPages - 4 + idx
                                } else {
                                    page = currentPage - 2 + idx
                                }
                                return (
                                    <motion.button
                                        key={page}
                                        whileHover={{ scale: 1.08 }}
                                        whileTap={{ scale: 0.92 }}
                                        onClick={() => setCurrentPage(page)}
                                        className={`w-8 h-8 rounded-lg text-xs font-semibold transition-all ${
                                            currentPage === page
                                                ? 'bg-purple-600 text-white shadow-sm shadow-purple-500/30'
                                                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                                        }`}
                                    >
                                        {page}
                                    </motion.button>
                                )
                            })}
                            <motion.button
                                whileHover={{ scale: 1.06 }}
                                whileTap={{ scale: 0.94 }}
                                disabled={currentPage === totalPages}
                                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                            >
                                <ChevronRight className="w-4 h-4" />
                            </motion.button>
                        </div>
                    </div>
                )}
            </motion.div>
        </motion.div>
    )
}
