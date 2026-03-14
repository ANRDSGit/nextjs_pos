'use client'

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts'

interface StockAnalysisChartProps {
    data: Array<{
        date: string
        totalCost: number
        profitNoOffer: number
        profitWithOffer: number
    }>
}

export default function StockAnalysisChart({ data }: StockAnalysisChartProps) {
  return (
    <div className="bg-white dark:bg-zinc-900 p-6 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700">
      <h3 className="text-lg font-semibold mb-6 text-zinc-900 dark:text-white">Stock Analysis (Daily Trend)</h3>
      <div className="h-96">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={data}
            margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
          >
            <CartesianGrid strokeDasharray="3 3" opacity={0.1} />
            <XAxis dataKey="date" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} />
            <Tooltip 
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                formatter={(value: any) => Number(value || 0).toLocaleString('en-US', { style: 'currency', currency: 'LKR' })}
                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
            />
            <Legend />
            <Line 
                type="monotone" 
                dataKey="totalCost" 
                name="Total Cost" 
                stroke="#ef4444" 
                strokeWidth={2}
                dot={false}
            />
            <Line 
                type="monotone" 
                dataKey="profitNoOffer" 
                name="Profit (No Offers)" 
                stroke="#10b981" 
                strokeWidth={2}
                dot={false}
            />
            <Line 
                type="monotone" 
                dataKey="profitWithOffer" 
                name="Profit (With Offers)" 
                stroke="#3b82f6" 
                strokeWidth={2}
                dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
