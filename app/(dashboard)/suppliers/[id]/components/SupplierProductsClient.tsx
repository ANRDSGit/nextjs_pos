'use client'

import { useEffect, useMemo, useState } from 'react'
import { ArrowPathIcon, PlusIcon, TrashIcon } from '@heroicons/react/24/outline'
import MultiSelect, { Option } from '@/components/ui/MultiSelect'
import { getProductSelectOptions } from '@/app/actions/products'
import { getSupplierProductIds } from '@/app/actions/suppliers'
import {
  getSupplierProducts,
  removeSupplierProduct,
  upsertSupplierProduct,
  setSupplierProducts,
} from '../../../../actions/supplier-products'

interface SupplierProductsClientProps {
  supplierId: number
}

type SupplierProductRow = {
  supplier_product_id: number
  supplier_id: number
  product_id: number
  supplier_sku: string | null
  default_cost: string | number | null
  product_name: string
  product_sku: string | null
  product_barcode: string | null
}

export default function SupplierProductsClient({ supplierId }: SupplierProductsClientProps) {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [productOptions, setProductOptions] = useState<Option[]>([])
  const [selectedProductIds, setSelectedProductIds] = useState<(string | number)[]>([])
  const [rows, setRows] = useState<SupplierProductRow[]>([])

  const supplierIdSafe = useMemo(() => Number(supplierId), [supplierId])

  const fetchAll = async () => {
    if (!Number.isFinite(supplierIdSafe) || supplierIdSafe <= 0) {
      setError('Invalid supplier id')
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    try {
      const [productsRes, mappedRes, rowsRes] = await Promise.all([
        getProductSelectOptions({ limit: 5000 }),
        getSupplierProductIds(supplierIdSafe),
        getSupplierProducts(supplierIdSafe),
      ])

      if (productsRes?.success && Array.isArray((productsRes as any).products)) {
        setProductOptions(
          (productsRes as any).products.map((p: any) => ({
            value: p.id,
            label: p.sku ? `${p.name} (${p.sku})` : p.name,
          }))
        )
      }

      if (mappedRes?.success && Array.isArray((mappedRes as any).productIds)) {
        setSelectedProductIds((mappedRes as any).productIds)
      }

      if (rowsRes?.success && Array.isArray((rowsRes as any).rows)) {
        setRows((rowsRes as any).rows)
      }
    } catch (e) {
      setError('Failed to load supplier products')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supplierIdSafe])

  const mappedRowsByProductId = useMemo(() => {
    const map = new Map<number, SupplierProductRow>()
    for (const row of rows) map.set(Number(row.product_id), row)
    return map
  }, [rows])

  const desiredProductIds = useMemo(() => {
    return Array.from(
      new Set(
        (selectedProductIds || [])
          .map((v) => Number(v))
          .filter((n) => Number.isFinite(n) && n > 0)
      )
    )
  }, [selectedProductIds])

  const effectiveRows = useMemo(() => {
    // Ensure we show rows for all selected products, even if supplier_sku/default_cost are empty.
    const list: SupplierProductRow[] = []

    for (const pid of desiredProductIds) {
      const existing = mappedRowsByProductId.get(pid)
      if (existing) {
        list.push(existing)
      } else {
        const opt = productOptions.find((o) => Number(o.value) === pid)
        list.push({
          supplier_product_id: 0,
          supplier_id: supplierIdSafe,
          product_id: pid,
          supplier_sku: null,
          default_cost: null,
          product_name: opt?.label ?? `Product #${pid}`,
          product_sku: null,
          product_barcode: null,
        })
      }
    }

    // sort by product name
    return list.sort((a, b) => a.product_name.localeCompare(b.product_name))
  }, [desiredProductIds, mappedRowsByProductId, productOptions, supplierIdSafe])

  const handleSaveAll = async () => {
    setSaving(true)
    setError(null)

    try {
      const payload = effectiveRows.map((r) => ({
        product_id: Number(r.product_id),
        supplier_sku: r.supplier_sku ?? '',
        default_cost: r.default_cost == null || String(r.default_cost).trim() === '' ? null : Number(r.default_cost),
      }))

      const res = await setSupplierProducts(supplierIdSafe, payload)
      if (!res.success) throw new Error(res.error || 'Save failed')
      await fetchAll()
    } catch (e: any) {
      setError(e?.message || 'Failed to save')
    } finally {
      setSaving(false)
    }
  }

  const updateRowLocal = (productId: number, patch: Partial<SupplierProductRow>) => {
    setRows((prev) => {
      const next = [...prev]
      const idx = next.findIndex((r) => Number(r.product_id) === Number(productId))
      if (idx >= 0) {
        next[idx] = { ...next[idx], ...patch }
      } else {
        next.push({
          supplier_product_id: 0,
          supplier_id: supplierIdSafe,
          product_id: productId,
          supplier_sku: null,
          default_cost: null,
          product_name: `Product #${productId}`,
          product_sku: null,
          product_barcode: null,
          ...patch,
        } as SupplierProductRow)
      }
      return next
    })
  }

  const handleRemove = async (productId: number) => {
    try {
      const res = await removeSupplierProduct(supplierIdSafe, productId)
      if (!res.success) throw new Error(res.error || 'Failed to remove')
      setSelectedProductIds((prev) => prev.filter((v) => Number(v) !== Number(productId)))
      await fetchAll()
    } catch (e: any) {
      setError(e?.message || 'Failed to remove mapping')
    }
  }

  const handleQuickSaveRow = async (row: SupplierProductRow) => {
    try {
      const res = await upsertSupplierProduct({
        supplierId: supplierIdSafe,
        productId: Number(row.product_id),
        supplierSku: row.supplier_sku ?? null,
        defaultCost: row.default_cost == null || String(row.default_cost).trim() === '' ? null : Number(row.default_cost),
      })
      if (!res.success) throw new Error(res.error || 'Failed to save')
      await fetchAll()
    } catch (e: any) {
      setError(e?.message || 'Failed to save row')
    }
  }

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg shadow-sm flex flex-col h-full text-zinc-300">
      <div className="p-4 border-b border-zinc-800 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-zinc-100">Supplier Products</h2>
          <p className="text-xs text-zinc-500">Map products to this supplier and set supplier SKU / default cost.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchAll}
            className="inline-flex items-center px-3 py-2 border border-zinc-700 rounded bg-zinc-800 hover:bg-zinc-700 text-sm"
            disabled={loading}
          >
            <ArrowPathIcon className="w-4 h-4 mr-2" />
            Refresh
          </button>
          <button
            onClick={handleSaveAll}
            className="inline-flex items-center px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-lg disabled:opacity-50"
            disabled={loading || saving}
          >
            <PlusIcon className="w-5 h-5 mr-2" />
            {saving ? 'Saving…' : 'Save All'}
          </button>
        </div>
      </div>

      <div className="p-4 border-b border-zinc-800">
        {error && <div className="mb-3 p-2 bg-red-900/30 border border-red-800 text-red-200 rounded text-sm">{error}</div>}

        <MultiSelect
          options={productOptions}
          selected={selectedProductIds}
          onChange={(selected) => setSelectedProductIds(selected)}
          placeholder="Select products…"
          label="Mapped Products"
        />
      </div>

      <div className="flex-1 overflow-auto">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead className="bg-zinc-900 text-zinc-400 font-medium border-b border-zinc-800 sticky top-0">
            <tr>
              <th className="px-6 py-3">Product</th>
              <th className="px-6 py-3">Supplier SKU</th>
              <th className="px-6 py-3">Default Cost</th>
              <th className="px-6 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800 bg-zinc-900">
            {loading ? (
              <tr>
                <td colSpan={4} className="px-6 py-12 text-center text-zinc-500">Loading…</td>
              </tr>
            ) : effectiveRows.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-6 py-12 text-center text-zinc-500">No products mapped yet.</td>
              </tr>
            ) : (
              effectiveRows.map((row) => (
                <tr key={row.product_id} className="hover:bg-zinc-800/50 transition-colors">
                  <td className="px-6 py-4 font-medium text-zinc-300">{row.product_name}</td>
                  <td className="px-6 py-4">
                    <input
                      value={row.supplier_sku ?? ''}
                      onChange={(e) => updateRowLocal(Number(row.product_id), { supplier_sku: e.target.value })}
                      className="w-full max-w-sm rounded border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-200 outline-none focus:border-zinc-500"
                      placeholder="e.g. SUP-123"
                    />
                  </td>
                  <td className="px-6 py-4">
                    <input
                      value={row.default_cost ?? ''}
                      onChange={(e) => updateRowLocal(Number(row.product_id), { default_cost: e.target.value })}
                      className="w-full max-w-xs rounded border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-200 outline-none focus:border-zinc-500"
                      placeholder="e.g. 2500.00"
                      inputMode="decimal"
                    />
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => handleQuickSaveRow(row)}
                      className="px-3 py-1.5 text-sm border border-zinc-700 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 mr-2"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => handleRemove(Number(row.product_id))}
                      className="inline-flex items-center px-3 py-1.5 text-sm border border-zinc-700 rounded bg-zinc-800 hover:bg-zinc-700 text-red-300"
                      title="Remove mapping"
                    >
                      <TrashIcon className="w-4 h-4 mr-1" />
                      Remove
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
