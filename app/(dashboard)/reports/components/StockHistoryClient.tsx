'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline'
import { getStockHistory } from '@/app/actions/reports'

interface StockHistoryClientProps {
  initialHistory: any[]
  products: any[]
}

export default function StockHistoryClient({ initialHistory, products }: StockHistoryClientProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [history, setHistory] = useState(initialHistory)
  const [selectedProductId, setSelectedProductId] = useState(searchParams.get('product_id') || '')
  const [selectedType, setSelectedType] = useState('All')
  const [isLoading, setIsLoading] = useState(false)

  const fetchHistory = async (productId: string, type: string) => {
    setIsLoading(true)
    
    // Update URL
    const params = new URLSearchParams(searchParams)
    if (productId) params.set('product_id', productId)
    else params.delete('product_id')
    
    // You could also sync type to URL if desired, simplified here
    router.replace(`?${params.toString()}`, { scroll: false })

    const data = await getStockHistory({
        productId: productId ? Number(productId) : undefined, 
        type
    })
    setHistory(data.history || [])
    setIsLoading(false)
  }

  const handleProductChange = (productId: string) => {
    setSelectedProductId(productId)
    fetchHistory(productId, selectedType)
  }

  const handleTypeChange = (type: string) => {
    setSelectedType(type)
    fetchHistory(selectedProductId, type)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-white dark:bg-zinc-900 p-4 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700 gap-4">
        <div>
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Stock History</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Timeline of purchases, sales, and returns</p>
        </div>
        
        <div className="flex space-x-4 w-full sm:w-auto">
             <div className="w-48">
              <select
                value={selectedType}
                onChange={(e) => handleTypeChange(e.target.value)}
                className="block w-full px-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg leading-5 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 sm:text-sm"
              >
                <option value="All">All Types</option>
                <option value="Purchase">Purchase</option>
                <option value="Sale">Sale</option>
                <option value="Return">Return</option>
                <option value="Loss & Damages">Loss & Damages</option>
                <option value="Stock Updated">Stock Updated</option>
              </select>
            </div>

            <div className="w-full sm:w-72 relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <MagnifyingGlassIcon className="h-5 w-5 text-zinc-400" aria-hidden="true" />
                </div>
                <select
                value={selectedProductId}
                onChange={(e) => handleProductChange(e.target.value)}
                className="block w-full pl-10 pr-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg leading-5 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder-zinc-500 focus:outline-none focus:placeholder-zinc-400 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                >
                <option value="">All Products</option>
                {products.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                ))}
                </select>
            </div>
        </div>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-zinc-700 uppercase bg-zinc-50 dark:bg-zinc-800 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-700">
              <tr>
                <th className="px-6 py-3">Date & Time</th>
                <th className="px-6 py-3">Type</th>
                <th className="px-6 py-3">Batch</th>
                <th className="px-6 py-3">Product</th>
                <th className="px-6 py-3">Supplier / Customer</th>
                <th className="px-6 py-3 text-right">Cost</th>
                <th className="px-6 py-3 text-right">Price</th>
                <th className="px-6 py-3 text-right">Qty</th>
                <th className="px-6 py-3 text-right">In Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-700">
              {isLoading ? (
                 <tr>
                    <td colSpan={9} className="px-6 py-8 text-center text-zinc-500">Loading...</td>
                 </tr>
              ) : history.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-8 text-center text-zinc-500 dark:text-zinc-400">
                    No history found for the selected criteria.
                  </td>
                </tr>
              ) : (
                history.map((item: any) => (
                  <tr key={item.id} className="bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap text-zinc-900 dark:text-white" suppressHydrationWarning>
                      {new Date(item.date).toLocaleString()}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        item.type === 'Purchase' ? 'bg-green-100 text-green-800' :
                        item.type === 'Sale' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {item.type}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-zinc-500 dark:text-zinc-400 text-xs font-mono whitespace-nowrap max-w-[150px] truncate" title={item.batch}>
                      {item.batch}
                    </td>
                    <td className="px-6 py-4 font-medium text-zinc-900 dark:text-white">
                      {item.product_name}
                    </td>
                    <td className="px-6 py-4 text-zinc-500 dark:text-zinc-400">
                      {item.supplier_customer}
                    </td>
                    <td className="px-6 py-4 text-right text-zinc-500 dark:text-zinc-400">
                      {Number(item.unit_cost).toFixed(2)}
                    </td>
                    <td className="px-6 py-4 text-right text-zinc-500 dark:text-zinc-400">
                      {Number(item.unit_price).toFixed(2)}
                    </td>
                    <td className="px-6 py-4 text-right font-bold text-zinc-900 dark:text-white">
                      {item.quantity}
                    </td>
                    <td className="px-6 py-4 text-right text-zinc-500 dark:text-zinc-400">
                      {item.in_stock}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
