'use client'

import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { motion, AnimatePresence } from 'motion/react'
import { Combobox, Transition } from '@headlessui/react'
import {
  X,
  Check,
  ChevronsUpDown,
  RefreshCw,
  Package,
  Truck,
  Calendar,
  Plus,
  Trash2,
  ChevronDown,
  DollarSign,
  Search,
  Loader2,
  FileText,
  Hash,
  Tag,
  Percent,
  ClipboardList,
  Barcode,
  Palette,
  Ruler,
  Box,
  MessageSquare,
  AlertTriangle,
  CheckCircle2,
  Save,
  Sparkles,
  ArrowRight,
  FolderOpen,
} from 'lucide-react'
import {
  listSupplierCatalogBySupplier,
  type CreateGRNItemExisting,
  type CreateGRNItemExistingProduct,
  type CreateGRNItemNew,
  type SupplierCatalogItem,
  type SupplierVariationRow,
} from '@/app/actions/grn'
import { deleteMyGRNDraft, finalizeMyGRNDraft, getMyGRNDraft, saveMyGRNDraft } from '@/app/actions/grn-drafts'
import { getSuppliers } from '@/app/actions/suppliers'
import { createCategory, getCategorySelectOptions } from '@/app/actions/categories'
import { getNextBarcode } from '@/app/actions/products'
import { toast } from 'sonner'

type SupplierRow = { id: number; name: string }
type CategoryOption = { id: number; name: string }

type CategoryChoice = CategoryOption & { __create?: true; __none?: true }

type ItemUI =
  | (CreateGRNItemExisting & {
      key: string
      product_name?: string
      variant_sku?: string
      size?: string | null
      color?: string | null
      material?: string | null
      discount_percent: number
      profit_margin_percent: number
    })
  | (CreateGRNItemExistingProduct & {
      key: string
      product_name?: string
      discount_percent: number
      profit_margin_percent: number
    })
  | (CreateGRNItemNew & {
      key: string
      category_name?: string | null
      discount_percent: number
      profit_margin_percent: number
    })

