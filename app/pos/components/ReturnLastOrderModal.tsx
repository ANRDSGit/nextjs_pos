'use client'

import { Fragment, useState, useEffect, useRef, useCallback } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { AnimatePresence, motion, useMotionValue, useTransform, animate } from 'motion/react'
import {
  RotateCcw,
  X,
  Loader2,
  PackageOpen,
  Hash,
  Calendar,
  User,
  Package,
  MessageSquareText,
  Ban,
  CheckCircle2,
  ArrowDownToLine,
} from 'lucide-react'
import { getLastOrder, processReturn, ReturnItem } from '@/app/actions/returns'
import { toast } from 'sonner'

/* ── Animated counter for the refund total ────────────────────────────── */
function AnimatedAmount({ value }: { value: number }) {
  const motionVal = useMotionValue(0)
  const displayed = useTransform(motionVal, (v) =>
    v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  )
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const controls = animate(motionVal, value, {
      duration: 0.6,
      ease: [0.22, 1, 0.36, 1],
    })
    return controls.stop
  }, [value, motionVal])

  useEffect(() => {
    const unsub = displayed.on('change', (v) => {
      if (ref.current) ref.current.textContent = v
    })
    return unsub
  }, [displayed])

  return <span ref={ref}>0.00</span>
}

interface ReturnLastOrderModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function ReturnLastOrderModal({ isOpen, onClose }: ReturnLastOrderModalProps) {
  const [order, setOrder] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [refundAmount, setRefundAmount] = useState(0)
  const [itemsToReturn, setItemsToReturn] = useState<any[]>([])
  const [reason, setReason] = useState('Return Last Order (Undo)')

  useEffect(() => {
    if (isOpen) {
      loadLastOrder()
    } else {
        setOrder(null)
        setItemsToReturn([])
        setRefundAmount(0)
        setReason('Return Last Order (Undo)')
    }
  }, [isOpen])

