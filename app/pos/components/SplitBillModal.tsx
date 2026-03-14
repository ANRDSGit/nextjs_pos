'use client'

import { Fragment, useEffect, useState } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { ScissorsIcon, XMarkIcon, ArrowPathIcon } from '@heroicons/react/24/outline'
import { holdBillFromCart } from '@/app/actions/pos'

export interface CartItemShape {
  id: string
  product_id: number
  variation_id?: number | null
  variation_sku?: string | null
  variation_label?: string | null
  name: string
  price: number
  original_price: number
  cost: number
  quantity: number
  subtotal: number
  discount: number
  barcode?: string
  discountType: 'fixed' | 'percentage'
  discountValue: number
  warranty_ids?: number[]
}

interface SplitBillModalProps {
  isOpen: boolean
  onClose: () => void
  cartItems: CartItemShape[]
  customerId?: number | null
  userId?: number | string | null
  /** Called after successful split – parent should reduce/remove items from cart */
  onSplit: (moved: Array<{ id: string; moveQty: number }>) => void
  onToast?: (message: string, type: 'success' | 'error') => void
}

function formatMoney(amount: number): string {
  const n = Number(amount)
  return (Number.isFinite(n) ? n : 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export default function SplitBillModal({
  isOpen,
  onClose,
  cartItems,
  customerId,
  userId,
  onSplit,
  onToast,
}: SplitBillModalProps) {
  const [splitLabel, setSplitLabel] = useState('')
  const [moveQty, setMoveQty] = useState<Record<string, number>>({})
  const [isSplitting, setIsSplitting] = useState(false)

  // Reset state when modal closes
  useEffect(() => {
    if (!isOpen) {
      setSplitLabel('')
      setMoveQty({})
      setIsSplitting(false)
    }
  }, [isOpen])

  const totalMoveQty = Object.values(moveQty).reduce((sum, n) => sum + Math.max(0, Number(n) || 0), 0)
  const totalMoveValue = cartItems.reduce((sum, item) => {
    const qty = Math.max(0, Math.floor(Number(moveQty[item.id]) || 0))
    if (qty === 0) return sum
    const unitDiscount =
      item.discountType === 'percentage'
        ? (item.price * item.discountValue) / 100
        : item.discountValue
    return sum + (item.price - Math.min(item.price, unitDiscount)) * qty
  }, 0)

  const handleClose = () => {
    onClose()
  }

  const handleFillAll = () => {
    const filled: Record<string, number> = {}
    cartItems.forEach((item) => {
      filled[item.id] = item.quantity
    })
    setMoveQty(filled)
  }

  const handleClearAll = () => {
    setMoveQty({})
  }

  const handleSplit = async () => {
    if (totalMoveQty === 0) {
      onToast?.('Enter at least one item quantity to move', 'error')
      return
    }

    // Build items list for the new held bill
    const itemsToHold = cartItems
      .map((item) => {
        const qty = Math.max(0, Math.floor(Number(moveQty[item.id]) || 0))
        return { item, qty }
      })
      .filter(({ qty }) => qty > 0)

    if (itemsToHold.length === 0) {
      onToast?.('No items selected to split', 'error')
      return
    }

    // Validate: can't move more than available
    for (const { item, qty } of itemsToHold) {
      if (qty > item.quantity) {
        onToast?.(`Cannot move more than ${item.quantity} of "${item.name}"`, 'error')
        return
      }
    }

    setIsSplitting(true)
    try {
      const res = await holdBillFromCart({
        label: splitLabel.trim() || 'Split Bill',
        customerId: customerId ?? null,
        userId: userId ?? null,
        items: itemsToHold.map(({ item, qty }) => ({
          product_id: Number(item.product_id),
          variation_id: item.variation_id != null ? Number(item.variation_id) : null,
          name: String(item.name ?? ''),
          barcode: item.barcode ?? null,
          variation_sku: item.variation_sku ?? null,
          variation_label: item.variation_label ?? null,
          price: Number(item.price ?? 0),
          original_price: Number(item.original_price ?? item.price ?? 0),
          cost: Number(item.cost ?? 0),
          quantity: qty,
          discountType: item.discountType,
          discountValue: Number(item.discountValue ?? 0),
          warranty_ids: Array.isArray(item.warranty_ids)
            ? item.warranty_ids.slice(0, qty)
            : [],
        })),
      })

      if (!res.success) throw new Error(res.error || 'Failed to create split bill')

      // Tell parent which cart items were moved and by how much
      const moved = itemsToHold.map(({ item, qty }) => ({ id: item.id, moveQty: qty }))
      onSplit(moved)

      onToast?.(`Split bill created: ${res.billNumber ?? ''}`.trim(), 'success')
      handleClose()
    } catch (e: any) {
      console.error('SplitBillModal error:', e)
      onToast?.(e?.message || 'Failed to create split bill', 'error')
    } finally {
      setIsSplitting(false)
    }
  }

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-[200]" onClose={handleClose}>
        {/* Backdrop */}
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 translate-y-4 sm:scale-95"
              enterTo="opacity-100 translate-y-0 sm:scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 translate-y-0 sm:scale-100"
              leaveTo="opacity-0 translate-y-4 sm:scale-95"
            >
              <Dialog.Panel className="w-full max-w-lg transform overflow-hidden rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-left align-middle shadow-2xl shadow-black/20 transition-all">
                {/* Header */}
                <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-zinc-200 dark:border-zinc-700">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-violet-600 dark:bg-violet-500 shadow-lg shadow-violet-600/30 dark:shadow-violet-500/20">
                      <ScissorsIcon className="w-4.5 h-4.5 text-white" />
                    </div>
                    <div>
                      <Dialog.Title className="text-lg font-bold text-zinc-900 dark:text-white tracking-tight">
                        Split Bill
                      </Dialog.Title>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        Move items into a separate held bill
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="inline-flex items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-700 p-2 text-zinc-400 dark:text-zinc-500 hover:text-zinc-600 dark:hover:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-all duration-200 active:scale-95"
                  >
                    <XMarkIcon className="w-5 h-5" />
                  </button>
                </div>

                {/* Label Input */}
                <div className="px-5 pt-5 pb-4">
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    New bill label <span className="font-normal text-zinc-400 dark:text-zinc-500">(optional)</span>
                  </label>
                  <input
                    value={splitLabel}
                    onChange={(e) => setSplitLabel(e.target.value)}
                    placeholder="Split Bill"
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 px-3 py-2.5 text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 transition-all duration-200"
                  />
                </div>

                {/* Items Table */}
                <div className="mx-5 border border-zinc-200 dark:border-zinc-700 rounded-xl overflow-hidden mb-5">
                  <div className="flex items-center justify-between px-4 py-2.5 bg-zinc-100 dark:bg-zinc-800 border-b border-zinc-200 dark:border-zinc-700">
                    <div className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                      Items — select quantities to move
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleFillAll}
                        className="text-[11px] text-violet-600 dark:text-violet-400 hover:text-violet-700 dark:hover:text-violet-300 font-bold transition-colors"
                      >
                        All
                      </button>
                      <span className="text-zinc-300 dark:text-zinc-600 text-[11px]">/</span>
                      <button
                        type="button"
                        onClick={handleClearAll}
                        className="text-[11px] text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 font-bold transition-colors"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                  <div className="max-h-[40vh] overflow-auto">
                    <table className="w-full text-sm">
                      <thead className="sticky top-0 z-10">
                        <tr className="bg-zinc-50 dark:bg-zinc-800/80 border-b border-zinc-200 dark:border-zinc-700">
                          <th className="px-4 py-2.5 text-left text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Item</th>
                          <th className="px-4 py-2.5 w-16 text-right text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Avail</th>
                          <th className="px-4 py-2.5 w-24 text-right text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Price</th>
                          <th className="px-4 py-2.5 w-24 text-right text-[11px] font-semibold text-violet-600 dark:text-violet-400 uppercase tracking-wider">Move Qty</th>
                        </tr>
                      </thead>
                      <tbody>
                        {cartItems.map((item) => {
                          const maxQty = item.quantity
                          const val = moveQty[item.id] ?? 0
                          const isMoving = Number(val) > 0
                          return (
                            <tr
                              key={item.id}
                              className={`border-b border-zinc-100 dark:border-zinc-800 last:border-0 transition-colors duration-150 ${
                                isMoving ? 'bg-violet-50 dark:bg-violet-900/20' : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
                              }`}
                            >
                              <td className="px-4 py-3">
                                <div className={`font-semibold text-[13px] leading-tight ${
                                  isMoving ? 'text-violet-800 dark:text-violet-200' : 'text-zinc-900 dark:text-white'
                                }`}>
                                  {item.name}
                                </div>
                                {(item.variation_label || item.variation_sku) && (
                                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 font-mono">
                                    {item.variation_label || item.variation_sku}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <span className="inline-flex items-center justify-center min-w-[24px] px-1.5 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 font-mono text-xs font-medium text-zinc-800 dark:text-zinc-200 tabular-nums">
                                  {maxQty}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right font-mono text-xs font-medium text-zinc-800 dark:text-zinc-200 tabular-nums">
                                {formatMoney(item.price)}
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex justify-end">
                                  <input
                                    type="number"
                                    min={0}
                                    max={maxQty}
                                    value={val === 0 ? '' : val}
                                    placeholder="0"
                                    onChange={(e) => {
                                      const next = Math.max(
                                        0,
                                        Math.min(maxQty, Math.floor(Number(e.target.value) || 0))
                                      )
                                      setMoveQty((prev) => ({ ...prev, [item.id]: next }))
                                    }}
                                    className={`w-14 text-center rounded-lg border font-mono text-sm py-1.5 outline-none transition-all duration-200 focus:ring-2 ${
                                      isMoving
                                        ? 'border-violet-400 dark:border-violet-500/50 bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 focus:ring-violet-500/20'
                                        : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 placeholder:text-zinc-300 dark:placeholder:text-zinc-600 focus:ring-zinc-400/20'
                                    }`}
                                  />
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Summary Footer */}
                <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50">
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    {totalMoveQty > 0 ? (
                      <span>
                        Moving <span className="font-bold text-violet-600 dark:text-violet-400">{totalMoveQty}</span> item{totalMoveQty !== 1 ? 's' : ''} —{' '}
                        <span className="font-bold text-zinc-900 dark:text-white">{formatMoney(totalMoveValue)}</span>
                      </span>
                    ) : (
                      <span className="text-zinc-400 dark:text-zinc-500 italic">No items selected</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleClose}
                      className="rounded-xl border border-zinc-200 dark:border-zinc-700 px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-all duration-200 active:scale-95"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSplit}
                      disabled={isSplitting || totalMoveQty === 0}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 dark:bg-violet-500 hover:bg-violet-500 dark:hover:bg-violet-400 disabled:opacity-40 disabled:pointer-events-none px-4 py-2 text-xs font-bold text-white shadow-md shadow-violet-600/25 hover:shadow-lg hover:shadow-violet-500/30 disabled:shadow-none transition-all duration-200 active:scale-95"
                    >
                      {isSplitting ? (
                        <>
                          <ArrowPathIcon className="w-3.5 h-3.5 animate-spin" />
                          Splitting…
                        </>
                      ) : (
                        <>
                          <ScissorsIcon className="w-3.5 h-3.5" />
                          Create Split Bill
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  )
}
