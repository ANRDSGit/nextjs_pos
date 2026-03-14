
'use client'

import { useState, useEffect, useCallback, useRef, Fragment } from 'react'
import { getProducts, GetProductsParams, deleteProduct, getProduct, setProductActive } from '@/app/actions/products'
import { getSupplierSelectOptions } from '@/app/actions/suppliers'
import ProductFormModal from '@/app/products/components/ProductFormModal'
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
  Package,
  CheckCircle2,
  AlertTriangle,
  Filter,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  LayoutGrid,
  List,
  Loader2,
  Image as ImageIcon,
  Tag,
  Layers,
  SlidersHorizontal,
} from 'lucide-react'

function getImageUrls(images: any[]): string[] {
  if (!Array.isArray(images)) return []
  return images
    .map((img) => String(img?.image_url ?? '').trim())
    .filter(Boolean)
}

function getAttrSummary(v: any) {
  const parts = [v?.size, v?.color, v?.material].map((x) => String(x ?? '').trim()).filter(Boolean)
  return parts.length ? parts.join(' · ') : null
}

/** A product has "real" variations only if it has 2+ variation records, or 1 with actual attributes */
function hasRealVariations(variations: any[]): boolean {
  if (variations.length <= 1) {
    if (variations.length === 0) return false
    const v = variations[0]
    const size = String(v?.size ?? '').trim()
    const color = String(v?.color ?? '').trim()
    const material = String(v?.material ?? '').trim()
    return size.length > 0 || color.length > 0 || material.length > 0
  }
  return true
}

/** Build carousel slides - first slide is main product, rest are variations with real images */
function buildCarouselSlides(product: any, variations: any[]): { image: string | null; label: string | null; price?: string }[] {
  const productImages = getImageUrls(product?.images)
  const slides: { image: string | null; label: string | null; price?: string }[] = [
    { image: productImages[0] || null, label: null },
  ]

  if (hasRealVariations(variations)) {
    for (const v of variations) {
      const vImages = getImageUrls(v?.images)
      const attrs = getAttrSummary(v)
      const price = v?.selling_price && Number(v.selling_price) > 0
        ? `Rs. ${Number(v.selling_price).toLocaleString()}`
        : undefined
      slides.push({
        image: vImages[0] || productImages[0] || null,
        label: attrs || v?.sku || null,
        price,
      })
    }
  }

  return slides
}

/* ============================================================
   ProductCard - grid card with variation carousel
   ============================================================ */
interface ProductCardProps {
  product: any
  images: string[]
  variations: any[]
  slides: { image: string | null; label: string | null; price?: string }[]
  isCarousel: boolean
  index: number
  onEdit: (p: any) => void
  onToggle: (p: any) => void
  onDelete: (p: any) => void
}

