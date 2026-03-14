'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { getSalesChartData } from '@/app/actions/dashboard'
import { TrendingUp, Loader2 } from 'lucide-react'

interface SalesChartProps {
    initialData?: { name: string; value: number }[]
}

const filterOptions = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
] as const

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  return (
    <motion.div
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white dark:bg-zinc-800 rounded-xl shadow-xl border border-zinc-200 dark:border-zinc-700 px-4 py-3"
    >
      <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">{label}</p>
      <p className="text-base font-bold text-zinc-900 dark:text-white">
        Rs. {Number(payload[0].value).toLocaleString()}
      </p>
    </motion.div>
  )
}

export default function SalesChart({ initialData = [] }: SalesChartProps) {
  const [filter, setFilter] = useState<'weekly' | 'monthly' | 'yearly' | 'daily'>('monthly')
  const [data, setData] = useState<{ name: string; value: number }[]>(initialData)
  const [loading, setLoading] = useState(initialData.length === 0)

  const totalSales = data.reduce((sum, item) => sum + item.value, 0)

  useEffect(() => {
    if (initialData.length > 0 && filter === 'monthly') {
        setData(initialData)
        return;
    }

    const fetch = async () => {
        setLoading(true)
        const res = await getSalesChartData(filter)
        if(res.success) setData(res.data)
        setLoading(false)
    }
    fetch()
  }, [filter, initialData])

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.3 }}
      className="bg-white dark:bg-zinc-900/80 p-6 rounded-2xl border border-zinc-200 dark:border-zinc-700 shadow-sm h-full flex flex-col"
    >
      <div className="flex items-start justify-between mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="p-1.5 rounded-lg bg-emerald-500/10">
              <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <h3 className="text-lg font-semibold text-zinc-900 dark:text-white">Sales Overview</h3>
          </div>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 ml-9">
            Total: <span className="font-semibold text-zinc-700 dark:text-zinc-300">Rs. {totalSales.toLocaleString()}</span>
          </p>
        </div>
        
        <div className="flex bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl">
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
                  layoutId="salesChartFilter"
                  className="absolute inset-0 bg-white dark:bg-zinc-700 rounded-lg shadow-sm"
                  transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                />
              )}
              <span className="relative z-10">{opt.label}</span>
            </button>
          ))}
        </div>
      </div>
      
      <div className="flex-1 w-full min-h-0">
        <AnimatePresence mode="wait">
          {loading ? (
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="h-full flex items-center justify-center"
            >
              <Loader2 className="w-6 h-6 text-emerald-500 animate-spin" />
            </motion.div>
          ) : (
            <motion.div
              key={filter}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="h-full min-h-[260px]"
            >
              <ResponsiveContainer width="100%" height="100%" minHeight={260} minWidth={0}>
                <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10B981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid 
                    strokeDasharray="3 3" 
                    vertical={false} 
                    stroke="#E4E4E740"
                  />
                  <XAxis 
                    dataKey="name" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fill: '#71717A', fontSize: 12 }} 
                    dy={10}
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fill: '#71717A', fontSize: 12 }} 
                    tickFormatter={(value) => value >= 1000000 ? `${(value/1000000).toFixed(1)}M` : value >= 1000 ? `${(value/1000).toFixed(0)}k` : value.toString()}
                    width={50}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Area 
                    type="monotone"
                    dataKey="value" 
                    stroke="#10B981" 
                    strokeWidth={2.5}
                    fill="url(#salesGradient)"
                    dot={false}
                    activeDot={{ 
                      r: 6, 
                      fill: '#10B981', 
                      stroke: '#fff', 
                      strokeWidth: 3,
                    }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}
