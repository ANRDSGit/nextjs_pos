'use client'

import { useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { PlusCircleIcon } from '@heroicons/react/24/outline'
import { motion, AnimatePresence, type Variants } from 'motion/react'

interface Product {
  id: number
  name: string
  barcode: string | null
  price: number
  cost: number | null
  total_stock: number
  active_offer_amount?: number | null
  has_variations?: boolean
  variations_count?: number
}

interface POSProductListProps {
  products: Product[]
  isLoading: boolean
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
  selectedIndex?: number
  onAddProduct?: (product: Product) => void
}

const rowVariants: Variants = {
  hidden: { opacity: 0, x: -12 },
  visible: (i: number) => ({
    opacity: 1,
    x: 0,
    transition: { type: 'spring' as const, stiffness: 400, damping: 28, delay: i * 0.03 },
  }),
  exit: { opacity: 0, x: 12, transition: { duration: 0.15 } },
}

export default function POSProductList({ products, isLoading, currentPage, totalPages, onPageChange, selectedIndex = -1, onAddProduct }: POSProductListProps) {
  const selectedRowRef = useRef<HTMLTableRowElement>(null)
  const router = useRouter()

  const handleRowClick = (product: Product) => {
    if (onAddProduct) {
      onAddProduct(product)
      return
    }
    const variationsCount = Number((product as any)?.variations_count ?? 0)
    const hasVariations = Boolean((product as any)?.has_variations) || variationsCount > 0
    if (hasVariations) router.push(`/pos/product/${product.id}`)
  }

  useEffect(() => {
    if (selectedIndex >= 0 && selectedRowRef.current) {
      selectedRowRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }, [selectedIndex])

  return (
    <div className="flex flex-col h-full bg-white dark:bg-zinc-900 rounded-b-none">
      <div className="flex-1 overflow-auto custom-scrollbar">
        <table className="w-full text-sm text-left">
          <thead className="text-[11px] text-zinc-500 dark:text-zinc-400 uppercase tracking-wider bg-zinc-50/90 dark:bg-zinc-800/90 sticky top-0 z-10 border-b border-zinc-200/80 dark:border-zinc-700/80 backdrop-blur-sm">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Product</th>
              <th className="px-3 py-2.5 w-20 text-center font-semibold">Stock</th>
              <th className="px-3 py-2.5 w-36 text-right font-semibold">Price</th>
              <th className="px-3 py-2.5 w-16 text-center font-semibold">Add</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              [...Array(6)].map((_, i) => (
                <tr key={i} className="border-b border-zinc-100 dark:border-zinc-800/80">
                  <td className="px-4 py-3">
                    <div className="h-4 bg-zinc-100 dark:bg-zinc-800 rounded-md w-3/4 animate-pulse" style={{ animationDelay: `${i * 80}ms` }} />
                    <div className="h-3 bg-zinc-100 dark:bg-zinc-800 rounded-md w-1/3 mt-1.5 animate-pulse" style={{ animationDelay: `${i * 80 + 40}ms` }} />
                  </td>
                  <td className="px-3 py-3"><div className="h-5 bg-zinc-100 dark:bg-zinc-800 rounded-full w-10 mx-auto animate-pulse" /></td>
                  <td className="px-3 py-3"><div className="h-4 bg-zinc-100 dark:bg-zinc-800 rounded-md w-20 ml-auto animate-pulse" /></td>
                  <td className="px-3 py-3"><div className="h-7 bg-zinc-100 dark:bg-zinc-800 rounded-lg w-12 mx-auto animate-pulse" /></td>
                </tr>
              ))
            ) : products.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-12 text-center">
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                    className="flex flex-col items-center gap-2 text-zinc-400"
                  >
                    <svg className="w-10 h-10 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <span className="text-sm">No products found</span>
                  </motion.div>
                </td>
              </tr>
            ) : (
              <AnimatePresence mode="popLayout">
                {products.map((product, index) => {
                  const isSelected = index === selectedIndex
                  const price = Number(product.price) || 0
                  const offer = product.active_offer_amount != null ? Number(product.active_offer_amount) : 0
                  const clampedOffer = Math.min(Math.max(offer, 0), price)
                  const discountedPrice = Math.max(price - clampedOffer, 0)
                  const inStock = product.total_stock > 0

                  return (
                    <motion.tr
                      key={product.id}
                      ref={isSelected ? selectedRowRef : null}
                      custom={index}
                      variants={rowVariants}
                      initial="hidden"
                      animate="visible"
                      exit="exit"
                      layout
                      onClick={() => handleRowClick(product)}
                      className={`cursor-pointer border-b border-zinc-100 dark:border-zinc-800/60 group ${
                        isSelected
                          ? 'bg-blue-50/80 dark:bg-blue-900/25'
                          : 'hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40'
                      }`}
                    >
                      <td className="px-4 py-2.5 relative">
                        {/* Selection indicator bar */}
                        <AnimatePresence>
                          {isSelected && (
                            <motion.div
                              layoutId="product-selection"
                              className="absolute left-0 top-1 bottom-1 w-[3px] rounded-r-full bg-blue-500"
                              initial={{ scaleY: 0 }}
                              animate={{ scaleY: 1 }}
                              exit={{ scaleY: 0 }}
                              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                            />
                          )}
                        </AnimatePresence>
                        <div className={`text-sm font-medium leading-snug transition-colors duration-150 ${isSelected ? 'text-blue-700 dark:text-blue-300' : 'text-zinc-800 dark:text-zinc-100 group-hover:text-blue-600 dark:group-hover:text-blue-400'}`}>
                          {product.name}
                        </div>
                        {product.barcode && (
                          <div className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-0.5 font-mono">{product.barcode}</div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <motion.span
                          initial={{ scale: 0.8 }}
                          animate={{ scale: 1 }}
                          className={`inline-flex items-center justify-center min-w-[2rem] px-1.5 py-0.5 text-[11px] font-bold rounded-full ${
                            inStock
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                              : 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400'
                          }`}
                        >
                          {product.total_stock}
                        </motion.span>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {offer > 0 ? (
                          <div className="flex flex-col items-end">
                            <span className="text-[10px] text-red-400 line-through leading-none">{price.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                            <motion.span
                              key={discountedPrice}
                              initial={{ opacity: 0.5, y: 4 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="text-sm font-bold text-blue-600 dark:text-blue-400"
                            >
                              {discountedPrice.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                            </motion.span>
                          </div>
                        ) : (
                          <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">{price.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <motion.button
                          type="button"
                          whileHover={{ scale: 1.15 }}
                          whileTap={{ scale: 0.85 }}
                          onClick={(e) => { e.stopPropagation(); onAddProduct?.(product) }}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 hover:bg-blue-500 hover:text-white dark:hover:bg-blue-600 dark:hover:text-white transition-colors duration-150"
                        >
                          <PlusCircleIcon className="w-5 h-5" />
                        </motion.button>
                      </td>
                    </motion.tr>
                  )
                })}
              </AnimatePresence>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Toolbar */}
      <div className="px-4 py-2.5 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between bg-white/80 dark:bg-zinc-900/80 backdrop-blur-sm">
        <div className="text-xs text-zinc-400 dark:text-zinc-500 font-mono">
          Page <span className="text-zinc-700 dark:text-zinc-200 font-semibold">{currentPage}</span> / {totalPages}
        </div>
        <div className="flex items-center gap-0.5">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            disabled={currentPage === 1}
            onClick={() => onPageChange(currentPage - 1)}
            className="px-2.5 py-1 rounded-lg text-xs font-medium bg-zinc-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors duration-150"
          >
            ←
          </motion.button>
          {[...Array(Math.min(5, totalPages))].map((_, i) => {
            const p = i + 1
            return (
              <motion.button
                key={p}
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => onPageChange(p)}
                className={`w-7 h-7 flex items-center justify-center text-xs rounded-lg font-medium transition-colors duration-150 relative ${
                  currentPage === p
                    ? 'text-white'
                    : 'bg-zinc-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-700'
                }`}
              >
                {currentPage === p && (
                  <motion.div
                    layoutId="active-page"
                    className="absolute inset-0 bg-blue-600 rounded-lg shadow-sm shadow-blue-500/30"
                    transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                  />
                )}
                <span className="relative z-10">{p}</span>
              </motion.button>
            )
          })}
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            disabled={currentPage === totalPages}
            onClick={() => onPageChange(currentPage + 1)}
            className="px-2.5 py-1 rounded-lg text-xs font-medium bg-zinc-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors duration-150"
          >
            →
          </motion.button>
        </div>
      </div>
    </div>
  )
}
