'use client'

import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { createProduct, updateProduct, getNextBarcode } from '@/app/actions/products'
import { createCategory, getCategorySelectOptions } from '@/app/actions/categories'
import MultiSelect, { Option } from '@/components/ui/MultiSelect'
import { getSupplierSelectOptions } from '@/app/actions/suppliers'
import { getProductSupplierIds } from '@/app/actions/product-suppliers'
import { AnimatedInput } from '@/components/ui/animated-input'
import { motion, AnimatePresence } from 'motion/react'
import { Combobox, Transition } from '@headlessui/react'
import {
  X,
  Package,
  RefreshCw,
  Upload,
  Trash2,
  Plus,
  ChevronDown,
  Image as ImageIcon,
  Layers,
  Tag,
  FileText,
  Link,
  Barcode,
  Hash,
  Star,
  Power,
  Loader2,
  AlertCircle,
  Check,
} from 'lucide-react'

type CategoryOption = { id: number; name: string }
type CategoryChoice = CategoryOption & { __none?: boolean; __create?: boolean }

type VariationDraft = {
  sku: string
  size?: string
  color?: string
  material?: string
  cost_price?: string
  selling_price?: string
  images: string[]
}

type UploadKind = 'product' | 'variation'

interface ProductFormModalProps {
  isOpen: boolean
  onClose: () => void
  product?: any
  categories: any[]
}

const inputCls =
  'w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-zinc-100 text-sm px-3.5 py-2.5 outline-none transition-all duration-200 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 placeholder-zinc-400 dark:placeholder-zinc-500'

function Section({
  title,
  icon: Icon,
  children,
  defaultOpen = true,
}: {
  title: string
  icon: React.ElementType
  children: React.ReactNode
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="border border-zinc-200 dark:border-zinc-700 rounded-2xl">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-3 px-5 py-3.5 bg-zinc-50/50 dark:bg-zinc-800/30 hover:bg-zinc-100/50 dark:hover:bg-zinc-800/50 transition-colors rounded-2xl"
      >
        <div className="p-1.5 rounded-lg bg-emerald-500/10">
          <Icon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" strokeWidth={1.8} />
        </div>
        <span className="text-sm font-semibold text-zinc-900 dark:text-white flex-1 text-left">{title}</span>
        <motion.div animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }}>
          <ChevronDown className="w-4 h-4 text-zinc-400" />
        </motion.div>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            style={{ overflow: 'hidden' }}
            onAnimationComplete={(def: any) => {
              // After expand animation, allow overflow so dropdowns aren't clipped
              if (def?.opacity === 1) {
                const el = document.querySelector(`[data-section="${title}"]`) as HTMLElement
                if (el) el.style.overflow = 'visible'
              }
            }}
            data-section={title}
          >
            <div className="px-5 py-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function CategoryCombobox({
  inputId,
  valueId,
  onChangeId,
  options,
  placeholder,
  allowCreate,
  onCreate,
  includeNone,
}: {
  inputId?: string
  valueId: number | null
  onChangeId: (id: number | null) => void
  options: CategoryOption[]
  placeholder?: string
  allowCreate?: boolean
  onCreate?: (name: string) => Promise<number | null>
  includeNone?: boolean
}) {
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)

  const selected = useMemo(() => {
    if (!valueId) return null
    return options.find((c) => c.id === valueId) ?? null
  }, [options, valueId])

  const normalizedQuery = query.trim().toLowerCase()
  const filtered = useMemo(() => {
    const base = normalizedQuery
      ? options.filter((c) => c.name.toLowerCase().includes(normalizedQuery))
      : options

    const list: CategoryChoice[] = [...base]
    if (includeNone) list.unshift({ id: 0, name: 'Select category', __none: true })

    const canCreate =
      !!allowCreate &&
      !!onCreate &&
      normalizedQuery.length > 0 &&
      !options.some((c) => c.name.trim().toLowerCase() === normalizedQuery)

    if (canCreate) list.unshift({ id: -1, name: query.trim(), __create: true })
    return list
  }, [allowCreate, includeNone, normalizedQuery, onCreate, options, query])

  const handleSelect = (choice: CategoryChoice | null) => {
    if (!choice) {
      onChangeId(null)
      return
    }
    if (choice.__none) {
      onChangeId(null)
      return
    }
    if (choice.__create) {
      if (!onCreate) return
      const name = String(choice.name || '').trim()
      if (!name) return
      void (async () => {
        setCreating(true)
        try {
          const id = await onCreate(name)
          if (id) onChangeId(id)
        } finally {
          setCreating(false)
        }
      })()
      return
    }
    onChangeId(choice.id)
  }

  const disabled = creating

  return (
    <Combobox value={selected as any} onChange={handleSelect as any} disabled={disabled}>
      <div className="relative">
        <div className="relative w-full cursor-default overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-left shadow-sm transition-all duration-200 focus-within:ring-2 focus-within:ring-emerald-500/20 focus-within:border-emerald-500/50">
          <Combobox.Input
            id={inputId}
            className="w-full border-none py-2.5 pl-3.5 pr-10 text-sm text-zinc-900 dark:text-white bg-transparent focus:ring-0 outline-none placeholder-zinc-400 dark:placeholder-zinc-500"
            displayValue={(v: CategoryOption | null) => v?.name ?? ''}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={placeholder ?? 'Search or create category...'}
          />
          <Combobox.Button className="absolute inset-y-0 right-0 flex items-center pr-3">
            <ChevronDown className="h-4 w-4 text-zinc-400" />
          </Combobox.Button>
        </div>

        <Transition
          as={Fragment}
          leave="transition ease-in duration-100"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
          afterLeave={() => setQuery('')}
        >
          <Combobox.Options className="absolute z-20 mt-1.5 max-h-60 w-full overflow-auto rounded-xl bg-white dark:bg-zinc-900 py-1.5 text-sm shadow-xl ring-1 ring-zinc-200 dark:ring-zinc-700 focus:outline-none">
            {filtered.length === 0 ? (
              <div className="relative cursor-default select-none py-2 px-4 text-zinc-500">No results.</div>
            ) : (
              filtered.map((c) => (
                <Combobox.Option
                  key={`${c.id}-${c.__create ? 'create' : c.__none ? 'none' : 'cat'}`}
                  className={({ active }) =>
                    `relative cursor-default select-none py-2 pl-10 pr-4 ${
                      active
                        ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300'
                        : 'text-zinc-900 dark:text-zinc-100'
                    }`
                  }
                  value={c as any}
                >
                  {({ selected }) => (
                    <>
                      <span className={`block truncate ${selected ? 'font-medium' : 'font-normal'}`}>
                        {c.__create ? `Create "${c.name}"` : c.name}
                      </span>
                      {selected ? (
                        <span className="absolute inset-y-0 left-0 flex items-center pl-3">
                          <Check className="h-4 w-4" />
                        </span>
                      ) : null}
                    </>
                  )}
                </Combobox.Option>
              ))
            )}
          </Combobox.Options>
        </Transition>
      </div>
    </Combobox>
  )
}