  const loadLastOrder = async () => {
    setIsLoading(true)
    try {
      const lastOrder = await getLastOrder()
      if (lastOrder) {
        setOrder(lastOrder)
        // Parse items
        let items: any[] = []
        try {
             items = JSON.parse(lastOrder.products_data)
        } catch (e) {
            console.error("Failed to parse products_data", e)
        }
        
        // We need to calculate how much can be returned.
        const prevReturns = lastOrder.returns || []
        
        const calculatedItems = items.map((item: any) => {
             let returnedQty = 0
             prevReturns.forEach((ret: any) => {
                 try {
                     const retItems = JSON.parse(ret.items_data)
                     const ri = retItems.find((r: any) => r.product_id === item.product_id)
                     if (ri) returnedQty += ri.quantity
                 } catch (e) {}
             })
             
             const available = item.quantity - returnedQty
             return {
                 ...item,
                 available,
                 returnQty: available // Default to returning everything remaining (Undo behavior)
             }
        }).filter((item: any) => item.available > 0)
        
        setItemsToReturn(calculatedItems)
        
        // Calculate initial refund amount
        const total = calculatedItems.reduce((acc: number, item: any) => {
             const unitPrice = item.discountPrice ?? (item.price - (item.discount ?? 0))
             return acc + (unitPrice * item.available)
        }, 0)
        setRefundAmount(total)

      } else {
          setOrder(null)
      }
    } catch (error) {
      console.error('Failed to load last order', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleConfirm = async () => {
    if (!order || itemsToReturn.length === 0) return
    
    if (!confirm('Are you sure you want to return this order? This will refund and restock items.')) return

    setIsProcessing(true)
    try {
        const payload: ReturnItem[] = itemsToReturn.map(item => ({
            product_id: item.product_id,
            quantity: item.returnQty
        }))

        const result = await processReturn(order.id, payload, reason)
        
        if (result.success) {
            toast.success('Return processed successfully!')
            onClose()
        } else {
            toast.error('Failed: ' + result.error)
        }
    } catch (error) {
        console.error(error)
        toast.error('An unexpected error occurred')
    } finally {
        setIsProcessing(false)
    }
  }

  const formatPrice = (amount: number) => {
    return amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }

  const formatDate = (dateString: string) => {
      return new Date(dateString).toLocaleString()
  }

  return (
    <Transition show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-[200]" onClose={onClose}>
        {/* ── Backdrop ────────────────────────────────────────────── */}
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

        <div className="fixed inset-0 z-[200] w-screen overflow-y-auto">
          <div className="flex min-h-full items-end justify-center p-4 text-center sm:items-center sm:p-0">
            {/* ── Panel ─────────────────────────────────────────── */}
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
              enterTo="opacity-100 translate-y-0 sm:scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 translate-y-0 sm:scale-100"
              leaveTo="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
            >
              <Dialog.Panel className="relative transform overflow-hidden rounded-2xl bg-gradient-to-b from-zinc-900 to-zinc-950 border border-zinc-800/60 text-left shadow-2xl shadow-black/40 sm:my-8 sm:w-full sm:max-w-lg">
                {/* ── Top accent gradient bar ─────────────────────── */}
                <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-red-500/0 via-red-500 to-red-500/0" />

                <div className="px-5 pb-5 pt-6 sm:p-6">
                  {/* ── Header ──────────────────────────────────────── */}
                  <div className="flex items-center justify-between mb-5">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/20">
                        <RotateCcw className="w-5 h-5 text-red-400" />
                      </div>
                      <Dialog.Title as="h3" className="text-lg font-semibold leading-6 text-white">
                        Return Last Order
                      </Dialog.Title>
                    </div>
                    <button
                      onClick={onClose}
                      className="group flex items-center justify-center w-8 h-8 rounded-lg text-zinc-500 hover:text-white hover:bg-zinc-800 transition-all duration-200"
                    >
                      <X className="w-5 h-5 group-hover:rotate-90 transition-transform duration-200" />
                    </button>
                  </div>

                  <AnimatePresence mode="wait">
                    {isLoading ? (
                      <motion.div
                        key="loading"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        className="flex flex-col items-center justify-center py-16 text-zinc-400"
                      >
                        <Loader2 className="w-8 h-8 animate-spin mb-3 text-red-400" />
                        <p className="text-sm">Fetching last order...</p>
                      </motion.div>
                    ) : !order ? (
                      <motion.div
                        key="empty"
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="flex flex-col items-center justify-center py-16 text-zinc-500"
                      >
                        <Ban className="w-10 h-10 mb-3 text-zinc-600" />
                        <p className="text-sm font-medium">No suitable order found to return.</p>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="content"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="space-y-4"
                      >
                        {/* ── Order Info ──────────────────────────────── */}
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.05 }}
                          className="bg-zinc-950/60 p-3.5 rounded-xl border border-zinc-800/60 text-sm space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="flex items-center gap-2 text-zinc-400">
                              <Hash className="w-3.5 h-3.5" />
                              Order
                            </span>
                            <span className="text-white font-mono text-xs bg-zinc-800/80 px-2 py-0.5 rounded-md">
                              {order.order_number}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="flex items-center gap-2 text-zinc-400">
                              <Calendar className="w-3.5 h-3.5" />
                              Date
                            </span>
                            <span className="text-zinc-200 text-xs">{formatDate(order.created_at)}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="flex items-center gap-2 text-zinc-400">
                              <User className="w-3.5 h-3.5" />
                              Customer
                            </span>
                            <span className="text-zinc-200 font-medium text-xs">
                              {order.customers ? order.customers.name : 'Walk-in Customer'}
                            </span>
                          </div>
                        </motion.div>

                        {/* ── Items List ──────────────────────────────── */}
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.1 }}
                        >
                          <h4 className="flex items-center gap-2 text-[11px] uppercase text-zinc-500 font-semibold tracking-wider mb-2">
                            <ArrowDownToLine className="w-3.5 h-3.5" />
                            Items to Restock
                          </h4>
                          <div className="bg-zinc-950/60 rounded-xl border border-zinc-800/60 max-h-52 overflow-y-auto scrollbar-thin scrollbar-thumb-zinc-700">
                            {itemsToReturn.length === 0 ? (
                              <div className="p-4 text-center text-zinc-500 text-sm">
                                <PackageOpen className="w-6 h-6 mx-auto mb-2 text-zinc-600" />
                                All items have already been returned.
                              </div>
                            ) : (
                              itemsToReturn.map((item, idx) => (
                                <motion.div
                                  key={idx}
                                  initial={{ opacity: 0, x: -12 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  transition={{ delay: 0.15 + idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
                                  className="group flex items-center justify-between p-3 border-b border-zinc-800/40 last:border-0 text-sm hover:bg-zinc-800/30 transition-colors duration-150"
                                >
                                  <div className="flex items-center gap-3 flex-1 min-w-0">
                                    <div className="flex items-center justify-center w-8 h-8 shrink-0 rounded-lg bg-zinc-800/60 border border-zinc-700/40 text-zinc-400 group-hover:text-white group-hover:border-zinc-600/60 transition-colors duration-150">
                                      <Package className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0">
                                      <div className="text-zinc-100 truncate text-[13px]">{item.name}</div>
                                      <div className="text-zinc-500 text-xs mt-0.5">
                                        {item.available} &times; {formatPrice(item.discountPrice ?? item.price)}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="text-white font-mono text-sm tabular-nums pl-4">
                                    {formatPrice((item.discountPrice ?? item.price) * item.available)}
                                  </div>
                                </motion.div>
                              ))
                            )}
                          </div>
                        </motion.div>

                        {/* ── Refund Total ────────────────────────────── */}
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.2 }}
                          className="flex items-center justify-between bg-gradient-to-r from-red-500/10 via-red-500/5 to-transparent p-4 rounded-xl border border-red-500/20"
                        >
                          <span className="flex items-center gap-2 text-white font-semibold">
                            <CheckCircle2 className="w-5 h-5 text-red-400" />
                            Refund Amount
                          </span>
                          <span className="text-2xl font-bold text-white tabular-nums tracking-tight">
                            <AnimatedAmount value={refundAmount} />
                          </span>
                        </motion.div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* ── Reason Input ──────────────────────────────────── */}
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.25 }}
                    className="mt-5 pt-4 border-t border-zinc-800/60"
                  >
                    <label className="flex items-center gap-2 text-sm font-medium text-zinc-400 mb-2">
                      <MessageSquareText className="w-4 h-4" />
                      Return Reason
                    </label>
                    <input
                      type="text"
                      className="w-full bg-zinc-950/60 border border-zinc-800 rounded-xl px-4 py-2.5 text-white placeholder-zinc-600 text-sm
                                 focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500/50
                                 transition-all duration-200"
                      placeholder="Reason for return"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </motion.div>

                  {/* ── Actions ───────────────────────────────────────── */}
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    className="mt-6 flex gap-3"
                  >
                    <button
                      type="button"
                      className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-zinc-800/80 px-3 py-2.5 text-sm font-semibold text-zinc-300 shadow-sm
                                 hover:bg-zinc-700 hover:text-white ring-1 ring-inset ring-zinc-700/60
                                 active:scale-[0.98] transition-all duration-150"
                      onClick={onClose}
                      disabled={isProcessing}
                    >
                      <X className="w-4 h-4" />
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-red-600 px-3 py-2.5 text-sm font-semibold text-white shadow-sm shadow-red-900/30
                                 hover:bg-red-500 active:scale-[0.98]
                                 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100
                                 transition-all duration-150"
                      onClick={handleConfirm}
                      disabled={isProcessing || !order || itemsToReturn.length === 0}
                    >
                      {isProcessing ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Processing...
                        </>
                      ) : (
                        <>
                          <RotateCcw className="w-4 h-4" />
                          Confirm Return
                        </>
                      )}
                    </button>
                  </motion.div>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  )
}
