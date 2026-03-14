'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
  addQuotationItem,
  convertQuotationToProforma,
  QuotationHeader,
  QuotationItem,
  removeQuotationItem,
  setQuotationStatus,
  updateQuotationHeader,
  updateQuotationItem,
} from '@/app/actions/quotations'
import { getSalesCatalogItems, SalesCatalogItem } from '@/app/actions/sales-catalog'
import {
  ArrowLeftIcon,
  CheckCircleIcon,
  PencilSquareIcon,
  PrinterIcon,
  TrashIcon,
  XCircleIcon,
  XMarkIcon,
  CheckIcon,
  ArrowRightIcon,
} from '@heroicons/react/24/outline'

type CustomerOption = { id: number; name: string; phone: string | null }

const statusColors: Record<string, string> = {
  DRAFT: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300',
  SENT: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300',
  ACCEPTED: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
  REJECTED: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
  EXPIRED: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
  CANCELLED: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
  CONVERTED: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300',
}

function formatDateLong(dateStr: string) {
  const date = new Date(dateStr)
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
}

function formatMoney(amount: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
}

function toMoney(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return 0
  return Math.round(n * 100) / 100
}

function allocateAmountAcrossItems<T extends { line_total: number; discount_amount?: number; tax_amount?: number }>(
  items: T[],
  totalAmount: number,
  field: 'discount_amount' | 'tax_amount'
): T[] {
  const totalCents = Math.max(0, Math.round(toMoney(totalAmount) * 100))
  const baseTotal = items.reduce((sum, it) => sum + Math.max(0, Math.round(toMoney(it.line_total) * 100)), 0)
  if (items.length === 0) return items

  if (baseTotal <= 0) {
    const per = Math.floor(totalCents / items.length)
    let remainder = totalCents - per * items.length
    return items.map((it) => {
      const extra = remainder > 0 ? 1 : 0
      if (remainder > 0) remainder -= 1
      const cents = per + extra
      return { ...it, [field]: cents / 100 } as T
    })
  }

  let allocated = 0
  const out: T[] = items.map((it) => {
    const baseCents = Math.max(0, Math.round(toMoney(it.line_total) * 100))
    const cents = Math.floor((totalCents * baseCents) / baseTotal)
    allocated += cents
    return { ...it, [field]: cents / 100 } as T
  })

  const diff = totalCents - allocated
  if (diff !== 0) {
    const lastIdx = out.length - 1
    const last = out[lastIdx] as any
    const nextCents = Math.max(0, Math.round(toMoney(last[field]) * 100) + diff)
    out[lastIdx] = { ...out[lastIdx], [field]: nextCents / 100 } as T
  }

  return out
}