function nowForDateTimeLocal(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function toMySqlDateTime(value: string | null | undefined): string | undefined {
  if (!value) return undefined
  // Accept datetime-local ('YYYY-MM-DDTHH:mm')
  if (value.includes('T')) {
    const [date, time] = value.split('T')
    if (!date || !time) return undefined
    const withSeconds = time.length === 5 ? `${time}:00` : time
    return `${date} ${withSeconds}`
  }
  // Accept ISO; normalize
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toISOString().slice(0, 19).replace('T', ' ')
}

function toDateTimeLocal(value: string | null | undefined): string {
  if (!value) return nowForDateTimeLocal()
  const s = String(value)
  if (s.includes(' ') && !s.includes('T')) {
    const iso = s.replace(' ', 'T')
    return iso.slice(0, 16)
  }
  if (s.includes('T')) return s.slice(0, 16)
  const d = new Date(s)
  if (Number.isNaN(d.getTime())) return nowForDateTimeLocal()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

function toNonNegativeInt(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return 0
  return Math.max(0, Math.trunc(n))
}

function computeUnitPrice(unitCost: number, discountPercent: number, marginPercent: number): number {
  const cost = Number.isFinite(unitCost) ? unitCost : 0
  const discount = Number.isFinite(discountPercent) ? discountPercent : 0
  const margin = Number.isFinite(marginPercent) ? marginPercent : 0
  const discounted = cost * (1 - discount / 100)
  const price = discounted * (1 + margin / 100)
  return round2(price)
}

function sanitizeBarcode(value: string): string {
  return String(value || '')
    .replace(/\D/g, '')
    .slice(0, 11)
}

function makeKey(): string {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function CategoryCombobox({
  label,
  valueId,
  onChangeId,
  options,
  loading,
  includeNone,
  allowCreate,
  onCreate,
  placeholder,
}: {
  label: string
  valueId: number | null
  onChangeId: (id: number | null) => void
  options: CategoryOption[]
  loading?: boolean
  includeNone?: boolean
  allowCreate?: boolean
  onCreate?: (name: string) => Promise<number | null>
  placeholder?: string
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
    if (includeNone) {
      list.unshift({ id: 0, name: '(none)', __none: true })
    }
    const canCreate =
      !!allowCreate &&
      !!onCreate &&
      normalizedQuery.length > 0 &&
      !options.some((c) => c.name.trim().toLowerCase() === normalizedQuery)

    if (canCreate) {
      list.unshift({ id: -1, name: query.trim(), __create: true })
    }
    return list
  }, [allowCreate, includeNone, normalizedQuery, onCreate, options, query])

  const handleSelect = (choice: CategoryChoice | null) => {
    if (!choice) {
      onChangeId(null)
      return
    }
    if ((choice as any).__none) {
      onChangeId(null)
      return
    }
    if ((choice as any).__create) {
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

  const disabled = !!loading || creating

  return (
    <div>
      {label ? <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">{label}</label> : null}
      <Combobox value={selected as any} onChange={handleSelect as any} disabled={disabled}>
        <div className="relative">
          <div className="relative w-full cursor-default overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-left shadow-sm transition-all duration-200 focus-within:ring-2 focus-within:ring-emerald-500/20 focus-within:border-emerald-500/50">
            <Combobox.Input
              className="w-full border-none py-2.5 pl-3.5 pr-10 text-sm text-zinc-900 dark:text-white bg-transparent focus:ring-0 outline-none placeholder-zinc-400 dark:placeholder-zinc-500"
              displayValue={(v: CategoryOption | null) => v?.name ?? ''}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={placeholder ?? (loading ? 'Loading categories...' : 'Search categories...')}
            />
            <Combobox.Button className="absolute inset-y-0 right-0 flex items-center pr-3">
              <ChevronsUpDown className="h-4 w-4 text-zinc-400" />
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
                        active ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300' : 'text-zinc-900 dark:text-zinc-100'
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
    </div>
  )
}

export default function CreateGRNModal({
  isOpen,
  onClose,
  initialDraftId,
}: {
  isOpen: boolean
  onClose: () => void
  initialDraftId?: number | null
}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [draftId, setDraftId] = useState<number | null>(null)
  const [draftNumber, setDraftNumber] = useState<string | null>(null)
  const [draftLoading, setDraftLoading] = useState(false)
  const [draftSaving, setDraftSaving] = useState(false)
  const [draftSaveError, setDraftSaveError] = useState<string | null>(null)
  const lastSaveSeq = useRef(0)

  const [defaultDiscountPercent, setDefaultDiscountPercent] = useState(0)
  const [defaultProfitMarginPercent, setDefaultProfitMarginPercent] = useState(0)

  const [defaultCategoryId, setDefaultCategoryId] = useState<number | null>(null)

  const [suppliers, setSuppliers] = useState<SupplierRow[]>([])
  const [supplierId, setSupplierId] = useState<number | null>(null)
  const [receivedDate, setReceivedDate] = useState<string>(nowForDateTimeLocal())

  const [categories, setCategories] = useState<CategoryOption[]>([])
  const [categoriesLoading, setCategoriesLoading] = useState(false)

  const [sourceSupplierInvoiceId, setSourceSupplierInvoiceId] = useState<number | null>(null)

  // Existing variation picker
  const [variantSearch, setVariantSearch] = useState('')
  const [variantResults, setVariantResults] = useState<SupplierCatalogItem[]>([])
  const [variantLoading, setVariantLoading] = useState(false)

  // New item inputs
  const [newProductName, setNewProductName] = useState('')
  const [newVariantSku, setNewVariantSku] = useState('')
  const [newProductBarcode, setNewProductBarcode] = useState('')
  const [newBarcodeGenerating, setNewBarcodeGenerating] = useState(false)
  const [newCategoryId, setNewCategoryId] = useState<number | null>(null)
  const [newHasVariations, setNewHasVariations] = useState(false)
  const [newSize, setNewSize] = useState('')
  const [newColor, setNewColor] = useState('')
  const [newMaterial, setNewMaterial] = useState('')
  const [newQtyReceived, setNewQtyReceived] = useState(1)
  const [newQtyRejected, setNewQtyRejected] = useState(0)
  const [newUnitCost, setNewUnitCost] = useState(0)
  const [newDiscountPercent, setNewDiscountPercent] = useState(0)
  const [newMarginPercent, setNewMarginPercent] = useState(0)
  const [newRemarks, setNewRemarks] = useState('')

  const [itemBarcodeGeneratingKey, setItemBarcodeGeneratingKey] = useState<string | null>(null)


  const newUnitPrice = useMemo(
    () => computeUnitPrice(newUnitCost, newDiscountPercent, newMarginPercent),
    [newUnitCost, newDiscountPercent, newMarginPercent]
  )

  const [items, setItems] = useState<ItemUI[]>([])

  useEffect(() => {
    if (!isOpen) return

    setError(null)
    setLoading(false)
    setSuppliers([])
    setSupplierId(null)
    setReceivedDate(nowForDateTimeLocal())
    setVariantSearch('')
    setVariantResults([])
    setItems([])

    setDraftId(null)
    setDraftNumber(null)
    setDraftLoading(false)
    setDraftSaving(false)
    setDraftSaveError(null)
    lastSaveSeq.current = 0

    setSourceSupplierInvoiceId(null)

    // Fallback: carry supplier_invoice_id via URL so refresh/back/StrictMode doesn't lose it.
    // SessionStorage (grn_from_invoice) is still used for item prefill.
    const urlSupplierInvoiceIdRaw = searchParams?.get('supplier_invoice_id')
    const urlSupplierInvoiceId = urlSupplierInvoiceIdRaw ? Number(urlSupplierInvoiceIdRaw) : NaN
    if (Number.isFinite(urlSupplierInvoiceId) && urlSupplierInvoiceId > 0) {
      setSourceSupplierInvoiceId(urlSupplierInvoiceId)
    }

    setDefaultDiscountPercent(0)
    setDefaultProfitMarginPercent(0)

    setDefaultCategoryId(null)

    // new-item form defaults
    setNewDiscountPercent(0)
    setNewMarginPercent(0)

    setNewCategoryId(null)
    setNewHasVariations(false)

    const mapPrefillItems = (rows: any[]): ItemUI[] => {
      const mapped = rows
        .map((item: any) => {
          const variantId = Number(item?.variant_id)
          if (!Number.isFinite(variantId) || variantId < 1) return null

          const unitCost = Number(item?.unit_cost) || 0
          const discount_percent = 0
          const profit_margin_percent = 0
          const unitPriceFromPayload = Number(item?.unit_price)

          return {
            key: makeKey(),
            type: 'existing',
            variant_id: variantId,
            quantity_received: Number(item?.quantity_received) || 0,
            quantity_rejected: Number(item?.quantity_rejected) || 0,
            unit_cost: unitCost,
            unit_price: Number.isFinite(unitPriceFromPayload)
              ? unitPriceFromPayload
              : computeUnitPrice(unitCost, discount_percent, profit_margin_percent),
            remarks: item?.remarks ?? null,
            product_name: item?.product_name ?? null,
            variant_sku: item?.variation_sku ?? null,
            size: item?.variation_size ?? null,
            color: item?.variation_color ?? null,
            material: item?.variation_material ?? null,
            discount_percent,
            profit_margin_percent,
          } as ItemUI
        })
        .filter(Boolean) as ItemUI[]

      if (rows.length > 0 && mapped.length === 0) {
        setError('No valid items found to prefill GRN')
      }

      return mapped
    }

    // Check for Supplier Invoice / PO conversion data in sessionStorage
    // NOTE: In Next.js dev (React StrictMode), effects can run twice (mount -> unmount -> mount).
    // If we remove immediately, the second mount won't see the payload.
    const cleanupTimers: number[] = []

    const consumePrefill = (storageKey: 'grn_from_invoice' | 'grn_from_po') => {
      const raw = sessionStorage.getItem(storageKey)
      if (!raw) return false

      try {
        const data = JSON.parse(raw)
        if (data?.supplier_id) setSupplierId(data.supplier_id)
        if (data?.supplier_invoice_id) setSourceSupplierInvoiceId(Number(data.supplier_invoice_id) || null)
        if (data?.items && Array.isArray(data.items)) setItems(mapPrefillItems(data.items))
      } catch (e) {
        console.error(`Failed to parse ${storageKey} data from sessionStorage`, e)
        return true
      }

      const t = window.setTimeout(() => {
        try {
          if (sessionStorage.getItem(storageKey) === raw) sessionStorage.removeItem(storageKey)
        } catch {
          // ignore
        }
      }, 250)
      cleanupTimers.push(t)
      return true
    }

    if (!consumePrefill('grn_from_invoice')) {
      consumePrefill('grn_from_po')
    }

    // load suppliers
    ;(async () => {
      try {
        const res = await getSuppliers({ page: 1, limit: 200, search: '' })
        if (res.success) {
          const s = ((res as any).suppliers ?? []) as any[]
          setSuppliers(s.map((x) => ({ id: Number(x.id), name: String(x.name) })))
        }
      } catch (e) {
        console.error('Failed to load suppliers', e)
      }
    })()

    // load categories
    ;(async () => {
      setCategoriesLoading(true)
      try {
        const res = await getCategorySelectOptions({ limit: 1000 })
        if ((res as any).success) {
          const rows = ((res as any).categories ?? []) as any[]
          setCategories(rows.map((c) => ({ id: Number(c.id), name: String(c.name) })))
        }
      } catch (e) {
        console.error('Failed to load categories', e)
      } finally {
        setCategoriesLoading(false)
      }
    })()

    return () => {
      cleanupTimers.forEach((t) => window.clearTimeout(t))
    }
  }, [isOpen])

  const isMeaningfulDraft = useMemo(() => {
    return (
      !!supplierId ||
      items.length > 0 ||
      Number(defaultDiscountPercent) !== 0 ||
      Number(defaultProfitMarginPercent) !== 0 ||
      !!defaultCategoryId
    )
  }, [defaultCategoryId, defaultDiscountPercent, defaultProfitMarginPercent, items.length, supplierId])

  useEffect(() => {
    if (!isOpen) return
    if (!initialDraftId) return

    const id = Number(initialDraftId)
    if (!Number.isFinite(id) || id < 1) return

    setDraftLoading(true)
    setDraftSaveError(null)
    ;(async () => {
      try {
        const res = await getMyGRNDraft(id)
        if (!(res as any).success) {
          setError((res as any).error || 'Failed to load draft')
          return
        }

        const draft = (res as any).draft
        const header = draft?.header
        const draftItems = (draft?.items ?? []) as any[]

        const defDisc = Number(header?.default_discount_percent ?? 0)
        const defMargin = Number(header?.default_profit_margin_percent ?? 0)

        setDraftId(Number(header?.id))
        setDraftNumber(String(header?.draft_number || ''))
        setSupplierId(header?.supplier_id != null ? Number(header.supplier_id) : null)
        setReceivedDate(toDateTimeLocal(header?.received_date))

        setDefaultDiscountPercent(defDisc)
        setDefaultProfitMarginPercent(defMargin)
        setDefaultCategoryId(header?.default_category_id != null ? Number(header.default_category_id) : null)

        setNewDiscountPercent(defDisc)
        setNewMarginPercent(defMargin)
        setNewCategoryId(null)

        const mapped: ItemUI[] = draftItems
          .map((it: any) => {
            const type = String(it.type || '').toLowerCase()
            const unit_cost = Number(it.unit_cost) || 0
            const unit_price = Number(it.unit_price) || 0
            const discount_percent = defDisc
            const discounted = unit_cost * (1 - discount_percent / 100)
            const inferredMargin = discounted > 0 ? ((unit_price / discounted) - 1) * 100 : defMargin
            const profit_margin_percent = Number.isFinite(inferredMargin) ? inferredMargin : defMargin

            if (type === 'existing') {
              return {
                key: makeKey(),
                type: 'existing',
                variant_id: Number(it.variant_id),
                quantity_received: Number(it.quantity_received) || 0,
                quantity_rejected: Number(it.quantity_rejected) || 0,
                unit_cost,
                unit_price: computeUnitPrice(unit_cost, discount_percent, profit_margin_percent),
                remarks: it.remarks ?? null,
                product_name: it.product_name ?? it.existing_product_name,
                variant_sku: it.variant_sku ?? it.existing_variant_sku,
                size: it.size ?? it.existing_size ?? null,
                color: it.color ?? it.existing_color ?? null,
                material: it.material ?? it.existing_material ?? null,
                discount_percent,
                profit_margin_percent,
              } as ItemUI
            }

            return {
              key: makeKey(),
              type: 'new',
              supplier_id: Number(it.supplier_id),
              product_name: String(it.product_name || ''),
              category_id: it.category_id == null ? null : Number(it.category_id),
              category_name: it.category_name ?? null,
              product_sku: it.product_sku ?? null,
              product_barcode: it.product_barcode ?? null,
              variant_sku: String(it.variant_sku || ''),
              size: it.size ?? null,
              color: it.color ?? null,
              material: it.material ?? null,
              quantity_received: Number(it.quantity_received) || 0,
              quantity_rejected: Number(it.quantity_rejected) || 0,
              unit_cost,
              unit_price: computeUnitPrice(unit_cost, discount_percent, profit_margin_percent),
              remarks: it.remarks ?? null,
              discount_percent,
              profit_margin_percent,
            } as ItemUI
          })
          .filter((x: any) => x && x.type)

        setItems(mapped)
      } catch (e: any) {
        setError(e?.message || 'Failed to load draft')
      } finally {
        setDraftLoading(false)
      }
    })()
  }, [initialDraftId, isOpen])

  useEffect(() => {
    if (!isOpen) return
    if (draftLoading) return
    if (loading) return
    if (!isMeaningfulDraft) return

    const currentSeq = ++lastSaveSeq.current
    const handle = setTimeout(async () => {
      if (currentSeq !== lastSaveSeq.current) return

      setDraftSaving(true)
      setDraftSaveError(null)
      try {
        const itemsPayload = items.map((it) => {
          if (it.type === 'existing') {
            const existing: CreateGRNItemExisting = {
              type: 'existing',
              variant_id: Number((it as any).variant_id),
              quantity_received: Number((it as any).quantity_received) || 0,
              quantity_rejected: Number((it as any).quantity_rejected) || 0,
              unit_cost: Number((it as any).unit_cost) || 0,
              unit_price: Number((it as any).unit_price) || 0,
              remarks: (it as any).remarks ?? null,
            }
            return existing
          }

          const nw = it as any
          const newItem: CreateGRNItemNew = {
            type: 'new',
            supplier_id: Number(nw.supplier_id),
            product_name: String(nw.product_name),
            category_id: nw.category_id == null ? null : Number(nw.category_id),
            product_sku: nw.product_sku ?? null,
            product_barcode: nw.product_barcode ?? null,
            variant_sku: String(nw.variant_sku),
            size: nw.size ?? null,
            color: nw.color ?? null,
            material: nw.material ?? null,
            quantity_received: Number(nw.quantity_received) || 0,
            quantity_rejected: Number(nw.quantity_rejected) || 0,
            unit_cost: Number(nw.unit_cost) || 0,
            unit_price: Number(nw.unit_price) || 0,
            remarks: nw.remarks ?? null,
          }
          return newItem
        })

        const res = await saveMyGRNDraft({
          id: draftId ?? undefined,
          supplier_id: supplierId ?? null,
          received_date: toMySqlDateTime(receivedDate) ?? null,
          default_discount_percent: Number(defaultDiscountPercent) || 0,
          default_profit_margin_percent: Number(defaultProfitMarginPercent) || 0,
          default_category_id: defaultCategoryId ?? null,
          items: itemsPayload,
        })

        if (currentSeq !== lastSaveSeq.current) return

        if ((res as any).success) {
          setDraftId(Number((res as any).draft_id))
          setDraftNumber(String((res as any).draft_number || ''))
        } else {
          setDraftSaveError((res as any).error || 'Failed to save draft')
        }
      } catch (e: any) {
        if (currentSeq !== lastSaveSeq.current) return
        setDraftSaveError(e?.message || 'Failed to save draft')
      } finally {
        if (currentSeq === lastSaveSeq.current) setDraftSaving(false)
      }
    }, 900)

    return () => clearTimeout(handle)
  }, [
    defaultCategoryId,
    defaultDiscountPercent,
    defaultProfitMarginPercent,
    draftId,
    draftLoading,
    isMeaningfulDraft,
    isOpen,
    items,
    loading,
    receivedDate,
    supplierId,
  ])

  const getCategoryName = (id: number | null | undefined) => {
    if (!id) return null
    const found = categories.find((c) => c.id === id)
    return found?.name ?? null
  }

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
          setCategories((prev) => {
            if (prev.some((c) => c.id === option.id)) return prev
            return [...prev, option].sort((a, b) => a.name.localeCompare(b.name))
          })
          return option.id
        }

        const reload = await getCategorySelectOptions({ limit: 1000 })
        if ((reload as any).success) {
          const rows = ((reload as any).categories ?? []) as any[]
          const next = rows.map((c) => ({ id: Number(c.id), name: String(c.name) }))
          setCategories(next)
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
    if (!supplierId) {
      setVariantResults([])
      return
    }

    const handle = setTimeout(async () => {
      setVariantLoading(true)
      try {
        const res = await listSupplierCatalogBySupplier(supplierId, variantSearch)
        if (res.success) {
          setVariantResults((res as any).rows ?? [])
        } else {
          setVariantResults([])
        }
      } finally {
        setVariantLoading(false)
      }
    }, 350)

    return () => clearTimeout(handle)
  }, [isOpen, supplierId, variantSearch])

  const canSubmit = supplierId && items.length > 0 && !loading

  const addExisting = (row: SupplierVariationRow) => {
    setItems((prev) => {
      const existingIndex = prev.findIndex((it) => it.type === 'existing' && 'variant_id' in it && it.variant_id === row.variant_id)
      if (existingIndex >= 0) return prev
      const unit_cost = Number(row.cost_price ?? 0)
      const discount_percent = Number(defaultDiscountPercent) || 0
      const profit_margin_percent = Number(defaultProfitMarginPercent) || 0
      const unit_price = computeUnitPrice(unit_cost, discount_percent, profit_margin_percent)

      const newItem: ItemUI = {
        key: makeKey(),
        type: 'existing',
        variant_id: row.variant_id,
        quantity_received: 1,
        quantity_rejected: 0,
        unit_cost,
        unit_price,
        remarks: null,
        product_name: row.product_name,
        variant_sku: row.variant_sku,
        size: row.size,
        color: row.color,
        material: row.material,
        discount_percent,
        profit_margin_percent,
      }
      return [newItem, ...prev]
    })
  }

  const makeReceivingSku = (baseSku: string | null | undefined, productId: number) => {
    const s = (baseSku ?? '').trim()
    if (s) return s
    return `P${productId}-GRN`
  }

  const addCatalogItem = (row: SupplierCatalogItem) => {
    if (row.type === 'variation') return addExisting(row)
    if (!supplierId) return

    const unit_cost = Number(row.cost_price ?? 0)
    const discount_percent = Number(defaultDiscountPercent) || 0
    const profit_margin_percent = Number(defaultProfitMarginPercent) || 0
    const unit_price = computeUnitPrice(unit_cost, discount_percent, profit_margin_percent)

    const newItem: ItemUI = {
      key: makeKey(),
      type: 'existing-product',
      product_id: row.product_id,
      quantity_received: 1,
      quantity_rejected: 0,
      unit_cost,
      unit_price,
      remarks: null,
      product_name: row.product_name,
      discount_percent,
      profit_margin_percent,
    }

    setItems((prev) => [newItem, ...prev])
  }

  const addNewItem = () => {
    if (!supplierId) return
    if (!newProductName.trim()) {
      setError('New item: product name is required')
      return
    }
    if (!newVariantSku.trim()) {
      setError('New item: SKU is required')
      return
    }

    const cleanedBarcode = sanitizeBarcode(newProductBarcode).trim()
    if (cleanedBarcode && !/^\d{6,11}$/.test(cleanedBarcode)) {
      setError('New item: barcode must be 6 to 11 digits')
      return
    }

    const effectiveCategoryId = newCategoryId ?? defaultCategoryId
    const newItem: ItemUI = {
      key: makeKey(),
      type: 'new',
      supplier_id: supplierId,
      product_name: newProductName.trim(),
      category_id: effectiveCategoryId,
      category_name: getCategoryName(effectiveCategoryId),
      product_sku: null,
      product_barcode: cleanedBarcode || null,
      variant_sku: newVariantSku.trim(),
      size: newHasVariations ? newSize.trim() || null : null,
      color: newHasVariations ? newColor.trim() || null : null,
      material: newHasVariations ? newMaterial.trim() || null : null,
      quantity_received: toNonNegativeInt(newQtyReceived),
      quantity_rejected: Math.min(toNonNegativeInt(newQtyRejected), toNonNegativeInt(newQtyReceived)),
      unit_cost: Number(newUnitCost) || 0,
      unit_price: newUnitPrice,
      remarks: newRemarks.trim() || null,
      discount_percent: Number(newDiscountPercent) || 0,
      profit_margin_percent: Number(newMarginPercent) || 0,
    }

    setItems((prev) => [newItem, ...prev])

    setNewProductName('')
    setNewVariantSku('')
    setNewProductBarcode('')
    setNewSize('')
    setNewColor('')
    setNewMaterial('')
    setNewHasVariations(false)
    setNewQtyReceived(1)
    setNewQtyRejected(0)
    setNewUnitCost(0)
    setNewDiscountPercent(0)
    setNewMarginPercent(0)
    setNewRemarks('')
    setNewCategoryId(null)
    setError(null)
  }

  const generateNewItemBarcode = async () => {
    setNewBarcodeGenerating(true)
    try {
      const res = await getNextBarcode()
      if ((res as any)?.success && (res as any)?.barcode) {
        setNewProductBarcode(sanitizeBarcode(String((res as any).barcode)))
      }
    } finally {
      setNewBarcodeGenerating(false)
    }
  }

  const generateBarcodeForItem = async (key: string) => {
    setItemBarcodeGeneratingKey(key)
    try {
      const res = await getNextBarcode()
      if ((res as any)?.success && (res as any)?.barcode) {
        const bc = sanitizeBarcode(String((res as any).barcode))
        updateItem(key, { product_barcode: bc } as any)
      }
    } finally {
      setItemBarcodeGeneratingKey((prev) => (prev === key ? null : prev))
    }
  }

  const removeItem = (key: string) => setItems((prev) => prev.filter((x) => x.key !== key))

  const applyDefaultCategoryToNewItems = () => {
    if (!defaultCategoryId) return
    setItems((prev) =>
      prev.map((x) => {
        if ((x as any).type !== 'new') return x
        if ((x as any).category_id != null) return x
        return {
          ...x,
          category_id: defaultCategoryId,
          category_name: getCategoryName(defaultCategoryId),
        } as ItemUI
      })
    )
  }

  const applyDefaultsToAllItems = () => {
    const discount = Number(defaultDiscountPercent) || 0
    const margin = Number(defaultProfitMarginPercent) || 0
    setItems((prev) =>
      prev.map((x) => {
        const unit_cost = Number((x as any).unit_cost) || 0
        return {
          ...x,
          discount_percent: discount,
          profit_margin_percent: margin,
          unit_price: computeUnitPrice(unit_cost, discount, margin),
        } as ItemUI
      })
    )
  }

  const updateItem = (key: string, patch: Partial<ItemUI>) => {
    setItems((prev) =>
      prev.map((x) => {
        if (x.key !== key) return x
        const next = { ...x, ...patch } as ItemUI

        const received = toNonNegativeInt((next as any).quantity_received)
        const rejected = toNonNegativeInt((next as any).quantity_rejected)
        ;(next as any).quantity_received = received
        ;(next as any).quantity_rejected = Math.min(rejected, received)

        if ((next as any).type === 'new') {
          const cid = (next as any).category_id as number | null | undefined
          ;(next as any).category_name = getCategoryName(cid)
        }

        // Recompute unit_price based on current UI discount/margin, unless explicitly overridden.
        const discount = 'discount_percent' in next ? Number((next as any).discount_percent) : 0
        const margin = 'profit_margin_percent' in next ? Number((next as any).profit_margin_percent) : 0
        const cost = Number((next as any).unit_cost)
        ;(next as any).unit_price = computeUnitPrice(cost, discount, margin)

        return next
      })
    )
  }

  const totalReceived = useMemo(() => {
    return items.reduce((sum, it) => sum + Number((it as any).quantity_received || 0), 0)
  }, [items])

  const totalNet = useMemo(() => {
    return items.reduce((sum, it) => {
      const r = Number((it as any).quantity_received || 0)
      const rej = Number((it as any).quantity_rejected || 0)
      return sum + Math.max(0, r - rej)
    }, 0)
  }, [items])


  if (!isOpen) return null

  const inputCls =
    'w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-zinc-100 text-sm px-3.5 py-2.5 outline-none transition-all duration-200 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 placeholder-zinc-400 dark:placeholder-zinc-500'

  const selectCls =
    'w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-zinc-100 text-sm px-3.5 py-2.5 outline-none transition-all duration-200 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50'

  const numInputCls =
    'w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-zinc-100 text-sm px-3 py-2 outline-none transition-all duration-200 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 text-right tabular-nums'

  const tableNumInputCls =
    'w-20 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-zinc-100 text-sm px-2.5 py-1.5 outline-none transition-all duration-200 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 text-right tabular-nums'

  const handleCloseInternal = async () => {
    lastSaveSeq.current += 1
    setDraftSaving(false)
    try {
      if (draftId && !isMeaningfulDraft) {
        await deleteMyGRNDraft(draftId)
      }
    } finally {
      onClose()
    }
  }

  const handleSubmit = async () => {
    lastSaveSeq.current += 1
    setDraftSaving(false)
    setDraftSaveError(null)

    if (!supplierId) {
      toast.warning('Please select a supplier')
      return
    }
    if (items.length === 0) {
      toast.warning('Add at least one item')
      return
    }

    lastSaveSeq.current++
    setLoading(true)
    setError(null)

    try {
      const itemsPayload = items.map((it) => {
        if (it.type === 'existing') {
          const existing: CreateGRNItemExisting = {
            type: 'existing',
            variant_id: Number((it as any).variant_id),
            quantity_received: Number((it as any).quantity_received) || 0,
            quantity_rejected: Number((it as any).quantity_rejected) || 0,
            unit_cost: Number((it as any).unit_cost) || 0,
            unit_price: Number((it as any).unit_price) || 0,
            remarks: (it as any).remarks ?? null,
          }
          return existing
        }

        if (it.type === 'existing-product') {
          const existingProduct: CreateGRNItemExistingProduct = {
            type: 'existing-product',
            product_id: Number((it as any).product_id),
            quantity_received: Number((it as any).quantity_received) || 0,
            quantity_rejected: Number((it as any).quantity_rejected) || 0,
            unit_cost: Number((it as any).unit_cost) || 0,
            unit_price: Number((it as any).unit_price) || 0,
            remarks: (it as any).remarks ?? null,
          }
          return existingProduct
        }

        const nw = it as any
        const newItem: CreateGRNItemNew = {
          type: 'new',
          supplier_id: Number(nw.supplier_id),
          product_name: String(nw.product_name),
          category_id: nw.category_id == null ? null : Number(nw.category_id),
          product_sku: nw.product_sku ?? null,
          product_barcode: nw.product_barcode ?? null,
          variant_sku: String(nw.variant_sku),
          size: nw.size ?? null,
          color: nw.color ?? null,
          material: nw.material ?? null,
          quantity_received: Number(nw.quantity_received) || 0,
          quantity_rejected: Number(nw.quantity_rejected) || 0,
          unit_cost: Number(nw.unit_cost) || 0,
          unit_price: Number(nw.unit_price) || 0,
          remarks: nw.remarks ?? null,
        }
        return newItem
      })

      const saved = await saveMyGRNDraft({
        id: draftId ?? undefined,
        supplier_id: supplierId ?? null,
        received_date: toMySqlDateTime(receivedDate) ?? null,
        default_discount_percent: Number(defaultDiscountPercent) || 0,
        default_profit_margin_percent: Number(defaultProfitMarginPercent) || 0,
        default_category_id: defaultCategoryId ?? null,
        items: itemsPayload,
      })

      if (!(saved as any).success) {
        toast.error((saved as any).error || 'Failed to save draft')
        return
      }

      const did = Number((saved as any).draft_id)
      const created = await finalizeMyGRNDraft(did, { sourceSupplierInvoiceId })

      if ((created as any).success) {
        const grnId = (created as any).grn_id
        toast.success('GRN created successfully!', {
          description: 'GRN has been finalized and stock updated.',
        })
        await handleCloseInternal()
        if (grnId) router.push(`/grn/${grnId}`)
      } else {
        toast.error((created as any).error || 'Failed to create GRN')
      }
    } catch (e: any) {
      toast.error(e?.message || 'Failed to create GRN')
    } finally {
      setLoading(false)
    }
  }

  const totalCost = items.reduce((sum, it) => {
    const r = Number((it as any).quantity_received || 0)
    const rej = Number((it as any).quantity_rejected || 0)
    const net = Math.max(0, r - rej)
    return sum + net * Number((it as any).unit_cost || 0)
  }, 0)

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 overflow-y-auto">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 bg-black/40 backdrop-blur-sm"
          onClick={handleCloseInternal}
        />

        <div className="flex items-start justify-center min-h-screen p-4 sm:p-6">
          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full bg-white dark:bg-zinc-900 rounded-2xl text-left overflow-hidden shadow-2xl sm:max-w-5xl max-h-[92vh] flex flex-col mt-8"
          >
            {/* Header */}
            <div className="px-5 pt-5 pb-4 sm:px-7 sm:pt-6 border-b border-zinc-200 dark:border-zinc-700 bg-gradient-to-r from-emerald-50/50 to-transparent dark:from-emerald-900/10 dark:to-transparent">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 ring-1 ring-emerald-500/20">
                    <ClipboardList className="w-5 h-5 text-emerald-600 dark:text-emerald-400" strokeWidth={1.8} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-zinc-900 dark:text-white">New Goods Received Note</h3>
                    <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">Receive stock into inventory</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {/* Draft status indicator */}
                  <AnimatePresence mode="wait">
                    {draftSaving ? (
                      <motion.div
                        key="saving"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 text-xs font-medium"
                      >
                        <Loader2 className="w-3 h-3 animate-spin" />
                        Saving...
                      </motion.div>
                    ) : draftNumber ? (
                      <motion.div
                        key="saved"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 text-xs font-medium"
                      >
                        <Save className="w-3 h-3" />
                        Draft: {draftNumber}
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                  {draftSaveError && (
                    <span className="text-xs text-red-500">{draftSaveError}</span>
                  )}
                  <Link
                    href="/grn/drafts"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 text-xs font-medium hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    Drafts
                  </Link>
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={handleCloseInternal}
                    className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </motion.button>
                </div>
              </div>
            </div>

            {/* Scrollable body */}
            <div className="px-5 py-5 sm:px-7 overflow-y-auto flex-1 space-y-5">
              {/* Error banner */}
              <AnimatePresence>
                {error && (
                  <motion.div
                    initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                    animate={{ opacity: 1, height: 'auto', marginBottom: 12 }}
                    exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-sm text-red-700 dark:text-red-300">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span className="flex-1">{error}</span>
                      <button onClick={() => setError(null)} className="shrink-0 text-red-400 hover:text-red-600 transition-colors">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Section 1: Supplier & Date */}
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 }}
                className="border border-zinc-200 dark:border-zinc-700/80 rounded-2xl overflow-hidden"
              >
                <div className="flex items-center gap-3 px-5 py-3.5 bg-zinc-50/50 dark:bg-zinc-800/60">
                  <div className="p-1.5 rounded-lg bg-emerald-500/10">
                    <Truck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" strokeWidth={1.8} />
                  </div>
                  <span className="text-sm font-semibold text-zinc-900 dark:text-white">Receiving Details</span>
                </div>
                <div className="p-5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                        <Truck className="w-3.5 h-3.5" /> Supplier
                      </label>
                      <select
                        value={supplierId ?? ''}
                        onChange={(e) => setSupplierId(e.target.value ? Number(e.target.value) : null)}
                        className={selectCls}
                      >
                        <option value="">Select supplier...</option>
                        {suppliers.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                        <Calendar className="w-3.5 h-3.5" /> Received Date
                      </label>
                      <input
                        type="datetime-local"
                        value={receivedDate}
                        onChange={(e) => setReceivedDate(e.target.value)}
                        className={inputCls}
                      />
                    </div>

                    <div className="flex items-end">
                      <div className="w-full grid grid-cols-2 gap-3">
                        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/15 border border-emerald-100 dark:border-emerald-900/30 text-center">
                          <div className="text-lg font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">{totalReceived}</div>
                          <div className="text-[10px] font-medium text-emerald-600/70 dark:text-emerald-400/60 uppercase tracking-wider">Received</div>
                        </div>
                        <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-900/15 border border-blue-100 dark:border-blue-900/30 text-center">
                          <div className="text-lg font-bold text-blue-700 dark:text-blue-400 tabular-nums">{totalNet}</div>
                          <div className="text-[10px] font-medium text-blue-600/70 dark:text-blue-400/60 uppercase tracking-wider">Net In</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Section 2: Default Pricing */}
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="border border-zinc-200 dark:border-zinc-700/80 rounded-2xl overflow-hidden"
              >
                <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-zinc-50/50 dark:bg-zinc-800/60">
                  <div className="flex items-center gap-3">
                    <div className="p-1.5 rounded-lg bg-violet-500/10">
                      <DollarSign className="w-4 h-4 text-violet-600 dark:text-violet-400" strokeWidth={1.8} />
                    </div>
                    <span className="text-sm font-semibold text-zinc-900 dark:text-white">Default Pricing & Category</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      type="button"
                      onClick={() => {
                        applyDefaultsToAllItems()
                        if (items.length > 0) toast.success('Pricing defaults applied to all items')
                      }}
                      disabled={items.length === 0}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-xs font-medium hover:bg-zinc-50 dark:hover:bg-zinc-700 disabled:opacity-40 transition-all"
                    >
                      <Sparkles className="w-3 h-3" /> Apply to all
                    </motion.button>
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      type="button"
                      onClick={() => {
                        applyDefaultCategoryToNewItems()
                        if (items.length > 0 && defaultCategoryId) toast.success('Default category applied to new items')
                      }}
                      disabled={items.length === 0 || !defaultCategoryId}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-xs font-medium hover:bg-zinc-50 dark:hover:bg-zinc-700 disabled:opacity-40 transition-all"
                    >
                      <Tag className="w-3 h-3" /> Apply category
                    </motion.button>
                  </div>
                </div>
                <div className="p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                        <Percent className="w-3.5 h-3.5" /> Default Discount %
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={defaultDiscountPercent}
                        onChange={(e) => setDefaultDiscountPercent(Number(e.target.value))}
                        className={numInputCls}
                      />
                    </div>
                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                        <Percent className="w-3.5 h-3.5" /> Default Profit Margin %
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={defaultProfitMarginPercent}
                        onChange={(e) => setDefaultProfitMarginPercent(Number(e.target.value))}
                        className={numInputCls}
                      />
                    </div>
                    <div className="flex items-end">
                      <motion.button
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.97 }}
                        type="button"
                        onClick={() => {
                          setNewDiscountPercent(Number(defaultDiscountPercent) || 0)
                          setNewMarginPercent(Number(defaultProfitMarginPercent) || 0)
                          setNewCategoryId(defaultCategoryId)
                          toast.info('Defaults applied to "Add New Item" form')
                        }}
                        className="w-full inline-flex justify-center items-center gap-2 px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-xs font-medium hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-all"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                        Use for new item form
                      </motion.button>
                    </div>
                  </div>
                  <div>
                    <CategoryCombobox
                      label="Default category (for new items)"
                      valueId={defaultCategoryId}
                      onChangeId={setDefaultCategoryId}
                      options={categories}
                      loading={categoriesLoading}
                      includeNone
                      allowCreate
                      onCreate={createAndAddCategory}
                      placeholder="Search categories (optional)..."
                    />
                  </div>
                </div>
              </motion.div>

              {/* Section 3: Add Items (2-column layout) */}
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 }}
                className="grid grid-cols-1 lg:grid-cols-2 gap-5"
              >
                {/* Add Existing Variation */}
                <div className="border border-zinc-200 dark:border-zinc-700/80 rounded-2xl overflow-hidden">
                  <div className="flex items-center gap-3 px-5 py-3.5 bg-zinc-50/50 dark:bg-zinc-800/60">
                    <div className="p-1.5 rounded-lg bg-blue-500/10">
                      <Package className="w-4 h-4 text-blue-600 dark:text-blue-400" strokeWidth={1.8} />
                    </div>
                    <span className="text-sm font-semibold text-zinc-900 dark:text-white">Add Existing Variation</span>
                  </div>
                  <div className="p-5 space-y-3">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                      <input
                        type="text"
                        placeholder={supplierId ? 'Search variations...' : 'Select supplier first'}
                        disabled={!supplierId}
                        value={variantSearch}
                        onChange={(e) => setVariantSearch(e.target.value)}
                        className="pl-9 pr-4 py-2.5 w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-zinc-100 text-sm outline-none transition-all duration-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500/50 placeholder-zinc-400 dark:placeholder-zinc-500 disabled:opacity-50"
                      />
                    </div>

                    <div className="max-h-72 overflow-auto rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900">
                      {variantLoading ? (
                        <div className="p-6 text-center">
                          <Loader2 className="w-5 h-5 text-blue-500 animate-spin mx-auto mb-2" />
                          <span className="text-xs text-zinc-500">Searching...</span>
                        </div>
                      ) : variantResults.length === 0 ? (
                        <div className="p-6 text-center">
                          <Package className="w-5 h-5 text-zinc-300 dark:text-zinc-600 mx-auto mb-2" />
                          <span className="text-xs text-zinc-500">No results</span>
                        </div>
                      ) : (
                        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                          {variantResults.slice(0, 25).map((v) => {
                            const isVariation = v.type === 'variation'
                            const key = isVariation ? `v-${v.variant_id}` : `p-${v.product_id}`
                            const title = isVariation
                              ? `${v.product_name} — ${v.variant_sku}`
                              : `${v.product_name} — ${(v.product_sku || v.product_barcode || 'Base product')}`

                            return (
                              <li key={key} className="p-3 flex items-center justify-between hover:bg-blue-50/50 dark:hover:bg-blue-900/15 transition-colors group">
                                <div className="min-w-0 flex-1">
                                  <div className="text-sm font-medium text-zinc-900 dark:text-white truncate">{title}</div>
                                  {isVariation ? (
                                    <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 flex flex-wrap gap-2">
                                      {v.size && <span className="inline-flex items-center gap-0.5"><Ruler className="w-3 h-3" />{v.size}</span>}
                                      {v.color && <span className="inline-flex items-center gap-0.5"><Palette className="w-3 h-3" />{v.color}</span>}
                                      {v.material && <span className="inline-flex items-center gap-0.5"><Box className="w-3 h-3" />{v.material}</span>}
                                    </div>
                                  ) : (
                                    <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">No variations</div>
                                  )}
                                </div>
                                <motion.button
                                  whileHover={{ scale: 1.05 }}
                                  whileTap={{ scale: 0.95 }}
                                  onClick={() => {
                                    addCatalogItem(v)
                                    toast.success(`Added: ${v.product_name}`, { duration: 1500 })
                                  }}
                                  className="ml-3 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800/50 text-blue-700 dark:text-blue-400 text-xs font-semibold hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-all opacity-70 group-hover:opacity-100"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </motion.button>
                              </li>
                            )
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>

                {/* Add New Item */}
                <div className="border border-zinc-200 dark:border-zinc-700/80 rounded-2xl overflow-hidden">
                  <div className="flex items-center gap-3 px-5 py-3.5 bg-zinc-50/50 dark:bg-zinc-800/60">
                    <div className="p-1.5 rounded-lg bg-amber-500/10">
                      <Plus className="w-4 h-4 text-amber-600 dark:text-amber-400" strokeWidth={1.8} />
                    </div>
                    <span className="text-sm font-semibold text-zinc-900 dark:text-white">Add New Item</span>
                  </div>
                  <div className="p-5 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="sm:col-span-2">
                        <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                          <Package className="w-3.5 h-3.5" /> Product Name
                        </label>
                        <input
                          value={newProductName}
                          onChange={(e) => setNewProductName(e.target.value)}
                          className={inputCls}
                          placeholder="e.g. Wooden Chair"
                        />
                      </div>

                      <div>
                        <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                          <Hash className="w-3.5 h-3.5" /> {newHasVariations ? 'Variant SKU' : 'SKU'}
                        </label>
                        <input
                          value={newVariantSku}
                          onChange={(e) => setNewVariantSku(e.target.value)}
                          className={inputCls}
                          placeholder={newHasVariations ? 'e.g. CHAIR-BLK-M' : 'e.g. CHAIR'}
                        />
                      </div>

                      <div>
                        <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                          <Barcode className="w-3.5 h-3.5" /> Barcode
                        </label>
                        <div className="flex">
                          <input
                            value={newProductBarcode}
                            onChange={(e) => setNewProductBarcode(sanitizeBarcode(e.target.value))}
                            maxLength={11}
                            placeholder="Optional (6-11 digits)"
                            className="flex-1 rounded-l-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-zinc-100 text-sm px-3.5 py-2.5 outline-none transition-all duration-200 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 placeholder-zinc-400 dark:placeholder-zinc-500"
                          />
                          <motion.button
                            whileTap={{ scale: 0.92 }}
                            type="button"
                            onClick={generateNewItemBarcode}
                            disabled={newBarcodeGenerating}
                            className="px-3 border border-l-0 border-zinc-200 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-r-xl text-zinc-600 dark:text-zinc-300 disabled:opacity-50 transition-all"
                            title="Generate barcode"
                          >
                            <RefreshCw className={`w-4 h-4 ${newBarcodeGenerating ? 'animate-spin' : ''}`} />
                          </motion.button>
                        </div>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="inline-flex items-center gap-2.5 text-xs text-zinc-600 dark:text-zinc-300 select-none cursor-pointer group">
                          <input
                            type="checkbox"
                            checked={newHasVariations}
                            onChange={(e) => setNewHasVariations(e.target.checked)}
                            className="h-4 w-4 rounded-md border-zinc-300 dark:border-zinc-600 text-emerald-600 focus:ring-emerald-500 transition-colors"
                          />
                          <span className="group-hover:text-zinc-900 dark:group-hover:text-zinc-100 transition-colors">This product has variations (size, color, material)</span>
                        </label>
                      </div>

                      <div className="sm:col-span-2">
                        <CategoryCombobox
                          label="Category"
                          valueId={newCategoryId}
                          onChangeId={setNewCategoryId}
                          options={categories}
                          loading={categoriesLoading}
                          includeNone
                          allowCreate
                          onCreate={createAndAddCategory}
                          placeholder={
                            defaultCategoryId
                              ? `Search categories (default: ${getCategoryName(defaultCategoryId) ?? 'none'})...`
                              : 'Search categories (optional)...'
                          }
                        />
                        <div className="mt-1 text-xs text-zinc-400">
                          Effective: {getCategoryName(newCategoryId ?? defaultCategoryId) ?? '(none)'}
                        </div>
                      </div>
                    </div>

                    {/* Pricing row */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                          <DollarSign className="w-3 h-3" /> Unit Cost
                        </label>
                        <input type="number" min={0} step="0.01" value={newUnitCost} onChange={(e) => setNewUnitCost(Number(e.target.value))} className={numInputCls} />
                      </div>
                      <div>
                        <label className="flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                          <Percent className="w-3 h-3" /> Discount
                        </label>
                        <input type="number" min={0} step="0.01" value={newDiscountPercent} onChange={(e) => setNewDiscountPercent(Number(e.target.value))} className={numInputCls} />
                      </div>
                      <div>
                        <label className="flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                          <Percent className="w-3 h-3" /> Margin
                        </label>
                        <input type="number" min={0} step="0.01" value={newMarginPercent} onChange={(e) => setNewMarginPercent(Number(e.target.value))} className={numInputCls} />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5 block">Unit Price</label>
                        <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-900/15 border border-emerald-100 dark:border-emerald-900/30 text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums text-right">
                          {newUnitPrice.toFixed(2)}
                        </div>
                      </div>
                    </div>

                    {/* Quantities row */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5 block">Qty Received</label>
                        <input
                          type="number" min={0} step={1} value={newQtyReceived}
                          onChange={(e) => {
                            const nextReceived = Number(e.target.value)
                            setNewQtyReceived(nextReceived)
                            setNewQtyRejected((prev) => Math.min(toNonNegativeInt(prev), toNonNegativeInt(nextReceived)))
                          }}
                          className={numInputCls}
                        />
                        <div className="mt-1 text-[10px] text-zinc-400 text-right tabular-nums">
                          Net: {Math.max(0, toNonNegativeInt(newQtyReceived) - toNonNegativeInt(newQtyRejected))}
                        </div>
                      </div>
                      <div>
                        <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5 block">Qty Rejected</label>
                        <input
                          type="number" min={0} step={1} value={newQtyRejected}
                          onChange={(e) => {
                            const nextRejected = Number(e.target.value)
                            setNewQtyRejected(Math.min(toNonNegativeInt(nextRejected), toNonNegativeInt(newQtyReceived)))
                          }}
                          className={numInputCls}
                        />
                      </div>
                    </div>

                    {/* Variations fields */}
                    <AnimatePresence>
                      {newHasVariations && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.2 }}
                          className="overflow-hidden"
                        >
                          <div className="grid grid-cols-3 gap-3">
                            <div>
                              <label className="flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                                <Ruler className="w-3 h-3" /> Size
                              </label>
                              <input value={newSize} onChange={(e) => setNewSize(e.target.value)} className={inputCls} placeholder="e.g. Medium" />
                            </div>
                            <div>
                              <label className="flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                                <Palette className="w-3 h-3" /> Color
                              </label>
                              <input value={newColor} onChange={(e) => setNewColor(e.target.value)} className={inputCls} placeholder="e.g. Black" />
                            </div>
                            <div>
                              <label className="flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                                <Box className="w-3 h-3" /> Material
                              </label>
                              <input value={newMaterial} onChange={(e) => setNewMaterial(e.target.value)} className={inputCls} placeholder="e.g. Teak" />
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <div>
                      <label className="flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                        <MessageSquare className="w-3 h-3" /> Remarks
                      </label>
                      <input
                        value={newRemarks}
                        onChange={(e) => setNewRemarks(e.target.value)}
                        className={inputCls}
                        placeholder="Optional notes..."
                      />
                    </div>

                    <motion.button
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => {
                        addNewItem()
                        if (newProductName.trim() && newVariantSku.trim()) {
                          toast.success(`Added: ${newProductName}`, { duration: 1500 })
                        }
                      }}
                      disabled={!supplierId}
                      className="w-full inline-flex justify-center items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-white text-sm font-semibold shadow-lg shadow-amber-500/15 transition-all duration-200 disabled:opacity-50 disabled:shadow-none"
                    >
                      <Plus className="w-4 h-4" strokeWidth={2.5} />
                      Add New Item
                    </motion.button>
                  </div>
                </div>
              </motion.div>

              {/* Section 4: Items Table */}
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="border border-zinc-200 dark:border-zinc-700/80 rounded-2xl overflow-hidden"
              >
                <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-zinc-50/50 dark:bg-zinc-800/60">
                  <div className="flex items-center gap-3">
                    <div className="p-1.5 rounded-lg bg-emerald-500/10">
                      <ClipboardList className="w-4 h-4 text-emerald-600 dark:text-emerald-400" strokeWidth={1.8} />
                    </div>
                    <span className="text-sm font-semibold text-zinc-900 dark:text-white">Items</span>
                    {items.length > 0 && (
                      <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400">
                        {items.length}
                      </span>
                    )}
                  </div>
                  {items.length > 0 && (
                    <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 tabular-nums">
                      Total Cost: <span className="text-emerald-600 dark:text-emerald-400">{round2(totalCost).toFixed(2)}</span>
                    </div>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="bg-zinc-50/80 dark:bg-zinc-800/60 text-zinc-600 dark:text-zinc-300 text-xs font-semibold uppercase tracking-wider border-b border-zinc-200 dark:border-zinc-700">
                      <tr>
                        <th className="px-4 py-3 text-left">Item</th>
                        <th className="px-4 py-3 text-left">Type</th>
                        <th className="px-4 py-3 text-left">Category</th>
                        <th className="px-4 py-3 text-right">Qty</th>
                        <th className="px-4 py-3 text-right">Rejected</th>
                        <th className="px-4 py-3 text-right">Unit Cost</th>
                        <th className="px-4 py-3 text-right">Disc %</th>
                        <th className="px-4 py-3 text-right">Margin %</th>
                        <th className="px-4 py-3 text-right">Price</th>
                        <th className="px-4 py-3 w-10"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                      {items.length === 0 ? (
                        <tr>
                          <td colSpan={10} className="px-4 py-10 text-center">
                            <div className="flex flex-col items-center gap-2">
                              <Package className="w-6 h-6 text-zinc-300 dark:text-zinc-600" />
                              <p className="text-sm text-zinc-500">No items added yet</p>
                              <p className="text-xs text-zinc-400">Use the sections above to add items</p>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        <AnimatePresence>
                          {items.map((it, idx) => (
                            <motion.tr
                              key={it.key}
                              initial={{ opacity: 0, y: -8 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, x: -20, height: 0 }}
                              transition={{ duration: 0.2 }}
                              className="group hover:bg-emerald-50/40 dark:hover:bg-emerald-900/15 transition-colors"
                            >
                              <td className="px-4 py-3">
                                <div className="min-w-0">
                                  <div className="text-sm font-medium text-zinc-900 dark:text-white truncate max-w-[200px]">
                                    {(it as any).product_name ?? '-'}
                                  </div>
                                  <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">{(it as any).variant_sku ?? '-'}</div>
                                  {it.type === 'new' && (
                                    <div className="mt-1.5 flex items-center gap-1">
                                      <input
                                        value={sanitizeBarcode(String((it as any).product_barcode ?? ''))}
                                        onChange={(e) => updateItem(it.key, { product_barcode: sanitizeBarcode(e.target.value) || null } as any)}
                                        maxLength={11}
                                        placeholder="Barcode"
                                        className="w-24 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-xs px-2 py-1 outline-none focus:ring-1 focus:ring-emerald-500/20"
                                      />
                                      <motion.button
                                        whileTap={{ scale: 0.9 }}
                                        type="button"
                                        onClick={() => void generateBarcodeForItem(it.key)}
                                        disabled={itemBarcodeGeneratingKey === it.key}
                                        className="p-1 rounded-md bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-500 transition-colors disabled:opacity-50"
                                      >
                                        <RefreshCw className={`w-3 h-3 ${itemBarcodeGeneratingKey === it.key ? 'animate-spin' : ''}`} />
                                      </motion.button>
                                    </div>
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <span className={`inline-flex px-2 py-0.5 text-[10px] font-semibold rounded-full ${
                                  it.type === 'existing' || it.type === 'existing-product'
                                    ? 'bg-blue-100 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400'
                                    : 'bg-amber-100 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400'
                                }`}>
                                  {it.type === 'new' ? 'New' : 'Existing'}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                {it.type === 'new' ? (
                                  <div className="w-48 max-w-full">
                                    <CategoryCombobox
                                      label=""
                                      valueId={((it as any).category_id ?? null) as any}
                                      onChangeId={(id) => updateItem(it.key, { category_id: id } as any)}
                                      options={categories}
                                      loading={categoriesLoading}
                                      includeNone
                                      allowCreate
                                      onCreate={createAndAddCategory}
                                      placeholder="Category..."
                                    />
                                  </div>
                                ) : (
                                  <span className="text-xs text-zinc-400">-</span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <input
                                  type="number" min={0} step={1}
                                  value={(it as any).quantity_received}
                                  onChange={(e) => updateItem(it.key, { quantity_received: Number(e.target.value) } as any)}
                                  className={tableNumInputCls}
                                />
                                <div className="mt-0.5 text-[10px] text-zinc-400 tabular-nums">
                                  Net: {Math.max(0, toNonNegativeInt((it as any).quantity_received) - toNonNegativeInt((it as any).quantity_rejected ?? 0))}
                                </div>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <input
                                  type="number" min={0} step={1}
                                  value={(it as any).quantity_rejected ?? 0}
                                  onChange={(e) => updateItem(it.key, { quantity_rejected: Number(e.target.value) } as any)}
                                  className={tableNumInputCls}
                                />
                              </td>
                              <td className="px-4 py-3 text-right">
                                <input
                                  type="number" min={0} step={0.01}
                                  value={(it as any).unit_cost}
                                  onChange={(e) => updateItem(it.key, { unit_cost: Number(e.target.value) } as any)}
                                  className="w-24 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-zinc-100 text-sm px-2.5 py-1.5 outline-none transition-all duration-200 focus:ring-2 focus:ring-emerald-500/20 text-right tabular-nums"
                                />
                              </td>
                              <td className="px-4 py-3 text-right">
                                <input
                                  type="number" min={0} step={0.01}
                                  value={(it as any).discount_percent}
                                  onChange={(e) => updateItem(it.key, { discount_percent: Number(e.target.value) } as any)}
                                  className={tableNumInputCls}
                                />
                              </td>
                              <td className="px-4 py-3 text-right">
                                <input
                                  type="number" min={0} step={0.01}
                                  value={(it as any).profit_margin_percent}
                                  onChange={(e) => updateItem(it.key, { profit_margin_percent: Number(e.target.value) } as any)}
                                  className={tableNumInputCls}
                                />
                              </td>
                              <td className="px-4 py-3 text-right">
                                <span className="font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">{(it as any).unit_price}</span>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <motion.button
                                  whileHover={{ scale: 1.1 }}
                                  whileTap={{ scale: 0.9 }}
                                  onClick={() => {
                                    removeItem(it.key)
                                    toast.info('Item removed', { duration: 1500 })
                                  }}
                                  className="p-1.5 rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/10 transition-all opacity-50 group-hover:opacity-100"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </motion.button>
                              </td>
                            </motion.tr>
                          ))}
                        </AnimatePresence>
                      )}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            </div>

            {/* Footer */}
            <div className="px-5 py-4 sm:px-7 border-t border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-800/40 flex items-center justify-between gap-4">
              <div className="text-xs text-zinc-500">
                {items.length > 0 && (
                  <span>
                    {items.length} item{items.length !== 1 ? 's' : ''} &middot; Net: {totalNet} units &middot; Cost: {round2(totalCost).toFixed(2)}
                  </span>
                )}
              </div>
              <div className="flex gap-2.5">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={handleCloseInternal}
                  disabled={loading}
                  className="px-5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-sm font-medium hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-all disabled:opacity-50"
                >
                  Cancel
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={handleSubmit}
                  disabled={!canSubmit}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white text-sm font-semibold shadow-lg shadow-emerald-500/20 transition-all disabled:opacity-50 disabled:shadow-none inline-flex items-center gap-2"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      Create GRN
                    </>
                  )}
                </motion.button>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </AnimatePresence>
  )
}
