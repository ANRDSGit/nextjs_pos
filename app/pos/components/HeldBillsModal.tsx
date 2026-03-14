'use client'

import { Fragment, useEffect, useMemo, useState } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import {
  ArrowPathIcon,
  DocumentDuplicateIcon,
  TrashIcon,
  XMarkIcon,
  DocumentTextIcon,
  ArrowsRightLeftIcon,
  ShoppingCartIcon,
  UserIcon,
  ChevronRightIcon,
  ClipboardDocumentListIcon,
  CurrencyDollarIcon,
  HashtagIcon,
  ScissorsIcon,
  TagIcon,
  InboxIcon,
} from '@heroicons/react/24/outline'
import { ShoppingCartIcon as ShoppingCartSolidIcon } from '@heroicons/react/24/solid'
import {
  deleteHeldBill,
  getHeldBillById,
  listHeldBills,
  splitHeldBillCreate,
  splitHeldBillMoveItem,
  type HeldBillHeader,
  type HeldBillItemRow,
  type HeldBillListRow,
} from '@/app/actions/pos'

type CartStateShape = {
  items: any[]
  customer: any | null
  paymentMethods: Record<string, number>
  discount: number
  taxRate: number
}

function safeParseJsonArray(value: string | null): number[] {
  if (!value) return []
  try {
    const parsed = JSON.parse(value)
    if (!Array.isArray(parsed)) return []
    return parsed.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0)
  } catch {
    return []
  }
}