export default function QuotationDetail({
  header,
  items,
  customers,
}: {
  header: QuotationHeader
  items: QuotationItem[]
  customers: CustomerOption[]
}) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)

  const canEdit = header.status === 'DRAFT'

  const [isEditingItems, setIsEditingItems] = useState(false)
  const [draftItems, setDraftItems] = useState<QuotationItem[]>(items)

  const [customerId, setCustomerId] = useState<number | ''>(header.customer_id ?? '')
  const [validUntil, setValidUntil] = useState(header.valid_until ? String(header.valid_until).slice(0, 10) : '')
  const [notes, setNotes] = useState(header.notes ?? '')
  const [terms, setTerms] = useState(header.terms ?? '')

  const [overallDiscount, setOverallDiscount] = useState<number>(Number(header.discount_amount ?? 0))
  const [overallTax, setOverallTax] = useState<number>(Number(header.tax_amount ?? 0))
  const [discountAppliedToItems, setDiscountAppliedToItems] = useState(false)
  const [taxAppliedToItems, setTaxAppliedToItems] = useState(false)

  useEffect(() => {
    setDraftItems(items)
  }, [items])

  const startEditItems = () => {
    setDraftItems(items)
    const d = items.reduce((sum, it) => sum + toMoney((it as any).discount_amount ?? 0), 0)
    const t = items.reduce((sum, it) => sum + toMoney((it as any).tax_amount ?? 0), 0)
    setOverallDiscount(toMoney(d))
    setOverallTax(toMoney(t))
    setDiscountAppliedToItems(toMoney(d) > 0)
    setTaxAppliedToItems(toMoney(t) > 0)
    setIsEditingItems(true)
  }
  const cancelEditItems = () => {
    setDraftItems(items)
    setIsEditingItems(false)
  }

  const updateDraftItem = (
    id: number,
    patch: Partial<Pick<QuotationItem, 'quantity' | 'unit_price' | 'description' | 'discount_amount' | 'tax_amount'>>
  ) => {
    setDraftItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it
        const nextQty = patch.quantity ?? it.quantity
        const nextPrice = patch.unit_price ?? it.unit_price
        const nextDesc = patch.description ?? it.description
        const nextDiscount = patch.discount_amount ?? (it as any).discount_amount ?? 0
        const nextTax = patch.tax_amount ?? (it as any).tax_amount ?? 0
        return {
          ...it,
          quantity: nextQty,
          unit_price: nextPrice,
          description: nextDesc,
          discount_amount: Math.max(0, toMoney(nextDiscount)) as any,
          tax_amount: Math.max(0, toMoney(nextTax)) as any,
          line_total: nextQty * nextPrice,
        }
      })
    )
  }
  const removeDraftItemLocal = (id: number) => {
    setDraftItems((prev) => prev.filter((it) => it.id !== id))
  }

  const saveItems = async () => {
    if (!confirm('Save item changes to this quotation?')) return
    setIsLoading(true)
    try {
      // If the user entered an overall discount/tax but didn't click apply,
      // allocate automatically so totals match.
      let itemsToSave = draftItems
      if (!discountAppliedToItems && toMoney(overallDiscount) > 0) {
        itemsToSave = allocateAmountAcrossItems(itemsToSave, overallDiscount, 'discount_amount')
        setDraftItems(itemsToSave)
        setDiscountAppliedToItems(true)
      }
      if (!taxAppliedToItems && toMoney(overallTax) > 0) {
        itemsToSave = allocateAmountAcrossItems(itemsToSave, overallTax, 'tax_amount')
        setDraftItems(itemsToSave)
        setTaxAppliedToItems(true)
      }

      const originalById = new Map(items.map((it) => [it.id, it]))
      const draftIds = new Set(itemsToSave.map((it) => it.id))

      const removed = items.filter((it) => !draftIds.has(it.id))
      for (const it of removed) {
        await removeQuotationItem(header.id, it.id)
      }

      for (const it of itemsToSave) {
        const prev = originalById.get(it.id)
        if (!prev) continue
        if (
          prev.quantity !== it.quantity ||
          prev.unit_price !== it.unit_price ||
          (prev.description ?? '') !== (it.description ?? '') ||
          toMoney((prev as any).discount_amount ?? 0) !== toMoney((it as any).discount_amount ?? 0) ||
          toMoney((prev as any).tax_amount ?? 0) !== toMoney((it as any).tax_amount ?? 0)
        ) {
          await updateQuotationItem(header.id, it.id, {
            quantity: it.quantity,
            unit_price: it.unit_price,
            description: it.description,
            discount_amount: toMoney((it as any).discount_amount ?? 0),
            tax_amount: toMoney((it as any).tax_amount ?? 0),
          })
        }
      }

      setIsEditingItems(false)
      router.refresh()
      toast.success('Quotation items updated')
    } catch (e) {
      console.error(e)
      toast.error('Failed to update items')
    } finally {
      setIsLoading(false)
    }
  }

  const saveHeader = async () => {
    setIsLoading(true)
    try {
      await updateQuotationHeader(header.id, {
        customer_id: customerId === '' ? null : Number(customerId),
        valid_until: validUntil || null,
        notes,
        terms,
        updated_by_user_id: null,
      })
      router.refresh()
      toast.success('Quotation header updated')
    } catch (e) {
      console.error(e)
      toast.error('Failed to update header')
    } finally {
      setIsLoading(false)
    }
  }

  const setStatus = async (status: string) => {
    setIsLoading(true)
    try {
      await setQuotationStatus(header.id, status, null)
      router.refresh()
      toast.success('Quotation status updated')
    } catch (e) {
      console.error(e)
      toast.error('Failed to update status')
    } finally {
      setIsLoading(false)
    }
  }

  const doConvert = async () => {
    if (!confirm('Convert this quotation to a proforma invoice?')) return
    setIsLoading(true)
    try {
      const res = await convertQuotationToProforma(header.id, null)
      toast.success('Converted to proforma invoice')
      router.push(`/proforma-invoices/${res.proforma_invoice_id}`)
    } catch (e) {
      console.error(e)
      toast.error('Failed to convert to proforma invoice')
    } finally {
      setIsLoading(false)
    }
  }

  const [catalog, setCatalog] = useState<SalesCatalogItem[]>([])
  const [catalogSearch, setCatalogSearch] = useState('')

  useEffect(() => {
    ;(async () => {
      try {
        const res = await getSalesCatalogItems({ limit: 1000 })
        setCatalog(res as any)
      } catch (e) {
        console.error(e)
      }
    })()
  }, [])

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase()
    if (!q) return catalog
    return catalog.filter((c) => {
      const sku = (c.variation_sku || c.product_sku || '').toLowerCase()
      return c.product_name.toLowerCase().includes(q) || sku.includes(q)
    })
  }, [catalog, catalogSearch])

  const addFromCatalog = async (c: SalesCatalogItem) => {
    if (!canEdit) return
    setIsLoading(true)
    try {
      await addQuotationItem(header.id, {
        product_id: c.product_id,
        variation_id: c.variation_id,
        description: null,
        quantity: 1,
        unit_price: Number(c.price ?? 0),
        discount_amount: 0,
        tax_amount: 0,
      })
      router.refresh()
      toast.success('Item added to quotation')
    } catch (e) {
      console.error(e)
      toast.error('Failed to add item')
    } finally {
      setIsLoading(false)
    }
  }

  const displayedItems = isEditingItems ? draftItems : items
  const computedTotals = useMemo(() => {
    const subtotal = displayedItems.reduce((sum, it) => sum + toMoney(it.line_total ?? it.quantity * it.unit_price), 0)
    const discount = displayedItems.reduce((sum, it) => sum + toMoney((it as any).discount_amount ?? 0), 0)
    const tax = displayedItems.reduce((sum, it) => sum + toMoney((it as any).tax_amount ?? 0), 0)
    const total = subtotal - discount + tax
    return { subtotal, discount, tax, total }
  }, [displayedItems])

  const canConvert = header.status !== 'CONVERTED' && header.status !== 'CANCELLED'

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/quotations" className="p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors">
            <ArrowLeftIcon className="w-5 h-5 text-zinc-600 dark:text-zinc-400" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">Quotation {header.quotation_number}</h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">Created on {formatDateLong(header.created_at)}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {canEdit && !isEditingItems && (
            <button
              onClick={startEditItems}
              disabled={isLoading}
              className="inline-flex items-center px-4 py-2 border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 text-sm font-medium rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
            >
              <PencilSquareIcon className="w-5 h-5 mr-2" />
              Edit Items
            </button>
          )}
          {canEdit && isEditingItems && (
            <>
              <button
                onClick={saveItems}
                disabled={isLoading}
                className="inline-flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white text-sm font-medium rounded-lg transition-colors"
              >
                <CheckIcon className="w-5 h-5 mr-2" />
                Save Items
              </button>
              <button
                onClick={cancelEditItems}
                disabled={isLoading}
                className="inline-flex items-center px-4 py-2 border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 text-sm font-medium rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
              >
                <XMarkIcon className="w-5 h-5 mr-2" />
                Cancel
              </button>
            </>
          )}

          {header.status === 'DRAFT' && (
            <button
              onClick={() => setStatus('SENT')}
              disabled={isLoading}
              className="inline-flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white text-sm font-medium rounded-lg transition-colors"
            >
              <CheckCircleIcon className="w-5 h-5 mr-2" />
              Mark Sent
            </button>
          )}

          {(header.status === 'DRAFT' || header.status === 'SENT') && (
            <button
              onClick={() => setStatus('ACCEPTED')}
              disabled={isLoading}
              className="inline-flex items-center px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white text-sm font-medium rounded-lg transition-colors"
            >
              <CheckCircleIcon className="w-5 h-5 mr-2" />
              Accept
            </button>
          )}

          {(header.status === 'DRAFT' || header.status === 'SENT') && (
            <button
              onClick={() => setStatus('REJECTED')}
              disabled={isLoading}
              className="inline-flex items-center px-4 py-2 bg-red-600 hover:bg-red-700 disabled:bg-gray-400 text-white text-sm font-medium rounded-lg transition-colors"
            >
              <XCircleIcon className="w-5 h-5 mr-2" />
              Reject
            </button>
          )}

          {header.status !== 'CANCELLED' && header.status !== 'CONVERTED' && (
            <button
              onClick={() => setStatus('CANCELLED')}
              disabled={isLoading}
              className="inline-flex items-center px-4 py-2 border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 text-sm font-medium rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
            >
              Cancel
            </button>
          )}

          {canConvert && (
            <button
              onClick={doConvert}
              disabled={isLoading}
              className="inline-flex items-center px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-400 text-white text-sm font-medium rounded-lg transition-colors"
            >
              <ArrowRightIcon className="w-5 h-5 mr-2" />
              Convert to Proforma
            </button>
          )}

          <Link
            href={`/quotations/${header.id}/print`}
            className="inline-flex items-center px-4 py-2 border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 text-sm font-medium rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
          >
            <PrinterIcon className="w-5 h-5 mr-2" />
            Print
          </Link>
        </div>
      </div>

      <div className="bg-white dark:bg-zinc-900 p-6 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <div className="text-sm text-zinc-500 dark:text-zinc-400 mb-1">Status</div>
            <span className={`inline-block px-2.5 py-0.5 text-xs font-medium rounded-full ${statusColors[String(header.status)] || statusColors.DRAFT}`}>
              {String(header.status).replace('_', ' ')}
            </span>
          </div>
          <div>
            <div className="text-sm text-zinc-500 dark:text-zinc-400 mb-1">Quotation Date</div>
            <div className="font-medium text-zinc-900 dark:text-white">{formatDateLong(header.quotation_date)}</div>
          </div>
          <div>
            <div className="text-sm text-zinc-500 dark:text-zinc-400 mb-1">Valid Until</div>
            <div className="font-medium text-zinc-900 dark:text-white">{header.valid_until ? String(header.valid_until).slice(0, 10) : '—'}</div>
          </div>
          <div>
            <div className="text-sm text-zinc-500 dark:text-zinc-400 mb-1">Customer</div>
            <div className="font-medium text-zinc-900 dark:text-white">{header.customer_name || '—'}</div>
            {header.customer_phone && <div className="text-xs text-zinc-500 dark:text-zinc-400">{header.customer_phone}</div>}
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-zinc-900 p-6 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-zinc-900 dark:text-white">Header</h3>
          <button
            type="button"
            onClick={saveHeader}
            disabled={!canEdit || isLoading}
            className="inline-flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white text-sm font-medium rounded-lg transition-colors"
          >
            Save Header
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">Customer</label>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value ? Number(e.target.value) : '')}
              disabled={!canEdit}
              className="w-full px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white disabled:opacity-60"
            >
              <option value="">Select a customer (optional)</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}{c.phone ? ` (${c.phone})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">Valid Until</label>
            <input
              type="date"
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
              disabled={!canEdit}
              className="w-full px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white disabled:opacity-60"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">Discount Amount</label>
            <input
              type="number"
              step="0.01"
              min={0}
              value={Number(header.discount_amount ?? 0)}
              readOnly
              disabled
              className="w-full px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-white disabled:opacity-60"
            />
            <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">Calculated from item discounts.</div>
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">Tax Amount</label>
            <input
              type="number"
              step="0.01"
              min={0}
              value={Number(header.tax_amount ?? 0)}
              readOnly
              disabled
              className="w-full px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-white disabled:opacity-60"
            />
            <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">Calculated from item taxes.</div>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
          <div>
            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">Terms</label>
            <textarea
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              disabled={!canEdit}
              rows={4}
              className="w-full px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white disabled:opacity-60"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={!canEdit}
              rows={4}
              className="w-full px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white disabled:opacity-60"
            />
          </div>
        </div>
      </div>

      {canEdit && (
        <div className="bg-white dark:bg-zinc-900 p-6 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h3 className="text-lg font-bold text-zinc-900 dark:text-white">Add Items</h3>
            <input
              type="text"
              placeholder="Search items..."
              value={catalogSearch}
              onChange={(e) => setCatalogSearch(e.target.value)}
              className="w-64 max-w-full px-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white placeholder-zinc-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-60 overflow-y-auto">
            {filteredCatalog.map((c) => (
              <button
                key={`${c.type}-${c.id}`}
                type="button"
                disabled={isLoading}
                onClick={() => addFromCatalog(c)}
                className="text-left p-3 border border-zinc-300 dark:border-zinc-700 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors disabled:opacity-60"
              >
                <div className="font-medium text-zinc-900 dark:text-white text-sm">{c.product_name}</div>
                {c.type === 'variation' && (
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    {[c.size, c.color, c.material].filter(Boolean).join(' | ') || 'Variation'}
                  </div>
                )}
                <div className="text-xs text-zinc-500 dark:text-zinc-400">SKU: {c.variation_sku || c.product_sku || '—'}</div>
                <div className="text-sm font-medium text-green-600 dark:text-green-400 mt-1">${Number(c.price || 0).toFixed(2)}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-zinc-900 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700 overflow-hidden">
        <div className="p-6 flex items-center justify-between">
          <h3 className="text-lg font-bold text-zinc-900 dark:text-white">Items</h3>
          <div className="text-sm text-zinc-600 dark:text-zinc-300">
            Subtotal: <span className="font-medium text-zinc-900 dark:text-white">{formatMoney(computedTotals.subtotal)}</span>
          </div>
        </div>

        {isEditingItems && (
          <div className="px-6 pb-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">Overall Discount</label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={overallDiscount}
                    onChange={(e) => setOverallDiscount(toMoney(e.target.value))}
                    className="w-full px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (draftItems.length === 0) return
                      setDraftItems((prev) => allocateAmountAcrossItems(prev, overallDiscount, 'discount_amount'))
                      setDiscountAppliedToItems(true)
                    }}
                    disabled={draftItems.length === 0}
                    className="px-4 py-2 bg-zinc-900 dark:bg-zinc-700 text-white text-sm font-medium rounded-lg disabled:opacity-60"
                  >
                    Apply to items
                  </button>
                </div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">After applying, you can edit each item’s discount.</div>
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">Overall Tax</label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={overallTax}
                    onChange={(e) => setOverallTax(toMoney(e.target.value))}
                    className="w-full px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (draftItems.length === 0) return
                      setDraftItems((prev) => allocateAmountAcrossItems(prev, overallTax, 'tax_amount'))
                      setTaxAppliedToItems(true)
                    }}
                    disabled={draftItems.length === 0}
                    className="px-4 py-2 bg-zinc-900 dark:bg-zinc-700 text-white text-sm font-medium rounded-lg disabled:opacity-60"
                  >
                    Apply to items
                  </button>
                </div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">After applying, you can edit each item’s tax.</div>
              </div>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-zinc-700 uppercase bg-zinc-50 dark:bg-zinc-800 dark:text-zinc-400 border-y border-zinc-200 dark:border-zinc-700">
              <tr>
                <th className="px-6 py-3 text-left">#</th>
                <th className="px-6 py-3 text-left">Item</th>
                <th className="px-6 py-3 text-center">Qty</th>
                <th className="px-6 py-3 text-right">Unit</th>
                <th className="px-6 py-3 text-right">Discount</th>
                <th className="px-6 py-3 text-right">Tax</th>
                <th className="px-6 py-3 text-right">Total</th>
                {isEditingItems && <th className="px-6 py-3 text-center">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-700">
              {displayedItems.map((it, idx) => (
                <tr key={it.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                  <td className="px-6 py-4 text-zinc-500 dark:text-zinc-400">{idx + 1}</td>
                  <td className="px-6 py-4">
                    <div className="font-medium text-zinc-900 dark:text-white">{it.product_name || 'Item'}</div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">
                      {it.variation_sku || it.product_sku ? `SKU: ${it.variation_sku || it.product_sku}` : ''}
                      {[
                        it.variation_size,
                        it.variation_color,
                        it.variation_material,
                      ]
                        .filter(Boolean)
                        .length
                        ? ` | ${[it.variation_size, it.variation_color, it.variation_material].filter(Boolean).join(' / ')}`
                        : ''}
                    </div>

                    {isEditingItems ? (
                      <input
                        type="text"
                        value={it.description ?? ''}
                        onChange={(e) => updateDraftItem(it.id, { description: e.target.value })}
                        placeholder="Description (optional)"
                        className="mt-2 w-full px-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white"
                      />
                    ) : it.description ? (
                      <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">{it.description}</div>
                    ) : null}
                  </td>
                  <td className="px-6 py-4 text-center font-medium text-zinc-900 dark:text-white">
                    {isEditingItems ? (
                      <input
                        type="number"
                        min={1}
                        step="1"
                        value={it.quantity}
                        onChange={(e) => updateDraftItem(it.id, { quantity: Number(e.target.value || 1) || 1 })}
                        className="w-20 px-2 py-1 border border-zinc-300 dark:border-zinc-700 rounded bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white text-center"
                      />
                    ) : (
                      it.quantity
                    )}
                  </td>
                  <td className="px-6 py-4 text-right text-zinc-900 dark:text-white">
                    {isEditingItems ? (
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={it.unit_price}
                        onChange={(e) => updateDraftItem(it.id, { unit_price: Number(e.target.value || 0) || 0 })}
                        className="w-28 px-2 py-1 border border-zinc-300 dark:border-zinc-700 rounded bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white text-right"
                      />
                    ) : (
                      formatMoney(it.unit_price)
                    )}
                  </td>
                  <td className="px-6 py-4 text-right text-zinc-900 dark:text-white">
                    {isEditingItems ? (
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={Number((it as any).discount_amount ?? 0)}
                        onChange={(e) => updateDraftItem(it.id, { discount_amount: Number(e.target.value || 0) || 0 })}
                        disabled={!discountAppliedToItems}
                        className="w-28 px-2 py-1 border border-zinc-300 dark:border-zinc-700 rounded bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white text-right disabled:opacity-60"
                      />
                    ) : (
                      formatMoney(Number((it as any).discount_amount ?? 0))
                    )}
                  </td>
                  <td className="px-6 py-4 text-right text-zinc-900 dark:text-white">
                    {isEditingItems ? (
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={Number((it as any).tax_amount ?? 0)}
                        onChange={(e) => updateDraftItem(it.id, { tax_amount: Number(e.target.value || 0) || 0 })}
                        disabled={!taxAppliedToItems}
                        className="w-28 px-2 py-1 border border-zinc-300 dark:border-zinc-700 rounded bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white text-right disabled:opacity-60"
                      />
                    ) : (
                      formatMoney(Number((it as any).tax_amount ?? 0))
                    )}
                  </td>
                  <td className="px-6 py-4 text-right font-medium text-zinc-900 dark:text-white">
                    {formatMoney(toMoney(it.line_total) - toMoney((it as any).discount_amount ?? 0) + toMoney((it as any).tax_amount ?? 0))}
                  </td>
                  {isEditingItems && (
                    <td className="px-6 py-4 text-center">
                      <button
                        type="button"
                        onClick={() => removeDraftItemLocal(it.id)}
                        className="text-red-500 hover:text-red-700 transition-colors"
                        aria-label="Remove item"
                      >
                        <TrashIcon className="w-5 h-5" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-zinc-50 dark:bg-zinc-800 border-t border-zinc-200 dark:border-zinc-700">
              <tr>
                <td colSpan={6} className="px-6 py-3 text-right font-medium text-zinc-900 dark:text-white">Subtotal:</td>
                <td className="px-6 py-3 text-right font-medium text-zinc-900 dark:text-white">{formatMoney(computedTotals.subtotal)}</td>
                {isEditingItems && <td />}
              </tr>
              <tr>
                <td colSpan={6} className="px-6 py-3 text-right font-medium text-zinc-900 dark:text-white">Discount:</td>
                <td className="px-6 py-3 text-right font-medium text-zinc-900 dark:text-white">{formatMoney(computedTotals.discount)}</td>
                {isEditingItems && <td />}
              </tr>
              <tr>
                <td colSpan={6} className="px-6 py-3 text-right font-medium text-zinc-900 dark:text-white">Tax:</td>
                <td className="px-6 py-3 text-right font-medium text-zinc-900 dark:text-white">{formatMoney(computedTotals.tax)}</td>
                {isEditingItems && <td />}
              </tr>
              <tr>
                <td colSpan={6} className="px-6 py-3 text-right font-bold text-zinc-900 dark:text-white">Total:</td>
                <td className="px-6 py-3 text-right font-bold text-zinc-900 dark:text-white">{formatMoney(computedTotals.total)}</td>
                {isEditingItems && <td />}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  )
}
