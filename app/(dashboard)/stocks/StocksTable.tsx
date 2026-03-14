'use client'

import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  ExclamationTriangleIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  MagnifyingGlassIcon,
} from '@heroicons/react/24/outline'
import {
  Package,
  TrendingDown,
  AlertTriangle,
  Layers,
  DollarSign,
  BarChart3,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import StockBatchTable, { type StockBatch } from './StockBatchTable'
import ReceiveBatchModal from './ReceiveBatchModal'
import ConsumeFifoModal from './ConsumeFifoModal'

type StockRow = {
  id: number
  quantity: number
  min_stock?: number | null
  cost?: string | number | null
  price?: string | number | null
  suppliers?: { name: string } | null
  products?: {
    id: number
    name: string
    sku?: string | null
    stock_batches?: StockBatch[]
  } | null
}

const ITEMS_PER_PAGE = 15

export default function StocksTable({ stocks }: { stocks: StockRow[] }) {
  const [expandedRowId, setExpandedRowId] = useState<number | null>(null)
  const [receiveOpen, setReceiveOpen] = useState(false)
  const [consumeOpen, setConsumeOpen] = useState(false)
  const [activeProduct, setActiveProduct] = useState<{ id: number; name: string; sku?: string | null } | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [currentPage, setCurrentPage] = useState(1)

  const toggleRow = (id: number) => {
    setExpandedRowId(expandedRowId === id ? null : id)
  }

  const openReceive = (product: { id: number; name: string; sku?: string | null }) => {
    setActiveProduct(product)
    setReceiveOpen(true)
  }

  const openConsume = (product: { id: number; name: string; sku?: string | null }) => {
    setActiveProduct(product)
    setConsumeOpen(true)
  }

  // Filtered stocks
  const filteredStocks = useMemo(() => {
    if (!searchTerm.trim()) return stocks
    const q = searchTerm.toLowerCase()
    return stocks.filter(
      (s) =>
        s.products?.name?.toLowerCase().includes(q) ||
        s.products?.sku?.toLowerCase().includes(q) ||
        s.suppliers?.name?.toLowerCase().includes(q)
    )
  }, [stocks, searchTerm])

  // Pagination
  const totalPages = Math.ceil(filteredStocks.length / ITEMS_PER_PAGE)
  const paginatedStocks = filteredStocks.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  )

  // Stats
  const stats = useMemo(() => {
    const totalItems = stocks.length
    const lowStockCount = stocks.filter((s) => s.quantity <= (s.min_stock || 0)).length
    const totalQty = stocks.reduce((sum, s) => sum + s.quantity, 0)
    const totalCostValue = stocks.reduce((sum, s) => sum + Number(s.cost) * s.quantity, 0)
    const totalPriceValue = stocks.reduce((sum, s) => sum + Number(s.price) * s.quantity, 0)
    return { totalItems, lowStockCount, totalQty, totalCostValue, totalPriceValue }
  }, [stocks])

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
      label: 'Total Products',
      value: stats.totalItems.toLocaleString(),
      icon: Package,
      color: 'from-blue-500 to-cyan-400',
      bg: 'bg-blue-500/10 dark:bg-blue-400/10',
      text: 'text-blue-600 dark:text-blue-400',
    },
    {
      label: 'Total Quantity',
      value: stats.totalQty.toLocaleString(),
      icon: Layers,
      color: 'from-emerald-500 to-teal-400',
      bg: 'bg-emerald-500/10 dark:bg-emerald-400/10',
      text: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'Low Stock Items',
      value: stats.lowStockCount.toLocaleString(),
      icon: AlertTriangle,
      color: 'from-amber-500 to-orange-400',
      bg: 'bg-amber-500/10 dark:bg-amber-400/10',
      text: 'text-amber-600 dark:text-amber-400',
    },
    {
      label: 'Inventory Value',
      value: stats.totalCostValue.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 }),
      icon: DollarSign,
      color: 'from-purple-500 to-pink-400',
      bg: 'bg-purple-500/10 dark:bg-purple-400/10',
      text: 'text-purple-600 dark:text-purple-400',
    },
  ]

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <ReceiveBatchModal
        isOpen={receiveOpen}
        onClose={() => setReceiveOpen(false)}
        product={activeProduct}
      />
      <ConsumeFifoModal
        isOpen={consumeOpen}
        onClose={() => setConsumeOpen(false)}
        product={activeProduct}
      />

      {/* ── Hero Header ── */}
      <motion.div
        variants={itemVariants}
        className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-700 p-6 shadow-xl shadow-blue-500/10"
      >
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wNSI+PHBhdGggZD0iTTM2IDM0djItSDJ2LTJoMzR6bTAtMzBoMnYyOGgtMlY0em0tNCA0aDJ2MjRoLTJWOHptLTQgNGgydjE2aC0yVjEyem0tNCAwaDJ2MTZoLTJWMTJ6Ii8+PC9nPjwvZz48L3N2Zz4=')] opacity-30" />
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-white/5 rounded-full blur-3xl" />
        <div className="absolute -bottom-16 -left-16 w-48 h-48 bg-white/5 rounded-full blur-2xl" />

        <div className="relative flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-white/15 backdrop-blur-sm ring-1 ring-white/20">
              <BarChart3 className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white tracking-tight">Current Inventory</h1>
              <p className="text-blue-100/80 text-sm mt-0.5">
                Real-time stock levels across {stats.totalItems} products
              </p>
            </div>
          </div>
        </div>
      </motion.div>

      {/* ── Stat Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {statCards.map((stat, i) => (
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
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* ── Search Bar ── */}
      <motion.div variants={itemVariants}>
        <div className="relative">
          <MagnifyingGlassIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
          <input
            type="text"
            placeholder="Search by product name, SKU, or supplier..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value)
              setCurrentPage(1)
            }}
            className="w-full pl-12 pr-4 py-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-sm text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all"
          />
          {searchTerm && (
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-zinc-400">
              {filteredStocks.length} result{filteredStocks.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>
      </motion.div>

      {/* ── Table ── */}
      <motion.div
        variants={itemVariants}
        className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-700/80 overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-700">
                <th className="px-5 py-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider w-10"></th>
                <th className="px-5 py-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Product</th>
                <th className="px-5 py-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">SKU</th>
                <th className="px-5 py-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider text-right">Quantity</th>
                <th className="px-5 py-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider text-right">Avg Cost</th>
                <th className="px-5 py-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider text-right">Selling Price</th>
                <th className="px-5 py-3.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider text-center">Status</th>
              </tr>
            </thead>
            <tbody>
              <AnimatePresence mode="popLayout">
                {paginatedStocks.length === 0 ? (
                  <motion.tr
                    key="empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    <td colSpan={7} className="px-6 py-16 text-center">
                      <div className="flex flex-col items-center gap-3">
                        <div className="w-12 h-12 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
                          <Package className="w-6 h-6 text-zinc-400" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">No stock data found</p>
                          <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-1">
                            {searchTerm ? 'Try adjusting your search terms' : 'Add stock via GRN to get started'}
                          </p>
                        </div>
                      </div>
                    </td>
                  </motion.tr>
                ) : (
                  paginatedStocks.map((stock, i) => {
                    const isLow = stock.quantity <= (stock.min_stock || 0)
                    const isExpanded = expandedRowId === stock.id

                    return (
                      <motion.tr
                        key={stock.id}
                        custom={i}
                        variants={rowVariants}
                        initial="hidden"
                        animate="visible"
                        exit="exit"
                        layout="position"
                        className={`group cursor-pointer border-b border-zinc-100 dark:border-zinc-800 transition-colors ${
                          isExpanded
                            ? 'bg-blue-50/50 dark:bg-blue-950/20'
                            : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                        } ${isLow ? 'bg-red-50/30 dark:bg-red-950/10' : ''}`}
                        onClick={() => toggleRow(stock.id)}
                      >
                        <td className="px-5 py-3.5">
                          <motion.div
                            animate={{ rotate: isExpanded ? 180 : 0 }}
                            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                          >
                            <ChevronDownIcon className="w-4 h-4 text-zinc-400 group-hover:text-zinc-600 dark:group-hover:text-zinc-300 transition-colors" />
                          </motion.div>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${
                              isLow
                                ? 'bg-red-100 dark:bg-red-900/30'
                                : 'bg-blue-100 dark:bg-blue-900/30'
                            }`}>
                              <Package className={`w-4 h-4 ${
                                isLow
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-blue-600 dark:text-blue-400'
                              }`} />
                            </div>
                            <span className="font-medium text-zinc-900 dark:text-white truncate max-w-[200px]">
                              {stock.products?.name}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="font-mono text-xs px-2 py-1 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
                            {stock.products?.sku || '—'}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <span className={`font-mono font-bold text-base ${
                            isLow
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-zinc-900 dark:text-white'
                          }`}>
                            {stock.quantity}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-zinc-500 dark:text-zinc-400">
                          {Number(stock.cost).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-zinc-500 dark:text-zinc-400">
                          {Number(stock.price).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="px-5 py-3.5 text-center">
                          {isLow ? (
                            <motion.span
                              initial={{ scale: 0.8 }}
                              animate={{ scale: 1 }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-gradient-to-r from-red-50 to-orange-50 dark:from-red-900/20 dark:to-orange-900/20 text-red-700 dark:text-red-300 ring-1 ring-red-200/60 dark:ring-red-800/40"
                            >
                              <span className="relative flex h-1.5 w-1.5">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75" />
                                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-red-600" />
                              </span>
                              Low Stock
                            </motion.span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-900/20 dark:to-teal-900/20 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-200/60 dark:ring-emerald-800/40">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                              In Stock
                            </span>
                          )}
                        </td>
                      </motion.tr>
                    )
                  })
                )}
              </AnimatePresence>
            </tbody>

            {/* ── Expanded Detail Panel (rendered outside tbody for proper layout) ── */}
            <AnimatePresence initial={false}>
              {expandedRowId !== null && paginatedStocks.find((s) => s.id === expandedRowId) && (
                <tbody>
                  <motion.tr layout="position">
                    <td colSpan={7} className="p-0">
                      <motion.div
                        key={`detail-${expandedRowId}`}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                        className="overflow-hidden"
                      >
                        {(() => {
                          const stock = paginatedStocks.find((s) => s.id === expandedRowId)!
                          return (
                            <div className="px-6 py-5 bg-gradient-to-b from-zinc-50/80 to-white dark:from-zinc-800/40 dark:to-zinc-900 border-b border-zinc-200 dark:border-zinc-700">
                              <div className="rounded-xl border border-zinc-200 dark:border-zinc-700/80 overflow-hidden bg-white dark:bg-zinc-900 shadow-sm">
                                <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-800/30">
                                  <div className="min-w-0 flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center">
                                      <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                                    </div>
                                    <div>
                                      <div className="text-sm font-semibold text-zinc-900 dark:text-white truncate">Batch Details</div>
                                      <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                                        {stock.products?.name}{stock.products?.sku ? ` · SKU: ${stock.products.sku}` : ''}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex shrink-0 gap-2">
                                    <motion.button
                                      type="button"
                                      whileHover={{ scale: 1.03 }}
                                      whileTap={{ scale: 0.97 }}
                                      className="px-4 py-2 text-xs font-semibold rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-sm shadow-emerald-500/20 hover:shadow-md hover:shadow-emerald-500/30 transition-shadow"
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        openReceive({
                                          id: Number(stock.products?.id),
                                          name: String(stock.products?.name ?? ''),
                                          sku: stock.products?.sku ?? null,
                                        })
                                      }}
                                    >
                                      + Receive Stock
                                    </motion.button>
                                    <motion.button
                                      type="button"
                                      whileHover={{ scale: 1.03 }}
                                      whileTap={{ scale: 0.97 }}
                                      className="px-4 py-2 text-xs font-semibold rounded-lg bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-sm shadow-rose-500/20 hover:shadow-md hover:shadow-rose-500/30 transition-shadow"
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        openConsume({
                                          id: Number(stock.products?.id),
                                          name: String(stock.products?.name ?? ''),
                                          sku: stock.products?.sku ?? null,
                                        })
                                      }}
                                    >
                                      − Consume Stock
                                    </motion.button>
                                  </div>
                                </div>

                                <StockBatchTable
                                  batches={stock.products?.stock_batches || []}
                                  defaultSupplierName={stock.suppliers?.name}
                                />
                              </div>
                            </div>
                          )
                        })()}
                      </motion.div>
                    </td>
                  </motion.tr>
                </tbody>
              )}
            </AnimatePresence>

            {filteredStocks.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-zinc-200 dark:border-zinc-700 bg-zinc-50/80 dark:bg-zinc-800/50">
                  <td colSpan={4} className="px-5 py-3.5 text-right text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                    Totals
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono font-bold text-zinc-900 dark:text-white">
                    {stats.totalCostValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono font-bold text-zinc-900 dark:text-white">
                    {stats.totalPriceValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* ── Pagination ── */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-5 py-3.5 border-t border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-800/30">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Showing <span className="font-semibold text-zinc-700 dark:text-zinc-300">{(currentPage - 1) * ITEMS_PER_PAGE + 1}</span>
              {' – '}
              <span className="font-semibold text-zinc-700 dark:text-zinc-300">{Math.min(currentPage * ITEMS_PER_PAGE, filteredStocks.length)}</span>
              {' of '}
              <span className="font-semibold text-zinc-700 dark:text-zinc-300">{filteredStocks.length}</span>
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
                        ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/30'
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
