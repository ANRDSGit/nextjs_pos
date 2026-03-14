'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { TrashIcon } from '@heroicons/react/24/outline'
import { createSupplierReturn } from '@/app/actions/supplier-returns'
import { getSupplierProducts, type SupplierProductItem } from '@/app/actions/purchase-orders'
import { toast } from 'sonner'

type SupplierRow = { id: number; name: string }

type ReturnItemUI = {
  key: string
  product_id: number | null
  variation_id: number | null
  product_name: string
  sku: string
  description: string
  quantity: number
  unit_cost: number
  reason: string
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

export default function SupplierReturnForm({ suppliers }: { suppliers: SupplierRow[] }) {
  const router = useRouter()

  const [isLoading, setIsLoading] = useState(false)
  const [selectedSupplier, setSelectedSupplier] = useState<number | null>(null)

  const [returnDate, setReturnDate] = useState(() => {
    const d = new Date()
    const yyyy = d.getFullYear()
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    const dd = String(d.getDate()).padStart(2, '0')
    return `${yyyy}-${mm}-${dd}`
  })

  const [notes, setNotes] = useState('')

  const [supplierProducts, setSupplierProducts] = useState<SupplierProductItem[]>([])
  const [items, setItems] = useState<ReturnItemUI[]>([])

  useEffect(() => {
    if (!selectedSupplier) {
      setSupplierProducts([])
      setItems([])
      return
    }

    ;(async () => {
      try {
        const prods = await getSupplierProducts(selectedSupplier)
        setSupplierProducts(prods)
      } catch {
        setSupplierProducts([])
      }
    })()
  }, [selectedSupplier])

  const addItem = (product: SupplierProductItem) => {
    const productId = product.type === 'product' ? product.id : product.product_id
    const variationId = product.type === 'variation' ? product.id : null

    setItems((prev) => {
      const existingIndex = prev.findIndex((p) => p.product_id === productId && (p.variation_id ?? null) === (variationId ?? null))
      if (existingIndex >= 0) {
        const existing = prev[existingIndex]
        const nextQty = existing.quantity + 1
        const next = [...prev]
        next[existingIndex] = { ...existing, quantity: nextQty }
        return next
      }

      return [
        ...prev,
        {
          key: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
          product_id: productId,
          variation_id: variationId,
          product_name: product.product_name,
          sku: product.variation_sku || product.product_sku || '',
          description:
            product.type === 'variation'
              ? `${product.size || ''} ${product.color || ''} ${product.material || ''}`.trim()
              : '',
          quantity: 1,
          unit_cost: product.cost,
          reason: '',
        },
      ]
    })
  }

  const removeItem = (key: string) => setItems((prev) => prev.filter((i) => i.key !== key))

  const updateItem = (key: string, patch: Partial<Pick<ReturnItemUI, 'quantity' | 'unit_cost' | 'reason'>>) => {
    setItems((prev) =>
      prev.map((i) => {
        if (i.key !== key) return i
        return {
          ...i,
          quantity: patch.quantity ?? i.quantity,
          unit_cost: patch.unit_cost ?? i.unit_cost,
          reason: patch.reason ?? i.reason,
        }
      })
    )
  }

  const totals = useMemo(() => {
    const totalCost = items.reduce((sum, it) => sum + it.quantity * it.unit_cost, 0)
    return { totalCost: round2(totalCost) }
  }, [items])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!selectedSupplier) {
      toast.warning('Please select a supplier')
      return
    }

    if (items.length === 0) {
      toast.warning('Please add at least one item')
      return
    }

    setIsLoading(true)
    try {
      const result = await createSupplierReturn({
        supplier_id: selectedSupplier,
        return_date: returnDate || null,
        notes,
        items: items.map((it) => ({
          product_id: it.product_id,
          variation_id: it.variation_id,
          quantity: it.quantity,
          unit_cost: it.unit_cost,
          reason: it.reason || null,
        })),
      })

      toast.success('Supplier return created successfully')
      router.push(`/supplier-returns/${(result as any).id}`)
    } catch (err: any) {
      toast.error(err?.message || 'Failed to create supplier return')
    } finally {
      setIsLoading(false)
    }
  }

  const money = (n: number) => {
    const x = Number(n)
    if (!Number.isFinite(x)) return '-'
    return x.toFixed(2)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">Supplier</label>
            <select
              value={selectedSupplier ?? ''}
              onChange={(e) => setSelectedSupplier(e.target.value ? Number(e.target.value) : null)}
              className="w-full px-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white"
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
            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">Return Date</label>
            <input
              type="date"
              value={returnDate}
              onChange={(e) => setReturnDate(e.target.value)}
              className="w-full px-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">Total Cost</label>
            <div className="w-full px-3 py-2 border border-zinc-200 dark:border-zinc-700 rounded-lg bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-white">
              {money(totals.totalCost)}
            </div>
          </div>
        </div>

        <div className="mt-4">
          <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">Notes</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            className="w-full px-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-4">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-white mb-3">Supplier Items</h3>
          {!selectedSupplier ? (
            <div className="text-sm text-zinc-500">Select a supplier to load items.</div>
          ) : supplierProducts.length === 0 ? (
            <div className="text-sm text-zinc-500">No supplier products found.</div>
          ) : (
            <div className="max-h-80 overflow-auto divide-y divide-zinc-200 dark:divide-zinc-700">
              {supplierProducts.map((p) => (
                <button
                  key={`${p.type}-${p.id}`}
                  type="button"
                  onClick={() => addItem(p)}
                  className="w-full text-left px-3 py-2 hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                >
                  <div className="text-sm font-medium text-zinc-900 dark:text-white">{p.product_name}</div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    {p.variation_sku || p.product_sku || ''}
                    {p.type === 'variation'
                      ? ` • ${[p.size, p.color, p.material].filter(Boolean).join(' ')}`
                      : ''}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-700">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">Return Items</h3>
          </div>

          <div className="overflow-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-zinc-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                <tr>
                  <th className="px-3 py-2 text-left">Item</th>
                  <th className="px-3 py-2 text-right">Qty</th>
                  <th className="px-3 py-2 text-right">Unit Cost</th>
                  <th className="px-3 py-2 text-left">Reason</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-700">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-10 text-center text-zinc-500">
                      No items yet.
                    </td>
                  </tr>
                ) : (
                  items.map((it) => (
                    <tr key={it.key} className="bg-white dark:bg-zinc-900">
                      <td className="px-3 py-2">
                        <div className="font-medium text-zinc-900 dark:text-white">{it.product_name}</div>
                        <div className="text-xs text-zinc-500">{it.sku || it.description || ''}</div>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          min={1}
                          value={it.quantity}
                          onChange={(e) => updateItem(it.key, { quantity: Number(e.target.value || 0) })}
                          className="w-20 px-2 py-1 border border-zinc-300 dark:border-zinc-700 rounded bg-white dark:bg-zinc-800 text-right"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          min={0}
                          step={0.01}
                          value={it.unit_cost}
                          onChange={(e) => updateItem(it.key, { unit_cost: Number(e.target.value || 0) })}
                          className="w-24 px-2 py-1 border border-zinc-300 dark:border-zinc-700 rounded bg-white dark:bg-zinc-800 text-right"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          value={it.reason}
                          onChange={(e) => updateItem(it.key, { reason: e.target.value })}
                          className="w-full px-2 py-1 border border-zinc-300 dark:border-zinc-700 rounded bg-white dark:bg-zinc-800"
                          placeholder="(optional)"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeItem(it.key)}
                          className="text-zinc-400 hover:text-red-600"
                          title="Remove"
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
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isLoading}
          className="inline-flex items-center px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-400 text-white text-sm font-medium rounded-lg transition-colors"
        >
          {isLoading ? 'Creating...' : 'Create Supplier Return'}
        </button>
      </div>
    </form>
  )
}
