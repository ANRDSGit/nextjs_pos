'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'

import { createQuotation } from '@/app/actions/quotations'
import { getSalesCatalogItems, SalesCatalogItem } from '@/app/actions/sales-catalog'
import { TrashIcon } from '@heroicons/react/24/outline'
import { toast } from 'sonner'

type CustomerOption = { id: number; name: string; phone: string | null }

type LineItem = {
  client_id: string
  product_id: number | null
  variation_id: number | null
  product_name: string
  sku: string
  variant: string
  description: string
  quantity: number
  unit_price: number
  line_total: number
  discount_amount: number
  tax_amount: number
}

function toMoney(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return 0
  return Math.round(n * 100) / 100
}

function allocateAmountAcrossItems(items: LineItem[], totalAmount: number, getBase: (it: LineItem) => number, field: 'discount_amount' | 'tax_amount') {
  const totalCents = Math.max(0, Math.round(toMoney(totalAmount) * 100))
  const baseTotal = items.reduce((sum, it) => sum + Math.max(0, Math.round(toMoney(getBase(it)) * 100)), 0)
  if (items.length === 0) return items

  if (baseTotal <= 0) {
    const per = Math.floor(totalCents / items.length)
    let remainder = totalCents - per * items.length
    return items.map((it) => {
      const extra = remainder > 0 ? 1 : 0
      if (remainder > 0) remainder -= 1
      const cents = per + extra
      return { ...it, [field]: cents / 100 } as LineItem
    })
  }

  let allocated = 0
  const out: LineItem[] = items.map((it) => {
    const baseCents = Math.max(0, Math.round(toMoney(getBase(it)) * 100))
    const cents = Math.floor((totalCents * baseCents) / baseTotal)
    allocated += cents
    return { ...it, [field]: cents / 100 } as LineItem
  })

  // Fix rounding by adding/subtracting remaining cents to the last item.
  const diff = totalCents - allocated
  if (diff !== 0) {
    const lastIdx = out.length - 1
    const last = out[lastIdx]
    const nextCents = Math.max(0, Math.round(toMoney((last as any)[field]) * 100) + diff)
    out[lastIdx] = { ...last, [field]: nextCents / 100 } as LineItem
  }

  return out
}