export default function ProductFormModal({ isOpen, onClose, product, categories }: ProductFormModalProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [generatedBarcode, setGeneratedBarcode] = useState('')
  const [error, setError] = useState<string | null>(null)

  const [categoryId, setCategoryId] = useState<number | null>(null)
  const [categoryOptions, setCategoryOptions] = useState<CategoryOption[]>([])

  const [isUploading, setIsUploading] = useState(false)
  const productFileInputRef = useRef<HTMLInputElement>(null)

  const [productImages, setProductImages] = useState<string[]>([])
  const [hasVariations, setHasVariations] = useState(false)
  const [variations, setVariations] = useState<VariationDraft[]>([
    { sku: '', size: '', color: '', material: '', cost_price: '', selling_price: '', images: [] },
  ])

  const [supplierOptions, setSupplierOptions] = useState<Option[]>([])
  const [selectedSupplierIds, setSelectedSupplierIds] = useState<(string | number)[]>([])

  const uploadImage = async (file: File, kind: UploadKind): Promise<string> => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('kind', kind)

    const res = await fetch('/api/uploads/product-images', {
      method: 'POST',
      body: formData,
    })

    const json = (await res.json()) as { success?: boolean; url?: string; error?: string }
    if (!res.ok || !json?.url) {
      throw new Error(json?.error || 'Upload failed')
    }
    return json.url
  }

  const handleSelectProductImages = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setError(null)
    setIsUploading(true)
    try {
      const uploaded: string[] = []
      for (const file of Array.from(files)) {
        uploaded.push(await uploadImage(file, 'product'))
      }
      setProductImages((prev) => [...prev, ...uploaded])
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to upload image'
      setError(msg)
    } finally {
      setIsUploading(false)
      if (productFileInputRef.current) productFileInputRef.current.value = ''
    }
  }

  const handleSelectVariationImages = async (variationIndex: number, files: FileList | null) => {
    if (!files || files.length === 0) return
    setError(null)
    setIsUploading(true)
    try {
      const uploaded: string[] = []
      for (const file of Array.from(files)) {
        uploaded.push(await uploadImage(file, 'variation'))
      }
      setVariations((prev) =>
        prev.map((v, i) => (i === variationIndex ? { ...v, images: [...(v.images ?? []), ...uploaded] } : v))
      )
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to upload image'
      setError(msg)
    } finally {
      setIsUploading(false)
    }
  }

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [onClose])

  useEffect(() => {
    if (isOpen) {
      setGeneratedBarcode(product?.barcode || '')
      setError(null)

      setCategoryId(product?.category_id ? Number(product.category_id) : null)

      const initialOptions = (Array.isArray(categories) ? categories : [])
        .map((c: any) => ({ id: Number(c?.id), name: String(c?.name ?? '').trim() }))
        .filter((c: any) => Number.isFinite(c.id) && c.id > 0 && c.name.length > 0)
        .sort((a: CategoryOption, b: CategoryOption) => a.name.localeCompare(b.name))
      setCategoryOptions(initialOptions)

      const existingProductImages = Array.isArray(product?.images) ? product.images : []
      const normalizedProductImages = existingProductImages
        .map((img: any) => String(img?.image_url ?? '').trim())
        .filter(Boolean)
      setProductImages(normalizedProductImages)

      const existingVariations = Array.isArray(product?.variations) ? product.variations : []
      if (existingVariations.length) {
        const inferredHasVariations =
          existingVariations.length > 1 ||
          existingVariations.some((v: any) => {
            const size = String(v?.size ?? '').trim()
            const color = String(v?.color ?? '').trim()
            const material = String(v?.material ?? '').trim()
            return size.length > 0 || color.length > 0 || material.length > 0
          })
        setHasVariations(inferredHasVariations)

        setVariations(
          existingVariations.map((v: any) => {
            const existingImages = Array.isArray(v?.images) ? v.images : []
            const normalized = existingImages
              .map((img: any) => String(img?.image_url ?? '').trim())
              .filter(Boolean)
            return {
              sku: String(v?.sku ?? ''),
              size: inferredHasVariations ? String(v?.size ?? '') : '',
              color: inferredHasVariations ? String(v?.color ?? '') : '',
              material: inferredHasVariations ? String(v?.material ?? '') : '',
              cost_price: v?.cost_price != null ? String(v.cost_price) : '',
              selling_price: v?.selling_price != null ? String(v.selling_price) : '',
              images: normalized,
            }
          })
        )
      } else {
        setHasVariations(false)
        setVariations([{ sku: '', size: '', color: '', material: '', cost_price: '', selling_price: '', images: [] }])
      }
    }
  }, [isOpen, product, categories])

  const createAndAddCategory = async (name: string): Promise<number | null> => {
    const trimmed = name.trim()
    if (!trimmed) return null

    setError(null)
    try {
      const fd = new FormData()
      fd.set('name', trimmed)
      fd.set('description', '')
      fd.set('is_active', 'true')

      const res = await createCategory(fd)
      if ((res as any).success) {
        const created = (res as any).category
        if (created?.id) {
          const option = { id: Number(created.id), name: String(created.name ?? trimmed) }
          setCategoryOptions((prev) => {
            if (prev.some((c) => c.id === option.id)) return prev
            return [...prev, option].sort((a, b) => a.name.localeCompare(b.name))
          })
          return option.id
        }

        const reload = await getCategorySelectOptions({ limit: 1000 })
        if ((reload as any).success) {
          const rows = ((reload as any).categories ?? []) as any[]
          const next = rows
            .map((c) => ({ id: Number(c?.id), name: String(c?.name ?? '').trim() }))
            .filter((c) => Number.isFinite(c.id) && c.id > 0 && c.name.length > 0)
            .sort((a, b) => a.name.localeCompare(b.name))
          setCategoryOptions(next)
          const found = next.find((c) => c.name.trim().toLowerCase() === trimmed.toLowerCase())
          return found?.id ?? null
        }

        return null
      }

      setError((res as any).error || 'Failed to create category')
      return null
    } catch (e: any) {
      setError(e?.message || 'Failed to create category')
      return null
    }
  }

  useEffect(() => {
    if (!isOpen) return

    const loadSuppliers = async () => {
      try {
        const res = await getSupplierSelectOptions({ limit: 5000, activeOnly: false })
        if (res.success && Array.isArray((res as any).suppliers)) {
          setSupplierOptions(
            (res as any).suppliers.map((s: any) => ({
              value: s.id,
              label: s.name,
            }))
          )
        }
      } catch { /* ignore */ }
    }

    const loadSelected = async () => {
      if (!product?.id) {
        setSelectedSupplierIds([])
        return
      }
      try {
        const res = await getProductSupplierIds(Number(product.id))
        if (res.success && Array.isArray((res as any).supplierIds)) {
          setSelectedSupplierIds((res as any).supplierIds)
        }
      } catch { /* ignore */ }
    }

    loadSuppliers()
    loadSelected()
  }, [isOpen, product?.id])

  const generateBarcode = async () => {
    setIsGenerating(true)
    const result = await getNextBarcode()
    if (result.success && result.barcode) {
      setGeneratedBarcode(result.barcode)
    }
    setIsGenerating(false)
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    const formData = new FormData(e.currentTarget)

    const cleanedProductImages = productImages.map((u) => u.trim()).filter(Boolean)
    const cleanedVariations = variations.map((v) => ({
      sku: v.sku.trim(),
      size: hasVariations ? (v.size ?? '').trim() : '',
      color: hasVariations ? (v.color ?? '').trim() : '',
      material: hasVariations ? (v.material ?? '').trim() : '',
      cost_price: (v.cost_price ?? '').trim(),
      selling_price: (v.selling_price ?? '').trim(),
      images: (v.images ?? []).map((u) => u.trim()).filter(Boolean),
    }))

    // Only create rows in tbl_product_variations when the toggle is enabled.
    // When toggle is OFF, we do NOT submit variations at all.
    let cleanedVariationsForSubmit: any[] = []

    if (hasVariations) {
      const hasRowMissingSku = cleanedVariations.some((v) => {
        const hasAnyData =
          v.sku.length > 0 || v.size.length > 0 || v.color.length > 0 || v.material.length > 0 ||
          v.cost_price.length > 0 || v.selling_price.length > 0 || v.images.length > 0
        return hasAnyData && v.sku.length === 0
      })

      if (hasRowMissingSku) {
        setError('Each variation must have a SKU')
        setIsLoading(false)
        return
      }

      cleanedVariationsForSubmit = cleanedVariations.filter((v) => v.sku.length > 0)
    }

    formData.set('product_images_json', JSON.stringify(cleanedProductImages))
    formData.set('variations_json', JSON.stringify(cleanedVariationsForSubmit))
    formData.set('has_variations', hasVariations ? 'true' : 'false')
    formData.set('supplier_ids', JSON.stringify(selectedSupplierIds))

    const barcode = formData.get('barcode') as string
    if (barcode && !/^\d{6,11}$/.test(barcode)) {
      setError('Barcode must be between 6 and 11 digits')
      setIsLoading(false)
      return
    }

    try {
      let result
      if (product) {
        result = await updateProduct(product.id, formData)
      } else {
        result = await createProduct(formData)
      }

      if (result.success) {
        onClose()
      } else {
        setError(result.error || 'Something went wrong')
      }
    } catch (err) {
      setError('An unexpected error occurred')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Slide-over Panel */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="relative w-full max-w-2xl bg-white dark:bg-zinc-900 shadow-2xl flex flex-col h-full"
          >
            {/* Header */}
            <div className="flex-shrink-0 px-6 py-5 border-b border-zinc-200 dark:border-zinc-700">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <motion.div
                    initial={{ scale: 0, rotate: -180 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', delay: 0.15 }}
                    className="p-2.5 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 shadow-lg shadow-emerald-500/20"
                  >
                    <Package className="w-5 h-5 text-white" />
                  </motion.div>
                  <div>
                    <motion.h2
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.1 }}
                      className="text-lg font-bold text-zinc-900 dark:text-white"
                    >
                      {product ? 'Edit Product' : 'New Product'}
                    </motion.h2>
                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.2 }}
                      className="text-xs text-zinc-500 dark:text-zinc-300"
                    >
                      {product ? 'Update product details below' : 'Fill in the details to create a new product'}
                    </motion.p>
                  </div>
                </div>
                <motion.button
                  whileHover={{ scale: 1.1, rotate: 90 }}
                  whileTap={{ scale: 0.9 }}
                  type="button"
                  onClick={onClose}
                  className="p-2 rounded-xl text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  <X className="w-5 h-5" />
                </motion.button>
              </div>
            </div>

            {/* Scrollable Body */}
            <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
              <div className="flex-1 overflow-y-auto main-scrollbar px-6 py-5 space-y-4">

                {/* Error Banner */}
                <AnimatePresence>
                  {error && (
                    <motion.div
                      initial={{ opacity: 0, y: -10, height: 0 }}
                      animate={{ opacity: 1, y: 0, height: 'auto' }}
                      exit={{ opacity: 0, y: -10, height: 0 }}
                      className="flex items-start gap-3 p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/60"
                    >
                      <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-red-700 dark:text-red-400">{error}</p>
                      </div>
                      <button type="button" onClick={() => setError(null)} className="text-red-400 hover:text-red-600">
                        <X className="w-4 h-4" />
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>

                <Section title="Basic Information" icon={Package} defaultOpen>
                  <div className="space-y-4">
                    {/* Product Name */}
                    <div>
                      <label htmlFor="name" className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                        Product Name <span className="text-red-400">*</span>
                      </label>
                      <AnimatedInput
                        type="text"
                        name="name"
                        id="name"
                        required
                        defaultValue={product?.name}
                        placeholders={[
                          "Enter product name...",
                          "e.g. Modern Sofa",
                          "Dining Table Set",
                          "Office Chair"
                        ]}
                        className={inputCls}
                      />
                    </div>

                    {/* Category + Status Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="category_search" className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                          Category
                        </label>
                        <input type="hidden" name="category_id" value={categoryId ?? ''} />
                        <CategoryCombobox
                          inputId="category_search"
                          valueId={categoryId}
                          onChangeId={setCategoryId}
                          options={categoryOptions}
                          includeNone
                          allowCreate
                          onCreate={createAndAddCategory}
                          placeholder="Search categories..."
                        />
                      </div>
                      <div className="flex items-end gap-5 pb-1">
                        {/* Active toggle */}
                        <label className="flex items-center gap-2 cursor-pointer group select-none">
                          <input
                            id="is_active"
                            name="is_active"
                            type="checkbox"
                            defaultChecked={product?.is_active ?? true}
                            className="h-4 w-4 rounded border-zinc-300 dark:border-zinc-600 text-emerald-500 focus:ring-emerald-500/30 bg-zinc-50 dark:bg-zinc-800"
                          />
                          <span className="text-sm text-zinc-700 dark:text-zinc-300 group-hover:text-zinc-900 dark:group-hover:text-zinc-100 transition-colors flex items-center gap-1">
                            <Power className="w-3.5 h-3.5" />Active
                          </span>
                        </label>
                        {/* Featured toggle */}
                        <label className="flex items-center gap-2 cursor-pointer group select-none">
                          <input
                            id="is_featured"
                            name="is_featured"
                            type="checkbox"
                            defaultChecked={product?.is_featured ?? false}
                            className="h-4 w-4 rounded border-zinc-300 dark:border-zinc-600 text-amber-500 focus:ring-amber-500/30 bg-zinc-50 dark:bg-zinc-800"
                          />
                          <span className="text-sm text-zinc-700 dark:text-zinc-300 group-hover:text-zinc-900 dark:group-hover:text-zinc-100 transition-colors flex items-center gap-1">
                            <Star className="w-3.5 h-3.5" />Featured
                          </span>
                        </label>
                      </div>
                    </div>

                    {/* Description */}
                    <div>
                      <label htmlFor="description" className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                        Description
                      </label>
                      <textarea
                        id="description"
                        name="description"
                        rows={3}
                        defaultValue={product?.description}
                        placeholder="Product description..."
                        className={inputCls + ' resize-none'}
                      />
                    </div>
                  </div>
                </Section>

                <Section title="Identifiers & Pricing" icon={Tag} defaultOpen>
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Base SKU */}
                      <div>
                        <label htmlFor="sku" className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                          Base SKU
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <Hash className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
                          </div>
                          <input
                            type="text"
                            name="sku"
                            id="sku"
                            defaultValue={product?.sku}
                            placeholder="e.g. PROD-001"
                            className={inputCls + ' pl-9'}
                          />
                        </div>
                      </div>

                      {/* Barcode */}
                      <div>
                        <label htmlFor="barcode" className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                          Barcode
                        </label>
                        <div className="flex">
                          <div className="relative flex-1">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                              <Barcode className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
                            </div>
                            <input
                              type="text"
                              name="barcode"
                              id="barcode"
                              maxLength={11}
                              value={generatedBarcode}
                              onChange={(e) => {
                                const val = e.target.value.replace(/\D/g, '')
                                setGeneratedBarcode(val)
                              }}
                              placeholder="6-11 digits"
                              className={inputCls + ' pl-9 rounded-r-none'}
                            />
                          </div>
                          <motion.button
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            type="button"
                            onClick={generateBarcode}
                            disabled={isGenerating}
                            className="px-3.5 border border-l-0 border-zinc-200 dark:border-zinc-700 rounded-r-xl bg-zinc-50 dark:bg-zinc-800/50 text-zinc-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 disabled:opacity-50 transition-colors"
                          >
                            <RefreshCw className={`w-4 h-4 ${isGenerating ? 'animate-spin' : ''}`} />
                          </motion.button>
                        </div>
                      </div>
                    </div>

                    {/* Price Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="price" className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                          Base Price (Rs.) <span className="text-red-400">*</span>
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">Rs</span>
                          </div>
                          <input
                            type="text"
                            inputMode="decimal"
                            name="price"
                            id="price"
                            required
                            defaultValue={product?.price}
                            placeholder="0.00"
                            className={inputCls + ' pl-9'}
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="cost" className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                          Base Cost (Rs.)
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">Rs</span>
                          </div>
                          <input
                            type="text"
                            inputMode="decimal"
                            name="cost"
                            id="cost"
                            defaultValue={product?.cost}
                            placeholder="0.00"
                            className={inputCls + ' pl-9'}
                          />
                        </div>
                      </div>
                    </div>

                    {/* URL */}
                    <div>
                      <label htmlFor="url" className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                        Product URL
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                          <Link className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
                        </div>
                        <input
                          type="text"
                          name="url"
                          id="url"
                          defaultValue={product?.url}
                          placeholder="https://..."
                          className={inputCls + ' pl-9'}
                        />
                      </div>
                    </div>

                    {/* Tags */}
                    <div>
                      <label htmlFor="tags" className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                        Tags
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                          <Tag className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
                        </div>
                        <input
                          type="text"
                          name="tags"
                          id="tags"
                          defaultValue={product?.tags}
                          placeholder="tag1, tag2, tag3"
                          className={inputCls + ' pl-9'}
                        />
                      </div>
                    </div>
                  </div>
                </Section>

                <Section title="Suppliers" icon={FileText} defaultOpen={false}>
                  <MultiSelect
                    options={supplierOptions}
                    selected={selectedSupplierIds}
                    onChange={(selected) => setSelectedSupplierIds(selected)}
                    placeholder="Select suppliers for this product..."
                    label="Suppliers"
                  />
                  <input type="hidden" name="supplier_ids" value={JSON.stringify(selectedSupplierIds)} />
                  <p className="mt-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                    Supplier mappings are automatically maintained when you save.
                  </p>
                </Section>

                <Section title="Product Images" icon={ImageIcon} defaultOpen>
                  <div>
                    <input
                      ref={productFileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => void handleSelectProductImages(e.target.files)}
                      className="hidden"
                    />

                    {productImages.length === 0 ? (
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.01 }}
                        whileTap={{ scale: 0.99 }}
                        disabled={isUploading}
                        onClick={() => productFileInputRef.current?.click()}
                        className="w-full py-10 border-2 border-dashed border-zinc-300 dark:border-zinc-600 rounded-2xl flex flex-col items-center gap-3 text-zinc-500 dark:text-zinc-400 hover:text-emerald-500 hover:border-emerald-400/50 dark:hover:border-emerald-600/30 transition-colors disabled:opacity-50"
                      >
                        {isUploading ? (
                          <Loader2 className="w-8 h-8 animate-spin" />
                        ) : (
                          <Upload className="w-8 h-8" />
                        )}
                        <span className="text-sm font-medium">{isUploading ? 'Uploading...' : 'Click to upload product images'}</span>
                        <span className="text-xs text-zinc-500 dark:text-zinc-400">PNG, JPG, WebP supported</span>
                      </motion.button>
                    ) : (
                      <div className="space-y-3">
                        <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                          <AnimatePresence>
                            {productImages.map((url, idx) => (
                              <motion.div
                                key={url + idx}
                                layout
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.8 }}
                                className="relative group aspect-square rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800/50"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={url} alt="Product" className="w-full h-full object-cover" />
                                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                                  <motion.button
                                    type="button"
                                    initial={{ scale: 0 }}
                                    whileHover={{ scale: 1.1 }}
                                    onClick={() => setProductImages((prev) => prev.filter((_, i) => i !== idx))}
                                    className="opacity-0 group-hover:opacity-100 p-2 rounded-full bg-red-500/90 text-white shadow-lg transition-opacity"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </motion.button>
                                </div>
                                {idx === 0 && (
                                  <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-emerald-500/90 text-white rounded-md">
                                    Main
                                  </div>
                                )}
                              </motion.div>
                            ))}
                          </AnimatePresence>

                          {/* Upload More Button */}
                          <motion.button
                            type="button"
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            disabled={isUploading}
                            onClick={() => productFileInputRef.current?.click()}
                            className="aspect-square rounded-xl border-2 border-dashed border-zinc-200 dark:border-zinc-700 flex flex-col items-center justify-center gap-1.5 text-zinc-400 hover:text-emerald-500 hover:border-emerald-400/50 transition-colors disabled:opacity-50"
                          >
                            {isUploading ? (
                              <Loader2 className="w-5 h-5 animate-spin" />
                            ) : (
                              <Plus className="w-5 h-5" />
                            )}
                            <span className="text-[10px] font-medium">Add</span>
                          </motion.button>
                        </div>
                      </div>
                    )}
                  </div>
                </Section>

                {/* VARIATIONS */}
                <Section title="Variations & SKUs" icon={Layers} defaultOpen>
                  <div className="space-y-4">
                    {/* Has Variations Toggle */}
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                          {hasVariations ? 'Multiple variations enabled' : 'Single SKU mode'}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                          {hasVariations
                            ? 'Add SKU, attributes, prices and images per variation.'
                            : 'No variations ” just enter a default SKU below.'}
                        </p>
                      </div>
                      <label className="flex items-center gap-2.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={hasVariations}
                          onChange={(e) => {
                            const next = e.target.checked
                            setHasVariations(next)
                            setVariations((prev) => {
                              const first = prev[0] ?? { sku: '', size: '', color: '', material: '', cost_price: '', selling_price: '', images: [] }
                              if (!next) {
                                return [{ ...first, size: '', color: '', material: '' }]
                              }
                              return prev.length ? prev : [first]
                            })
                          }}
                          className="h-4 w-4 rounded border-zinc-300 dark:border-zinc-600 text-emerald-500 focus:ring-emerald-500/30 bg-zinc-50 dark:bg-zinc-800"
                        />
                        <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">Variations</span>
                      </label>
                    </div>

                    {/* Variation Cards */}
                    <AnimatePresence mode="popLayout">
                      {variations.map((v, idx) => (
                        <motion.div
                          key={idx}
                          layout
                          initial={{ opacity: 0, y: 10, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          transition={{ duration: 0.2 }}
                          className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-800/20 overflow-hidden"
                        >
                          {/* Variation Header */}
                          <div className="flex items-center justify-between px-4 py-2.5 bg-zinc-100/50 dark:bg-zinc-800/40">
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 flex items-center justify-center text-[10px] font-bold rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                {idx + 1}
                              </span>
                              <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                                {hasVariations ? `Variation #${idx + 1}` : 'Default SKU'}
                              </span>
                            </div>
                            {hasVariations && (
                              <motion.button
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                                type="button"
                                onClick={() => setVariations((prev) => prev.filter((_, i) => i !== idx))}
                                className="p-1.5 rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </motion.button>
                            )}
                          </div>

                          {/* Variation Fields */}
                          <div className="p-4 space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
                              <div className={hasVariations ? 'sm:col-span-2' : 'sm:col-span-6'}>
                                <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1">
                                  SKU <span className="text-red-400">*</span>
                                </label>
                                <input
                                  type="text"
                                  value={v.sku}
                                  onChange={(e) => setVariations((prev) => prev.map((p, i) => (i === idx ? { ...p, sku: e.target.value } : p)))}
                                  placeholder="e.g. VAR-001"
                                  className={inputCls + ' text-xs'}
                                />
                              </div>

                              {hasVariations && (
                                <>
                                  <div className="sm:col-span-1">
                                    <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1">Size</label>
                                    <input
                                      type="text"
                                      value={v.size}
                                      onChange={(e) => setVariations((prev) => prev.map((p, i) => (i === idx ? { ...p, size: e.target.value } : p)))}
                                      placeholder="L, XL..."
                                      className={inputCls + ' text-xs'}
                                    />
                                  </div>
                                  <div className="sm:col-span-1">
                                    <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1">Color</label>
                                    <input
                                      type="text"
                                      value={v.color}
                                      onChange={(e) => setVariations((prev) => prev.map((p, i) => (i === idx ? { ...p, color: e.target.value } : p)))}
                                      placeholder="Red, Blue..."
                                      className={inputCls + ' text-xs'}
                                    />
                                  </div>
                                  <div className="sm:col-span-2">
                                    <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1">Material</label>
                                    <input
                                      type="text"
                                      value={v.material}
                                      onChange={(e) => setVariations((prev) => prev.map((p, i) => (i === idx ? { ...p, material: e.target.value } : p)))}
                                      placeholder="Wood, Metal..."
                                      className={inputCls + ' text-xs'}
                                    />
                                  </div>
                                </>
                              )}

                              <div className="sm:col-span-3">
                                <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1">Cost Price</label>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={v.cost_price}
                                  onChange={(e) => setVariations((prev) => prev.map((p, i) => (i === idx ? { ...p, cost_price: e.target.value } : p)))}
                                  placeholder="0.00"
                                  className={inputCls + ' text-xs'}
                                />
                              </div>
                              <div className="sm:col-span-3">
                                <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1">Selling Price</label>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={v.selling_price}
                                  onChange={(e) => setVariations((prev) => prev.map((p, i) => (i === idx ? { ...p, selling_price: e.target.value } : p)))}
                                  placeholder="0.00"
                                  className={inputCls + ' text-xs'}
                                />
                              </div>
                            </div>

                            {/* Variation Images */}
                            <div>
                              <div className="flex items-center justify-between mb-2">
                                <label className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
                                  Variation Images
                                </label>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                <AnimatePresence>
                                  {(v.images ?? []).map((url, imgIdx) => (
                                    <motion.div
                                      key={url + imgIdx}
                                      layout
                                      initial={{ opacity: 0, scale: 0.8 }}
                                      animate={{ opacity: 1, scale: 1 }}
                                      exit={{ opacity: 0, scale: 0.8 }}
                                      className="relative group w-16 h-16 rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-700"
                                    >
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img src={url} alt="Variation" className="w-full h-full object-cover" />
                                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setVariations((prev) =>
                                              prev.map((p, i) => {
                                                if (i !== idx) return p
                                                return { ...p, images: (p.images ?? []).filter((_, j) => j !== imgIdx) }
                                              })
                                            )
                                          }
                                          className="opacity-0 group-hover:opacity-100 p-1 rounded-full bg-red-500/90 text-white transition-opacity"
                                        >
                                          <X className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </motion.div>
                                  ))}
                                </AnimatePresence>

                                {/* Upload variation image */}
                                <label className="w-16 h-16 rounded-lg border-2 border-dashed border-zinc-200 dark:border-zinc-700 flex items-center justify-center text-zinc-400 hover:text-emerald-500 hover:border-emerald-400/50 transition-colors cursor-pointer">
                                  <input
                                    type="file"
                                    accept="image/*"
                                    multiple
                                    disabled={isUploading}
                                    onChange={(e) => void handleSelectVariationImages(idx, e.target.files)}
                                    className="hidden"
                                  />
                                  {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                                </label>
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>

                    {/* Add Variation Button */}
                    {hasVariations && (
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.01 }}
                        whileTap={{ scale: 0.99 }}
                        onClick={() =>
                          setVariations((prev) => [
                            ...prev,
                            { sku: '', size: '', color: '', material: '', cost_price: '', selling_price: '', images: [] },
                          ])
                        }
                        className="w-full py-3 border-2 border-dashed border-zinc-300 dark:border-zinc-600 rounded-xl text-sm font-medium text-zinc-500 dark:text-zinc-400 hover:text-emerald-500 hover:border-emerald-400/50 dark:hover:border-emerald-600/30 transition-colors flex items-center justify-center gap-2"
                      >
                        <Plus className="w-4 h-4" />
                        Add Another Variation
                      </motion.button>
                    )}
                  </div>
                </Section>
              </div>

              {/* Footer Actions */}
              <div className="flex-shrink-0 px-6 py-4 border-t border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-900/80">
                <div className="flex items-center justify-end gap-3">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={onClose}
                    disabled={isLoading}
                    className="px-5 py-2.5 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 border border-zinc-200 dark:border-zinc-700 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="submit"
                    disabled={isLoading}
                    className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-500/20 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        {product ? 'Update Product' : 'Create Product'}
                      </>
                    )}
                  </motion.button>
                </div>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
