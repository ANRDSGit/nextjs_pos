'use client'

import { Fragment, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Dialog, Transition, Combobox } from '@headlessui/react'
import { CheckIcon, ChevronUpDownIcon, XMarkIcon } from '@heroicons/react/24/outline'
import { getSuppliers } from '@/app/actions/suppliers'
import { getReceiveStockPrefillFromLatestGRN, receiveStockBatch } from '@/app/actions/stocks'

type SupplierOption = {
  id: number
  name: string
}

type ProductLite = {
  id: number
  name: string
  sku?: string | null
}

export default function ReceiveBatchModal({
  isOpen,
  onClose,
  product,
}: {
  isOpen: boolean
  onClose: () => void
  product: ProductLite | null
}) {
  const router = useRouter()

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const [supplierQuery, setSupplierQuery] = useState('')
  const [supplierOptions, setSupplierOptions] = useState<SupplierOption[]>([])
  const [selectedSupplier, setSelectedSupplier] = useState<SupplierOption | null>(null)

  const [quantityIn, setQuantityIn] = useState('')
  const [unitCost, setUnitCost] = useState('')
  const [unitPrice, setUnitPrice] = useState('')
  const [batchReference, setBatchReference] = useState('')
  const [receivedAt, setReceivedAt] = useState('')

  const title = useMemo(() => {
    if (!product) return 'Receive Stock'
    return `Receive Stock: ${product.name}`
  }, [product])

  const toDateTimeLocal = (value: unknown) => {
    if (!value) return ''
    const d = value instanceof Date ? value : new Date(String(value))
    if (Number.isNaN(d.getTime())) return ''
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
  }

  useEffect(() => {
    if (!isOpen) return
    setError('')
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return

    let cancelled = false

    const run = async () => {
      const q = supplierQuery.trim()
      if (q.length < 2) {
        setSupplierOptions([])
        return
      }
      const res = await getSuppliers({ search: q, limit: 10, page: 1 })
      if (cancelled) return
      if (res.success) {
        const suppliersRaw: unknown = (res as unknown as { suppliers?: unknown }).suppliers
        const suppliers = Array.isArray(suppliersRaw) ? suppliersRaw : []
        setSupplierOptions(
          suppliers
            .map((s) => {
              const id = Number((s as { id?: unknown }).id)
              const name = String((s as { name?: unknown }).name ?? '')
              if (!Number.isFinite(id) || id < 1 || !name) return null
              return { id, name }
            })
            .filter((v): v is SupplierOption => v !== null)
        )
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [supplierQuery, isOpen])

  useEffect(() => {
    if (!isOpen || !product) return

    let cancelled = false

    const run = async () => {
      const res = await getReceiveStockPrefillFromLatestGRN(product.id)
      if (cancelled) return
      if (!res.success) return
      const data = (res as any).data as any
      if (!data) return

      // Only fill blanks so we don't overwrite user input.
      if (!selectedSupplier && Number(data.supplier_id) > 0 && String(data.supplier_name || '').trim()) {
        setSelectedSupplier({ id: Number(data.supplier_id), name: String(data.supplier_name) })
      }

      if (!unitCost.trim() && data.unit_cost != null) {
        setUnitCost(String(data.unit_cost))
      }

      if (!unitPrice.trim() && data.unit_price != null) {
        setUnitPrice(String(data.unit_price))
      }

      if (!receivedAt.trim() && data.received_date) {
        const dt = toDateTimeLocal(data.received_date)
        if (dt) setReceivedAt(dt)
      }

      if (!batchReference.trim() && String(data.grn_number || '').trim()) {
        setBatchReference(String(data.grn_number))
      }
    }

    void run()
    return () => {
      cancelled = true
    }
    // Intentionally not depending on the form fields; we only want to try once per open+product.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, product?.id])

  const resetForm = () => {
    setSupplierQuery('')
    setSupplierOptions([])
    setSelectedSupplier(null)
    setQuantityIn('')
    setUnitCost('')
    setUnitPrice('')
    setBatchReference('')
    setReceivedAt('')
    setError('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!product) return

    setSubmitting(true)
    setError('')

    try {
      const res = await receiveStockBatch({
        productId: product.id,
        supplierId: selectedSupplier?.id ?? null,
        quantityIn: Number(quantityIn),
        unitCost: Number(unitCost),
        unitPrice: unitPrice.trim() ? Number(unitPrice) : null,
        receivedAt: receivedAt.trim() ? new Date(receivedAt) : null,
        sourceType: 'manual_receive',
        batchReference: batchReference.trim() || null,
        referenceType: 'manual_receive',
        referenceId: null,
      })

      if (!res.success) {
        setError(res.error || 'Failed to receive stock')
        setSubmitting(false)
        return
      }

      setSubmitting(false)
      resetForm()
      onClose()
      router.refresh()
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to receive stock'
      setError(message)
      setSubmitting(false)
    }
  }

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/25 backdrop-blur-sm" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4 text-center">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <Dialog.Panel className="w-full max-w-2xl transform overflow-hidden rounded-2xl bg-white dark:bg-zinc-900 p-6 text-left align-middle shadow-xl transition-all border border-zinc-200 dark:border-zinc-700">
                <Dialog.Title as="div" className="flex justify-between items-center mb-6">
                  <div>
                    <h3 className="text-lg font-medium leading-6 text-zinc-900 dark:text-white">{title}</h3>
                    {product?.sku && (
                      <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">SKU: {product.sku}</div>
                    )}
                  </div>
                  <button onClick={onClose} className="text-zinc-400 hover:text-zinc-500 transition-colors">
                    <XMarkIcon className="w-6 h-6" />
                  </button>
                </Dialog.Title>

                {!product ? (
                  <div className="text-sm text-zinc-600 dark:text-zinc-300">Select a product row first.</div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                          Quantity In
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={quantityIn}
                          onChange={(e) => setQuantityIn(e.target.value)}
                          className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 py-2 px-3 text-sm text-zinc-900 dark:text-white focus:ring-1 focus:ring-emerald-500"
                          placeholder="0"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                          Received At (Optional)
                        </label>
                        <input
                          type="datetime-local"
                          value={receivedAt}
                          onChange={(e) => setReceivedAt(e.target.value)}
                          className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 py-2 px-3 text-sm text-zinc-900 dark:text-white focus:ring-1 focus:ring-emerald-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                          Unit Cost
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={unitCost}
                          onChange={(e) => setUnitCost(e.target.value)}
                          className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 py-2 px-3 text-sm text-zinc-900 dark:text-white focus:ring-1 focus:ring-emerald-500"
                          placeholder="0.00"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                          Unit Price (Optional)
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={unitPrice}
                          onChange={(e) => setUnitPrice(e.target.value)}
                          className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 py-2 px-3 text-sm text-zinc-900 dark:text-white focus:ring-1 focus:ring-emerald-500"
                          placeholder="0.00"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">Supplier (Optional)</label>
                      <Combobox value={selectedSupplier} onChange={setSelectedSupplier}>
                        <div className="relative">
                          <Combobox.Input
                            className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 py-2 pl-3 pr-10 text-sm leading-5 text-zinc-900 dark:text-white focus:ring-1 focus:ring-emerald-500"
                            onChange={(event) => setSupplierQuery(event.target.value)}
                            displayValue={(s: SupplierOption) => s?.name}
                            placeholder="Type to search suppliers..."
                            autoComplete="off"
                          />
                          <Combobox.Button className="absolute inset-y-0 right-0 flex items-center pr-2">
                            <ChevronUpDownIcon className="h-5 w-5 text-zinc-400" aria-hidden="true" />
                          </Combobox.Button>
                        </div>

                        {supplierOptions.length > 0 && (
                          <Combobox.Options className="absolute z-10 mt-1 max-h-60 w-full overflow-auto rounded-md bg-white dark:bg-zinc-800 py-1 text-base shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none sm:text-sm">
                            {supplierOptions.map((s) => (
                              <Combobox.Option
                                key={s.id}
                                value={s}
                                className={({ active }) =>
                                  `relative cursor-default select-none py-2 pl-10 pr-4 ${
                                    active ? 'bg-emerald-600 text-white' : 'text-zinc-900 dark:text-white'
                                  }`
                                }
                              >
                                {({ selected, active }) => (
                                  <>
                                    <span className={`block truncate ${selected ? 'font-medium' : 'font-normal'}`}>{s.name}</span>
                                    {selected ? (
                                      <span
                                        className={`absolute inset-y-0 left-0 flex items-center pl-3 ${
                                          active ? 'text-white' : 'text-emerald-600'
                                        }`}
                                      >
                                        <CheckIcon className="h-5 w-5" aria-hidden="true" />
                                      </span>
                                    ) : null}
                                  </>
                                )}
                              </Combobox.Option>
                            ))}
                          </Combobox.Options>
                        )}
                      </Combobox>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        Batch Reference (Optional)
                      </label>
                      <input
                        type="text"
                        value={batchReference}
                        onChange={(e) => setBatchReference(e.target.value)}
                        className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 py-2 px-3 text-sm text-zinc-900 dark:text-white focus:ring-1 focus:ring-emerald-500"
                        placeholder="e.g. INV-000123"
                      />
                    </div>

                    <div className="pt-4 flex items-center justify-between">
                      {error && <span className="text-sm text-red-500">{error}</span>}
                      <div className="flex-1" />
                      <div className="flex items-center space-x-3">
                        <button
                          type="button"
                          onClick={() => {
                            resetForm()
                            onClose()
                          }}
                          className="px-4 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-700"
                          disabled={submitting}
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50"
                          disabled={submitting}
                        >
                          {submitting ? 'Receiving...' : 'Receive Stock'}
                        </button>
                      </div>
                    </div>
                  </form>
                )}
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  )
}