export default function QuotationForm({ customers }: { customers: CustomerOption[] }) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)

  const [selectedCustomer, setSelectedCustomer] = useState<number | ''>('')
  const [validUntil, setValidUntil] = useState('')
  const [discountAmount, setDiscountAmount] = useState<number>(0)
  const [taxAmount, setTaxAmount] = useState<number>(0)
  const [discountAppliedToItems, setDiscountAppliedToItems] = useState(false)
  const [taxAppliedToItems, setTaxAppliedToItems] = useState(false)
  const [notes, setNotes] = useState('')
  const [terms, setTerms] = useState('Payment due within 30 days')

  const [catalog, setCatalog] = useState<SalesCatalogItem[]>([])
  const [catalogSearch, setCatalogSearch] = useState('')
  const [items, setItems] = useState<LineItem[]>([])

  const dropdownRef = useRef<HTMLDivElement | null>(null)
  const [isCatalogOpen, setIsCatalogOpen] = useState(false)

  useEffect(() => {
    ;(async () => {
      try {
        const res = await getSalesCatalogItems({ limit: 1000 })
        setCatalog(res as any)
      } catch (e) {
        console.error('Failed to load catalog', e)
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

  const catalogOptions = useMemo(() => {
    if (!isCatalogOpen) return []
    // keep dropdown small for usability
    const list = filteredCatalog
    if (catalogSearch.trim().length === 0) return list.slice(0, 12)
    return list.slice(0, 20)
  }, [filteredCatalog, isCatalogOpen, catalogSearch])

  const addItem = (catalogItem: SalesCatalogItem) => {
    const productId = catalogItem.product_id
    const variationId = catalogItem.variation_id
    const sku = catalogItem.variation_sku || catalogItem.product_sku || ''
    const variant = [catalogItem.size, catalogItem.color, catalogItem.material].filter(Boolean).join(' / ')

    setItems((prev) => {
      const existingIndex = prev.findIndex(
        (it) => it.product_id === productId && (it.variation_id ?? null) === (variationId ?? null)
      )
      if (existingIndex >= 0) {
        const existing = prev[existingIndex]
        const nextQty = existing.quantity + 1
        const updated: LineItem = { ...existing, quantity: nextQty, line_total: nextQty * existing.unit_price }
        const next = [...prev]
        next[existingIndex] = updated
        return next
      }

      const unit = Number(catalogItem.price ?? 0)
      return [
        ...prev,
        {
          client_id: Math.random().toString(36).slice(2),
          product_id: productId ?? null,
          variation_id: variationId ?? null,
          product_name: catalogItem.product_name,
          sku,
          variant,
          description: '',
          quantity: 1,
          unit_price: unit,
          line_total: unit,
          discount_amount: 0,
          tax_amount: 0,
        },
      ]
    })
  }

  const updateItem = (
    client_id: string,
    patch: Partial<Pick<LineItem, 'quantity' | 'unit_price' | 'description' | 'discount_amount' | 'tax_amount'>>
  ) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.client_id !== client_id) return it
        const nextQty = patch.quantity ?? it.quantity
        const nextPrice = patch.unit_price ?? it.unit_price
        const nextDesc = patch.description ?? it.description
        const nextDiscount = patch.discount_amount ?? it.discount_amount
        const nextTax = patch.tax_amount ?? it.tax_amount
        return {
          ...it,
          quantity: nextQty,
          unit_price: nextPrice,
          description: nextDesc,
          discount_amount: Math.max(0, toMoney(nextDiscount)),
          tax_amount: Math.max(0, toMoney(nextTax)),
          line_total: nextQty * nextPrice,
        }
      })
    )
  }

  const removeItem = (client_id: string) => {
    setItems((prev) => prev.filter((it) => it.client_id !== client_id))
  }

  const totals = useMemo(() => {
    const subtotal = items.reduce((sum, it) => sum + toMoney(it.line_total), 0)
    const itemsDiscount = items.reduce((sum, it) => sum + toMoney(it.discount_amount), 0)
    const itemsTax = items.reduce((sum, it) => sum + toMoney(it.tax_amount), 0)

    const useItemDiscount = discountAppliedToItems
    const useItemTax = taxAppliedToItems

    const discount = useItemDiscount ? itemsDiscount : toMoney(discountAmount)
    const tax = useItemTax ? itemsTax : toMoney(taxAmount)
    const total = subtotal - discount + tax
    return { subtotal, discount, tax, total, itemsDiscount, itemsTax }
  }, [items, discountAmount, taxAmount, discountAppliedToItems, taxAppliedToItems])

  useEffect(() => {
    if (!discountAppliedToItems) return
    setDiscountAmount(toMoney(totals.itemsDiscount))
  }, [discountAppliedToItems, totals.itemsDiscount])

  useEffect(() => {
    if (!taxAppliedToItems) return
    setTaxAmount(toMoney(totals.itemsTax))
  }, [taxAppliedToItems, totals.itemsTax])

  const applyDiscountToItems = () => {
    if (items.length === 0) return
    setItems((prev) => allocateAmountAcrossItems(prev, discountAmount, (it) => it.line_total, 'discount_amount'))
    setDiscountAppliedToItems(true)
  }

  const applyTaxToItems = () => {
    if (items.length === 0) return
    setItems((prev) => allocateAmountAcrossItems(prev, taxAmount, (it) => it.line_total, 'tax_amount'))
    setTaxAppliedToItems(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (items.length === 0) {
      toast.warning('Please add at least one item')
      return
    }

    setIsLoading(true)
    try {
      // Persist item-level discount/tax.
      // If the user entered an overall discount/tax but didn't click "Apply to items",
      // allocate automatically so totals stay consistent.
      let itemsToSubmit = items
      if (!discountAppliedToItems && toMoney(discountAmount) > 0) {
        itemsToSubmit = allocateAmountAcrossItems(itemsToSubmit, discountAmount, (it) => it.line_total, 'discount_amount')
      }
      if (!taxAppliedToItems && toMoney(taxAmount) > 0) {
        itemsToSubmit = allocateAmountAcrossItems(itemsToSubmit, taxAmount, (it) => it.line_total, 'tax_amount')
      }

      const result = await createQuotation({
        customer_id: selectedCustomer === '' ? null : Number(selectedCustomer),
        valid_until: validUntil || null,
        notes,
        terms,
        discount_amount: null,
        tax_amount: null,
        items: itemsToSubmit.map((it) => ({
          product_id: it.product_id,
          variation_id: it.variation_id,
          description: it.description || null,
          quantity: it.quantity,
          unit_price: it.unit_price,
          discount_amount: toMoney(it.discount_amount),
          tax_amount: toMoney(it.tax_amount),
        })),
        created_by_user_id: null,
      })

      toast.success('Quotation created successfully')
      router.push(`/quotations/${result.id}`)
    } catch (e) {
      console.error(e)
      toast.error('Failed to create quotation')
    } finally {
      setIsLoading(false)
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
  }

  const netLineTotal = (it: LineItem) => {
    return toMoney(it.line_total) - toMoney(it.discount_amount) + toMoney(it.tax_amount)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="bg-white dark:bg-zinc-900 p-6 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700">
        <h2 className="text-xl font-bold text-zinc-900 dark:text-white mb-4">Quotation Details</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">Customer</label>
            <select
              value={selectedCustomer}
              onChange={(e) => setSelectedCustomer(e.target.value ? Number(e.target.value) : '')}
              className="w-full px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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
              className="w-full px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">Discount Amount</label>
            <div className="flex gap-2">
              <input
                type="number"
                step="0.01"
                min={0}
                value={discountAmount}
                onChange={(e) => {
                  setDiscountAmount(Number(e.target.value || 0))
                  if (discountAppliedToItems) setDiscountAppliedToItems(false)
                }}
                disabled={discountAppliedToItems}
                className="w-full px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-60"
              />
              <button
                type="button"
                onClick={applyDiscountToItems}
                disabled={items.length === 0 || isLoading}
                className="px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-sm text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-50 whitespace-nowrap"
              >
                Apply to items
              </button>
            </div>
            {discountAppliedToItems && (
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">Edit per-item discounts below.</div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">Tax Amount</label>
            <div className="flex gap-2">
              <input
                type="number"
                step="0.01"
                min={0}
                value={taxAmount}
                onChange={(e) => {
                  setTaxAmount(Number(e.target.value || 0))
                  if (taxAppliedToItems) setTaxAppliedToItems(false)
                }}
                disabled={taxAppliedToItems}
                className="w-full px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-60"
              />
              <button
                type="button"
                onClick={applyTaxToItems}
                disabled={items.length === 0 || isLoading}
                className="px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-sm text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-50 whitespace-nowrap"
              >
                Apply to items
              </button>
            </div>
            {taxAppliedToItems && (
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">Edit per-item taxes below.</div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
          <div>
            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">Terms</label>
            <textarea
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              rows={4}
              className="w-full px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
              className="w-full px-4 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-zinc-900 p-6 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h3 className="text-lg font-bold text-zinc-900 dark:text-white">Add Items</h3>
          <div ref={dropdownRef} className="relative w-80 max-w-full">
            <input
              type="text"
              placeholder="Type to search products..."
              value={catalogSearch}
              onChange={(e) => {
                setCatalogSearch(e.target.value)
                setIsCatalogOpen(true)
              }}
              onFocus={() => setIsCatalogOpen(true)}
              onBlur={() => {
                // delay close so clicks register
                window.setTimeout(() => setIsCatalogOpen(false), 150)
              }}
              className="w-full px-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white placeholder-zinc-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />

            {isCatalogOpen && catalogOptions.length > 0 && (
              <div className="absolute z-20 mt-2 w-full max-h-72 overflow-auto rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-sm">
                {catalogOptions.map((c) => {
                  const sku = c.variation_sku || c.product_sku || ''
                  const variant = c.type === 'variation' ? [c.size, c.color, c.material].filter(Boolean).join(' | ') : ''
                  return (
                    <button
                      key={`${c.type}-${c.id}`}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        addItem(c)
                        setCatalogSearch('')
                        setIsCatalogOpen(false)
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-zinc-50 dark:hover:bg-zinc-800 border-b border-zinc-200 dark:border-zinc-700 last:border-b-0"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-zinc-900 dark:text-white truncate">{c.product_name}</div>
                          <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                            {variant ? variant : c.type === 'product' ? 'Product' : 'Variation'}
                            {sku ? ` • SKU: ${sku}` : ''}
                          </div>
                        </div>
                        <div className="text-sm font-medium text-green-600 dark:text-green-400">${Number(c.price || 0).toFixed(2)}</div>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700 overflow-hidden">
        <div className="p-6 flex items-center justify-between">
          <h3 className="text-lg font-bold text-zinc-900 dark:text-white">Selected Items</h3>
          <div className="text-sm text-zinc-600 dark:text-zinc-300">
            Subtotal: <span className="font-medium text-zinc-900 dark:text-white">{formatCurrency(totals.subtotal)}</span>
            <span className="mx-2">•</span>
            Discount: <span className="font-medium text-zinc-900 dark:text-white">{formatCurrency(totals.discount)}</span>
            <span className="mx-2">•</span>
            Tax: <span className="font-medium text-zinc-900 dark:text-white">{formatCurrency(totals.tax)}</span>
            <span className="mx-2">•</span>
            Total: <span className="font-medium text-zinc-900 dark:text-white">{formatCurrency(totals.total)}</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-zinc-700 uppercase bg-zinc-50 dark:bg-zinc-800 dark:text-zinc-400 border-y border-zinc-200 dark:border-zinc-700">
              <tr>
                <th className="px-6 py-3 text-left">Item</th>
                <th className="px-6 py-3 text-center">Qty</th>
                <th className="px-6 py-3 text-right">Unit Price</th>
                <th className="px-6 py-3 text-right">Discount</th>
                <th className="px-6 py-3 text-right">Tax</th>
                <th className="px-6 py-3 text-right">Line Total</th>
                <th className="px-6 py-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-700">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-zinc-500 dark:text-zinc-400">
                    No items selected.
                  </td>
                </tr>
              ) : (
                items.map((it) => (
                  <tr key={it.client_id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                    <td className="px-6 py-4">
                      <div className="font-medium text-zinc-900 dark:text-white">{it.product_name}</div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-400">
                        {it.sku ? `SKU: ${it.sku}` : ''}
                        {it.variant ? ` ${it.sku ? '|' : ''} ${it.variant}` : ''}
                      </div>
                      <input
                        type="text"
                        value={it.description}
                        onChange={(e) => updateItem(it.client_id, { description: e.target.value })}
                        placeholder="Description (optional)"
                        className="mt-2 w-full px-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white"
                      />
                    </td>
                    <td className="px-6 py-4 text-center">
                      <input
                        type="number"
                        min={1}
                        step="1"
                        value={it.quantity}
                        onChange={(e) => updateItem(it.client_id, { quantity: Number(e.target.value || 1) || 1 })}
                        className="w-20 px-2 py-1 border border-zinc-300 dark:border-zinc-700 rounded bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white text-center"
                      />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={it.unit_price}
                        onChange={(e) => updateItem(it.client_id, { unit_price: Number(e.target.value || 0) || 0 })}
                        className="w-28 px-2 py-1 border border-zinc-300 dark:border-zinc-700 rounded bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white text-right"
                      />
                    </td>

                    <td className="px-6 py-4 text-right">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={it.discount_amount}
                        onChange={(e) => {
                          if (!discountAppliedToItems) return
                          updateItem(it.client_id, { discount_amount: Number(e.target.value || 0) || 0 })
                        }}
                        disabled={!discountAppliedToItems}
                        className="w-28 px-2 py-1 border border-zinc-300 dark:border-zinc-700 rounded bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white text-right disabled:opacity-60"
                      />
                    </td>

                    <td className="px-6 py-4 text-right">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={it.tax_amount}
                        onChange={(e) => {
                          if (!taxAppliedToItems) return
                          updateItem(it.client_id, { tax_amount: Number(e.target.value || 0) || 0 })
                        }}
                        disabled={!taxAppliedToItems}
                        className="w-28 px-2 py-1 border border-zinc-300 dark:border-zinc-700 rounded bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white text-right disabled:opacity-60"
                      />
                    </td>

                    <td className="px-6 py-4 text-right font-medium text-zinc-900 dark:text-white">{formatCurrency(netLineTotal(it))}</td>
                    <td className="px-6 py-4 text-center">
                      <button
                        type="button"
                        onClick={() => removeItem(it.client_id)}
                        className="text-red-500 hover:text-red-700 transition-colors"
                        aria-label="Remove item"
                      >
                        <TrashIcon className="w-5 h-5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="p-6 flex justify-end">
          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white text-sm font-medium rounded-lg transition-colors"
          >
            {isLoading ? 'Creating…' : 'Create Quotation'}
          </button>
        </div>
      </div>
    </form>
  )
}