function ProductCard({ product, images, variations, slides, isCarousel, index, onEdit, onToggle, onDelete }: ProductCardProps) {
  const [activeSlide, setActiveSlide] = useState(0)

  const goNext = useCallback((e: React.MouseEvent) => {
    e.stopPropagation()
    setActiveSlide((prev) => (prev + 1) % slides.length)
  }, [slides.length])

  const goPrev = useCallback((e: React.MouseEvent) => {
    e.stopPropagation()
    setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length)
  }, [slides.length])

  const slide = slides[activeSlide] ?? slides[0]

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ delay: index * 0.03, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
      className="group relative bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200 dark:border-zinc-700 overflow-hidden shadow-sm hover:shadow-xl hover:shadow-zinc-900/5 dark:hover:shadow-black/20 transition-shadow duration-300"
    >
      {/* Image / Carousel Area */}
      <div className="relative aspect-square bg-zinc-100 dark:bg-zinc-800/50 overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeSlide}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="absolute inset-0"
          >
            {slide?.image ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={slide.image}
                alt={product.name}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <ImageIcon className="w-12 h-12 text-zinc-300 dark:text-zinc-600" />
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Variation label overlay — sits above dot indicators, hidden on hover */}
        {activeSlide > 0 && slide?.label && (
          <div className="absolute bottom-10 left-3 right-3 z-10 transition-opacity duration-200 group-hover:opacity-0">
            <div className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-black/60 backdrop-blur-sm text-white text-[11px] font-medium max-w-full">
              <Layers className="w-3 h-3 flex-shrink-0" />
              <span className="truncate">{slide.label}</span>
              {slide.price && (
                <span className="ml-auto flex-shrink-0 font-bold text-emerald-300">{slide.price}</span>
              )}
            </div>
          </div>
        )}

        {/* Carousel Arrows */}
        {isCarousel && (
          <>
            <button
              onClick={goPrev}
              className="absolute left-2 top-1/2 -translate-y-1/2 z-30 p-1.5 rounded-full bg-black/40 hover:bg-black/60 text-white backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity duration-200"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={goNext}
              className="absolute right-2 top-1/2 -translate-y-1/2 z-30 p-1.5 rounded-full bg-black/40 hover:bg-black/60 text-white backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity duration-200"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}

        {/* Dot indicators — hidden on hover to make room for action buttons */}
        {isCarousel && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 transition-opacity duration-200 group-hover:opacity-0">
            {slides.map((_, i) => (
              <button
                key={i}
                onClick={(e) => { e.stopPropagation(); setActiveSlide(i) }}
                className={`rounded-full transition-all duration-200 ${
                  i === activeSlide
                    ? 'w-5 h-1.5 bg-white'
                    : 'w-1.5 h-1.5 bg-white/50 hover:bg-white/80'
                }`}
              />
            ))}
          </div>
        )}

        {/* Status Badge */}
        <div className="absolute top-3 left-3 z-10">
          <span className={`inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold uppercase tracking-wider rounded-lg backdrop-blur-sm ${
            product.is_active
              ? 'bg-emerald-500/90 text-white'
              : 'bg-red-500/90 text-white'
          }`}>
            {product.is_active ? 'Active' : 'Inactive'}
          </span>
        </div>

        {/* Slide counter (top-right, replaces image count) */}
        {isCarousel && (
          <div className="absolute top-3 right-3 z-10">
            <span className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold rounded-lg bg-black/50 text-white backdrop-blur-sm">
              {activeSlide + 1}/{slides.length}
            </span>
          </div>
        )}

        {/* Action Buttons Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end justify-center pb-4 gap-2 z-20 pointer-events-none">
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => onEdit(product)}
            className="pointer-events-auto p-2.5 rounded-xl bg-white/90 text-zinc-700 hover:bg-emerald-500 hover:text-white transition-colors shadow-lg"
            title="Edit"
          >
            <Pencil className="w-4 h-4" />
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => onToggle(product)}
            className={`pointer-events-auto p-2.5 rounded-xl bg-white/90 transition-colors shadow-lg ${
              product.is_active ? 'text-amber-600 hover:bg-amber-500 hover:text-white' : 'text-emerald-600 hover:bg-emerald-500 hover:text-white'
            }`}
            title={product.is_active ? 'Deactivate' : 'Activate'}
          >
            <Power className="w-4 h-4" />
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => onDelete(product)}
            className="pointer-events-auto p-2.5 rounded-xl bg-white/90 text-red-500 hover:bg-red-500 hover:text-white transition-colors shadow-lg"
            title="Delete"
          >
            <Trash2 className="w-4 h-4" />
          </motion.button>
        </div>
      </div>

      {/* Product Info */}
      <div className="p-4">
        <div className="flex items-center gap-1.5 mb-2">
          <Tag className="w-3 h-3 text-zinc-400" />
          <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
            {product.product_categories?.name || 'Uncategorized'}
          </span>
        </div>

        <h3 className="text-sm font-bold text-zinc-900 dark:text-white leading-snug line-clamp-2 mb-2 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
          {product.name}
        </h3>

        <div className="flex items-baseline gap-2 mb-3">
          <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            Rs. {Number(product.price).toLocaleString()}
          </span>
          {product.cost > 0 && (
            <span className="text-xs text-zinc-500 dark:text-zinc-400 line-through tabular-nums">
              Rs. {Number(product.cost).toLocaleString()}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 text-[11px] text-zinc-500 dark:text-zinc-400">
          {product.barcode && (
            <span className="truncate max-w-[100px]" title={product.barcode}>
              #{product.barcode}
            </span>
          )}
          {variations.length > 0 && hasRealVariations(variations) && (
            <span className="flex items-center gap-1">
              <Layers className="w-3 h-3" />
              {variations.length} var{variations.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>
      </div>
    </motion.div>
  )
}

interface ProductsTableProps {
  categories: any[]
  stats?: {
    totalProducts: number
    activeProducts: number
    productsWithNoVariations: number
  } | null
}

export default function ProductsTable({ categories, stats }: ProductsTableProps) {
  const [products, setProducts] = useState<any[]>([])
  const [supplierOptions, setSupplierOptions] = useState<Array<{ id: number; name: string }>>([])
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 12,
    totalPages: 1
  })
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState<GetProductsParams>({
    page: 1,
    limit: 12,
    search: '',
    categoryId: undefined,
    status: 'active',
    supplierId: undefined,
  })
  const [searchTerm, setSearchTerm] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')

  const lastFetchKeyRef = useRef<string>('')
  
  // Modals
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [isToggleOpen, setIsToggleOpen] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<any>(null)
  const [toggleTarget, setToggleTarget] = useState<{ id: number; name: string; nextActive: boolean } | null>(null)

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

  const fetchProducts = async () => {
    setLoading(true)
    try {
      const result = await getProducts(filters)
      if (result.success && result.products) {
        setProducts(result.products)
        if (result.pagination) setPagination(result.pagination)
      }
    } catch (error) {
        console.error('Failed to fetch products', error)
    } finally {
        setLoading(false)
    }
  }

  useEffect(() => {
    // De-dupe identical fetches (also prevents StrictMode dev double-effect flicker)
    const key = [
      String(filters.page ?? ''),
      String(filters.limit ?? ''),
      String(filters.search ?? ''),
      String(filters.categoryId ?? ''),
      String(filters.status ?? ''),
      String(filters.supplierId ?? ''),
    ].join('|')
    if (key === lastFetchKeyRef.current) return
    lastFetchKeyRef.current = key
    fetchProducts()
  }, [filters])

  useEffect(() => {
    const loadSuppliers = async () => {
      try {
        const res = await getSupplierSelectOptions({ limit: 5000, activeOnly: false })
        if (res.success && Array.isArray((res as any).suppliers)) {
          setSupplierOptions((res as any).suppliers)
        }
      } catch { /* ignore */ }
    }
    loadSuppliers()
  }, [])

  const handlePageChange = (newPage: number) => {
    if (newPage > 0 && newPage <= pagination.totalPages) {
      setFilters(prev => ({ ...prev, page: newPage }))
    }
  }

  const handleCreate = () => {
      setSelectedProduct(null)
      setIsFormOpen(true)
  }

  const handleEdit = async (product: any) => {
    try {
      const full = await getProduct(product.id)
      setSelectedProduct(full)
    } catch {
      setSelectedProduct(product)
    }
    setIsFormOpen(true)
  }

  const handleDeleteClick = (product: any) => {
      setSelectedProduct(product)
      setIsDeleteOpen(true)
  }

  const handleToggleClick = (product: any) => {
    const isActive = !!product?.is_active
    setToggleTarget({ id: Number(product.id), name: String(product.name || ''), nextActive: !isActive })
    setIsToggleOpen(true)
  }

  const handleDeleteConfirm = async () => {
      if(selectedProduct) {
          const res = await deleteProduct(selectedProduct.id)
          if(res.success) {
              toast.success('Product deleted successfully')
              fetchProducts()
              setIsDeleteOpen(false)
              setSelectedProduct(null)
          } else {
              toast.error('Failed to delete product')
          }
      }
  }

  const handleToggleConfirm = async () => {
    if (!toggleTarget) return
    const res = await setProductActive(toggleTarget.id, toggleTarget.nextActive)
    if (res.success) {
      toast.success(`Product ${toggleTarget.nextActive ? 'activated' : 'deactivated'} successfully`)
      fetchProducts()
    } else {
      toast.error(res.error || 'Failed to update product')
    }
  }

  const handleCloseForm = () => {
    setIsFormOpen(false)
    setSelectedProduct(null)
    fetchProducts()
  }

  const activeFilterCount = [
    filters.categoryId,
    filters.supplierId,
    filters.status && filters.status !== 'active' ? filters.status : null,
  ].filter(Boolean).length

  const clearFilters = () => {
    setFilters(prev => ({ ...prev, categoryId: undefined, supplierId: undefined, status: 'active', page: 1 }))
    setSearchTerm('')
  }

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
      <motion.div variants={itemVariants} className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-700 p-6 shadow-xl shadow-blue-500/10">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wNSI+PHBhdGggZD0iTTM2IDM0djItSDJ2LTJoMzR6bTAtMzBoMnYyOGgtMlY0em0tNCA0aDJ2MjRoLTJWOHptLTQgNGgydjE2aC0yVjEyem0tNCAwaDJ2MTZoLTJWMTJ6Ii8+PC9nPjwvZz48L3N2Zz4=')] opacity-30" />
        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-4">
            <motion.div
              initial={{ scale: 0, rotate: -180 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', delay: 0.2, stiffness: 200 }}
              className="p-3 rounded-xl bg-white/15 backdrop-blur-sm shadow-inner"
            >
              <Package className="w-7 h-7 text-white" strokeWidth={1.5} />
            </motion.div>
            <div>
              <motion.h1
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.15 }}
                className="text-2xl font-bold text-white"
              >
                Products
              </motion.h1>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.25 }}
                className="text-blue-100/80 text-sm mt-0.5"
              >
                Manage your product catalog and inventory
              </motion.p>
            </div>
          </div>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setIsFormOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white text-sm font-semibold rounded-xl transition-all duration-200 border border-white/20 shadow-lg shadow-black/10"
          >
            <Plus className="w-4.5 h-4.5" strokeWidth={2} />
            New Product
          </motion.button>
        </div>
      </motion.div>

      {/* Stats Cards */}
      {stats && (
        <motion.div variants={itemVariants} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { label: 'Total Products', value: stats.totalProducts, icon: Package, color: 'blue', gradient: 'from-blue-500 to-cyan-400' },
            { label: 'Active Products', value: stats.activeProducts, icon: CheckCircle2, color: 'emerald', gradient: 'from-emerald-500 to-teal-400' },
            { label: 'No Variations', value: stats.productsWithNoVariations, icon: AlertTriangle, color: 'amber', gradient: 'from-amber-500 to-orange-400' },
          ].map((stat) => (
            <motion.div
              key={stat.label}
              variants={cardVariants}
              whileHover={{ y: -2, transition: { duration: 0.2 } }}
              className={`relative overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-700/50 bg-white dark:bg-zinc-900 p-4 shadow-sm`}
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
      )}

      {/* Search & Toolbar */}
      <motion.div variants={itemVariants} className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-700/50 p-4">
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
          {/* Animated Search */}
          <div className={`relative transition-all duration-300 ease-out ${searchFocused ? 'sm:w-96' : 'sm:w-72'} w-full`}>
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none z-20">
              <Search className={`w-4 h-4 transition-colors duration-200 ${searchFocused ? 'text-emerald-500' : 'text-zinc-400'}`} />
            </div>
            <AnimatedInput
              type="text"
              placeholders={[
                "Search by name, SKU, barcode...",
                "Find products...",
                "Search inventory...",
                "Filter by category..."
              ]}
              className="pl-10 pr-10 py-2.5 w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 outline-none transition-all duration-200"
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

          {/* Filter Toggle */}
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition-all duration-200 ${
              showFilters || activeFilterCount > 0
                ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400'
                : 'border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filters
            {activeFilterCount > 0 && (
              <span className="w-5 h-5 flex items-center justify-center text-[10px] font-bold bg-emerald-500 text-white rounded-full">
                {activeFilterCount}
              </span>
            )}
          </motion.button>

          {/* Spacer */}
          <div className="flex-1" />

          {/* View Mode Toggle */}
          <div className="flex bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl">
            {[
              { mode: 'grid' as const, icon: LayoutGrid },
              { mode: 'list' as const, icon: List },
            ].map(({ mode, icon: Icon }) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`relative p-2 rounded-lg transition-all duration-200 ${
                  viewMode === mode ? 'text-zinc-900 dark:text-white' : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {viewMode === mode && (
                  <motion.div
                    layoutId="viewModeToggle"
                    className="absolute inset-0 bg-white dark:bg-zinc-700 rounded-lg shadow-sm"
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                  />
                )}
                <Icon className="w-4 h-4 relative z-10" />
              </button>
            ))}
          </div>
        </div>

        {/* Expandable Filter Panel */}
        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className="pt-4 mt-4 border-t border-zinc-200 dark:border-zinc-700">
                <div className="flex flex-wrap gap-3 items-end">
                  {/* Category Filter */}
                  <motion.div 
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 }}
                    className="flex flex-col gap-1.5"
                  >
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                      <Layers className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                      Category
                    </label>
                    <div className="relative group">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Tag className="w-4 h-4 text-zinc-400 group-focus-within:text-emerald-500 transition-colors" />
                      </div>
                      <select
                        className={`pl-9 pr-9 py-2.5 rounded-xl border ${
                          filters.categoryId 
                            ? 'border-emerald-500/50 bg-emerald-50/50 dark:bg-emerald-900/10 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500/20' 
                            : 'border-zinc-200 dark:border-zinc-600 bg-white dark:bg-zinc-800/50 text-zinc-900 dark:text-white'
                        } text-sm font-medium outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 min-w-[180px] appearance-none cursor-pointer transition-all duration-200 hover:border-emerald-400 dark:hover:border-emerald-500 shadow-sm`}
                        value={filters.categoryId || ''}
                        onChange={(e) => setFilters(prev => ({...prev, categoryId: e.target.value ? Number(e.target.value) : undefined, page: 1}))}
                      >
                        <option value="">All Categories</option>
                        {categories.map(c => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                      <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                        <ChevronDown className={`w-4 h-4 transition-colors ${
                          filters.categoryId ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-400'
                        }`} />
                      </div>
                    </div>
                  </motion.div>

                  {/* Supplier Filter */}
                  <motion.div 
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    className="flex flex-col gap-1.5"
                  >
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                      <Package className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                      Supplier
                    </label>
                    <div className="relative group">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <SlidersHorizontal className="w-4 h-4 text-zinc-400 group-focus-within:text-blue-500 transition-colors" />
                      </div>
                      <select
                        className={`pl-9 pr-9 py-2.5 rounded-xl border ${
                          filters.supplierId 
                            ? 'border-blue-500/50 bg-blue-50/50 dark:bg-blue-900/10 text-blue-700 dark:text-blue-300 ring-2 ring-blue-500/20' 
                            : 'border-zinc-200 dark:border-zinc-600 bg-white dark:bg-zinc-800/50 text-zinc-900 dark:text-white'
                        } text-sm font-medium outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 min-w-[180px] appearance-none cursor-pointer transition-all duration-200 hover:border-blue-400 dark:hover:border-blue-500 shadow-sm`}
                        value={filters.supplierId || ''}
                        onChange={(e) => setFilters((prev) => ({ ...prev, supplierId: e.target.value ? Number(e.target.value) : undefined, page: 1 }))}
                      >
                        <option value="">All Suppliers</option>
                        {supplierOptions.map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                      <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                        <ChevronDown className={`w-4 h-4 transition-colors ${
                          filters.supplierId ? 'text-blue-600 dark:text-blue-400' : 'text-zinc-400'
                        }`} />
                      </div>
                    </div>
                  </motion.div>

                  {/* Status Filter */}
                  <motion.div 
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 }}
                    className="flex flex-col gap-1.5"
                  >
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                      <Power className="w-3 h-3 text-violet-600 dark:text-violet-400" />
                      Status
                    </label>
                    <div className="relative group">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <CheckCircle2 className="w-4 h-4 text-zinc-400 group-focus-within:text-violet-500 transition-colors" />
                      </div>
                      <select
                        className={`pl-9 pr-9 py-2.5 rounded-xl border ${
                          filters.status 
                            ? 'border-violet-500/50 bg-violet-50/50 dark:bg-violet-900/10 text-violet-700 dark:text-violet-300 ring-2 ring-violet-500/20' 
                            : 'border-zinc-200 dark:border-zinc-600 bg-white dark:bg-zinc-800/50 text-zinc-900 dark:text-white'
                        } text-sm font-medium outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-500 min-w-[140px] appearance-none cursor-pointer transition-all duration-200 hover:border-violet-400 dark:hover:border-violet-500 shadow-sm`}
                        value={filters.status || ''}
                        onChange={(e) => setFilters(prev => ({...prev, status: e.target.value, page: 1}))}
                      >
                        <option value="">All Status</option>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                      </select>
                      <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                        <ChevronDown className={`w-4 h-4 transition-colors ${
                          filters.status ? 'text-violet-600 dark:text-violet-400' : 'text-zinc-400'
                        }`} />
                      </div>
                    </div>
                  </motion.div>

                  {/* Clear Filters Button */}
                  {activeFilterCount > 0 && (
                    <motion.button
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={clearFilters}
                      className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 border border-red-200 dark:border-red-800/50 rounded-xl transition-all duration-200 shadow-sm"
                    >
                      <X className="w-4 h-4" />
                      Clear {activeFilterCount} Filter{activeFilterCount > 1 ? 's' : ''}
                    </motion.button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Products Grid / List */}
      <motion.div variants={itemVariants} className="flex-1 min-h-0">
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
          </div>
        ) : products.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center justify-center py-24 text-zinc-500 dark:text-zinc-400"
          >
            <Package className="w-16 h-16 mb-4 opacity-30" />
            <p className="text-lg font-medium text-zinc-600 dark:text-zinc-300">No products found</p>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">Try adjusting your search or filters</p>
          </motion.div>
        ) : viewMode === 'grid' ? (
          /* === GRID VIEW === */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            <AnimatePresence mode="popLayout">
              {products.map((product, index) => {
                const images = getImageUrls(product?.images)
                const variations = Array.isArray(product?.variations) ? product.variations : []
                const slides = buildCarouselSlides(product, variations)
                const isCarousel = slides.length > 1
                
                return (
                  <ProductCard
                    key={product.id}
                    product={product}
                    images={images}
                    variations={variations}
                    slides={slides}
                    isCarousel={isCarousel}
                    index={index}
                    onEdit={handleEdit}
                    onToggle={handleToggleClick}
                    onDelete={handleDeleteClick}
                  />
                )
              })}
            </AnimatePresence>
          </div>
        ) : (
          /* === LIST VIEW === */
          <div className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200 dark:border-zinc-700 overflow-hidden">
            <div className="divide-y divide-zinc-200 dark:divide-zinc-700">
              <AnimatePresence mode="popLayout">
                {products.map((product, index) => {
                  const images = getImageUrls(product?.images)
                  const mainImage = images[0]
                  const variations = Array.isArray(product?.variations) ? product.variations : []
                  
                  return (
                    <motion.div
                      key={product.id}
                      layout
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 10 }}
                      transition={{ delay: index * 0.02, duration: 0.3 }}
                      className="flex items-center gap-4 px-5 py-3.5 hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition-colors group"
                    >
                      {/* Thumbnail */}
                      <div className="w-14 h-14 rounded-xl bg-zinc-100 dark:bg-zinc-800/50 overflow-hidden flex-shrink-0 border border-zinc-200 dark:border-zinc-700">
                        {mainImage ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img src={mainImage} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <ImageIcon className="w-5 h-5 text-zinc-300 dark:text-zinc-600" />
                          </div>
                        )}
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-zinc-900 dark:text-white truncate">
                            {product.name}
                          </h3>
                          <span className={`inline-flex px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-md ${
                            product.is_active
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                              : 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                          }`}>
                            {product.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 mt-0.5 text-xs text-zinc-600 dark:text-zinc-300">
                          <span>{product.product_categories?.name || 'Uncategorized'}</span>
                          {product.barcode && <span>#{product.barcode}</span>}
                          {variations.length > 0 && hasRealVariations(variations) && (
                            <span className="flex items-center gap-1">
                              <Layers className="w-3 h-3" />
                              {variations.length} variations
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Price */}
                      <div className="text-right flex-shrink-0">
                        <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          Rs. {Number(product.price).toLocaleString()}
                        </span>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                        <button onClick={() => handleEdit(product)} className="p-2 rounded-lg text-zinc-400 hover:text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors" title="Edit">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleToggleClick(product)} className={`p-2 rounded-lg transition-colors ${product.is_active ? 'text-zinc-400 hover:text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-900/20' : 'text-zinc-400 hover:text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-900/20'}`} title={product.is_active ? 'Deactivate' : 'Activate'}>
                          <Power className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDeleteClick(product)} className="p-2 rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors" title="Delete">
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
      <motion.div variants={itemVariants} className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-700/50 px-5 py-3.5 flex items-center justify-between">
        <span className="text-sm text-zinc-600 dark:text-zinc-300">
          <span className="font-semibold text-zinc-700 dark:text-zinc-300">{pagination.total}</span> products
          {' · '}
          Page <span className="font-semibold text-zinc-700 dark:text-zinc-300">{pagination.page}</span> of {pagination.totalPages}
        </span>
        <div className="flex gap-2 items-center">
          <div className="text-xs text-zinc-500 dark:text-zinc-400 mr-2 flex items-center gap-2">
            Show
            <select 
              value={pagination.limit} 
              onChange={(e) => setFilters(prev => ({...prev, limit: Number(e.target.value), page: 1}))}
              className="bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700 rounded-lg px-2 py-1.5 outline-none focus:ring-2 focus:ring-emerald-500/20 text-zinc-800 dark:text-zinc-200 text-sm"
            >
              <option value={12}>12</option>
              <option value={24}>24</option>
              <option value={48}>48</option>
            </select>
          </div>
          
          <button
            onClick={() => handlePageChange(pagination.page - 1)}
            disabled={pagination.page <= 1}
            className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          
          <span className="px-3 py-1.5 text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 rounded-lg min-w-[2.5rem] text-center">
            {pagination.page}
          </span>

          <button
            onClick={() => handlePageChange(pagination.page + 1)}
            disabled={pagination.page >= pagination.totalPages}
            className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </motion.div>

      <ProductFormModal 
        isOpen={isFormOpen} 
        onClose={handleCloseForm} 
        product={selectedProduct} 
        categories={categories}
      />

      <DeleteConfirmationModal 
        isOpen={isDeleteOpen} 
        onClose={() => setIsDeleteOpen(false)} 
        onConfirm={handleDeleteConfirm}
        title="Delete Product"
        message={`Are you sure you want to delete ${selectedProduct?.name}? This action cannot be undone.`}
      />

      <DeleteConfirmationModal 
        isOpen={isToggleOpen}
        onClose={() => {
          setIsToggleOpen(false)
          setToggleTarget(null)
        }}
        onConfirm={handleToggleConfirm}
        title={toggleTarget?.nextActive ? 'Activate Product' : 'Deactivate Product'}
        message={
          toggleTarget?.nextActive
            ? `Activate ${toggleTarget?.name || 'this product'}? It will appear in POS and active lists.`
            : `Deactivate ${toggleTarget?.name || 'this product'}? It will be hidden from POS and active lists.`
        }
        confirmText={toggleTarget?.nextActive ? 'Activate' : 'Deactivate'}
        confirmingText="Updating..."
        variant={toggleTarget?.nextActive ? 'success' : 'warning'}
      />
    </motion.div>
  )
}
