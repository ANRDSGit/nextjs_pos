'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { getOffers, GetOffersParams, deleteOffer, setOfferActive } from '@/app/actions/offers'
import OfferFormModal from '@/app/offers/components/OfferFormModal'
import DeleteConfirmationModal from '@/app/components/DeleteConfirmationModal'
import { AnimatedInput } from '@/components/ui/animated-input'
import { motion, AnimatePresence } from 'motion/react'
import { toast } from 'sonner'
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  Power,
  Percent,
  DollarSign,
  CheckCircle2,
  XCircle,
  X,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Gift,
  Tag,
  Package,
  Calendar,
  CalendarClock,
  Sparkles,
} from 'lucide-react'

interface OffersTableProps {
  products: any[]
  categories: any[]
}

export default function OffersTable({ products, categories }: OffersTableProps) {
  const [offers, setOffers] = useState<any[]>([])
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  })
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState<GetOffersParams>({
    page: 1,
    limit: 10,
    search: '',
  })
  const [searchTerm, setSearchTerm] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)

  // Modals
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [isToggleOpen, setIsToggleOpen] = useState(false)
  const [selectedOffer, setSelectedOffer] = useState<any>(null)
  const [toggleTarget, setToggleTarget] = useState<{ id: number; title: string; nextActive: boolean } | null>(null)

  const lastFetchKeyRef = useRef<string>('')

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      setFilters((prev) => {
        const prevSearch = String(prev.search ?? '')
        const nextSearch = String(searchTerm ?? '')
        if (prevSearch === nextSearch && prev.page === 1) return prev
        return { ...prev, search: nextSearch, page: 1 }
      })
    }, 500)
    return () => clearTimeout(delayDebounceFn)
  }, [searchTerm])

  const fetchOffers = useCallback(async () => {
    setLoading(true)
    try {
      const result = await getOffers(filters)
      if (result.success && result.offers) {
        setOffers(result.offers)
        if (result.pagination) setPagination(result.pagination)
      }
    } catch (error) {
      console.error('Failed to fetch offers', error)
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    const key = [String(filters.page ?? ''), String(filters.limit ?? ''), String(filters.search ?? '')].join('|')
    if (key === lastFetchKeyRef.current) return
    lastFetchKeyRef.current = key
    fetchOffers()
  }, [filters, fetchOffers])

  const handlePageChange = (newPage: number) => {
    if (newPage > 0 && newPage <= pagination.totalPages) {
      setFilters((prev) => ({ ...prev, page: newPage }))
    }
  }

  const handleCreate = () => {
    setSelectedOffer(null)
    setIsFormOpen(true)
  }

  const handleEdit = (offer: any) => {
    setSelectedOffer(offer)
    setIsFormOpen(true)
  }

  const handleDeleteClick = (offer: any) => {
    setSelectedOffer(offer)
    setIsDeleteOpen(true)
  }

  const handleToggleClick = (offer: any) => {
    const isActive = !!offer?.is_active
    setToggleTarget({ id: Number(offer.id), title: String(offer.title || ''), nextActive: !isActive })
    setIsToggleOpen(true)
  }

  const handleDeleteConfirm = async () => {
    if (selectedOffer) {
      const res = await deleteOffer(selectedOffer.id)
      if (res.success) {
        toast.success('Offer deleted successfully')
        fetchOffers()
        setIsDeleteOpen(false)
        setSelectedOffer(null)
      } else {
        toast.error('Failed to delete offer')
      }
    }
  }

  const handleToggleConfirm = async () => {
    if (!toggleTarget) return
    const res = await setOfferActive(toggleTarget.id, toggleTarget.nextActive)
    if (res.success) {
      toast.success(`Offer ${toggleTarget.nextActive ? 'activated' : 'deactivated'} successfully`)
      fetchOffers()
    } else {
      toast.error(res.error || 'Failed to update offer')
    }
  }

  const handleCloseForm = () => {
    setIsFormOpen(false)
    setSelectedOffer(null)
    fetchOffers()
  }

  // Compute stats from current data
  const activeOffers = offers.filter((o) => o.is_active).length
  const inactiveOffers = offers.filter((o) => !o.is_active).length
  const percentageOffers = offers.filter((o) => o.offer_type === 'percentage').length
  const fixedOffers = offers.filter((o) => o.offer_type === 'fixed').length

  // Animation variants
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

  return (
    <motion.div
      className="space-y-6"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Hero Header */}
      <motion.div variants={itemVariants} className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-pink-600 via-rose-600 to-red-700 p-6 shadow-xl shadow-pink-500/10">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wNSI+PHBhdGggZD0iTTM2IDM0djItSDJ2LTJoMzR6bTAtMzBoMnYyOGgtMlY0em0tNCA0aDJ2MjRoLTJWOHptLTQgNGgydjE2aC0yVjEyem0tNCAwaDJ2MTZoLTJWMTJ6Ii8+PC9nPjwvZz48L3N2Zz4=')] opacity-30" />
        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-4">
            <motion.div
              initial={{ scale: 0, rotate: -180 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', delay: 0.2, stiffness: 200 }}
              className="p-3 rounded-xl bg-white/15 backdrop-blur-sm shadow-inner"
            >
              <Sparkles className="w-7 h-7 text-white" strokeWidth={1.5} />
            </motion.div>
            <div>
              <motion.h1
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.15 }}
                className="text-2xl font-bold text-white"
              >
                Offers & Promotions
              </motion.h1>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.25 }}
                className="text-pink-100/80 text-sm mt-0.5"
              >
                Create and manage special offers and discounts
              </motion.p>
            </div>
          </div>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleCreate}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white text-sm font-semibold rounded-xl transition-all duration-200 border border-white/20 shadow-lg shadow-black/10"
          >
            <Plus className="w-4.5 h-4.5" strokeWidth={2} />
            New Offer
          </motion.button>
        </div>
      </motion.div>

      {/* Stats Cards */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Offers', value: pagination.total, icon: Gift, gradient: 'from-violet-500 to-purple-400' },
          { label: 'Active', value: activeOffers, icon: CheckCircle2, gradient: 'from-emerald-500 to-teal-400' },
          { label: 'Percentage', value: percentageOffers, icon: Percent, gradient: 'from-blue-500 to-cyan-400' },
          { label: 'Fixed Amount', value: fixedOffers, icon: DollarSign, gradient: 'from-amber-500 to-orange-400' },
        ].map((stat) => (
          <motion.div
            key={stat.label}
            variants={cardVariants}
            whileHover={{ y: -2, transition: { duration: 0.2 } }}
            className="relative overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-700/50 bg-white dark:bg-zinc-900 p-4 shadow-sm"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">{stat.label}</p>
                <p className="text-2xl font-bold text-zinc-900 dark:text-white mt-1">{stat.value.toLocaleString()}</p>
              </div>
              <div className={`p-2 rounded-lg bg-gradient-to-br ${stat.gradient} shadow-lg`}>
                <stat.icon className="w-4 h-4 text-white" strokeWidth={2} />
              </div>
            </div>
            <div className={`absolute -bottom-4 -right-4 w-20 h-20 rounded-full bg-gradient-to-br ${stat.gradient} opacity-[0.07]`} />
          </motion.div>
        ))}
      </motion.div>

      {/* Search & Toolbar */}
      <motion.div variants={itemVariants} className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-700/50 p-4">
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
          {/* Animated Search */}
          <div className={`relative transition-all duration-300 ease-out ${searchFocused ? 'sm:w-96' : 'sm:w-72'} w-full`}>
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none z-20">
              <Search className={`w-4 h-4 transition-colors duration-200 ${searchFocused ? 'text-emerald-600' : 'text-zinc-500'}`} />
            </div>
            <AnimatedInput
              type="text"
              placeholders={[
                "Search offers...",
                "Find by title...",
                "Search by type...",
                "Filter offers..."
              ]}
              className="pl-10 pr-10 py-2.5 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800/50 text-zinc-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none transition-all duration-200 shadow-sm"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 z-20"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Spacer */}
          <div className="flex-1" />
        </div>
      </motion.div>

      {/* Table */}
      <motion.div variants={itemVariants} className="flex-1 min-h-0 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-700/50 overflow-hidden flex flex-col shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-24 flex-1">
            <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
          </div>
        ) : offers.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center justify-center py-24 text-zinc-500 dark:text-zinc-400 flex-1"
          >
            <Gift className="w-16 h-16 mb-4 opacity-30" />
            <p className="text-lg font-medium text-zinc-600 dark:text-zinc-300">No offers found</p>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">Try adjusting your search or create a new offer</p>
          </motion.div>
        ) : (
          <div className="flex-1 overflow-auto">
            <div className="divide-y divide-zinc-200 dark:divide-zinc-700">
              {/* Header Row */}
              <div className="flex items-center gap-4 px-5 py-3 bg-zinc-100/80 dark:bg-zinc-800/30 text-[11px] font-bold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider sticky top-0 z-10 border-b border-zinc-200 dark:border-zinc-700">
                <div className="w-10" />
                <div className="flex-1 min-w-[160px]">Title</div>
                <div className="w-36 hidden sm:block">Type</div>
                <div className="w-28 hidden md:block">Applied To</div>
                <div className="w-44 hidden lg:block">Validity</div>
                <div className="w-24 text-center">Status</div>
                <div className="w-32 text-right">Actions</div>
              </div>

              {/* Offer Rows */}
              <AnimatePresence mode="popLayout">
                {offers.map((offer, index) => {
                  const productCount = offer.offer_product?.length ?? 0
                  const categoryCount = offer.offer_product_category?.length ?? 0

                  return (
                    <motion.div
                      key={offer.id}
                      layout
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 10 }}
                      transition={{ delay: index * 0.03, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                      className="flex items-center gap-4 px-5 py-3.5 hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition-colors group"
                    >
                      {/* Icon */}
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-100 to-purple-100 dark:from-violet-500/10 dark:to-purple-500/10 flex items-center justify-center flex-shrink-0 border border-violet-300/60 dark:border-violet-800/30">
                        {offer.offer_type === 'percentage' ? (
                          <Percent className="w-4.5 h-4.5 text-violet-700 dark:text-violet-400" strokeWidth={1.8} />
                        ) : (
                          <DollarSign className="w-4.5 h-4.5 text-violet-700 dark:text-violet-400" strokeWidth={1.8} />
                        )}
                      </div>

                      {/* Title & Description */}
                      <div className="flex-1 min-w-[160px]">
                        <h3 className="text-sm font-bold text-zinc-900 dark:text-white truncate group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                          {offer.title}
                        </h3>
                        {offer.description && (
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5 max-w-[280px]">
                            {offer.description}
                          </p>
                        )}
                      </div>

                      {/* Type */}
                      <div className="w-36 hidden sm:block">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800/60 px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-transparent capitalize">
                          {offer.offer_type === 'percentage' ? (
                            <Percent className="w-3 h-3 flex-shrink-0 opacity-60" />
                          ) : (
                            <DollarSign className="w-3 h-3 flex-shrink-0 opacity-60" />
                          )}
                          {offer.offer_type}
                          {offer.bulk_offer ? ` · ${offer.bulk_offer}${offer.offer_type === 'percentage' ? '%' : ''}` : ''}
                        </span>
                      </div>

                      {/* Applied To */}
                      <div className="w-28 hidden md:block">
                        <div className="flex flex-col gap-0.5">
                          {productCount > 0 && (
                            <span className="inline-flex items-center gap-1 text-xs text-zinc-600 dark:text-zinc-400">
                              <Package className="w-3 h-3 opacity-60" />
                              {productCount} product{productCount !== 1 ? 's' : ''}
                            </span>
                          )}
                          {categoryCount > 0 && (
                            <span className="inline-flex items-center gap-1 text-xs text-zinc-600 dark:text-zinc-400">
                              <Tag className="w-3 h-3 opacity-60" />
                              {categoryCount} categor{categoryCount !== 1 ? 'ies' : 'y'}
                            </span>
                          )}
                          {productCount === 0 && categoryCount === 0 && (
                            <span className="text-xs italic text-zinc-400 dark:text-zinc-500">None</span>
                          )}
                        </div>
                      </div>

                      {/* Validity */}
                      <div className="w-44 hidden lg:block">
                        <div className="flex flex-col gap-0.5">
                          <span className="inline-flex items-center gap-1 text-xs text-zinc-600 dark:text-zinc-400" suppressHydrationWarning>
                            <Calendar className="w-3 h-3 opacity-60" />
                            {new Date(offer.start_date).toLocaleDateString()}
                          </span>
                          {offer.expiration_date ? (
                            <span className="inline-flex items-center gap-1 text-xs text-zinc-500 dark:text-zinc-500" suppressHydrationWarning>
                              <CalendarClock className="w-3 h-3 opacity-60" />
                              to {new Date(offer.expiration_date).toLocaleDateString()}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-500">
                              <Sparkles className="w-3 h-3 opacity-60" />
                              No expiry
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Status */}
                      <div className="w-24 text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider rounded-lg ${
                            offer.is_active
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                              : 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                          }`}
                        >
                          {offer.is_active ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <XCircle className="w-3 h-3" />
                          )}
                          {offer.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </div>

                      {/* Actions */}
                      <div className="w-32 flex items-center justify-end gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200">
                        <button
                          onClick={() => handleEdit(offer)}
                          className="p-2 rounded-lg text-zinc-400 hover:text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors"
                          title="Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleToggleClick(offer)}
                          className={`p-2 rounded-lg transition-colors ${
                            offer.is_active
                              ? 'text-zinc-400 hover:text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-900/20'
                              : 'text-zinc-400 hover:text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-900/20'
                          }`}
                          title={offer.is_active ? 'Deactivate' : 'Activate'}
                        >
                          <Power className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteClick(offer)}
                          className="p-2 rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </motion.div>
                  )
                })}
              </AnimatePresence>
            </div>
          </div>
        )}
      </motion.div>

      {/* Pagination */}
      {!loading && offers.length > 0 && (
        <motion.div variants={itemVariants} className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-700/50 px-5 py-3.5 flex items-center justify-between">
          <span className="text-sm text-zinc-700 dark:text-zinc-300">
            <span className="font-bold text-zinc-900 dark:text-zinc-200">{pagination.total}</span> offers
            {' · '}
            Page <span className="font-bold text-zinc-900 dark:text-zinc-200">{pagination.page}</span> of {pagination.totalPages}
          </span>
          <div className="flex gap-2 items-center">
            <div className="text-xs text-zinc-600 dark:text-zinc-400 mr-2 flex items-center gap-2 font-medium">
              Show
              <select
                value={pagination.limit}
                onChange={(e) => setFilters((prev) => ({ ...prev, limit: Number(e.target.value), page: 1 }))}
                className="bg-white dark:bg-zinc-800/50 border border-zinc-300 dark:border-zinc-700 rounded-lg px-2 py-1.5 outline-none focus:ring-2 focus:ring-emerald-500/20 text-zinc-800 dark:text-zinc-200 text-sm shadow-sm"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>

            <button
              onClick={() => handlePageChange(pagination.page - 1)}
              disabled={pagination.page <= 1}
              className="p-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-400 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-zinc-100 dark:hover:bg-zinc-800/50 transition-colors shadow-sm"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <span className="px-3 py-1.5 text-sm font-bold bg-emerald-100 dark:bg-emerald-900/20 text-emerald-800 dark:text-emerald-400 rounded-lg min-w-[2.5rem] text-center border border-emerald-200 dark:border-transparent">
              {pagination.page}
            </span>

            <button
              onClick={() => handlePageChange(pagination.page + 1)}
              disabled={pagination.page >= pagination.totalPages}
              className="p-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-400 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-zinc-100 dark:hover:bg-zinc-800/50 transition-colors shadow-sm"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}

      <OfferFormModal
        isOpen={isFormOpen}
        onClose={handleCloseForm}
        offer={selectedOffer}
        products={products}
        categories={categories}
      />

      <DeleteConfirmationModal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleDeleteConfirm}
        title="Delete Offer"
        message={`Are you sure you want to delete ${selectedOffer?.title}? This action cannot be undone.`}
      />

      <DeleteConfirmationModal
        isOpen={isToggleOpen}
        onClose={() => {
          setIsToggleOpen(false)
          setToggleTarget(null)
        }}
        onConfirm={handleToggleConfirm}
        title={toggleTarget?.nextActive ? 'Activate Offer' : 'Deactivate Offer'}
        message={
          toggleTarget?.nextActive
            ? `Activate ${toggleTarget?.title || 'this offer'}? It will be applied when calculating discounts.`
            : `Deactivate ${toggleTarget?.title || 'this offer'}? It will stop applying to POS and order calculations.`
        }
        confirmText={toggleTarget?.nextActive ? 'Activate' : 'Deactivate'}
        confirmingText="Updating..."
        variant={toggleTarget?.nextActive ? 'success' : 'warning'}
      />
    </motion.div>
  )
}
