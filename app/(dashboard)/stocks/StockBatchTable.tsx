'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { Calendar, Hash, Truck, ChevronLeft, ChevronRight } from 'lucide-react'

export interface StockBatch {
  id: number
  batch_reference: string | null
  received_at: string
  remaining_quantity: number
  unit_cost: string | number
  unit_price: string | number
  suppliers?: {
    name: string
  } | null
}

interface StockBatchTableProps {
  batches: StockBatch[]
  defaultSupplierName?: string
}

const ITEMS_PER_PAGE = 5

export default function StockBatchTable({ batches, defaultSupplierName }: StockBatchTableProps) {
  const [currentPage, setCurrentPage] = useState(1)

  // Calculate totals for ALL batches
  const totalCost = batches.reduce((sum, batch) => sum + (Number(batch.unit_cost) * batch.remaining_quantity), 0)
  const totalPrice = batches.reduce((sum, batch) => sum + (Number(batch.unit_price) * batch.remaining_quantity), 0)
  const totalQty = batches.reduce((sum, batch) => sum + batch.remaining_quantity, 0)

  // Pagination
  const totalPages = Math.ceil(batches.length / ITEMS_PER_PAGE)
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE
  const visibleBatches = batches.slice(startIndex, startIndex + ITEMS_PER_PAGE)

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage)
    }
  }

  if (batches.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex flex-col items-center justify-center py-8 text-zinc-400"
      >
        <div className="w-10 h-10 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mb-2">
          <Hash className="w-5 h-5" />
        </div>
        <p className="text-sm">No batch details available</p>
      </motion.div>
    )
  }

  return (
    <div>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-800/20">
            <th className="px-4 py-2.5 text-left text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              <span className="inline-flex items-center gap-1.5">
                <Hash className="w-3 h-3" /> Batch Ref
              </span>
            </th>
            <th className="px-4 py-2.5 text-left text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              <span className="inline-flex items-center gap-1.5">
                <Truck className="w-3 h-3" /> Supplier
              </span>
            </th>
            <th className="px-4 py-2.5 text-left text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3 h-3" /> Received
              </span>
            </th>
            <th className="px-4 py-2.5 text-right text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Qty</th>
            <th className="px-4 py-2.5 text-right text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Cost</th>
            <th className="px-4 py-2.5 text-right text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Price</th>
          </tr>
        </thead>
        <tbody>
          <AnimatePresence mode="popLayout" initial={false}>
            {visibleBatches.map((batch) => (
              <motion.tr
                key={batch.id}
                layout="position"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="border-b border-zinc-100 dark:border-zinc-800 hover:bg-zinc-50/50 dark:hover:bg-zinc-800/20 transition-colors"
              >
                <td className="px-4 py-2.5">
                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 ring-1 ring-indigo-200/40 dark:ring-indigo-800/30">
                    {batch.batch_reference || '—'}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-zinc-600 dark:text-zinc-400 text-xs">
                  {batch.suppliers?.name || defaultSupplierName || '—'}
                </td>
                <td className="px-4 py-2.5 text-zinc-500 dark:text-zinc-400 text-xs">
                  {new Date(batch.received_at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
                </td>
                <td className="px-4 py-2.5 text-right">
                  <span className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">
                    {batch.remaining_quantity}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-right font-mono text-zinc-500 dark:text-zinc-400 text-xs">
                  {Number(batch.unit_cost).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
                <td className="px-4 py-2.5 text-right font-mono text-zinc-500 dark:text-zinc-400 text-xs">
                  {Number(batch.unit_price).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
              </motion.tr>
            ))}
          </AnimatePresence>
        </tbody>
        <tfoot>
          <tr className="bg-zinc-50/80 dark:bg-zinc-800/30 border-t border-zinc-200 dark:border-zinc-700">
            <td colSpan={3} className="px-4 py-2.5 text-right text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              All Batches Total
            </td>
            <td className="px-4 py-2.5 text-right font-mono font-bold text-zinc-800 dark:text-zinc-200">
              {totalQty}
            </td>
            <td className="px-4 py-2.5 text-right font-mono font-bold text-zinc-800 dark:text-zinc-200 text-xs">
              {totalCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </td>
            <td className="px-4 py-2.5 text-right font-mono font-bold text-zinc-800 dark:text-zinc-200 text-xs">
              {totalPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </td>
          </tr>
        </tfoot>
      </table>

      {totalPages > 1 && (
        <div className="flex items-center justify-between px-4 py-2.5 bg-zinc-50/50 dark:bg-zinc-800/20 border-t border-zinc-100 dark:border-zinc-800">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {startIndex + 1}–{Math.min(startIndex + ITEMS_PER_PAGE, batches.length)} of {batches.length}
          </span>
          <div className="flex items-center gap-1">
            <motion.button
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.92 }}
              onClick={(e) => { e.stopPropagation(); handlePageChange(currentPage - 1) }}
              disabled={currentPage === 1}
              className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </motion.button>
            {Array.from({ length: totalPages }, (_, i) => (
              <motion.button
                key={i + 1}
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={(e) => { e.stopPropagation(); handlePageChange(i + 1) }}
                className={`w-6 h-6 rounded-md text-xs font-semibold transition-all ${
                  currentPage === i + 1
                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/30'
                    : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                {i + 1}
              </motion.button>
            ))}
            <motion.button
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.92 }}
              onClick={(e) => { e.stopPropagation(); handlePageChange(currentPage + 1) }}
              disabled={currentPage === totalPages}
              className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </motion.button>
          </div>
        </div>
      )}
    </div>
  )
}
