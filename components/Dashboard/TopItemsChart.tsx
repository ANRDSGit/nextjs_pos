'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { getTopItems } from '@/app/actions/dashboard'
import { Crown, Award, Medal, Hash, ChevronRight } from 'lucide-react'

interface TopItemsChartProps {
    type: 'products' | 'categories'
    title: string
    initialData?: { name: string; value: number; percentage: number }[]
}

const filterOptions = [
  { value: 'revenue', label: 'Revenue' },
  { value: 'quantity', label: 'Qty' },
  { value: 'profit', label: 'Profit' },
] as const

const rankIcons = [
  Crown,
  Award,
  Medal,
]

const barColors = [
  'from-emerald-500 to-teal-400',
  'from-blue-500 to-cyan-400',
  'from-purple-500 to-pink-400',
  'from-amber-500 to-orange-400',
  'from-rose-500 to-red-400',
]

const dotColors = [
  'bg-emerald-500',
  'bg-blue-500',
  'bg-purple-500',
  'bg-amber-500',
  'bg-rose-500',
]

export default function TopItemsChart({ type, title, initialData = [] }: TopItemsChartProps) {
    const [filter, setFilter] = useState<'revenue' | 'quantity' | 'profit'>('revenue')
    const [data, setData] = useState<{ name: string; value: number; percentage: number }[]>(initialData)
    
    useEffect(() => {
        const updateData = async () => {
             if (filter === 'revenue' && initialData && initialData.length > 0) {
                 setData(initialData)
                 return
             }
             const res = await getTopItems(type, filter)
             if(res.success) setData(res.data)
        }
        updateData()
    }, [type, filter, initialData])


    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.4 }}
            className="bg-white dark:bg-zinc-900/80 p-6 rounded-2xl border border-zinc-200 dark:border-zinc-700 shadow-sm h-full flex flex-col"
        >
            <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-purple-500/10">
                        {type === 'products' ? (
                            <Crown className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                        ) : (
                            <Hash className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                        )}
                    </div>
                    <h3 className="text-lg font-semibold text-zinc-900 dark:text-white">{title}</h3>
                </div>
            </div>
            
            <div className="flex bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl self-start mb-5">
                {filterOptions.map(opt => (
                    <button
                        key={opt.value}
                        onClick={() => setFilter(opt.value)}
                        className={`relative px-3 py-1.5 text-xs font-medium rounded-lg transition-all duration-200 ${
                            filter === opt.value 
                                ? 'text-zinc-900 dark:text-white' 
                                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300'
                        }`}
                    >
                        {filter === opt.value && (
                            <motion.div
                                layoutId={`topItemsFilter-${type}`}
                                className="absolute inset-0 bg-white dark:bg-zinc-700 rounded-lg shadow-sm"
                                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                            />
                        )}
                        <span className="relative z-10">{opt.label}</span>
                    </button>
                ))}
            </div>

            <div className="space-y-3 flex-1 overflow-y-auto">
                <AnimatePresence mode="wait">
                    <motion.div
                        key={filter}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="space-y-3"
                    >
                        {data.map((item, i) => {
                            const RankIcon = rankIcons[i] || ChevronRight
                            return (
                                <motion.div
                                    key={`${item.name}-${i}`}
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: i * 0.08, duration: 0.3 }}
                                    className="group"
                                >
                                    <div className="flex items-center gap-3 mb-1.5">
                                        <div className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center ${
                                            i < 3 ? dotColors[i] + '/15' : 'bg-zinc-100 dark:bg-zinc-800'
                                        }`}>
                                            {i < 3 ? (
                                                <RankIcon className={`w-3 h-3 ${
                                                    i === 0 ? 'text-emerald-600 dark:text-emerald-400' :
                                                    i === 1 ? 'text-blue-600 dark:text-blue-400' :
                                                    'text-purple-600 dark:text-purple-400'
                                                }`} />
                                            ) : (
                                                <span className="text-[10px] font-bold text-zinc-400">{i + 1}</span>
                                            )}
                                        </div>
                                        <span className="font-medium text-sm text-zinc-700 dark:text-zinc-300 truncate flex-1">
                                            {item.name}
                                        </span>
                                        <span className="text-sm font-semibold text-zinc-900 dark:text-white tabular-nums">
                                            {filter === 'quantity' 
                                                ? item.value.toLocaleString()
                                                : `Rs. ${item.value.toLocaleString()}`}
                                        </span>
                                    </div>
                                    <div className="ml-9 w-auto">
                                        <div className="w-full bg-zinc-100 dark:bg-zinc-800 rounded-full h-2 overflow-hidden">
                                            <motion.div 
                                                initial={{ width: 0 }}
                                                animate={{ width: `${item.percentage}%` }}
                                                transition={{ duration: 0.8, delay: i * 0.1, ease: [0.22, 1, 0.36, 1] }}
                                                className={`h-2 rounded-full bg-gradient-to-r ${barColors[i] || barColors[4]}`}
                                            />
                                        </div>
                                    </div>
                                </motion.div>
                            )
                        })}
                    </motion.div>
                </AnimatePresence>
                 
                {data.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-8 text-zinc-400">
                        <Hash className="w-8 h-8 mb-2 opacity-50" />
                        <span className="text-sm">No data available</span>
                    </div>
                )}
            </div>
        </motion.div>
    )
}
