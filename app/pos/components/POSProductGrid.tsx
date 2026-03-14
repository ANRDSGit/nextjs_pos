'use client'

import { useCart } from '@/app/pos/context/CartContext'
import { ChevronLeftIcon, ChevronRightIcon, TagIcon } from '@heroicons/react/24/outline'
import { PlusIcon } from '@heroicons/react/24/solid'
import { motion, AnimatePresence, type Variants } from 'motion/react'

interface Product {
  id: number
  name: string
  barcode: string | null
  price: number
  cost: number | null
  image: string | null
  active_offer_amount?: number | null
  total_stock: number
}

interface POSProductGridProps {
  products: Product[]
  isLoading: boolean
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
  onAddProduct?: (product: Product) => void
}

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.04, delayChildren: 0.05 },
  },
}

const cardVariants: Variants = {
  hidden: { opacity: 0, y: 16, scale: 0.95 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: 'spring' as const, stiffness: 350, damping: 26 },
  },
}

export default function POSProductGrid({ products, isLoading, currentPage, totalPages, onPageChange, onAddProduct }: POSProductGridProps) {
  const { dispatch } = useCart()

  const handleProductClick = (product: Product) => {
    if (onAddProduct) return onAddProduct(product)
    dispatch({ type: 'ADD_ITEM', payload: { ...product, applyOffer: false } })
  }

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 p-4 h-full content-start">
        {[...Array(8)].map((_, i) => (
          <div key={i} className="h-28 bg-zinc-100 dark:bg-zinc-800/60 rounded-xl animate-pulse" style={{ animationDelay: `${i * 60}ms` }} />
        ))}
      </div>
    )
  }

  if (products.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 24 }}
        className="flex flex-col items-center justify-center h-48 gap-2 text-zinc-400 dark:text-zinc-500"
      >
        <svg className="w-10 h-10 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <span className="text-sm">No products found</span>
      </motion.div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      {/* Grid Area */}
      <div className="flex-1 overflow-y-auto p-3 custom-scrollbar">
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5"
        >
          <AnimatePresence mode="popLayout">
            {products.map((product) => {
              const hasOffer = !!product.active_offer_amount
              const finalPrice = hasOffer
                ? Number(product.price) - Number(product.active_offer_amount)
                : Number(product.price)
              const inStock = product.total_stock > 0

              return (
                <motion.button
                  key={product.id}
                  variants={cardVariants}
                  whileHover={{ y: -4, transition: { duration: 0.2 } }}
                  whileTap={{ scale: 0.96 }}
                  layout
                  onClick={() => handleProductClick(product)}
                  className="group relative flex flex-col justify-between p-3 bg-white dark:bg-zinc-800/80 border border-zinc-200/80 dark:border-zinc-700/60 rounded-xl hover:border-blue-400 dark:hover:border-blue-500 hover:shadow-lg hover:shadow-blue-500/10 dark:hover:shadow-blue-500/20 text-left h-28 overflow-hidden transition-colors duration-200"
                >
                  {/* Hover glow background */}
                  <div className="absolute inset-0 bg-gradient-to-br from-blue-500/0 to-indigo-500/0 group-hover:from-blue-500/5 group-hover:to-indigo-500/5 dark:group-hover:from-blue-500/10 dark:group-hover:to-indigo-500/10 transition-all duration-300 rounded-xl pointer-events-none" />
                  
                  {/* Offer badge */}
                  {hasOffer && (
                    <motion.div
                      initial={{ x: 20, opacity: 0 }}
                      animate={{ x: 0, opacity: 1 }}
                      className="absolute top-0 right-0"
                    >
                      <div className="bg-red-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-bl-lg rounded-tr-xl">SALE</div>
                    </motion.div>
                  )}

                  <div className="w-full min-w-0">
                    <h3 className="text-xs font-semibold text-zinc-800 dark:text-zinc-100 line-clamp-2 leading-snug mb-0.5 group-hover:text-blue-700 dark:group-hover:text-blue-300 transition-colors duration-200">
                      {product.name}
                    </h3>
                    <p className="text-[10px] text-zinc-400 dark:text-zinc-500 truncate">{product.barcode || '—'}</p>
                  </div>

                  <div className="flex justify-between items-end w-full">
                    <div className="flex flex-col min-w-0">
                      {hasOffer && (
                        <span className="text-[10px] text-red-400 line-through leading-none">
                          Rs. {Number(product.price).toFixed(2)}
                        </span>
                      )}
                      <span className="text-sm font-bold text-blue-600 dark:text-blue-400 leading-tight">
                        Rs. {finalPrice.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div className="flex flex-col items-end shrink-0">
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                        inStock
                          ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400'
                          : 'bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400'
                      }`}>
                        {inStock ? product.total_stock : 'Out'}
                      </span>
                    </div>
                  </div>

                  {/* Add icon overlay on hover */}
                  <div className="absolute bottom-2 right-2 w-5 h-5 rounded-full bg-blue-500 dark:bg-blue-600 flex items-center justify-center opacity-0 group-hover:opacity-100 translate-y-1 group-hover:translate-y-0 transition-all duration-200 shadow-sm">
                    <PlusIcon className="w-3 h-3 text-white" />
                  </div>
                </motion.button>
              )
            })}
          </AnimatePresence>
        </motion.div>
      </div>

      {/* Pagination Toolbar */}
      <div className="px-4 py-2.5 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-sm border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
        <div className="text-xs text-zinc-400 dark:text-zinc-500 font-mono">
          Page <span className="text-zinc-700 dark:text-zinc-300 font-semibold">{currentPage}</span> / {totalPages}
        </div>
        <div className="flex items-center gap-0.5">
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            disabled={currentPage === 1}
            onClick={() => onPageChange(currentPage - 1)}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors duration-150"
          >
            <ChevronLeftIcon className="w-3.5 h-3.5" />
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
                    : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                {currentPage === p && (
                  <motion.div
                    layoutId="grid-active-page"
                    className="absolute inset-0 bg-blue-600 rounded-lg shadow-sm shadow-blue-500/30"
                    transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                  />
                )}
                <span className="relative z-10">{p}</span>
              </motion.button>
            )
          })}
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            disabled={currentPage === totalPages}
            onClick={() => onPageChange(currentPage + 1)}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors duration-150"
          >
            <ChevronRightIcon className="w-3.5 h-3.5" />
          </motion.button>
        </div>
      </div>
    </div>
  )
}
