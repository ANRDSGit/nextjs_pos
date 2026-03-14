'use client'

import { useState, useEffect } from 'react'
import { motion } from 'motion/react'
import { getRecentSales } from '@/app/actions/dashboard'
import { format } from 'date-fns'
import { Receipt, Clock, User, CreditCard, CheckCircle2, ShoppingBag } from 'lucide-react'

/* Type matching OrderHistory from Prisma */
interface Order {
    id: number
    order_number: string
    created_at: string
    total_amount: number
    payment_method: string
    status: string
    users?: { name: string }
}

interface RecentSalesTableProps {
    initialData?: Order[]
}

const paymentIcons: Record<string, typeof CreditCard> = {
    cash: ShoppingBag,
    card: CreditCard,
}

export default function RecentSalesTable({ initialData = [] }: RecentSalesTableProps) {
    const [orders, setOrders] = useState<Order[]>(initialData)
    
    useEffect(() => {
        const fetch = async () => {
            const res = await getRecentSales(5)
            if(res.success) setOrders(res.data)
        }

        if (initialData.length === 0) {
            fetch()
        }
       
        const interval = setInterval(fetch, 30000)
        return () => clearInterval(interval)
    }, [initialData])

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.5 }}
            className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200 dark:border-zinc-700 shadow-sm overflow-hidden"
        >
            <div className="p-6 pb-4">
                <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-blue-500/10">
                        <Receipt className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    </div>
                    <h3 className="text-lg font-semibold text-zinc-900 dark:text-white">Recent Sales</h3>
                    <span className="ml-auto text-xs font-medium text-zinc-400 dark:text-zinc-500 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        Live
                    </span>
                </div>
            </div>
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                    <thead>
                        <tr className="border-t border-b border-zinc-200 dark:border-zinc-700">
                            <th className="px-6 py-3 text-[11px] font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">Order</th>
                            <th className="px-6 py-3 text-[11px] font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">Date</th>
                            <th className="px-6 py-3 text-[11px] font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">Cashier</th>
                            <th className="px-6 py-3 text-[11px] font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">Amount</th>
                            <th className="px-6 py-3 text-[11px] font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">Status</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-700">
                        {orders.map((order, index) => {
                            const PayIcon = paymentIcons[order.payment_method] || CreditCard
                            return (
                                <motion.tr
                                    key={order.id}
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: 0.5 + index * 0.06 }}
                                    className="group hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition-colors duration-150"
                                >
                                    <td className="px-6 py-3.5">
                                        <span className="font-semibold text-zinc-900 dark:text-white text-[13px]">
                                            {order.order_number}
                                        </span>
                                    </td>
                                    <td className="px-6 py-3.5 whitespace-nowrap">
                                        <div className="flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400 text-[13px]">
                                            <Clock className="w-3.5 h-3.5 opacity-50" />
                                            {format(new Date(order.created_at), 'MMM d, h:mm a')}
                                        </div>
                                    </td>
                                    <td className="px-6 py-3.5">
                                        <div className="flex items-center gap-2">
                                            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-zinc-200 to-zinc-300 dark:from-zinc-700 dark:to-zinc-600 flex items-center justify-center flex-shrink-0">
                                                <User className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
                                            </div>
                                            <div>
                                                <span className="text-[13px] font-medium text-zinc-700 dark:text-zinc-300 block leading-tight">
                                                    {order.users?.name || 'System'}
                                                </span>
                                                <span className="text-[11px] text-zinc-400 dark:text-zinc-500 capitalize flex items-center gap-1">
                                                    <PayIcon className="w-3 h-3" />
                                                    {order.payment_method}
                                                </span>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-3.5">
                                        <span className="font-bold text-emerald-600 dark:text-emerald-400 text-[13px] tabular-nums">
                                            Rs. {Number(order.total_amount).toLocaleString()}
                                        </span>
                                    </td>
                                    <td className="px-6 py-3.5">
                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 capitalize">
                                            <CheckCircle2 className="w-3 h-3" />
                                            {order.status}
                                        </span>
                                    </td>
                                </motion.tr>
                            )
                        })}
                        {orders.length === 0 && (
                            <tr>
                                <td colSpan={5} className="px-6 py-12 text-center">
                                    <div className="flex flex-col items-center text-zinc-400">
                                        <Receipt className="w-8 h-8 mb-2 opacity-40" />
                                        <span className="text-sm">No recent sales found</span>
                                    </div>
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </motion.div>
    )
}
