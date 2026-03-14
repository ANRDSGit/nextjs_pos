'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { motion, AnimatePresence } from 'motion/react'
import { Combobox } from '@headlessui/react'
import {
  ArrowLeft,
  Package,
  Truck,
  Calendar,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  Search,
  Loader2,
  Percent,
  ClipboardList,
  Check,
  Save,
  AlertTriangle,
  CheckCircle2,
  FileText,
  FolderOpen,
  Barcode,
  Palette,
  Ruler,
  Box,
  Tag,
  ToggleLeft,
  ToggleRight,
  RefreshCw,
  DollarSign,
  Hash,
  X,
  Sparkles,
  ShoppingCart,
  TrendingUp,
  Layers,
  MessageSquare,
  GripVertical,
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
import { createCategory, getCategorySelectOptions } from '@/app/actions/categories'
import { getNextBarcode } from '@/app/actions/products'
import { toast } from 'sonner'
import {
  DndContext,
  type DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

/* ─── Types ─── */
type SupplierRow = { id: number; name: string }
type CategoryOption = { id: number; name: string }

type CategoryOptionWithCreate = CategoryOption & { __create?: true }

type ItemUI = {
  key: string
  type: 'existing' | 'existing-product' | 'new'
  variant_id?: number
  product_id?: number
  product_name: string
  variant_sku?: string
  size?: string | null
  color?: string | null
  material?: string | null
  supplier_id?: number
  category_id?: number | null
  category_name?: string | null
  product_sku?: string | null
  product_barcode?: string | null
  quantity_received: number
  quantity_rejected: number
  unit_cost: number
  discount_percent: number
  profit_margin_percent: number
  unit_price: number
  remarks: string | null
}

/* ─── Utilities ─── */
function nowLocal(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function todayLocal(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function toMySql(value: string | null | undefined): string | undefined {
  if (!value) return undefined
  if (value.includes('T')) {
    const [date, time] = value.split('T')
    if (!date || !time) return undefined
    return `${date} ${time.length === 5 ? `${time}:00` : time}`
  }
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toISOString().slice(0, 19).replace('T', ' ')
}

function toLocal(value: string | null | undefined): string {
  if (!value) return nowLocal()
  const s = String(value)
  if (s.includes(' ') && !s.includes('T')) return s.replace(' ', 'T').slice(0, 16)
  if (s.includes('T')) return s.slice(0, 16)
  const d = new Date(s)
  if (Number.isNaN(d.getTime())) return nowLocal()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function toDateOnly(value: unknown): string {
  if (value == null) return ''
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  const s = String(value)
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10)
  const d = new Date(s)
  if (Number.isNaN(d.getTime())) return ''
  return d.toISOString().slice(0, 10)
}

function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

function makeKey() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function computeSellingPrice(unitCost: number, discountPct: number, marginPct: number) {
  const cost = Number.isFinite(unitCost) ? unitCost : 0
  const disc = Number.isFinite(discountPct) ? discountPct : 0
  const margin = Number.isFinite(marginPct) ? marginPct : 0
  const afterDisc = cost * (1 - disc / 100)
  return round2(afterDisc * (1 + margin / 100))
}

function computeMarginFromSellingPrice(unitCost: number, discountPct: number, sellingPrice: number) {
  const cost = Number.isFinite(unitCost) ? unitCost : 0
  const disc = Number.isFinite(discountPct) ? discountPct : 0
  const sp = Number(sellingPrice) || 0
  const base = cost * (1 - disc / 100)
  if (!Number.isFinite(base) || base <= 0) return 0
  if (!Number.isFinite(sp) || sp <= 0) return 0
  const pct = ((sp / base) - 1) * 100
  return round2(Number.isFinite(pct) ? pct : 0)
}

function sanitizeBarcode(v: string) {
  return String(v || '').replace(/\D/g, '').slice(0, 11)
}

function clampInt(v: unknown, min = 0) {
  const n = typeof v === 'number' ? v : Number(v)
  if (!Number.isFinite(n)) return 0
  return Math.max(min, Math.trunc(n))
}

/* ─── Shared Classes ─── */
const inputCls =
  'w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-zinc-100 text-sm px-3.5 py-2.5 outline-none transition-all duration-200 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 placeholder-zinc-400 dark:placeholder-zinc-500'

const cellInputCls =
  'w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-white text-sm px-2.5 py-2 outline-none transition-all duration-200 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 text-right tabular-nums'

const cellInputLeftCls =
  'w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-white text-sm px-2.5 py-2 outline-none transition-all duration-200 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 placeholder-zinc-400 dark:placeholder-zinc-500'

/* ─── Sortable Row Props ─── */
interface SortableItemRowProps {
  item: ItemUI
  idx: number
  updateItem: (key: string, patch: Partial<ItemUI>) => void
  removeItem: (key: string) => void
}

function SortableItemRow({ item, idx, updateItem, removeItem }: SortableItemRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.key })
  const dndStyle: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
    zIndex: isDragging ? 20 : undefined,
    position: isDragging ? 'relative' : undefined,
  }
  const net = Math.max(0, item.quantity_received - item.quantity_rejected)
  const subtotal = round2(net * item.unit_cost)
  const hasRejected = item.quantity_rejected > 0

  return (
    <tr
      ref={setNodeRef}
      style={dndStyle}
      className={`group transition-colors border-b border-zinc-100 dark:border-zinc-800 last:border-0 ${
        isDragging
          ? 'bg-emerald-50 dark:bg-emerald-900/20 shadow-lg'
          : hasRejected
          ? 'bg-red-50/30 dark:bg-red-900/5 hover:bg-red-50/60 dark:hover:bg-red-900/10'
          : 'hover:bg-emerald-50/40 dark:hover:bg-emerald-900/10'
      }`}
    >
      {/* drag handle */}
      <td className="px-1 py-3 text-center">
        <button
          {...attributes}
          {...listeners}
          className="cursor-grab active:cursor-grabbing p-1 rounded text-zinc-300 hover:text-zinc-500 dark:text-zinc-600 dark:hover:text-zinc-400 transition-colors"
          tabIndex={-1}
          aria-label="Drag to reorder"
        >
          <GripVertical className="w-4 h-4" />
        </button>
      </td>
      {/* # */}
      <td className="px-2 py-3 text-zinc-400 text-xs font-medium tabular-nums">{idx + 1}</td>
      {/* Product */}
      <td className="px-3 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={`inline-flex shrink-0 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded-md ${
              item.type === 'existing' || item.type === 'existing-product'
                ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
            }`}>
              {item.type === 'new' ? 'New' : 'Existing'}
            </span>
            <span className="font-semibold text-zinc-900 dark:text-white truncate text-sm">{item.product_name}</span>
          </div>
          {item.category_name && (
            <p className="text-[10px] text-zinc-400 mt-0.5 truncate">{item.category_name}</p>
          )}
          {[item.size, item.color, item.material].filter(Boolean).length > 0 && (
            <p className="text-[10px] text-zinc-400 mt-0.5 truncate">
              {[item.size, item.color, item.material].filter(Boolean).join(' / ')}
            </p>
          )}
          {hasRejected && (
            <p className="text-[10px] text-red-500 dark:text-red-400 mt-0.5 font-medium">
              Net accepted: {net} of {item.quantity_received}
            </p>
          )}
        </div>
      </td>
      {/* SKU */}
      <td className="px-2 py-3">
        <span className="block text-xs font-mono text-zinc-600 dark:text-zinc-300 truncate">
          {item.variant_sku || item.product_sku || <span className="text-zinc-400">—</span>}
        </span>
      </td>
      {/* Barcode */}
      <td className="px-2 py-3">
        <span className="block text-xs font-mono text-zinc-600 dark:text-zinc-300 truncate">
          {item.product_barcode || <span className="text-zinc-400">—</span>}
        </span>
      </td>
      {/* Qty */}
      <td className="px-2 py-3">
        <input type="number" min={0} value={item.quantity_received}
          onChange={(e) => updateItem(item.key, { quantity_received: clampInt(e.target.value, 0) })}
          className={`${cellInputCls} w-full text-center font-semibold`} />
      </td>
      {/* Rej */}
      <td className="px-2 py-3">
        <input type="number" min={0} value={item.quantity_rejected}
          onChange={(e) => updateItem(item.key, { quantity_rejected: clampInt(e.target.value, 0) })}
          className={`w-full rounded-lg border text-sm px-2.5 py-2 outline-none transition-all duration-200 text-center tabular-nums font-semibold ${
            hasRejected
              ? 'border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300 focus:ring-2 focus:ring-red-500/20 focus:border-red-500/50'
              : 'border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50'
          }`} />
      </td>
      {/* Unit Cost */}
      <td className="px-2 py-3">
        <input type="number" step="0.01" min={0} value={item.unit_cost}
          onChange={(e) => updateItem(item.key, { unit_cost: Number(e.target.value) || 0 })}
          className={`${cellInputCls} w-full`} />
      </td>
      {/* Disc % */}
      <td className="px-2 py-3">
        <input type="number" step="0.01" min={0} max={100} value={item.discount_percent}
          onChange={(e) => updateItem(item.key, { discount_percent: Number(e.target.value) || 0 })}
          className={`${cellInputCls} w-full`} />
      </td>
      {/* Margin % */}
      <td className="px-2 py-3">
        <input type="number" step="0.01" min={0} value={item.profit_margin_percent}
          onChange={(e) => updateItem(item.key, { profit_margin_percent: Number(e.target.value) || 0 })}
          className={`${cellInputCls} w-full`} />
      </td>
      {/* Selling */}
      <td className="px-2 py-3">
        <input type="number" step="0.01" min={0} value={item.unit_price}
          onChange={(e) => updateItem(item.key, { unit_price: Number(e.target.value) || 0 })}
          className={`${cellInputCls} w-full text-emerald-700 dark:text-emerald-400 font-bold`} />
      </td>
      {/* Subtotal */}
      <td className="px-3 py-3">
        <div className="text-sm font-bold text-zinc-900 dark:text-white text-right tabular-nums">
          {subtotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </div>
      </td>
      {/* Delete */}
      <td className="px-2 py-3 text-center">
        <button
          onClick={() => removeItem(item.key)}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </td>
    </tr>
  )
}

/* ─── Active Tab Type ─── */
type Tab = 'products' | 'items'

/* ─── Props ─── */
interface Props {
  suppliers: SupplierRow[]
  initialCategories: CategoryOption[]
}

/*  */
export default function GRNCreateForm({ suppliers, initialCategories }: Props) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const draftIdParam = searchParams.get('draftId')
  const initialDraftId = draftIdParam ? Number(draftIdParam) : NaN
  const sourceSupplierInvoiceIdParam = searchParams.get('supplier_invoice_id')
  const sourcePurchaseOrderIdParam = searchParams.get('purchase_order_id') || searchParams.get('po_id')
  const hasSourceSupplierInvoice = !!sourceSupplierInvoiceIdParam && Number(sourceSupplierInvoiceIdParam) > 0
  const hasSourcePurchaseOrder = !!sourcePurchaseOrderIdParam && Number(sourcePurchaseOrderIdParam) > 0

  /* ── Header state ── */
  const [supplierId, setSupplierId] = useState<number | null>(null)
  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [invoiceDate, setInvoiceDate] = useState(todayLocal())
  const [receivedDate, setReceivedDate] = useState(nowLocal())
  const [paymentDate, setPaymentDate] = useState(todayLocal())
  const [transportCost, setTransportCost] = useState(0)
  const prefillUsedRef = useRef(false)
  const [defaultDiscountPercent, setDefaultDiscountPercent] = useState(0)
  const [defaultProfitMarginPercent, setDefaultProfitMarginPercent] = useState(0)
  const [defaultCategoryId, setDefaultCategoryId] = useState<number | null>(null)

  /* ── Categories ── */
  const [categories, setCategories] = useState<CategoryOption[]>(initialCategories)

  /* ── Draft state ── */
  const [draftId, setDraftId] = useState<number | null>(null)
  const [draftNumber, setDraftNumber] = useState<string | null>(null)
  const [draftLoading, setDraftLoading] = useState(false)
  const [draftSaving, setDraftSaving] = useState(false)
  const lastSaveSeq = useRef(0)

  /* ── Items ── */
  const [items, setItems] = useState<ItemUI[]>([])

  /* ── Variant picker ── */
  const [variantSearch, setVariantSearch] = useState('')
  const [variantResults, setVariantResults] = useState<SupplierCatalogItem[]>([])
  const [variantLoading, setVariantLoading] = useState(false)

  /* ── Active Tab ── */
  const [activeTab, setActiveTab] = useState<Tab>('products')

  /* ── New‑item add‑row state ── */
  const [addMode, setAddMode] = useState<'existing' | 'new'>('existing')
  const [addHasVariations, setAddHasVariations] = useState(false)
  const [addProductName, setAddProductName] = useState('')
  const [addVariantSku, setAddVariantSku] = useState('')
  const [addBarcode, setAddBarcode] = useState('')
  const [addBarcodeGen, setAddBarcodeGen] = useState(false)
  const [addCategoryId, setAddCategoryId] = useState<number | null>(null)
  const [addCategoryQuery, setAddCategoryQuery] = useState('')
  const [addCategoryCreating, setAddCategoryCreating] = useState(false)
  const [addSize, setAddSize] = useState('')
  const [addColor, setAddColor] = useState('')
  const [addMaterial, setAddMaterial] = useState('')
  const [addQty, setAddQty] = useState(1)
  const [addRejected, setAddRejected] = useState(0)
  const [addUnitCost, setAddUnitCost] = useState(0)
  const [addDiscount, setAddDiscount] = useState(0)
  const [addMargin, setAddMargin] = useState(0)
  const [addUnitPrice, setAddUnitPrice] = useState(0)
  const [addPriceMode, setAddPriceMode] = useState<'auto' | 'manual'>('auto')
  const [addRemarks, setAddRemarks] = useState('')
  const [addExpanded, setAddExpanded] = useState(false)

  /* ── Submit ── */
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [sourceSupplierInvoiceId, setSourceSupplierInvoiceId] = useState<number | null>(null)

  /* ── Derived ── */
  const supplierName = useMemo(() => suppliers.find((s) => s.id === supplierId)?.name ?? '', [suppliers, supplierId])

  const computedAddSellingPrice = useMemo(
    () => computeSellingPrice(addUnitCost, addDiscount, addMargin),
    [addUnitCost, addDiscount, addMargin]
  )

  useEffect(() => {
    if (addPriceMode !== 'auto') return
    setAddUnitPrice(computedAddSellingPrice)
  }, [addPriceMode, computedAddSellingPrice])

  const selectedAddCategory = useMemo(() => {
    return addCategoryId ? categories.find((c) => c.id === addCategoryId) ?? null : null
  }, [addCategoryId, categories])

  const filteredAddCategories = useMemo(() => {
    const q = addCategoryQuery.trim().toLowerCase()
    if (!q) return categories
    return categories.filter((c) => c.name.toLowerCase().includes(q))
  }, [addCategoryQuery, categories])

  const canCreateAddCategory = useMemo(() => {
    const q = addCategoryQuery.trim()
    if (!q) return false
    return !categories.some((c) => c.name.trim().toLowerCase() === q.toLowerCase())
  }, [addCategoryQuery, categories])

  const isMeaningful = useMemo(
    () => !!supplierId || items.length > 0 || defaultDiscountPercent !== 0 || defaultProfitMarginPercent !== 0,
    [supplierId, items.length, defaultDiscountPercent, defaultProfitMarginPercent]
  )

  const totals = useMemo(() => {
    let qty = 0, cost = 0, selling = 0
    for (const it of items) {
      const net = Math.max(0, it.quantity_received - it.quantity_rejected)
      qty += it.quantity_received
      cost += net * it.unit_cost
      selling += net * it.unit_price
    }
    const tc = Number.isFinite(transportCost) ? transportCost : 0
    return {
      items: items.length,
      qty,
      cost: round2(cost),
      costWithTransport: round2(cost + tc),
      selling: round2(selling),
    }
  }, [items, transportCost])

  const getCatName = (id: number | null | undefined) => {
    if (!id) return null
    return categories.find((c) => c.id === id)?.name ?? null
  }

  /* EFFECTS */

  /* Reset when page loads */
  useEffect(() => {
    const urlSiId = sourceSupplierInvoiceIdParam
    if (urlSiId) setSourceSupplierInvoiceId(Number(urlSiId) || null)

    // Prefill from supplier invoice / PO
    const consumePrefill = (key: 'grn_from_invoice' | 'grn_from_po') => {
      const raw = sessionStorage.getItem(key)
      if (!raw) return false
      try {
        const data = JSON.parse(raw)

        // Mark immediately so other effects in the same commit don't overwrite.
        prefillUsedRef.current = true

        if (data?.supplier_id) setSupplierId(data.supplier_id)
        if (data?.supplier_invoice_id) setSourceSupplierInvoiceId(Number(data.supplier_invoice_id) || null)
        if (data?.invoice_number != null) setInvoiceNumber(String(data.invoice_number))
        if (data?.invoice_date) setInvoiceDate(toDateOnly(data.invoice_date))
        if (data?.received_date) setReceivedDate(toLocal(String(data.received_date)))
        else if (data?.invoice_date) setReceivedDate(toLocal(`${toDateOnly(data.invoice_date)} 00:00:00`))
        if (data?.payment_date) setPaymentDate(toDateOnly(data.payment_date))
        else if (data?.invoice_date) setPaymentDate(toDateOnly(data.invoice_date))
        if (data?.transport_cost != null) setTransportCost(Number(data.transport_cost) || 0)
        if (Array.isArray(data?.items)) {
          const mapped = data.items
            .map((it: any) => {
              const uc = Number(it?.unit_cost) || 0
              const vid = Number(it?.variant_id)
              if (Number.isFinite(vid) && vid > 0) {
                return {
                  key: makeKey(),
                  type: 'existing' as const,
                  variant_id: vid,
                  product_name: it?.product_name ?? '',
                  variant_sku: it?.variation_sku ?? '',
                  size: it?.variation_size ?? null,
                  color: it?.variation_color ?? null,
                  material: it?.variation_material ?? null,
                  quantity_received: Number(it?.quantity_received) || 0,
                  quantity_rejected: 0,
                  unit_cost: uc,
                  discount_percent: 0,
                  profit_margin_percent: 0,
                  unit_price: Number(it?.unit_price) || computeSellingPrice(uc, 0, 0),
                  remarks: it?.remarks ?? null,
                } satisfies ItemUI
              }

              // No variation_id on the supplier invoice item -> prefill as a "new" GRN item
              const sid = Number(it?.supplier_id ?? data?.supplier_id)
              if (!Number.isFinite(sid) || sid < 1) return null

              const invId = Number(data?.supplier_invoice_id ?? data?.supplier_invoice_id) || 0
              const srcItemId = Number(it?.source_invoice_item_id ?? it?.id) || 0
              const rawSku = String(it?.variation_sku ?? it?.variant_sku ?? '').trim()
              const fallbackSku = `SI-${invId || 'X'}-${srcItemId || Date.now()}`
              const finalSku = rawSku.length ? rawSku : fallbackSku

              return {
                key: makeKey(),
                type: 'new' as const,
                supplier_id: sid,
                product_name: String(it?.product_name ?? it?.description ?? ''),
                variant_sku: finalSku,
                category_id: it?.category_id != null ? Number(it.category_id) : null,
                category_name: it?.category_name ?? null,
                product_sku: it?.product_sku ?? null,
                product_barcode: it?.product_barcode ?? null,
                size: it?.variation_size ?? it?.size ?? null,
                color: it?.variation_color ?? it?.color ?? null,
                material: it?.variation_material ?? it?.material ?? null,
                quantity_received: Number(it?.quantity_received) || 0,
                quantity_rejected: 0,
                unit_cost: uc,
                discount_percent: 0,
                profit_margin_percent: 0,
                unit_price: Number(it?.unit_price) || computeSellingPrice(uc, 0, 0),
                remarks: it?.remarks ?? null,
              } satisfies ItemUI
            })
            .filter(Boolean) as ItemUI[]
          if (mapped.length) setItems(mapped)
        }
      } catch { /* ignore */ }
      const t = window.setTimeout(() => {
        try { if (sessionStorage.getItem(key) === raw) sessionStorage.removeItem(key) } catch { /* */ }
      }, 250)
      return true
    }
    // Only prefill when explicitly converting from a source document.
    // This prevents stale conversion payloads from leaking into a fresh "New GRN".
    if (hasSourceSupplierInvoice || hasSourcePurchaseOrder) {
      if (!consumePrefill('grn_from_invoice')) consumePrefill('grn_from_po')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* Header-only fields (invoice/payment/transport) are not in the GRN draft schema.
     Persist locally so refresh/navigation doesn't lose them. */
  const headerUiKey = useMemo(() => {
    const base = Number.isFinite(initialDraftId) && initialDraftId > 0 ? initialDraftId : null
    const id = draftId ?? base
    return id ? `grn_create_header_ui_${id}` : 'grn_create_header_ui_new'
  }, [draftId, initialDraftId])

  useEffect(() => {
    if (prefillUsedRef.current) return

    // For a brand-new GRN (plain /grn/create), do not restore header fields from localStorage.
    // These should only persist for sourced conversions or drafts.
    if (headerUiKey === 'grn_create_header_ui_new' && !(hasSourceSupplierInvoice || hasSourcePurchaseOrder)) return

    // Extra safety: if there is a pending prefill payload, don't restore from localStorage.
    try {
      if (sessionStorage.getItem('grn_from_invoice') || sessionStorage.getItem('grn_from_po')) return
    } catch {
      // ignore
    }
    try {
      const raw = localStorage.getItem(headerUiKey)
      if (!raw) return
      const v = JSON.parse(raw)
      if (typeof v?.invoiceNumber === 'string') setInvoiceNumber(v.invoiceNumber)
      if (typeof v?.invoiceDate === 'string') setInvoiceDate(v.invoiceDate)
      if (typeof v?.paymentDate === 'string') setPaymentDate(v.paymentDate)
      if (v?.transportCost != null) setTransportCost(Number(v.transportCost) || 0)
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [headerUiKey])

  useEffect(() => {
    if (headerUiKey === 'grn_create_header_ui_new' && !(hasSourceSupplierInvoice || hasSourcePurchaseOrder)) return
    const h = setTimeout(() => {
      try {
        localStorage.setItem(
          headerUiKey,
          JSON.stringify({
            invoiceNumber,
            invoiceDate,
            paymentDate,
            transportCost,
          })
        )
      } catch {
        // ignore
      }
    }, 300)
    return () => clearTimeout(h)
  }, [headerUiKey, invoiceNumber, invoiceDate, paymentDate, transportCost])

  /* Load draft if draftId in URL */
  useEffect(() => {
    const id = Number.isFinite(initialDraftId) && initialDraftId > 0 ? initialDraftId : null
    if (!id) return
    setDraftLoading(true)
    ;(async () => {
      try {
        const res = await getMyGRNDraft(id) as any
        if (!res?.success) { setError(res?.error || 'Failed to load draft'); return }
        const h = res.draft?.header
        const di = (res.draft?.items ?? []) as any[]
        const defDisc = Number(h?.default_discount_percent ?? 0)
        const defMargin = Number(h?.default_profit_margin_percent ?? 0)
        setDraftId(Number(h?.id))
        setDraftNumber(String(h?.draft_number || ''))
        setSupplierId(h?.supplier_id != null ? Number(h.supplier_id) : null)
        setReceivedDate(toLocal(h?.received_date))
        setDefaultDiscountPercent(defDisc)
        setDefaultProfitMarginPercent(defMargin)
        setDefaultCategoryId(h?.default_category_id != null ? Number(h.default_category_id) : null)
        setAddDiscount(defDisc)
        setAddMargin(defMargin)
        const mapped: ItemUI[] = di.map((it: any) => {
          const uc = Number(it.unit_cost) || 0
          const up = Number(it.unit_price) || 0
          const dp = defDisc
          const disc = uc * (1 - dp / 100)
          const mp = disc > 0 ? ((up / disc) - 1) * 100 : defMargin
          const base = {
            key: makeKey(),
            quantity_received: Number(it.quantity_received) || 0,
            quantity_rejected: Number(it.quantity_rejected) || 0,
            unit_cost: uc,
            discount_percent: dp,
            profit_margin_percent: Number.isFinite(mp) ? mp : defMargin,
            unit_price: computeSellingPrice(uc, dp, Number.isFinite(mp) ? mp : defMargin),
            remarks: it.remarks ?? null,
          }
          if (String(it.type || '').toLowerCase() === 'existing') {
            return { ...base, type: 'existing' as const, variant_id: Number(it.variant_id), product_name: it.product_name ?? it.existing_product_name ?? '', variant_sku: it.variant_sku ?? it.existing_variant_sku ?? '', size: it.size ?? null, color: it.color ?? null, material: it.material ?? null } satisfies ItemUI
          }
          return { ...base, type: 'new' as const, supplier_id: Number(it.supplier_id), product_name: String(it.product_name || ''), variant_sku: String(it.variant_sku || ''), category_id: it.category_id != null ? Number(it.category_id) : null, category_name: it.category_name ?? null, product_sku: it.product_sku ?? null, product_barcode: it.product_barcode ?? null, size: it.size ?? null, color: it.color ?? null, material: it.material ?? null } satisfies ItemUI
        }).filter((x: any) => x?.type)
        setItems(mapped)
        if (mapped.length) setActiveTab('items')
      } catch (e: any) { setError(e?.message || 'Failed to load draft') }
      finally { setDraftLoading(false) }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDraftId])

  /* Supplier variant search */
  useEffect(() => {
    if (!supplierId) { setVariantResults([]); return }
    const q = variantSearch.trim()
    const delay = q ? 350 : 0
    const h = setTimeout(async () => {
      setVariantLoading(true)
      try {
        const res = await listSupplierCatalogBySupplier(supplierId, q ? q : undefined)
        if (res.success) setVariantResults((res as any).rows ?? [])
        else setVariantResults([])
      } finally { setVariantLoading(false) }
    }, delay)
    return () => clearTimeout(h)
  }, [supplierId, variantSearch])

  /* Draft auto-save */
  useEffect(() => {
    if (draftLoading || loading || !isMeaningful) return
    const seq = ++lastSaveSeq.current
    const h = setTimeout(async () => {
      if (seq !== lastSaveSeq.current) return
      setDraftSaving(true)
      try {
        const payload = items.map((it) => {
          if (it.type === 'existing') return { type: 'existing' as const, variant_id: it.variant_id!, quantity_received: it.quantity_received, quantity_rejected: it.quantity_rejected, unit_cost: it.unit_cost, unit_price: it.unit_price, remarks: it.remarks } satisfies CreateGRNItemExisting
          if (it.type === 'existing-product') return { type: 'existing-product' as const, product_id: it.product_id!, quantity_received: it.quantity_received, quantity_rejected: it.quantity_rejected, unit_cost: it.unit_cost, unit_price: it.unit_price, remarks: it.remarks } satisfies CreateGRNItemExistingProduct
          return { type: 'new' as const, supplier_id: it.supplier_id!, product_name: it.product_name, category_id: it.category_id ?? null, product_sku: it.product_sku ?? null, product_barcode: it.product_barcode ?? null, variant_sku: it.variant_sku ?? '', size: it.size ?? null, color: it.color ?? null, material: it.material ?? null, quantity_received: it.quantity_received, quantity_rejected: it.quantity_rejected, unit_cost: it.unit_cost, unit_price: it.unit_price, remarks: it.remarks } satisfies CreateGRNItemNew
        })
        const res = await saveMyGRNDraft({ id: draftId ?? undefined, supplier_id: supplierId ?? null, received_date: toMySql(receivedDate) ?? null, default_discount_percent: defaultDiscountPercent, default_profit_margin_percent: defaultProfitMarginPercent, default_category_id: defaultCategoryId ?? null, items: payload }) as any
        if (seq !== lastSaveSeq.current) return
        if (res?.success) { setDraftId(Number(res.draft_id)); setDraftNumber(String(res.draft_number || '')) }
      } catch { /* ignore */ }
      finally { if (seq === lastSaveSeq.current) setDraftSaving(false) }
    }, 1200)
    return () => clearTimeout(h)
  }, [draftLoading, loading, isMeaningful, supplierId, receivedDate, defaultDiscountPercent, defaultProfitMarginPercent, defaultCategoryId, items, draftId])

  /* HANDLERS */

  const addExisting = (row: SupplierVariationRow) => {
    setItems((prev) => {
      const idx = prev.findIndex((it) => it.type === 'existing' && it.variant_id === row.variant_id)
      if (idx !== -1) {
        const next = [...prev]
        const current = next[idx]
        if (current && current.type === 'existing') {
          const quantity_received = clampInt((current.quantity_received ?? 0) + 1, 0)
          const quantity_rejected = Math.min(clampInt(current.quantity_rejected ?? 0, 0), quantity_received)
          next[idx] = {
            ...current,
            quantity_received,
            quantity_rejected,
          }
        }
        toast.success(`Added +1 ${row.product_name}`)
        return next
      }
      const uc = Number(row.cost_price ?? 0)
      const dp = defaultDiscountPercent
      const mp = defaultProfitMarginPercent
      toast.success(`Added ${row.product_name}`)
      return [{
        key: makeKey(), type: 'existing', variant_id: row.variant_id,
        product_name: row.product_name, variant_sku: row.variant_sku,
        size: row.size, color: row.color, material: row.material,
        product_sku: row.product_sku ?? null,
        product_barcode: row.product_barcode ?? null,
        quantity_received: 1, quantity_rejected: 0,
        unit_cost: uc, discount_percent: dp, profit_margin_percent: mp,
        unit_price: computeSellingPrice(uc, dp, mp), remarks: null,
      }, ...prev]
    })
  }

  const makeReceivingSku = (baseSku: string | null | undefined, productId: number) => {
    const s = (baseSku ?? '').trim()
    if (s) return s
    return `P${productId}-GRN`
  }

  const addCatalogItem = (row: SupplierCatalogItem) => {
    if (row.type === 'variation') {
      return addExisting(row)
    }

    // Base product without variations: add as product-only GRN item (do not create a variation).
    if (!supplierId) { toast.warning('Select a supplier first'); return }

    setItems((prev) => {
      const idx = prev.findIndex((it) => it.type === 'existing-product' && it.product_id === row.product_id)
      if (idx !== -1) {
        const next = [...prev]
        const current = next[idx]
        if (current) {
          const quantity_received = clampInt((current.quantity_received ?? 0) + 1, 0)
          const quantity_rejected = Math.min(clampInt(current.quantity_rejected ?? 0, 0), quantity_received)
          next[idx] = { ...current, quantity_received, quantity_rejected }
        }
        toast.success(`Added +1 ${row.product_name}`)
        return next
      }

      toast.success(`Added ${row.product_name}`)
      return [
        {
          key: makeKey(),
          type: 'existing-product',
          product_id: row.product_id,
          product_name: row.product_name,
          product_sku: (row as any).product_sku ?? null,
          product_barcode: (row as any).product_barcode ?? null,
          quantity_received: 1,
          quantity_rejected: 0,
          unit_cost: Number(row.cost_price ?? 0),
          discount_percent: defaultDiscountPercent,
          profit_margin_percent: defaultProfitMarginPercent,
          unit_price: computeSellingPrice(Number(row.cost_price ?? 0), defaultDiscountPercent, defaultProfitMarginPercent),
          remarks: null,
        },
        ...prev,
      ]
    })
  }

  const addNewItem = () => {
    if (!supplierId) { toast.warning('Select a supplier first'); return }
    if (!addProductName.trim()) { toast.warning('Product name is required'); return }
    if (!addVariantSku.trim()) { toast.warning('SKU is required'); return }
    const bc = sanitizeBarcode(addBarcode)
    if (bc && !/^\d{6,11}$/.test(bc)) { toast.warning('Barcode must be 6-11 digits'); return }
    const catId = addCategoryId ?? defaultCategoryId
    const received = clampInt(addQty, 0)
    const rejected = Math.min(clampInt(addRejected, 0), received)
    setItems((prev) => [{
      key: makeKey(), type: 'new', supplier_id: supplierId,
      product_name: addProductName.trim(), variant_sku: addVariantSku.trim(),
      category_id: catId, category_name: getCatName(catId),
      product_sku: null, product_barcode: bc || null,
      size: addHasVariations ? (addSize.trim() || null) : null,
      color: addHasVariations ? (addColor.trim() || null) : null,
      material: addHasVariations ? (addMaterial.trim() || null) : null,
      quantity_received: received, quantity_rejected: rejected,
      unit_cost: Number(addUnitCost) || 0,
      discount_percent: addDiscount, profit_margin_percent: addMargin,
      unit_price: Number(addUnitPrice) || 0, remarks: addRemarks.trim() || null,
    }, ...prev])
    toast.success(`Added ${addProductName.trim()}`)
    // Reset
    setAddHasVariations(false)
    setAddProductName(''); setAddVariantSku(''); setAddBarcode(''); setAddCategoryId(null); setAddCategoryQuery('')
    setAddSize(''); setAddColor(''); setAddMaterial('')
    setAddQty(1); setAddRejected(0)
    setAddUnitCost(0); setAddDiscount(defaultDiscountPercent); setAddMargin(defaultProfitMarginPercent)
    setAddUnitPrice(0); setAddPriceMode('auto')
    setAddRemarks(''); setAddExpanded(false)
  }

  const createAddCategory = async (name: string) => {
    const n = name.trim()
    if (!n) return
    setAddCategoryCreating(true)
    try {
      const fd = new FormData()
      fd.set('name', n)
      fd.set('description', '')
      fd.set('is_active', 'true')

      const res = (await createCategory(fd)) as any
      if (!res?.success || !res?.category?.id) {
        toast.error(res?.error || 'Failed to create category')
        return
      }

      const created = { id: Number(res.category.id), name: String(res.category.name || n) }
      setCategories((prev) => {
        const next = [...prev.filter((c) => c.id !== created.id), created]
        next.sort((a, b) => a.name.localeCompare(b.name))
        return next
      })
      setAddCategoryId(created.id)
      setAddCategoryQuery('')
      toast.success('Category created')
    } finally {
      setAddCategoryCreating(false)
    }
  }

  const removeItem = (key: string) => {
    setItems((prev) => prev.filter((x) => x.key !== key))
    toast.success('Item removed')
  }

  const updateItem = (key: string, patch: Partial<ItemUI>) => {
    setItems((prev) => prev.map((x) => {
      if (x.key !== key) return x
      const next = { ...x, ...patch }
      next.quantity_received = clampInt(next.quantity_received, 0)
      next.quantity_rejected = Math.min(clampInt(next.quantity_rejected, 0), next.quantity_received)
      if (next.type === 'new') next.category_name = getCatName(next.category_id)

      const patchKeys = Object.keys(patch)
      const hasUnitPrice = patchKeys.includes('unit_price')
      const affectsAutoPrice = patchKeys.includes('unit_cost') || patchKeys.includes('discount_percent') || patchKeys.includes('profit_margin_percent')

      if (hasUnitPrice) {
        next.unit_price = Number(next.unit_price) || 0
        next.profit_margin_percent = computeMarginFromSellingPrice(next.unit_cost, next.discount_percent, next.unit_price)
      } else if (affectsAutoPrice) {
        next.unit_price = computeSellingPrice(next.unit_cost, next.discount_percent, next.profit_margin_percent)
      }
      return next
    }))
  }

  /* ── Drag-to-reorder ── */
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    setItems((prev) => {
      const oldIdx = prev.findIndex((i) => i.key === active.id)
      const newIdx = prev.findIndex((i) => i.key === over.id)
      if (oldIdx === -1 || newIdx === -1) return prev
      return arrayMove(prev, oldIdx, newIdx)
    })
  }

  const applyDefaultsToAll = () => {
    const dp = defaultDiscountPercent, mp = defaultProfitMarginPercent
    setItems((prev) => prev.map((x) => ({
      ...x, discount_percent: dp, profit_margin_percent: mp,
      unit_price: computeSellingPrice(x.unit_cost, dp, mp),
    })))
    setAddDiscount(dp); setAddMargin(mp)
    toast.success('Defaults applied to all items')
  }

  const generateAddBarcode = async () => {
    setAddBarcodeGen(true)
    try {
      const res = await getNextBarcode() as any
      const used = new Set<string>()
      for (const it of items) {
        if (it.type !== 'new') continue
        const b = sanitizeBarcode(String(it.product_barcode ?? ''))
        if (b) used.add(b)
      }
      {
        const b = sanitizeBarcode(String(addBarcode ?? ''))
        if (b) used.add(b)
      }

      const usedMax = (() => {
        let max = 0
        for (const b of used) {
          const n = Number.parseInt(b, 10)
          if (Number.isFinite(n) && n > max) max = n
        }
        return max
      })()

      const dbBarcodeRaw = res?.success && res?.barcode ? sanitizeBarcode(String(res.barcode)) : ''

      if (!dbBarcodeRaw) {
        // Fall back to local max + 1 if server cannot provide a barcode.
        if (usedMax > 0) setAddBarcode(String(usedMax + 1))
        return
      }

      const width = dbBarcodeRaw.length
      const pad = (n: number) => {
        const s = String(n)
        return width > 0 ? s.padStart(width, '0') : s
      }

      let n = Number.parseInt(dbBarcodeRaw, 10)
      if (!Number.isFinite(n) || n <= 0) {
        if (usedMax > 0) setAddBarcode(String(usedMax + 1))
        return
      }

      if (usedMax >= n) n = usedMax + 1
      let candidate = pad(n)
      while (used.has(candidate)) {
        n += 1
        candidate = pad(n)
      }

      setAddBarcode(candidate)
    } finally { setAddBarcodeGen(false) }
  }

  const handleDiscard = async () => {
    if (draftId) {
      try { await deleteMyGRNDraft(draftId) } catch { /* */ }
    }
    toast.success('Draft discarded')
    router.push('/grn')
  }

  const handleSubmit = async () => {
    lastSaveSeq.current++
    if (!supplierId) { toast.warning('Please select a supplier'); return }
    if (items.length === 0) { toast.warning('Add at least one item'); return }
    setLoading(true); setError(null)
    try {
      const payload = items.map((it) => {
        if (it.type === 'existing') return { type: 'existing' as const, variant_id: it.variant_id!, quantity_received: it.quantity_received, quantity_rejected: it.quantity_rejected, unit_cost: it.unit_cost, unit_price: it.unit_price, remarks: it.remarks } satisfies CreateGRNItemExisting
        if (it.type === 'existing-product') return { type: 'existing-product' as const, product_id: it.product_id!, quantity_received: it.quantity_received, quantity_rejected: it.quantity_rejected, unit_cost: it.unit_cost, unit_price: it.unit_price, remarks: it.remarks } satisfies CreateGRNItemExistingProduct
        return { type: 'new' as const, supplier_id: it.supplier_id!, product_name: it.product_name, category_id: it.category_id ?? null, product_sku: it.product_sku ?? null, product_barcode: it.product_barcode ?? null, variant_sku: it.variant_sku ?? '', size: it.size ?? null, color: it.color ?? null, material: it.material ?? null, quantity_received: it.quantity_received, quantity_rejected: it.quantity_rejected, unit_cost: it.unit_cost, unit_price: it.unit_price, remarks: it.remarks } satisfies CreateGRNItemNew
      })
      // Save draft first
      const saved = await saveMyGRNDraft({ id: draftId ?? undefined, supplier_id: supplierId, received_date: toMySql(receivedDate) ?? null, default_discount_percent: defaultDiscountPercent, default_profit_margin_percent: defaultProfitMarginPercent, default_category_id: defaultCategoryId ?? null, items: payload }) as any
      if (!saved?.success) { toast.error(saved?.error || 'Failed to save draft'); return }
      const did = Number(saved.draft_id)
      // Finalize
      const created = await finalizeMyGRNDraft(did, { sourceSupplierInvoiceId }) as any
      if (created?.success) {
        toast.success('GRN created successfully!', { description: 'Stock has been updated.' })
        router.push(created.grn_id ? `/grn/${created.grn_id}` : '/grn')
      } else {
        toast.error(created?.error || 'Failed to finalize GRN')
      }
    } catch (e: any) { toast.error(e?.message || 'Failed to create GRN') }
    finally { setLoading(false) }
  }

  /* RENDER */

  if (draftLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
          <p className="text-sm text-zinc-500">Loading draft...</p>
        </motion.div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex flex-col">
      {/* ── Sticky Header ── */}
      <motion.header
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.4 }}
        className="sticky top-0 z-30 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-xl border-b border-zinc-200 dark:border-zinc-700"
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/grn"
              className="p-2 rounded-xl text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all duration-200"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="p-2 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 shadow-lg shadow-emerald-500/20">
              <ClipboardList className="w-5 h-5 text-white" strokeWidth={1.8} />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-zinc-900 dark:text-white truncate">New Goods Received Note</h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Record incoming stock from suppliers</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <AnimatePresence mode="wait">
              {draftSaving ? (
                <motion.div key="saving" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 text-xs font-medium">
                  <Loader2 className="w-3 h-3 animate-spin" /> Saving...
                </motion.div>
              ) : draftNumber ? (
                <motion.div key="saved" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 text-xs font-medium">
                  <Save className="w-3 h-3" /> Draft: {draftNumber}
                </motion.div>
              ) : null}
            </AnimatePresence>
            <Link href="/grn/drafts"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 text-xs font-medium hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors">
              <FolderOpen className="w-3.5 h-3.5" /> Drafts
            </Link>
          </div>
        </div>
      </motion.header>

      {/* ── Main Content ── */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 space-y-5">

        {/* Error Banner */}
        <AnimatePresence>
          {error && (
            <motion.div initial={{ opacity: 0, y: -10, height: 0 }} animate={{ opacity: 1, y: 0, height: 'auto' }} exit={{ opacity: 0, y: -10, height: 0 }}
              className="flex items-center gap-3 p-4 rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/60">
              <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0" />
              <p className="text-sm font-medium text-red-700 dark:text-red-400 flex-1">{error}</p>
              <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600 p-1"><X className="w-4 h-4" /></button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Header Fields Card ── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
          className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-700/80 shadow-sm overflow-hidden"
        >
          <div className="h-1 bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500" />
          <div className="p-5 sm:p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Supplier */}
              <div>
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest mb-1.5">
                  <Truck className="w-3 h-3 text-emerald-500" /> Supplier <span className="text-red-400">*</span>
                </label>
                <select value={supplierId ?? ''} onChange={(e) => { setSupplierId(Number(e.target.value) || null); setVariantSearch(''); setVariantResults([]) }} className={inputCls}>
                  <option value="">Select Supplier</option>
                  {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>

              {/* Invoice Number */}
              <div>
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest mb-1.5">
                  <Hash className="w-3 h-3 text-emerald-500" /> Invoice Number
                </label>
                <input
                  type="text"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  placeholder="Invoice Number"
                  className={inputCls}
                />
              </div>

              {/* Invoice Date */}
              <div>
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest mb-1.5">
                  <Calendar className="w-3 h-3 text-emerald-500" /> Invoice Date
                </label>
                <input type="date" value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} className={inputCls} />
              </div>

              {/* Received Date */}
              <div>
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest mb-1.5">
                  <Calendar className="w-3 h-3 text-emerald-500" /> Received Date
                </label>
                <input type="datetime-local" value={receivedDate} onChange={(e) => setReceivedDate(e.target.value)} className={inputCls} />
              </div>

              {/* Payment Date */}
              <div>
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest mb-1.5">
                  <Calendar className="w-3 h-3 text-emerald-500" /> Payment Date
                </label>
                <input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} className={inputCls} />
              </div>

              {/* Transport Cost */}
              <div>
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest mb-1.5">
                  <Truck className="w-3 h-3 text-emerald-500" /> Transport Cost
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={transportCost}
                  onChange={(e) => setTransportCost(Number(e.target.value) || 0)}
                  className={inputCls}
                />
                <p className="mt-1 text-[11px] text-zinc-400 dark:text-zinc-500">Distributed per unit across all items</p>
              </div>

              {/* Cost Discount % */}
              <div>
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest mb-1.5">
                  <Percent className="w-3 h-3 text-emerald-500" /> Cost Discount %
                </label>
                <input type="number" step="0.01" min={0} max={100} value={defaultDiscountPercent} onChange={(e) => setDefaultDiscountPercent(Number(e.target.value) || 0)} className={inputCls} />
              </div>

              {/* Profit Margin % */}
              <div>
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest mb-1.5">
                  <TrendingUp className="w-3 h-3 text-emerald-500" /> Profit Margin %
                </label>
                <input type="number" step="0.01" min={0} value={defaultProfitMarginPercent} onChange={(e) => setDefaultProfitMarginPercent(Number(e.target.value) || 0)} className={inputCls} />
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between">
              <span />
              {items.length > 0 && (
                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }} onClick={applyDefaultsToAll}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 transition-colors">
                  <RefreshCw className="w-3 h-3" /> Apply to all items
                </motion.button>
              )}
            </div>
          </div>
        </motion.div>

        {/* ── Summary Stats ── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
          className="grid grid-cols-2 sm:grid-cols-4 gap-3"
        >
          {[
            { label: 'Total Items', value: totals.items, icon: Package, color: 'emerald' },
            { label: 'Total Qty', value: totals.qty, icon: Layers, color: 'blue' },
            { label: 'Total Cost', value: totals.costWithTransport.toLocaleString(undefined, { minimumFractionDigits: 2 }), icon: DollarSign, color: 'violet' },
            { label: 'Selling Value', value: totals.selling.toLocaleString(undefined, { minimumFractionDigits: 2 }), icon: TrendingUp, color: 'amber' },
          ].map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12 + i * 0.05 }}
              className="relative bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-700/80 p-4 overflow-hidden shadow-sm"
            >
              <div className={`absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r ${
                stat.color === 'emerald' ? 'from-emerald-400 to-emerald-600' :
                stat.color === 'blue' ? 'from-blue-400 to-blue-600' :
                stat.color === 'violet' ? 'from-violet-400 to-violet-600' :
                'from-amber-400 to-amber-600'
              }`} />
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${
                  stat.color === 'emerald' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' :
                  stat.color === 'blue' ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400' :
                  stat.color === 'violet' ? 'bg-violet-500/10 text-violet-600 dark:text-violet-400' :
                  'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                }`}>
                  <stat.icon className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">{stat.label}</p>
                  <p className="text-lg font-bold text-zinc-900 dark:text-white tabular-nums">{stat.value}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>

        {/* ── Products Section ── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
          className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-700/80 shadow-sm overflow-hidden flex-1"
        >
          {/* Tabs + Actions Bar */}
          <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-700 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-0 sm:justify-between">
            <div className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl">
              {(['products', 'items'] as Tab[]).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`relative px-4 py-2 text-xs font-semibold rounded-lg transition-all duration-200 ${
                    activeTab === tab ? 'text-zinc-900 dark:text-white' : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300'
                  }`}
                >
                  {activeTab === tab && (
                    <motion.div layoutId="grnTab" className="absolute inset-0 bg-white dark:bg-zinc-700 rounded-lg shadow-sm" transition={{ type: 'spring', stiffness: 400, damping: 30 }} />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    {tab === 'products' ? <ShoppingCart className="w-3.5 h-3.5" /> : <FileText className="w-3.5 h-3.5" />}
                    {tab === 'products' ? 'Products' : 'Items'}
                    {tab === 'items' && items.length > 0 && (
                      <span className="ml-1 px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400">
                        {items.length}
                      </span>
                    )}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {activeTab === 'items' && items.length > 0 && (
                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
                  onClick={applyDefaultsToAll}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700 rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-all">
                  <Sparkles className="w-3.5 h-3.5" /> Save All
                </motion.button>
              )}
              <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
                onClick={() => { setActiveTab('items'); setAddMode('new'); setAddExpanded(true) }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 rounded-xl shadow-md shadow-emerald-500/15 transition-all">
                <Plus className="w-3.5 h-3.5" strokeWidth={2.5} /> Add Item
              </motion.button>
            </div>
          </div>

          {/* Tab Content */}
          <AnimatePresence mode="wait">
            {activeTab === 'products' ? (
              /* ── Products Tab: Search Supplier Variations ── */
              <motion.div key="products-tab" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="p-5">
                {!supplierId ? (
                  <div className="flex flex-col items-center justify-center py-16 text-zinc-400">
                    <Truck className="w-12 h-12 mb-3 opacity-30" />
                    <p className="text-sm font-medium text-zinc-600 dark:text-zinc-300">Select a supplier first</p>
                    <p className="text-xs text-zinc-400 mt-1">Choose a supplier above to browse their products</p>
                  </div>
                ) : (
                  <>
                    {/* Search */}
                    <div className="relative mb-4">
                      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                      <input type="text" placeholder="Search products by name or SKU..."
                        value={variantSearch} onChange={(e) => setVariantSearch(e.target.value)}
                        className={`${inputCls} !pl-10`} />
                      {variantSearch && (
                        <button onClick={() => setVariantSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600">
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {/* Results */}
                    {variantLoading ? (
                      <div className="flex items-center justify-center py-12">
                        <Loader2 className="w-6 h-6 animate-spin text-emerald-500" />
                        <span className="ml-2 text-sm text-zinc-500">Searching...</span>
                      </div>
                    ) : variantResults.length === 0 ? (
                      <div className="flex flex-col items-center py-12 text-zinc-400">
                        <Package className="w-10 h-10 mb-2 opacity-30" />
                        <p className="text-sm">No products found</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 max-h-[400px] overflow-y-auto pr-1 main-scrollbar">
                        {variantResults.map((v, i) => {
                          const isVariation = v.type === 'variation'
                          const key = isVariation ? `v-${v.variant_id}` : `p-${v.product_id}`
                          const name = isVariation ? v.product_name : v.product_name
                          const skuLabel = isVariation ? v.variant_sku : (v.product_sku || v.product_barcode || '—')
                          const meta = isVariation
                            ? [v.size, v.color, v.material].filter(Boolean).join(' / ')
                            : 'Base product'

                          const existing = isVariation
                            ? items.find((it) => it.type === 'existing' && it.variant_id === v.variant_id)
                            : items.find((it) => it.type === 'existing-product' && it.product_id === v.product_id)
                          const existingQty = existing ? clampInt((existing as any).quantity_received ?? 0, 0) : 0
                          const isAdded = existingQty > 0
                          return (
                            <motion.button
                              key={key}
                              type="button"
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: i * 0.02 }}
                              whileHover={{ y: -2, boxShadow: '0 8px 25px -5px rgba(16,185,129,0.15)' }}
                              whileTap={{ scale: 0.98 }}
                              onClick={() => addCatalogItem(v)}
                              className={`text-left p-3.5 rounded-xl border transition-all duration-200 group ${
                                isAdded
                                  ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-900/10'
                                  : 'border-zinc-200 dark:border-zinc-700 hover:border-emerald-300 dark:hover:border-emerald-700 bg-white dark:bg-zinc-800/50'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-semibold text-zinc-900 dark:text-white truncate">{name}</p>
                                  <p className="text-[10px] text-zinc-400 mt-0.5">
                                    SKU: {skuLabel}
                                    {meta ? ` · ${meta}` : ''}
                                  </p>
                                </div>
                                <div className="flex flex-col items-end gap-1 flex-shrink-0">
                                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                    {Number(isVariation ? v.cost_price : v.cost_price).toFixed(2)}
                                  </span>
                                  {isAdded ? (
                                    <div className="flex items-center gap-2">
                                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 tabular-nums">
                                        x{existingQty}
                                      </span>
                                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                    </div>
                                  ) : (
                                    <Plus className="w-4 h-4 text-zinc-300 group-hover:text-emerald-500 transition-colors" />
                                  )}
                                </div>
                              </div>
                            </motion.button>
                          )
                        })}
                      </div>
                    )}
                  </>
                )}
              </motion.div>
            ) : (
              /* ── Items Tab: Table of Added Items ── */
              <motion.div key="items-tab" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>

                {/* Add New Item Form (expandable) */}
                <AnimatePresence>
                  {addExpanded && addMode === 'new' && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden border-b border-zinc-200 dark:border-zinc-700"
                    >
                      <div className="p-5 bg-emerald-50/30 dark:bg-emerald-900/5">
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center gap-2">
                            <div className="p-1.5 rounded-lg bg-emerald-500/10">
                              <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                            </div>
                            <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">Add New Product</h3>
                          </div>
                          <button onClick={() => setAddExpanded(false)} className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 hover:bg-white dark:hover:bg-zinc-800 transition-colors">
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1">
                              Product Name <span className="text-red-400">*</span>
                            </label>
                            <input value={addProductName} onChange={(e) => setAddProductName(e.target.value)} placeholder="e.g. Modern Sofa" className={cellInputLeftCls} />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1">
                              {addHasVariations ? 'Variant SKU' : 'SKU'} <span className="text-red-400">*</span>
                            </label>
                            <input
                              value={addVariantSku}
                              onChange={(e) => setAddVariantSku(e.target.value)}
                              placeholder={addHasVariations ? 'e.g. SOFA-BLK-L' : 'e.g. SOFA-001'}
                              className={cellInputLeftCls}
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1">Category</label>
                            <Combobox<CategoryOptionWithCreate | null>
                              value={selectedAddCategory}
                              onChange={(val) => {
                                if (!val) {
                                  setAddCategoryId(null)
                                  setAddCategoryQuery('')
                                  return
                                }
                                if (val.__create) {
                                  createAddCategory(val.name)
                                  return
                                }
                                setAddCategoryId(val.id)
                                setAddCategoryQuery('')
                              }}
                            >
                              <div className="relative">
                                <div className="relative">
                                  <Combobox.Input
                                    className={`${cellInputLeftCls} pr-10`}
                                    placeholder="Select / search category (optional)..."
                                    displayValue={(v: any) => (v?.name ? String(v.name) : '')}
                                    onChange={(e) => setAddCategoryQuery(e.target.value)}
                                  />
                                  <Combobox.Button className="absolute inset-y-0 right-0 flex items-center px-2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300">
                                    <ChevronDown className="h-4 w-4" />
                                  </Combobox.Button>
                                </div>
                                <Combobox.Options className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-xl bg-white dark:bg-zinc-900 py-1 text-sm shadow-xl ring-1 ring-zinc-200 dark:ring-zinc-700 border border-zinc-100 dark:border-zinc-800 focus:outline-none">
                                  <Combobox.Option
                                    value={null}
                                    className={({ active }) =>
                                      `px-3 py-2 cursor-pointer ${active ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300' : 'text-zinc-700 dark:text-zinc-200'}`
                                    }
                                  >
                                    None
                                  </Combobox.Option>

                                  {filteredAddCategories.map((c) => (
                                    <Combobox.Option
                                      key={c.id}
                                      value={c}
                                      className={({ active }) =>
                                        `px-3 py-2 cursor-pointer ${active ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300' : 'text-zinc-700 dark:text-zinc-200'}`
                                      }
                                    >
                                      {c.name}
                                    </Combobox.Option>
                                  ))}

                                  {canCreateAddCategory && (
                                    <Combobox.Option
                                      value={{ id: -1, name: addCategoryQuery.trim(), __create: true }}
                                      className={({ active }) =>
                                        `px-3 py-2 cursor-pointer font-semibold ${active ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300' : 'text-emerald-700 dark:text-emerald-300'}`
                                      }
                                    >
                                      {addCategoryCreating ? 'Creating…' : `Create "${addCategoryQuery.trim()}"`}
                                    </Combobox.Option>
                                  )}
                                </Combobox.Options>
                              </div>
                            </Combobox>
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1">Barcode</label>
                            <div className="flex gap-1.5">
                              <input value={addBarcode} onChange={(e) => setAddBarcode(sanitizeBarcode(e.target.value))} placeholder="6-11 digits" className={`${cellInputLeftCls} flex-1`} />
                              <motion.button type="button" whileTap={{ scale: 0.9 }} onClick={generateAddBarcode} disabled={addBarcodeGen}
                                className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors disabled:opacity-50">
                                {addBarcodeGen ? <Loader2 className="w-4 h-4 animate-spin" /> : <Barcode className="w-4 h-4" />}
                              </motion.button>
                            </div>
                          </div>

                          <div className="sm:col-span-2 lg:col-span-4">
                            <label className="flex items-center gap-2 text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1">
                              <input
                                type="checkbox"
                                checked={addHasVariations}
                                onChange={(e) => {
                                  const next = e.target.checked
                                  setAddHasVariations(next)
                                  if (!next) {
                                    setAddSize('')
                                    setAddColor('')
                                    setAddMaterial('')
                                  }
                                }}
                                className="h-4 w-4 rounded-md border-zinc-300 dark:border-zinc-600 text-emerald-600 focus:ring-emerald-500 focus:ring-offset-0"
                              />
                              This product has variations
                            </label>
                          </div>

                          {addHasVariations && (
                            <>
                              <div>
                                <label className="block text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1">Size</label>
                                <input value={addSize} onChange={(e) => setAddSize(e.target.value)} placeholder="Optional" className={cellInputLeftCls} />
                              </div>
                              <div>
                                <label className="block text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1">Color</label>
                                <input value={addColor} onChange={(e) => setAddColor(e.target.value)} placeholder="Optional" className={cellInputLeftCls} />
                              </div>
                              <div className="lg:col-span-2">
                                <label className="block text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1">Material</label>
                                <input value={addMaterial} onChange={(e) => setAddMaterial(e.target.value)} placeholder="Optional" className={cellInputLeftCls} />
                              </div>
                            </>
                          )}
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mt-3">
                          <div>
                            <label className="block text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1">QTY</label>
                            <input
                              type="number"
                              min={1}
                              value={addQty}
                              onChange={(e) => {
                                const v = clampInt(e.target.value, 1)
                                setAddQty(v)
                                setAddRejected((r) => Math.min(clampInt(r, 0), v))
                              }}
                              className={cellInputCls}
                            />
                            <p className="mt-1 text-[10px] text-zinc-400 dark:text-zinc-500">Net in: {Math.max(0, addQty - addRejected)}</p>
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1">Rejected (Return)</label>
                            <input
                              type="number"
                              min={0}
                              value={addRejected}
                              onChange={(e) => setAddRejected(Math.min(clampInt(e.target.value, 0), clampInt(addQty, 1)))}
                              className={cellInputCls}
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1">Unit Cost</label>
                            <input
                              type="number"
                              step="0.01"
                              min={0}
                              value={addUnitCost}
                              onChange={(e) => {
                                setAddPriceMode('auto')
                                setAddUnitCost(Number(e.target.value) || 0)
                              }}
                              className={cellInputCls}
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1">Discount %</label>
                            <input
                              type="number"
                              step="0.01"
                              min={0}
                              max={100}
                              value={addDiscount}
                              onChange={(e) => {
                                setAddPriceMode('auto')
                                setAddDiscount(Number(e.target.value) || 0)
                              }}
                              className={cellInputCls}
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1">Margin %</label>
                            <input
                              type="number"
                              step="0.01"
                              min={0}
                              value={addMargin}
                              onChange={(e) => {
                                setAddPriceMode('auto')
                                setAddMargin(Number(e.target.value) || 0)
                              }}
                              className={cellInputCls}
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1">Selling Price</label>
                            <input
                              type="number"
                              step="0.01"
                              min={0}
                              value={addUnitPrice}
                              onChange={(e) => {
                                const sp = Number(e.target.value) || 0
                                setAddPriceMode('manual')
                                setAddUnitPrice(sp)
                                setAddMargin(computeMarginFromSellingPrice(addUnitCost, addDiscount, sp))
                              }}
                              className={cellInputCls}
                            />
                            <p className="mt-1 text-[10px] text-zinc-400 dark:text-zinc-500">Auto: {computedAddSellingPrice.toFixed(2)}</p>
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1">Subtotal</label>
                            <div className="px-2.5 py-2 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-sm font-semibold text-right tabular-nums">
                              {round2(Math.max(0, addQty - addRejected) * addUnitCost).toFixed(2)}
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center gap-2">
                          <div className="flex-1">
                            <input value={addRemarks} onChange={(e) => setAddRemarks(e.target.value)} placeholder="Remarks (optional)" className={cellInputLeftCls} />
                          </div>
                          <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} onClick={addNewItem}
                            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-emerald-500 text-white text-sm font-semibold rounded-xl shadow-md shadow-emerald-500/20 transition-all">
                            <Check className="w-4 h-4" strokeWidth={2.5} /> Add Item
                          </motion.button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Items Table */}
                {items.length === 0 && !addExpanded ? (
                  <div className="flex flex-col items-center justify-center py-20 text-zinc-400">
                    <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                      <Package className="w-16 h-16 mb-4 opacity-20" />
                    </motion.div>
                    <p className="text-sm font-medium text-zinc-600 dark:text-zinc-300">No items added yet</p>
                    <p className="text-xs text-zinc-400 mt-1 max-w-xs text-center">
                      Browse the Products tab to add existing products, or click &quot;Add Item&quot; for new products
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
                      <table className="w-full text-left text-sm table-fixed">
                        <colgroup>
                          <col className="w-[36px]" />{/* drag */}
                          <col className="w-[36px]" />{/* # */}
                          <col />{/* product */}
                          <col className="w-[110px]" />{/* SKU */}
                          <col className="w-[120px]" />{/* Barcode */}
                          <col className="w-[66px]" />{/* Qty */}
                          <col className="w-[66px]" />{/* Rej */}
                          <col className="w-[10%]" />{/* Unit Cost */}
                          <col className="w-[8%]" />{/* Disc % */}
                          <col className="w-[8%]" />{/* Margin % */}
                          <col className="w-[10%]" />{/* Selling */}
                          <col className="w-[10%]" />{/* Subtotal */}
                          <col className="w-[44px]" />{/* Delete */}
                        </colgroup>
                        <thead>
                          <tr className="border-b-2 border-zinc-200 dark:border-zinc-700 bg-zinc-50/60 dark:bg-zinc-800/40">
                            <th className="px-1 py-4"></th>
                            <th className="px-2 py-4 text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">#</th>
                            <th className="px-3 py-4 text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Product / New Item</th>
                            <th className="px-2 py-4 text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">SKU</th>
                            <th className="px-2 py-4 text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Barcode</th>
                            <th className="px-3 py-4 text-center text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Qty</th>
                            <th className="px-3 py-4 text-center text-xs font-bold text-red-500 dark:text-red-400 uppercase tracking-wider">
                              <span className="flex items-center justify-center gap-1">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                Rej.
                              </span>
                            </th>
                            <th className="px-3 py-4 text-right text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Unit Cost</th>
                            <th className="px-3 py-4 text-right text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Disc %</th>
                            <th className="px-3 py-4 text-right text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Margin %</th>
                            <th className="px-3 py-4 text-right text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">Selling</th>
                            <th className="px-3 py-4 text-right text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Subtotal</th>
                            <th className="px-3 py-4"></th>
                          </tr>
                        </thead>
                        <tbody>
                          <SortableContext items={items.map((i) => i.key)} strategy={verticalListSortingStrategy}>
                            {items.map((item, idx) => (
                              <SortableItemRow
                                key={item.key}
                                item={item}
                                idx={idx}
                                updateItem={updateItem}
                                removeItem={removeItem}
                              />
                            ))}
                          </SortableContext>
                        </tbody>
                        {items.length > 0 && (
                          <tfoot>
                            <tr className="border-t-2 border-zinc-200 dark:border-zinc-700">
                              <td colSpan={7} className="px-3 py-3.5">
                                <div className="flex items-center gap-4 text-xs">
                                  <span className="text-zinc-500 dark:text-zinc-400">
                                    {items.length} item{items.length !== 1 ? 's' : ''} · {totals.qty} received
                                  </span>
                                  {items.some((it) => it.quantity_rejected > 0) && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-900/20 text-red-700 dark:text-red-400 text-[10px] font-bold">
                                      <AlertTriangle className="w-2.5 h-2.5" />
                                      {items.reduce((s, it) => s + it.quantity_rejected, 0)} rejected → supplier return
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td colSpan={4} className="px-3 py-3.5 text-right">
                                <span className="text-sm font-bold text-zinc-900 dark:text-white">Grand Total</span>
                              </td>
                              <td className="px-3 py-3.5 text-right">
                                <span className="text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                  {totals.cost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </td>
                              <td />
                            </tr>
                          </tfoot>
                        )}
                      </table>
                    </DndContext>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>

      {/* ── Sticky Footer ── */}
      <motion.footer
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.2 }}
        className="sticky bottom-0 z-30 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-xl border-t border-zinc-200 dark:border-zinc-700"
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            {draftNumber && (
              <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
                onClick={handleDiscard}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/50 rounded-xl hover:bg-red-100 dark:hover:bg-red-900/30 transition-all">
                <Trash2 className="w-4 h-4" /> Discard Draft
              </motion.button>
            )}
            <Link href="/grn"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-zinc-600 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800 rounded-xl hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-all">
              Cancel
            </Link>
          </div>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={handleSubmit}
            disabled={loading || !supplierId || items.length === 0}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 rounded-xl shadow-lg shadow-emerald-500/25 transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
          >
            {loading ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Creating...</>
            ) : (
              <><CheckCircle2 className="w-4 h-4" /> Complete GRN</>
            )}
          </motion.button>
        </div>
      </motion.footer>
    </div>
  )
}
