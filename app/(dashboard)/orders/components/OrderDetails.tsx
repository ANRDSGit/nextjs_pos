import { Fragment } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { XMarkIcon, ArrowDownTrayIcon } from '@heroicons/react/24/outline'
import { motion } from 'motion/react'
import {
  ShoppingBag,
  DollarSign,
  User,
  UserCircle,
  CalendarDays,
  CreditCard,
  Hash,
  Package,
  Trash2,
  Download,
  X,
  CheckCircle2,
  RotateCcw,
  Clock,
  Receipt,
} from 'lucide-react'

interface OrderDetailsProps {
  isOpen: boolean
  onClose: () => void
  order: any
  onDelete: (id: number) => void
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'LKR',
    minimumFractionDigits: 2,
  }).format(amount).replace('LKR', 'LKR ')

// ── Status badge ──────────────────────────────────────────────
function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { bg: string; text: string; icon: any; border: string }> = {
    completed: { bg: 'bg-emerald-500/15', text: 'text-emerald-400', border: 'border-emerald-500/25', icon: CheckCircle2 },
    refunded: { bg: 'bg-red-500/15', text: 'text-red-400', border: 'border-red-500/25', icon: RotateCcw },
    pending: { bg: 'bg-amber-500/15', text: 'text-amber-400', border: 'border-amber-500/25', icon: Clock },
  }
  const c = config[status] || config.pending
  const Icon = c.icon

  return (
    <span className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-sm font-semibold border ${c.bg} ${c.text} ${c.border} capitalize`}>
      <Icon className="w-4 h-4" />
      {status}
    </span>
  )
}

// ── Info row component ────────────────────────────────────────
function InfoRow({ label, value, icon: Icon, highlight }: { label: string; value: React.ReactNode; icon?: any; highlight?: boolean }) {
  return (
    <div className="flex items-center justify-between py-3 group">
      <div className="flex items-center gap-2.5">
        {Icon && <Icon className="w-4 h-4 text-zinc-500 group-hover:text-zinc-400 transition-colors" />}
        <span className="text-sm text-zinc-400">{label}</span>
      </div>
      <span className={`text-sm font-medium ${highlight ? 'text-emerald-400' : 'text-zinc-200'} tabular-nums`}>{value}</span>
    </div>
  )
}

export default function OrderDetails({ isOpen, onClose, order, onDelete }: OrderDetailsProps) {
  if (!order) return null

  const products = typeof order.products_data === 'string' ? JSON.parse(order.products_data) : (order.products_data || [])
  const totalItems = products.reduce((acc: number, curr: any) => acc + (curr.quantity || 0), 0)

  return (
    <Transition.Root show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
        {/* Backdrop */}
        <Transition.Child
          as={Fragment}
          enter="transition-opacity duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="transition-opacity duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-hidden">
          <div className="absolute inset-0 overflow-hidden">
            <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10">
              <Transition.Child
                as={Fragment}
                enter="transform transition ease-out duration-400"
                enterFrom="translate-x-full"
                enterTo="translate-x-0"
                leave="transform transition ease-in duration-300"
                leaveFrom="translate-x-0"
                leaveTo="translate-x-full"
              >
                <Dialog.Panel className="pointer-events-auto w-screen max-w-2xl">
                  <div className="flex h-full flex-col bg-zinc-950 shadow-2xl shadow-black/50">
                    {/* Header */}
                    <div className="relative px-6 py-5 border-b border-zinc-800">
                      {/* Background gradient accent */}
                      <div className="absolute inset-0 bg-gradient-to-r from-blue-500/5 via-transparent to-transparent pointer-events-none" />

                      <div className="relative flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20">
                            <Receipt className="w-5 h-5 text-blue-400" />
                          </div>
                          <div>
                            <Dialog.Title className="text-lg font-bold text-white">Sale Details</Dialog.Title>
                            <p className="text-xs text-zinc-500 mt-0.5">
                              Order <span className="font-mono text-zinc-400">#{order.order_number}</span>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              if (confirm('Are you sure you want to delete this order?')) {
                                onDelete(order.id)
                                onClose()
                              }
                            }}
                            className="p-2 rounded-xl text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 transition-all duration-200"
                            title="Delete order"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          <button className="flex items-center gap-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-200">
                            <Download className="w-4 h-4" />
                            Invoice
                          </button>
                          <button
                            type="button"
                            className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition-all duration-200"
                            onClick={onClose}
                          >
                            <X className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Content */}
                    <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 scrollbar-thin scrollbar-thumb-zinc-800 scrollbar-track-transparent">
                      {/* Order Header Card */}
                      <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1 }}
                        className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-5"
                      >
                        {/* Order # and Status */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="flex items-center gap-1.5 text-zinc-500">
                              <Hash className="w-5 h-5" />
                            </div>
                            <span className="text-2xl font-bold text-white font-mono tracking-tight">{order.order_number}</span>
                          </div>
                          <StatusBadge status={order.status} />
                        </div>

                        {/* Customer + User */}
                        <div className="grid grid-cols-2 gap-5">
                          <div className="space-y-2">
                            <p className="text-[11px] font-semibold text-zinc-500 uppercase tracking-widest">Customer</p>
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-zinc-700 to-zinc-800 flex items-center justify-center text-xs font-bold text-zinc-400 uppercase">
                                {(order.customers?.name || 'WC')[0]}
                              </div>
                              <div>
                                <p className="text-sm font-medium text-zinc-200">{order.customers?.name || 'Walk-in Customer'}</p>
                              </div>
                            </div>
                          </div>
                          <div className="space-y-2">
                            <p className="text-[11px] font-semibold text-zinc-500 uppercase tracking-widest">Cashier</p>
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500/20 to-blue-500/20 border border-indigo-500/10 flex items-center justify-center text-xs font-bold text-indigo-400 uppercase">
                                {(order.users?.name || 'U')[0]}
                              </div>
                              <div>
                                <p className="text-sm font-medium text-zinc-200">{order.users?.name || 'Unknown'}</p>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 text-zinc-500 text-xs pt-2 border-t border-zinc-800">
                          <CalendarDays className="w-3.5 h-3.5" />
                          <span>{new Date(order.created_at).toLocaleString()}</span>
                        </div>
                      </motion.div>

                      {/* Financial Breakdown */}
                      <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className="rounded-2xl border border-zinc-800 bg-zinc-900/60 overflow-hidden"
                      >
                        <div className="px-5 py-4 flex items-center gap-3 border-b border-zinc-800">
                          <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/10">
                            <DollarSign className="w-4 h-4 text-emerald-400" />
                          </div>
                          <div>
                            <h3 className="text-sm font-semibold text-white">Financial Summary</h3>
                            <p className="text-xs text-zinc-500">Pricing & payment details</p>
                          </div>
                        </div>

                        <div className="px-5 divide-y divide-zinc-800/50">
                          <InfoRow label="Subtotal" value={formatCurrency(Number(order.subtotal))} icon={Receipt} />
                          <InfoRow
                            label="Total Discount"
                            value={
                              Number(order.discount_amount) > 0 ? (
                                <span className="text-orange-400">— {formatCurrency(Number(order.discount_amount))}</span>
                              ) : (
                                <span className="text-zinc-600">—</span>
                              )
                            }
                          />
                          <InfoRow label="Tax" value={formatCurrency(Number(order.tax_amount))} />
                          <div className="flex items-center justify-between py-4">
                            <span className="text-sm font-semibold text-white flex items-center gap-2">
                              <DollarSign className="w-4 h-4 text-emerald-400" />
                              Total Amount
                            </span>
                            <span className="text-lg font-bold text-emerald-400 tabular-nums">{formatCurrency(Number(order.total_amount))}</span>
                          </div>
                        </div>

                        {/* Payment method */}
                        <div className="px-5 py-4 bg-zinc-800/30 border-t border-zinc-800">
                          <p className="text-[11px] font-semibold text-zinc-500 uppercase tracking-widest mb-3">Payment Method</p>
                          <div className="flex justify-between items-center bg-zinc-900/80 border border-zinc-700/50 p-3.5 rounded-xl">
                            <div className="flex items-center gap-2.5">
                              <div className="p-1.5 rounded-lg bg-blue-500/10">
                                <CreditCard className="w-4 h-4 text-blue-400" />
                              </div>
                              <span className="text-sm text-zinc-300 font-medium">{order.payment_method?.split(' - ')[0] || 'Unknown'}</span>
                            </div>
                            <span className="text-sm font-semibold text-blue-400 bg-blue-500/10 border border-blue-500/20 px-3 py-1 rounded-lg tabular-nums">
                              {formatCurrency(Number(order.total_amount))}
                            </span>
                          </div>
                        </div>
                      </motion.div>

                      {/* Product Items */}
                      <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3 }}
                        className="rounded-2xl border border-zinc-800 bg-zinc-900/60 overflow-hidden"
                      >
                        <div className="px-5 py-4 flex items-center justify-between border-b border-zinc-800">
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-violet-500/10 border border-violet-500/10">
                              <Package className="w-4 h-4 text-violet-400" />
                            </div>
                            <div>
                              <h3 className="text-sm font-semibold text-white">Products</h3>
                              <p className="text-xs text-zinc-500">{products.length} products · {totalItems} items</p>
                            </div>
                          </div>
                        </div>

                        <div className="divide-y divide-zinc-800/50">
                          {products.map((item: any, i: number) => (
                            <motion.div
                              key={i}
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: 0.35 + i * 0.05 }}
                              className="px-5 py-4 flex items-center justify-between hover:bg-zinc-800/30 transition-colors duration-200"
                            >
                              <div className="flex items-center gap-3 flex-1 min-w-0">
                                <div className="w-8 h-8 rounded-lg bg-zinc-800 border border-zinc-700/50 flex items-center justify-center text-xs font-bold text-zinc-500">
                                  {i + 1}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-zinc-200 truncate">{item.name}</p>
                                  <p className="text-xs text-zinc-500 mt-0.5">
                                    {item.quantity} × {item.price}
                                    {item.discount > 0 && <span className="text-orange-400 ml-1">(-{item.discount})</span>}
                                  </p>
                                </div>
                              </div>
                              <span className="text-sm font-semibold text-zinc-200 tabular-nums ml-4">
                                Rs. {(item.quantity * item.price).toFixed(2)}
                              </span>
                            </motion.div>
                          ))}
                        </div>
                      </motion.div>

                      {/* Summary */}
                      <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.4 }}
                        className="rounded-2xl border border-zinc-800 bg-zinc-900/60 overflow-hidden"
                      >
                        <div className="px-5 py-4 bg-zinc-800/20 border-b border-zinc-800">
                          <h4 className="text-sm font-semibold text-white flex items-center gap-2">
                            <ShoppingBag className="w-4 h-4 text-amber-400" />
                            Order Summary
                          </h4>
                        </div>
                        <div className="px-5 divide-y divide-zinc-800/50">
                          <div className="flex justify-between py-3 text-sm">
                            <span className="text-zinc-400">Total Items</span>
                            <span className="text-zinc-200 font-medium tabular-nums">{totalItems} items</span>
                          </div>
                          <div className="flex justify-between py-3 text-sm">
                            <span className="text-zinc-400">Unique Products</span>
                            <span className="text-zinc-200 font-medium tabular-nums">{products.length} products</span>
                          </div>
                          <div className="flex justify-between py-3 text-sm">
                            <span className="text-zinc-400">Order Status</span>
                            <StatusBadge status={order.status} />
                          </div>
                          <div className="flex justify-between py-3 text-sm">
                            <span className="text-zinc-400">Payment Status</span>
                            <span className="inline-flex items-center gap-1.5 text-emerald-400 text-xs font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Paid
                            </span>
                          </div>
                        </div>
                      </motion.div>
                    </div>
                  </div>
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </div>
      </Dialog>
    </Transition.Root>
  )
}
