'use client'

import { Fragment, useState, useEffect, useRef } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { AnimatePresence, motion, useMotionValue, useTransform, animate } from 'motion/react'
import {
  X,
  Search,
  Loader2,
  Upload,
  RotateCcw,
  User,
  Calendar,
  CircleDot,
  DollarSign,
  Package,
  Minus,
  Plus,
  MessageSquareText,
  ArrowLeftRight,
  Ban,
  ShoppingBag,
} from 'lucide-react'
import { searchOrder, processReturn, ReturnItem } from '@/app/actions/returns'
import ImportReturnsModal from './ImportReturnsModal'
import { toast } from 'sonner'

/* ── Animated counter ──────────────────────────────────────────────── */
function AnimatedAmount({ value, className }: { value: number; className?: string }) {
  const motionVal = useMotionValue(0)
  const displayed = useTransform(motionVal, (v) =>
    v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  )
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const controls = animate(motionVal, value, {
      duration: 0.5,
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

  return <span ref={ref} className={className}>0.00</span>
}

/* ── Status badge component ────────────────────────────────────────── */
function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { bg: string; text: string; dot: string }> = {
    completed: { bg: 'bg-emerald-500/10', text: 'text-emerald-400', dot: 'bg-emerald-400' },
    refunded: { bg: 'bg-red-500/10', text: 'text-red-400', dot: 'bg-red-400' },
    default: { bg: 'bg-amber-500/10', text: 'text-amber-400', dot: 'bg-amber-400' },
  }
  const c = config[status] || config.default
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${c.bg} ${c.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${c.dot}`} />
      {status.replace('_', ' ')}
    </span>
  )
}

interface ReturnsManagerModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function ReturnsManagerModal({ isOpen, onClose }: ReturnsManagerModalProps) {
  const [query, setQuery] = useState('')
  const [order, setOrder] = useState<any>(null)
  const [items, setItems] = useState<any[]>([])
  const [returnItems, setReturnItems] = useState<{[key: number]: number}>({})
  const [isLoading, setIsLoading] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [refundAmount, setRefundAmount] = useState(0)
  const [reason, setReason] = useState('Return via POS')
  const [isImportModalOpen, setIsImportModalOpen] = useState(false)

  useEffect(() => {
    if (!isOpen) {
        setQuery('')
        setOrder(null)
        setItems([])
        setReturnItems({})
        setRefundAmount(0)
        setReason('Return via POS')
    }
  }, [isOpen])

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!query.trim()) return

    setIsLoading(true)
    try {
        const result = await searchOrder(query)
        if (result) {
            setOrder(result)
            parseItems(result)
        } else {
            setOrder(null)
            setItems([])
            toast.error('Order not found')
        }
    } catch (error) {
        console.error(error)
        toast.error('Error searching order')
    } finally {
        setIsLoading(false)
    }
  }

  const parseItems = (orderData: any) => {
    try {
        const products = JSON.parse(orderData.products_data)
        const prevReturns = orderData.returns || []
        
        const processedItems = products.map((item: any) => {
             let returnedQty = 0
             prevReturns.forEach((ret: any) => {
                 try {
                     const retItems = JSON.parse(ret.items_data)
                     const ri = retItems.find((r: any) => r.product_id === item.product_id)
                     if (ri) returnedQty += ri.quantity
                 } catch (e) {}
             })
             
             return {
                 ...item,
                 returned: returnedQty,
                 available: item.quantity - returnedQty
             }
        })
        
        setItems(processedItems)
        setReturnItems({})
        setRefundAmount(0)
    } catch (e) {
        console.error("Error parsing items", e)
    }
  }

  const handleQtyChange = (productId: number, qty: number, max: number, price: number) => {
      if (qty < 0) qty = 0
      if (qty > max) qty = max
      
      const newReturnItems = { ...returnItems, [productId]: qty }
      setReturnItems(newReturnItems)
      
      let total = 0
      items.forEach(item => {
          const q = newReturnItems[item.product_id] || 0
          const unitPrice = item.discountPrice ?? (item.price - (item.discount ?? 0))
          total += (q * unitPrice)
      })
      setRefundAmount(total)
  }

  const handleConfirm = async () => {
      const itemsToProcess: ReturnItem[] = []
      
      for (const [pid, qty] of Object.entries(returnItems)) {
          if (qty > 0) {
              itemsToProcess.push({
                  product_id: parseInt(pid),
                  quantity: qty
              })
          }
      }

      if (itemsToProcess.length === 0) {
          toast.warning('Please specify quantities to return.')
          return
      }

      if (!confirm('Confirm return and refund?')) return

      setIsProcessing(true)
      try {
          const result = await processReturn(order.id, itemsToProcess, reason)
          if (result.success) {
              toast.success('Return processed successfully')
              onClose()
          } else {
              toast.error('Error: ' + result.error)
          }
      } catch (error) {
          console.error(error)
          toast.error('Unexpected error')
      } finally {
          setIsProcessing(false)
      }
  }

  const formatPrice = (amount: number) => {
    return amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }

  return (
    <>
    <Transition show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-[200]" onClose={onClose}>
        {/* ── Backdrop ──────────────────────────────────────────── */}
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
            {/* ── Panel ───────────────────────────────────────────── */}
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
              enterTo="opacity-100 translate-y-0 sm:scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 translate-y-0 sm:scale-100"
              leaveTo="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
            >
              <Dialog.Panel className="relative transform overflow-hidden rounded-2xl bg-gradient-to-b from-zinc-900 to-zinc-950 border border-zinc-800/60 text-left shadow-2xl shadow-black/40 sm:my-8 sm:w-full sm:max-w-4xl">
                {/* ── Top accent bar ──────────────────────────────── */}
                <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-blue-500/0 via-blue-500 to-blue-500/0" />

                <div className="px-5 pb-5 pt-6 sm:p-6">
                  {/* ── Header ────────────────────────────────────── */}
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center justify-between mb-6 pb-4 border-b border-zinc-800/60"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20">
                        <ArrowLeftRight className="w-5 h-5 text-blue-400" />
                      </div>
                      <Dialog.Title as="h3" className="text-xl font-bold leading-6 text-white">
                        Advanced Returns Manager
                      </Dialog.Title>
                    </div>
                    <button
                      onClick={onClose}
                      className="group flex items-center justify-center w-8 h-8 rounded-lg text-zinc-500 hover:text-white hover:bg-zinc-800 transition-all duration-200"
                    >
                      <X className="w-5 h-5 group-hover:rotate-90 transition-transform duration-200" />
                    </button>
                  </motion.div>
                  
                  {/* ── Import Action ─────────────────────────────── */}
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.05 }}
                    className="flex justify-end mb-4"
                  >
                    <button
                      onClick={() => setIsImportModalOpen(true)}
                      className="group flex items-center gap-2 bg-zinc-800/60 hover:bg-zinc-700/80 text-zinc-300 hover:text-white
                                 border border-zinc-700/60 px-4 py-2 rounded-xl transition-all duration-200 text-sm font-medium
                                 active:scale-[0.98]"
                    >
                      <Upload className="w-4 h-4 group-hover:-translate-y-0.5 transition-transform duration-200" />
                      Import Returns
                    </button>
                  </motion.div>

                  {/* ── Search Section ─────────────────────────────── */}
                  <motion.form
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    onSubmit={handleSearch}
                    className="mb-6 flex gap-2"
                  >
                    <div className="relative flex-1">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                        <Search className="h-4 w-4 text-zinc-500" />
                      </div>
                      <input
                        type="text"
                        className="block w-full pl-10 pr-3 py-2.5 bg-zinc-950/60 border border-zinc-800 rounded-xl text-white text-sm
                                   placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500/50
                                   transition-all duration-200"
                        placeholder="Search by Order Receipt Number (e.g., ORD-20251208-0011)"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        autoFocus
                      />
                    </div>
                    <button
                      type="submit"
                      className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-medium text-sm
                                 shadow-sm shadow-blue-900/30 active:scale-[0.98] transition-all duration-150 disabled:opacity-60"
                      disabled={isLoading}
                    >
                      {isLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Search className="w-4 h-4" />
                      )}
                      {isLoading ? 'Searching...' : 'Search'}
                    </button>
                  </motion.form>

                  {/* ── Order Details & Items ─────────────────────── */}
                  <AnimatePresence mode="wait">
                    {order && (
                      <motion.div
                        key="order-content"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -12 }}
                        transition={{ duration: 0.3 }}
                        className="space-y-5"
                      >
                        {/* ── Order Info Cards ──────────────────────── */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          {[
                            {
                              icon: User,
                              label: 'Customer',
                              value: order.customers ? order.customers.name : 'Walk-in Customer',
                              delay: 0,
                            },
                            {
                              icon: Calendar,
                              label: 'Date',
                              value: new Date(order.created_at).toLocaleDateString(),
                              delay: 0.05,
                            },
                            {
                              icon: CircleDot,
                              label: 'Status',
                              value: order.status,
                              isStatus: true,
                              delay: 0.1,
                            },
                            {
                              icon: DollarSign,
                              label: 'Total',
                              value: formatPrice(order.total_amount),
                              isMoney: true,
                              delay: 0.15,
                            },
                          ].map((card) => (
                            <motion.div
                              key={card.label}
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: card.delay, ease: [0.22, 1, 0.36, 1] }}
                              className="bg-zinc-950/60 p-3.5 rounded-xl border border-zinc-800/60 text-sm"
                            >
                              <div className="flex items-center gap-1.5 text-zinc-500 text-xs mb-1.5">
                                <card.icon className="w-3.5 h-3.5" />
                                {card.label}
                              </div>
                              {card.isStatus ? (
                                <StatusBadge status={card.value as string} />
                              ) : (
                                <div className={`font-medium truncate ${card.isMoney ? 'text-white font-mono tabular-nums' : 'text-zinc-100'}`}>
                                  {card.value}
                                </div>
                              )}
                            </motion.div>
                          ))}
                        </div>

                        {/* ── Products Table ───────────────────────── */}
                        <motion.div
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.2 }}
                          className="border border-zinc-800/60 rounded-xl overflow-hidden"
                        >
                          <table className="w-full text-sm text-left">
                            <thead className="text-[11px] text-zinc-500 uppercase tracking-wider bg-zinc-950/60 border-b border-zinc-800/60">
                              <tr>
                                <th className="px-4 py-3 font-semibold">
                                  <span className="flex items-center gap-1.5">
                                    <ShoppingBag className="w-3.5 h-3.5" />
                                    Product
                                  </span>
                                </th>
                                <th className="px-4 py-3 text-right font-semibold">Price</th>
                                <th className="px-4 py-3 text-center font-semibold">Sold</th>
                                <th className="px-4 py-3 text-center font-semibold">
                                  <span className="text-red-400">Returned</span>
                                </th>
                                <th className="px-4 py-3 text-center font-semibold">Return Qty</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-800/40">
                              {items.map((item, idx) => {
                                const unitPrice = item.discountPrice ?? (item.price - (item.discount ?? 0))
                                const returnQty = returnItems[item.product_id] || 0
                                const isActive = returnQty > 0
                                return (
                                  <motion.tr
                                    key={item.product_id}
                                    initial={{ opacity: 0, x: -8 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: 0.25 + idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
                                    className={`transition-colors duration-200 ${
                                      isActive
                                        ? 'bg-red-500/5 hover:bg-red-500/10'
                                        : 'bg-zinc-900/40 hover:bg-zinc-800/40'
                                    }`}
                                  >
                                    <td className="px-4 py-3">
                                      <div className="flex items-center gap-2.5">
                                        <div className={`flex items-center justify-center w-7 h-7 rounded-lg shrink-0 transition-colors duration-200 ${
                                          isActive
                                            ? 'bg-red-500/15 border border-red-500/30 text-red-400'
                                            : 'bg-zinc-800/60 border border-zinc-700/40 text-zinc-500'
                                        }`}>
                                          <Package className="w-3.5 h-3.5" />
                                        </div>
                                        <span className="font-medium text-zinc-100">{item.name}</span>
                                      </div>
                                    </td>
                                    <td className="px-4 py-3 text-right text-zinc-400 font-mono tabular-nums text-xs">
                                      {formatPrice(unitPrice)}
                                    </td>
                                    <td className="px-4 py-3 text-center">
                                      <span className="inline-flex items-center justify-center min-w-[1.75rem] px-1.5 py-0.5 bg-zinc-800/60 rounded-md text-zinc-300 text-xs font-medium">
                                        {item.quantity}
                                      </span>
                                    </td>
                                    <td className="px-4 py-3 text-center">
                                      {item.returned > 0 ? (
                                        <span className="inline-flex items-center justify-center min-w-[1.75rem] px-1.5 py-0.5 bg-red-500/10 rounded-md text-red-400 text-xs font-medium">
                                          {item.returned}
                                        </span>
                                      ) : (
                                        <span className="text-zinc-600 text-xs">&mdash;</span>
                                      )}
                                    </td>
                                    <td className="px-4 py-3">
                                      <div className="flex items-center justify-center gap-1">
                                        <button
                                          type="button"
                                          className="flex items-center justify-center w-7 h-7 rounded-lg bg-zinc-800/60 border border-zinc-700/40
                                                     text-zinc-400 hover:text-white hover:bg-zinc-700/60 transition-all duration-150
                                                     disabled:opacity-30 disabled:cursor-not-allowed active:scale-95"
                                          onClick={() => handleQtyChange(item.product_id, returnQty - 1, item.available, unitPrice)}
                                          disabled={item.available <= 0 || returnQty <= 0}
                                        >
                                          <Minus className="w-3 h-3" />
                                        </button>
                                        <input
                                          type="number"
                                          className="w-14 bg-zinc-950/60 border border-zinc-700/60 rounded-lg px-2 py-1 text-center text-white text-sm
                                                     focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500/50
                                                     transition-all duration-200 [appearance:textfield]
                                                     [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                          min="0"
                                          max={item.available}
                                          value={returnQty}
                                          onChange={(e) => handleQtyChange(item.product_id, parseInt(e.target.value) || 0, item.available, unitPrice)}
                                          disabled={item.available <= 0}
                                        />
                                        <button
                                          type="button"
                                          className="flex items-center justify-center w-7 h-7 rounded-lg bg-zinc-800/60 border border-zinc-700/40
                                                     text-zinc-400 hover:text-white hover:bg-zinc-700/60 transition-all duration-150
                                                     disabled:opacity-30 disabled:cursor-not-allowed active:scale-95"
                                          onClick={() => handleQtyChange(item.product_id, returnQty + 1, item.available, unitPrice)}
                                          disabled={item.available <= 0 || returnQty >= item.available}
                                        >
                                          <Plus className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </td>
                                  </motion.tr>
                                )
                              })}
                            </tbody>
                          </table>
                        </motion.div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* ── Empty state when no order is loaded ───────── */}
                  {!order && !isLoading && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex flex-col items-center justify-center py-12 text-zinc-600"
                    >
                      <Ban className="w-10 h-10 mb-2" />
                      <p className="text-sm">Search for an order above to start a return</p>
                    </motion.div>
                  )}

                  {/* ── Footer: reason + refund + actions ────────── */}
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 }}
                    className="mt-6 pt-5 border-t border-zinc-800/60"
                  >
                    <div className="flex flex-col md:flex-row gap-4 mb-5">
                      <div className="flex-1">
                        <label className="flex items-center gap-2 text-sm font-medium text-zinc-400 mb-2">
                          <MessageSquareText className="w-4 h-4" />
                          Return Reason
                        </label>
                        <input
                          type="text"
                          className="w-full bg-zinc-950/60 border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm
                                     placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500/50
                                     transition-all duration-200"
                          placeholder="Reason for return (optional)"
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                        />
                      </div>
                      <div className="flex items-end">
                        <div className="flex items-center gap-3 bg-gradient-to-r from-blue-500/10 via-blue-500/5 to-transparent px-5 py-3 rounded-xl border border-blue-500/20">
                          <DollarSign className="w-5 h-5 text-blue-400" />
                          <div>
                            <div className="text-[11px] text-zinc-500 uppercase tracking-wider font-medium">Refund</div>
                            <div className="text-xl font-bold text-white tabular-nums tracking-tight">
                              <AnimatedAmount value={refundAmount} />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-end gap-3">
                      <button
                        type="button"
                        className="flex items-center justify-center gap-2 rounded-xl bg-zinc-800/80 px-6 py-2.5 text-sm font-semibold text-zinc-300
                                   shadow-sm hover:bg-zinc-700 hover:text-white ring-1 ring-inset ring-zinc-700/60
                                   active:scale-[0.98] transition-all duration-150"
                        onClick={onClose}
                        disabled={isProcessing}
                      >
                        <X className="w-4 h-4" />
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="flex items-center justify-center gap-2 rounded-xl bg-red-600 px-6 py-2.5 text-sm font-semibold text-white
                                   shadow-sm shadow-red-900/30 hover:bg-red-500 active:scale-[0.98]
                                   disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100
                                   transition-all duration-150"
                        onClick={handleConfirm}
                        disabled={isProcessing || !order || refundAmount <= 0}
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
                    </div>
                  </motion.div>

                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
    <ImportReturnsModal 
      isOpen={isImportModalOpen}
      onClose={() => setIsImportModalOpen(false)}
      onImportSuccess={() => {
          console.log('Import done') 
      }}
      userId={1}
    />
    </>
  )
}
