'use client'

import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts'

interface CostChartsProps {
  supplierStats: Record<string, { cost: number }>
  categoryStats: Record<string, { cost: number }>
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d']

export default function CostCharts({ supplierStats, categoryStats }: CostChartsProps) {
  
  // Transform data for charts
  const supplierData = Object.entries(supplierStats)
    .map(([name, stats]) => ({ name, cost: stats.cost }))
    .sort((a, b) => b.cost - a.cost) // Sort desc

  const categoryData = Object.entries(categoryStats)
    .map(([name, stats]) => ({ name, cost: stats.cost }))
    .sort((a, b) => b.cost - a.cost)

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Supplier Chart */}
      <div className="bg-white dark:bg-zinc-900 p-6 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700">
        <h3 className="text-lg font-semibold mb-6 text-zinc-900 dark:text-white">Cost by Supplier</h3>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={supplierData}
              layout="vertical"
              margin={{ top: 5, right: 30, left: 40, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" opacity={0.1} />
              <XAxis type="number" />
              <YAxis 
                type="category" 
                dataKey="name" 
                width={100}
                tick={{ fontSize: 12 }} 
              />
              <Tooltip 
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                formatter={(value: any) => Number(value || 0).toLocaleString('en-US', { style: 'currency', currency: 'LKR' })}
                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
              />
              <Bar dataKey="cost" fill="#3b82f6" radius={[0, 4, 4, 0]} barSize={20} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Category Chart */}
      <div className="bg-white dark:bg-zinc-900 p-6 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700">
        <h3 className="text-lg font-semibold mb-6 text-zinc-900 dark:text-white">Cost by Category</h3>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={categoryData}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={100} // Increased size
                fill="#8884d8"
                paddingAngle={2}
                dataKey="cost"
              >
                {categoryData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip 
                 // eslint-disable-next-line @typescript-eslint/no-explicit-any
                 formatter={(value: any) => Number(value || 0).toLocaleString('en-US', { style: 'currency', currency: 'LKR' })}
                 contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
              />
              <Legend layout="vertical" verticalAlign="middle" align="right" />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
}
