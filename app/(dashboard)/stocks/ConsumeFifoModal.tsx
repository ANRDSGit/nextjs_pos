'use client'

import { Fragment, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Dialog, Transition } from '@headlessui/react'
import { XMarkIcon } from '@heroicons/react/24/outline'
import { consumeStockFifo } from '@/app/actions/stocks'

type ProductLite = {
  id: number
  name: string
  sku?: string | null
}

export default function ConsumeFifoModal({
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

  const [quantityOut, setQuantityOut] = useState('')
  const [movementType, setMovementType] = useState('manual_issue')

  const title = useMemo(() => {
    if (!product) return 'Consume Stock (FIFO)'
    return `Consume Stock (FIFO): ${product.name}`
  }, [product])

  const resetForm = () => {
    setQuantityOut('')
    setMovementType('manual_issue')
    setError('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!product) return

    setSubmitting(true)
    setError('')

    try {
      const res = await consumeStockFifo({
        productId: product.id,
        quantityOut: Number(quantityOut),
        movementType,
        referenceType: 'manual_issue',
        referenceId: null,
      })

      if (!res.success) {
        setError(res.error || 'Failed to consume stock')
        setSubmitting(false)
        return
      }

      setSubmitting(false)
      resetForm()
      onClose()
      router.refresh()
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to consume stock'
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
              <Dialog.Panel className="w-full max-w-xl transform overflow-hidden rounded-2xl bg-white dark:bg-zinc-900 p-6 text-left align-middle shadow-xl transition-all border border-zinc-200 dark:border-zinc-700">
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
                        <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">Quantity Out</label>
                        <input
                          type="number"
                          min={1}
                          value={quantityOut}
                          onChange={(e) => setQuantityOut(e.target.value)}
                          className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 py-2 px-3 text-sm text-zinc-900 dark:text-white focus:ring-1 focus:ring-emerald-500"
                          placeholder="0"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">Movement Type</label>
                        <select
                          value={movementType}
                          onChange={(e) => setMovementType(e.target.value)}
                          className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 py-2 px-3 text-sm text-zinc-900 dark:text-white focus:ring-1 focus:ring-emerald-500"
                        >
                          <option value="manual_issue">Manual Issue</option>
                          <option value="pos_sale">POS Sale</option>
                          <option value="damage">Damage</option>
                          <option value="transfer_out">Transfer Out</option>
                        </select>
                      </div>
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
                          className="px-4 py-2 text-sm font-medium text-white bg-rose-600 rounded-lg hover:bg-rose-700 disabled:opacity-50"
                          disabled={submitting}
                        >
                          {submitting ? 'Consuming...' : 'Consume Stock'}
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