function formatMoney(amount: number): string {
  const n = Number(amount)
  return (Number.isFinite(n) ? n : 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function cartId(): string {
  return Math.random().toString(36).slice(2, 11)
}

export default function HeldBillsModal(props: {
  isOpen: boolean
  onClose: () => void
  userId?: number | string | null
  onLoadCart: (cart: CartStateShape) => void
  onToast?: (message: string, type: 'success' | 'error') => void
}) {
  const { isOpen, onClose, userId, onLoadCart, onToast } = props

  const [isLoadingList, setIsLoadingList] = useState(false)
  const [bills, setBills] = useState<HeldBillListRow[]>([])

  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [isLoadingBill, setIsLoadingBill] = useState(false)
  const [header, setHeader] = useState<HeldBillHeader | null>(null)
  const [items, setItems] = useState<HeldBillItemRow[]>([])

  const [isDeleting, setIsDeleting] = useState(false)

  const [splitMode, setSplitMode] = useState(false)
  const [splitLabel, setSplitLabel] = useState('')
  const [moveQty, setMoveQty] = useState<Record<number, number>>({})
  const [isSplitting, setIsSplitting] = useState(false)

  const selectedBillSummary = useMemo(() => bills.find((b) => b.id === selectedId) ?? null, [bills, selectedId])

  const billTotal = useMemo(() => {
    if (!items.length) return 0
    return items.reduce((sum, it) => {
      const unitPrice = Number(it.price || 0)
      const qty = Math.max(1, Math.floor(Number(it.quantity || 1)))
      return sum + unitPrice * qty
    }, 0)
  }, [items])

  const billItemCount = useMemo(() => {
    return items.reduce((sum, it) => sum + Math.max(1, Math.floor(Number(it.quantity || 1))), 0)
  }, [items])

  const refreshList = async () => {
    setIsLoadingList(true)
    try {
      const res = await listHeldBills(50, 0)
      if (!res.success) throw new Error(res.error || 'Failed to load held bills')
      setBills(res.bills || [])
      // Auto-select the newest bill when opening
      if (!selectedId && Array.isArray(res.bills) && res.bills.length > 0) {
        setSelectedId(Number(res.bills[0].id))
      }
    } catch (e: any) {
      console.error(e)
      onToast?.(e?.message || 'Failed to load held bills', 'error')
    } finally {
      setIsLoadingList(false)
    }
  }

  const refreshBill = async (id: number) => {
    setIsLoadingBill(true)
    try {
      const res = await getHeldBillById(id)
      if (!res.success) throw new Error(res.error || 'Failed to load held bill')
      setHeader(res.header)
      setItems(res.items || [])
      setMoveQty({})
    } catch (e: any) {
      console.error(e)
      setHeader(null)
      setItems([])
      onToast?.(e?.message || 'Failed to load held bill', 'error')
    } finally {
      setIsLoadingBill(false)
    }
  }

  useEffect(() => {
    if (!isOpen) return
    refreshList()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    if (!selectedId) return
    refreshBill(selectedId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, selectedId])

  useEffect(() => {
    if (!isOpen) {
      setSelectedId(null)
      setHeader(null)
      setItems([])
      setSplitMode(false)
      setSplitLabel('')
      setMoveQty({})
      setIsDeleting(false)
      setIsSplitting(false)
    }
  }, [isOpen])

  const handleLoadToCart = () => {
    if (!header) return

    const customer = header.customer_id
      ? {
          id: header.customer_id,
          name: header.customer_name,
          phone: header.customer_phone,
        }
      : null

    const cartItems = items.map((it) => {
      const discountType = it.discount_type === 'percentage' ? 'percentage' : 'fixed'
      const discountValue = Number(it.discount_value)
      const unitPrice = Number(it.price)
      const unitDiscount =
        discountType === 'percentage'
          ? Math.min(unitPrice, (unitPrice * (Number.isFinite(discountValue) ? discountValue : 0)) / 100)
          : Math.min(unitPrice, Number.isFinite(discountValue) ? discountValue : 0)

      const qty = Math.max(1, Math.floor(Number(it.quantity || 1)))
      const warrantyIds = safeParseJsonArray(it.warranty_ids)

      return {
        id: cartId(),
        product_id: Number(it.product_id),
        variation_id: it.variation_id != null ? Number(it.variation_id) : null,
        variation_sku: it.variation_sku,
        variation_label: it.variation_label,
        name: it.name,
        barcode: it.barcode || it.variation_sku,
        price: Number(it.price),
        original_price: Number(it.original_price),
        cost: Number(it.cost),
        quantity: qty,
        subtotal: (unitPrice - unitDiscount) * qty,
        discount: unitDiscount,
        discountType,
        discountValue,
        warranty_ids: warrantyIds,
        warranties_auto: false,
      }
    })

    onLoadCart({
      items: cartItems,
      customer,
      paymentMethods: {},
      discount: 0,
      taxRate: 0,
    })

    // Remove the held bill now that it has been loaded into the cart
    if (selectedId) {
      deleteHeldBill(selectedId).catch((e) => console.error('Failed to delete held bill after loading:', e))
    }

    onToast?.(`Loaded ${header.bill_number} into POS`, 'success')
    onClose()
  }

  const handleDelete = async () => {
    if (!selectedId) return
    setIsDeleting(true)
    try {
      const res = await deleteHeldBill(selectedId)
      if (!res.success) throw new Error(res.error || 'Failed to delete held bill')

      onToast?.('Held bill deleted', 'success')
      setSelectedId(null)
      setHeader(null)
      setItems([])
      await refreshList()
    } catch (e: any) {
      console.error(e)
      onToast?.(e?.message || 'Failed to delete held bill', 'error')
    } finally {
      setIsDeleting(false)
    }
  }

  const totalMoveLines = Object.values(moveQty).reduce((sum, n) => sum + (Number(n) > 0 ? 1 : 0), 0)

  const handleSplit = async () => {
    if (!selectedId) return
    if (totalMoveLines === 0) {
      onToast?.('Select at least one item qty to move', 'error')
      return
    }

    setIsSplitting(true)
    try {
      const create = await splitHeldBillCreate({
        sourceHeldBillId: selectedId,
        label: splitLabel || `Split of ${header?.bill_number ?? ''}`.trim(),
        userId,
      })
      if (!create.success) throw new Error(create.error || 'Failed to create split bill')

      const newId = Number(create.heldBillId)

      for (const [itemIdRaw, qtyRaw] of Object.entries(moveQty)) {
        const itemId = Number(itemIdRaw)
        const qty = Math.max(0, Math.floor(Number(qtyRaw)))
        if (!Number.isFinite(itemId) || itemId < 1) continue
        if (qty < 1) continue

        const res = await splitHeldBillMoveItem({
          sourceHeldBillId: selectedId,
          newHeldBillId: newId,
          sourceItemId: itemId,
          moveQty: qty,
        })
        if (!res.success) throw new Error(res.error || 'Failed to move item')
      }

      onToast?.(`Split created: ${create.billNumber ?? 'new bill'}`, 'success')
      setSplitMode(false)
      setSplitLabel('')
      setMoveQty({})
      await refreshList()
      await refreshBill(selectedId)
    } catch (e: any) {
      console.error(e)
      onToast?.(e?.message || 'Failed to split bill', 'error')
    } finally {
      setIsSplitting(false)
    }
  }

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-[200]" onClose={onClose}>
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
              enterFrom="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
              enterTo="opacity-100 translate-y-0 sm:scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 translate-y-0 sm:scale-100"
              leaveTo="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
            >
              <Dialog.Panel className="w-full max-w-5xl transform overflow-hidden rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-700/50 text-left align-middle shadow-2xl shadow-black/20 transition-all">
                {/* ─── Header ─── */}
                <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-zinc-200 dark:border-zinc-700/80 bg-white dark:bg-zinc-900">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-blue-600 dark:bg-blue-500 shadow-lg shadow-blue-600/30 dark:shadow-blue-500/20">
                      <ClipboardDocumentListIcon className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <Dialog.Title className="text-lg font-bold text-zinc-900 dark:text-white tracking-tight">
                        Held Bills
                      </Dialog.Title>
                      <p className="text-[11px] text-zinc-400 dark:text-zinc-500 mt-0.5">
                        {bills.length > 0 ? `${bills.length} bill${bills.length !== 1 ? 's' : ''} on hold` : 'No bills on hold'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={refreshList}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 px-3 py-2 text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-600 transition-all duration-200 active:scale-95"
                      disabled={isLoadingList}
                    >
                      <ArrowPathIcon className={`w-4 h-4 transition-transform duration-700 ${isLoadingList ? 'animate-spin' : 'group-hover:rotate-180'}`} />
                      Refresh
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      className="inline-flex items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-700 p-2 text-zinc-400 dark:text-zinc-500 hover:text-zinc-600 dark:hover:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-600 transition-all duration-200 active:scale-95"
                    >
                      <XMarkIcon className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-0">
                  {/* ─── Bill List (left sidebar) ─── */}
                  <div className="md:col-span-1 border-r border-zinc-200 dark:border-zinc-700/80 flex flex-col bg-zinc-50 dark:bg-zinc-950">
                    <div className="px-4 py-2.5 border-b border-zinc-200 dark:border-zinc-700/80 bg-zinc-100/80 dark:bg-zinc-900/80">
                      <div className="flex items-center gap-2">
                        <DocumentDuplicateIcon className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
                        <span className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">All Bills</span>
                      </div>
                    </div>
                    <div className="max-h-[62vh] overflow-auto scrollbar-thin">
                      {isLoadingList ? (
                        <div className="p-3 space-y-2">
                          {[1,2,3].map(i => (
                            <div key={i} className="animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800/50 h-16" />
                          ))}
                        </div>
                      ) : bills.length === 0 ? (
                        <div className="p-10 text-center">
                          <div className="inline-flex p-4 rounded-2xl bg-zinc-100 dark:bg-zinc-800/50 mb-4">
                            <InboxIcon className="w-8 h-8 text-zinc-300 dark:text-zinc-600" />
                          </div>
                          <div className="text-sm font-medium text-zinc-500 dark:text-zinc-400">No bills on hold</div>
                          <div className="text-[11px] text-zinc-400 dark:text-zinc-600 mt-1">Bills you put on hold will appear here</div>
                        </div>
                      ) : (
                        <div className="p-2 space-y-0.5">
                          {bills.map((b) => {
                            const active = selectedId === Number(b.id)
                            return (
                              <button
                                key={b.id}
                                type="button"
                                onClick={() => setSelectedId(Number(b.id))}
                                className={`w-full text-left px-3 py-2.5 rounded-lg transition-all duration-150 ease-out group relative ${
                                  active
                                    ? 'bg-blue-600 dark:bg-blue-600 shadow-md shadow-blue-600/30'
                                    : 'hover:bg-zinc-200/60 dark:hover:bg-zinc-800'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex-1 min-w-0">
                                    <div className={`font-semibold text-[13px] truncate ${
                                      active ? 'text-white' : 'text-zinc-900 dark:text-zinc-100'
                                    }`}>
                                      {b.bill_number}
                                    </div>
                                    <div className={`flex items-center gap-1.5 mt-0.5 text-[11px] ${
                                      active ? 'text-blue-100' : 'text-zinc-500 dark:text-zinc-400'
                                    }`}>
                                      <span className="truncate max-w-[140px]">{b.label || b.customer_name || 'Walk-in'}</span>
                                      <span className={active ? 'text-blue-200' : 'text-zinc-300 dark:text-zinc-600'}>·</span>
                                      <span>{Number(b.total_qty || 0)} items</span>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span className={`text-[13px] font-mono font-semibold tabular-nums ${
                                      active ? 'text-white' : 'text-zinc-800 dark:text-zinc-200'
                                    }`}>
                                      {formatMoney(Number(b.total_amount || 0))}
                                    </span>
                                    <ChevronRightIcon className={`w-3.5 h-3.5 transition-all duration-150 ${
                                      active
                                        ? 'text-blue-200 translate-x-0'
                                        : 'text-zinc-300 dark:text-zinc-600 -translate-x-1 opacity-0 group-hover:translate-x-0 group-hover:opacity-100'
                                    }`} />
                                  </div>
                                </div>
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* ─── Details Panel (right) ─── */}
                  <div className="md:col-span-2 flex flex-col bg-white dark:bg-zinc-900">
                    <div className="px-5 py-3 border-b border-zinc-200 dark:border-zinc-700/80 flex items-center justify-between gap-3 bg-zinc-50/80 dark:bg-zinc-900">
                      <div className="min-w-0 flex-shrink">
                        {header ? (
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-sm font-bold text-zinc-900 dark:text-white whitespace-nowrap">
                              {header.bill_number}
                            </span>
                            {header.label && (
                              <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md bg-zinc-200 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300 whitespace-nowrap">
                                <TagIcon className="w-3 h-3" />
                                {header.label}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-sm text-zinc-400 dark:text-zinc-500">
                            {selectedBillSummary ? selectedBillSummary.bill_number : 'Select a bill'}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => setSplitMode((v) => !v)}
                          disabled={!header || isLoadingBill || items.length === 0}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all duration-200 active:scale-95 disabled:opacity-40 disabled:pointer-events-none ${
                            splitMode
                              ? 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 shadow-sm shadow-amber-500/10'
                              : 'border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-600'
                          }`}
                        >
                          <ScissorsIcon className="w-3.5 h-3.5" />
                          Split
                        </button>
                        <button
                          type="button"
                          onClick={handleDelete}
                          disabled={!header || isDeleting}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 hover:border-red-200 dark:hover:border-red-500/30 disabled:opacity-40 disabled:pointer-events-none transition-all duration-200 active:scale-95"
                        >
                          <TrashIcon className="w-3.5 h-3.5" />
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={handleLoadToCart}
                          disabled={!header || items.length === 0}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 dark:bg-blue-500 px-4 py-2 text-xs font-bold text-white shadow-md shadow-blue-600/25 hover:bg-blue-500 dark:hover:bg-blue-400 disabled:opacity-40 disabled:pointer-events-none disabled:shadow-none transition-all duration-200 active:scale-95"
                        >
                          <ShoppingCartSolidIcon className="w-3.5 h-3.5" />
                          Load to POS
                        </button>
                      </div>
                    </div>

                    <div className="p-5 flex-1 flex flex-col min-h-0">
                      {isLoadingBill ? (
                        <div className="space-y-3 animate-pulse flex-1">
                          <div className="h-8 bg-zinc-100 dark:bg-zinc-800/50 rounded-lg w-36" />
                          <div className="rounded-xl border border-zinc-100 dark:border-zinc-800 overflow-hidden">
                            <div className="h-9 bg-zinc-50 dark:bg-zinc-800/30" />
                            {[1,2,3].map(i => (
                              <div key={i} className="flex items-center gap-4 px-4 py-3 border-t border-zinc-100 dark:border-zinc-800">
                                <div className="flex-1 space-y-1.5">
                                  <div className="h-4 bg-zinc-100 dark:bg-zinc-800/50 rounded w-2/3" />
                                  <div className="h-3 bg-zinc-100 dark:bg-zinc-800/30 rounded w-1/3" />
                                </div>
                                <div className="h-4 bg-zinc-100 dark:bg-zinc-800/50 rounded w-8" />
                                <div className="h-4 bg-zinc-100 dark:bg-zinc-800/50 rounded w-16" />
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : !header ? (
                        <div className="flex-1 flex flex-col items-center justify-center py-16">
                          <div className="inline-flex p-5 rounded-2xl bg-zinc-100 dark:bg-zinc-800 mb-5">
                            <ClipboardDocumentListIcon className="w-10 h-10 text-zinc-400 dark:text-zinc-500" />
                          </div>
                          <div className="text-sm font-medium text-zinc-600 dark:text-zinc-300">No bill selected</div>
                          <div className="text-xs text-zinc-400 dark:text-zinc-500 mt-1.5 max-w-[220px] text-center leading-relaxed">Click on a held bill from the list to view its details</div>
                        </div>
                      ) : (
                        <div className="flex-1 flex flex-col min-h-0">
                          {/* Customer badge */}
                          <div className="mb-4 inline-flex items-center gap-2 self-start px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700">
                            <UserIcon className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500" />
                            <span className="text-xs text-zinc-500 dark:text-zinc-400">Customer:</span>
                            <span className="text-xs font-bold text-zinc-900 dark:text-white">{header.customer_name || 'Walk-in'}</span>
                          </div>

                          <Transition
                            show={splitMode}
                            enter="transition-all duration-300 ease-out"
                            enterFrom="opacity-0 -translate-y-3"
                            enterTo="opacity-100 translate-y-0"
                            leave="transition-all duration-200 ease-in"
                            leaveFrom="opacity-100 translate-y-0"
                            leaveTo="opacity-0 -translate-y-3"
                          >
                            <div className="mb-4 p-4 rounded-xl border border-amber-200/60 dark:border-amber-500/20 bg-gradient-to-r from-amber-50/80 to-orange-50/50 dark:from-amber-500/5 dark:to-orange-500/5">
                              <div className="flex items-center justify-between gap-3 mb-3">
                                <div>
                                  <div className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                                    <div className="p-1 rounded-lg bg-amber-100 dark:bg-amber-500/20">
                                      <ScissorsIcon className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                                    </div>
                                    Split Bill
                                  </div>
                                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 ml-8">Set quantities to move into a new bill.</div>
                                </div>
                                <button
                                  type="button"
                                  onClick={handleSplit}
                                  disabled={isSplitting || totalMoveLines === 0}
                                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-emerald-500/20 hover:shadow-lg hover:shadow-emerald-500/30 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-40 disabled:shadow-none transition-all duration-200 active:scale-95"
                                >
                                  {isSplitting ? (
                                    <>
                                      <ArrowPathIcon className="w-3.5 h-3.5 animate-spin" />
                                      Splitting…
                                    </>
                                  ) : (
                                    <>
                                      <ArrowsRightLeftIcon className="w-3.5 h-3.5" />
                                      Create Split{totalMoveLines > 0 && ` (${totalMoveLines})`}
                                    </>
                                  )}
                                </button>
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1.5 ml-0.5">Label (optional)</label>
                                <input
                                  value={splitLabel}
                                  onChange={(e) => setSplitLabel(e.target.value)}
                                  placeholder={`Split of ${header.bill_number}`}
                                  className="w-full rounded-xl border border-amber-200/50 dark:border-amber-500/20 bg-white dark:bg-zinc-900/80 px-3 py-2 text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-600 outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-400 dark:focus:border-amber-500/40 transition-all duration-200"
                                />
                              </div>
                            </div>
                          </Transition>

                          <div className="border border-zinc-200 dark:border-zinc-700 rounded-xl overflow-hidden flex flex-col flex-1">
                            <div className="flex-1 overflow-auto max-h-[40vh]">
                              <table className="w-full text-sm">
                                <thead className="sticky top-0 z-10">
                                  <tr className="bg-zinc-100 dark:bg-zinc-800 border-b border-zinc-200 dark:border-zinc-700">
                                    <th className="px-4 py-2.5 text-left text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Item</th>
                                    <th className="px-4 py-2.5 w-20 text-right text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Qty</th>
                                    <th className="px-4 py-2.5 w-32 text-right text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Price</th>
                                    {splitMode && <th className="px-4 py-2.5 w-24 text-right text-[11px] font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wider">Move</th>}
                                  </tr>
                                </thead>
                                <tbody>
                                  {items.map((it, idx) => {
                                    const maxQty = Math.max(1, Number(it.quantity || 1))
                                    const val = moveQty[it.id] ?? 0
                                    const lineTotal = Number(it.price || 0) * maxQty
                                    return (
                                      <tr
                                        key={it.id}
                                        className={`group transition-colors duration-150 border-b border-zinc-100 dark:border-zinc-800 last:border-0 ${
                                          val > 0 ? 'bg-amber-50 dark:bg-amber-900/20' : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
                                        }`}
                                      >
                                        <td className="px-4 py-3">
                                          <div className="font-semibold text-[13px] text-zinc-900 dark:text-white">{it.name}</div>
                                          {(it.variation_label || it.variation_sku) && (
                                            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 font-mono">{it.variation_label || it.variation_sku}</div>
                                          )}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                          <span className="inline-flex items-center justify-center min-w-[28px] px-1.5 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 font-mono text-[13px] font-medium text-zinc-800 dark:text-zinc-200 tabular-nums">
                                            {maxQty}
                                          </span>
                                        </td>
                                        <td className="px-4 py-3 text-right font-mono text-[13px] font-medium text-zinc-800 dark:text-zinc-200 tabular-nums">{formatMoney(lineTotal)}</td>
                                        {splitMode && (
                                          <td className="px-4 py-3">
                                            <div className="flex justify-end">
                                              <input
                                                type="number"
                                                min={0}
                                                max={maxQty}
                                                value={val}
                                                onChange={(e) => {
                                                  const next = Math.max(0, Math.min(maxQty, Math.floor(Number(e.target.value) || 0)))
                                                  setMoveQty((prev) => ({ ...prev, [it.id]: next }))
                                                }}
                                                className={`w-14 text-center rounded-lg border font-mono text-sm py-1 outline-none transition-all duration-200 focus:ring-2 ${
                                                  val > 0
                                                    ? 'border-amber-400 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 focus:ring-amber-500/20'
                                                    : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 focus:ring-zinc-500/20'
                                                }`}
                                              />
                                            </div>
                                          </td>
                                        )}
                                      </tr>
                                    )
                                  })}
                                </tbody>
                              </table>
                            </div>

                            {/* ─── Total Footer ─── */}
                            <div className="border-t border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 px-4 py-3">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                  <span className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">Total</span>
                                  <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400 dark:text-zinc-500">
                                    <HashtagIcon className="w-3 h-3" />
                                    {billItemCount} items
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <CurrencyDollarIcon className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
                                  <span className="text-base font-bold font-mono tabular-nums text-zinc-900 dark:text-white">
                                    {formatMoney(billTotal)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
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
