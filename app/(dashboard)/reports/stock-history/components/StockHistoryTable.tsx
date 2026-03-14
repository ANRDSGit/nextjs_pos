'use client'

import { useState, useEffect, Fragment } from 'react'
import { getStockHistory, GetStockHistoryParams } from '@/app/actions/reports'
import { MagnifyingGlassIcon, ViewColumnsIcon } from '@heroicons/react/24/outline'
import { Popover, Transition } from '@headlessui/react'

// TODO: Types should be shared
interface HistoryItem {
  id: string
  date: string
  batch: string
  type: string
  supplier_customer: string
  product_name: string
  unit_cost: number
  unit_price: number
  quantity: number
  in_stock: number
  product_id: number
}

const AVAILABLE_COLUMNS = [
    { id: 'date', label: 'Date', default: true },
    { id: 'batch', label: 'Reference', default: true },
    { id: 'type', label: 'Type', default: true },
    { id: 'entity', label: 'Supplier/Customer', default: true },
    { id: 'product', label: 'Product', default: true },
    { id: 'quantity', label: 'Qty', default: true },
    { id: 'stock', label: 'Stock', default: true },
]

export default function StockHistoryTable({ products }: { products: any[] }) {
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1
  })
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState<GetStockHistoryParams>({
    page: 1,
    limit: 10,
    search: '',
    productId: undefined, // undefined means All
    type: 'All'
  })
  const [searchTerm, setSearchTerm] = useState('')
  const [visibleColumns, setVisibleColumns] = useState<string[]>(
      AVAILABLE_COLUMNS.filter(c => c.default).map(c => c.id)
  )

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      setFilters(prev => ({ ...prev, search: searchTerm, page: 1 }))
    }, 500)
    return () => clearTimeout(delayDebounceFn)
  }, [searchTerm])

  const fetchHistory = async () => {
    setLoading(true)
    try {
      const result = await getStockHistory(filters)
      if (result.success && result.history) {
        setHistory(result.history)
        if (result.pagination) setPagination(result.pagination)
      }
    } catch (error) {
        console.error('Failed to fetch stock history', error)
    } finally {
        setLoading(false)
    }
  }

  useEffect(() => {
    fetchHistory()
  }, [filters])

  const handlePageChange = (newPage: number) => {
    if (newPage > 0 && newPage <= pagination.totalPages) {
      setFilters(prev => ({ ...prev, page: newPage }))
    }
  }

  const toggleColumn = (columnId: string) => {
      setVisibleColumns(prev => 
          prev.includes(columnId) 
            ? prev.filter(c => c !== columnId)
            : [...prev, columnId]
      )
  }

  const isColVisible = (id: string) => visibleColumns.includes(id)

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg shadow-sm flex flex-col h-full text-zinc-300">
      
      {/* Header / Filters */}
      <div className="p-4 border-b border-zinc-800 flex flex-col sm:flex-row gap-4 justify-between items-center bg-zinc-900">
         <div className="relative w-full sm:w-80">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <MagnifyingGlassIcon className="h-5 w-5 text-zinc-500" />
            </div>
            <input
                type="text"
                placeholder="Search Product Name..."
                className="pl-10 pr-4 py-2 w-full rounded-lg border border-zinc-700 bg-zinc-800 text-zinc-300 text-sm focus:ring-1 focus:ring-zinc-600 focus:border-zinc-600 outline-none transition-all placeholder-zinc-600"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
            />
         </div>

         <div className="flex items-center gap-2 w-full sm:w-auto">
             <select
                 value={filters.productId || ''}
                 onChange={(e) => setFilters(prev => ({...prev, productId: e.target.value ? Number(e.target.value) : undefined, page: 1}))}
                 className="px-3 py-2 rounded-lg border border-zinc-700 bg-zinc-800 text-zinc-300 text-sm outline-none focus:ring-1 focus:ring-zinc-600 max-w-[150px]"
             >
                 <option value="">All Products</option>
                 {products.map(p => (
                     <option key={p.id} value={p.id}>{p.name}</option>
                 ))}
             </select>

             <select
                 value={filters.type}
                 onChange={(e) => setFilters(prev => ({...prev, type: e.target.value, page: 1}))}
                 className="px-3 py-2 rounded-lg border border-zinc-700 bg-zinc-800 text-zinc-300 text-sm outline-none focus:ring-1 focus:ring-zinc-600"
             >
                 <option value="All">All Types</option>
                 <option value="Purchase">Purchase (GRN)</option>
                 <option value="Sale">Sale</option>
                 <option value="Return">Return</option>
             </select>

             <Popover className="relative">
                <Popover.Button className="p-2 text-zinc-400 hover:text-zinc-200 border border-zinc-700 rounded-lg bg-zinc-800">
                    <ViewColumnsIcon className="w-5 h-5 rotate-90" />
                </Popover.Button>
                <Transition
                    as={Fragment}
                    enter="transition ease-out duration-200"
                    enterFrom="opacity-0 translate-y-1"
                    enterTo="opacity-100 translate-y-0"
                    leave="transition ease-in duration-150"
                    leaveFrom="opacity-100 translate-y-0"
                    leaveTo="opacity-0 translate-y-1"
                >
                    <Popover.Panel className="absolute right-0 z-10 mt-2 w-56 origin-top-right rounded-md bg-zinc-900 shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none border border-zinc-700">
                        <div className="p-2 space-y-1">
                            <h3 className="px-2 py-1 text-xs font-semibold text-zinc-100">Columns</h3>
                            {AVAILABLE_COLUMNS.map((col) => (
                                <label key={col.id} className="flex items-center px-2 py-2 text-sm text-zinc-300 hover:bg-zinc-800 rounded cursor-pointer">
                                    <input 
                                        type="checkbox"
                                        className="h-4 w-4 rounded border-zinc-600 bg-zinc-700 text-blue-600 focus:ring-blue-500 focus:ring-offset-zinc-900"
                                        checked={isColVisible(col.id)}
                                        onChange={() => toggleColumn(col.id)}
                                    />
                                    <span className="ml-3">{col.label}</span>
                                </label>
                            ))}
                        </div>
                    </Popover.Panel>
                </Transition>
            </Popover>
         </div>
      </div>

       {/* Table */}
       <div className="flex-1 overflow-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-zinc-900 text-zinc-400 font-medium border-b border-zinc-800 sticky top-0">
               <tr>
                   {isColVisible('date') && <th className="px-6 py-3">Date</th>}
                   {isColVisible('batch') && <th className="px-6 py-3">Reference</th>}
                   {isColVisible('type') && <th className="px-6 py-3">Type</th>}
                   {isColVisible('entity') && <th className="px-6 py-3">Supplier/Customer</th>}
                   {isColVisible('product') && <th className="px-6 py-3">Product</th>}
                   {isColVisible('quantity') && <th className="px-6 py-3 text-right">Qty</th>}
                   {isColVisible('stock') && <th className="px-6 py-3 text-right">Stock</th>}
               </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800 bg-zinc-900">
                {loading ? (
                   <tr>
                     <td colSpan={7} className="px-6 py-12 text-center text-zinc-500">
                        Loading history...
                     </td>
                   </tr>
                ) : history.length === 0 ? (
                    <tr>
                     <td colSpan={7} className="px-6 py-12 text-center text-zinc-500">
                        No transactions found.
                     </td>
                   </tr>
                ) : (
                    history.map((item) => (
                        <tr key={item.id} className="hover:bg-zinc-800/50 transition-colors">
                             {isColVisible('date') && (
                                <td className="px-6 py-4 text-zinc-500" suppressHydrationWarning>
                                   {new Date(item.date).toLocaleDateString()}
                                </td>
                            )}
                            {isColVisible('batch') && (
                                <td className="px-6 py-4 text-zinc-300">
                                    {item.batch}
                                </td>
                            )}
                            {isColVisible('type') && (
                                <td className="px-6 py-4">
                                     <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                                        item.type === 'Purchase' 
                                        ? 'bg-emerald-900/30 text-emerald-400' 
                                        : item.type === 'Sale'
                                        ? 'bg-blue-900/30 text-blue-400'
                                        : 'bg-orange-900/30 text-orange-400'
                                     }`}>
                                        {item.type}
                                    </span>
                                </td>
                            )}
                            {isColVisible('entity') && (
                                <td className="px-6 py-4 text-zinc-500">
                                    {item.supplier_customer}
                                </td>
                            )}
                             {isColVisible('product') && (
                                <td className="px-6 py-4 text-zinc-300 font-medium">
                                    {item.product_name}
                                </td>
                            )}
                             {isColVisible('quantity') && (
                                <td className={`px-6 py-4 text-right font-medium ${item.type === 'Purchase' ? 'text-emerald-500' : 'text-red-500'}`}>
                                    {item.type === 'Purchase' ? '+' : '-'}{item.quantity}
                                </td>
                            )}
                             {isColVisible('stock') && (
                                <td className="px-6 py-4 text-right text-zinc-400">
                                    {item.in_stock}
                                </td>
                            )}
                        </tr>
                    ))
                )}
            </tbody>
          </table>
       </div>
       
        {/* Pagination */}
       <div className="p-4 border-t border-zinc-800 flex items-center justify-between bg-zinc-900">
         <span className="text-sm text-zinc-400">
            Showing {(pagination.page - 1) * pagination.limit + 1} to {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} results
         </span>
         <div className="flex gap-2 items-center">
             <div className="text-sm text-zinc-400 mr-4 flex items-center gap-2">
                 Per page
                 <select 
                    value={pagination.limit} 
                    onChange={(e) => setFilters(prev => ({...prev, limit: Number(e.target.value), page: 1}))}
                    className="bg-zinc-800 border border-zinc-700 rounded px-2 py-1 outline-none focus:border-zinc-500 text-zinc-300"
                 >
                     <option value={10}>10</option>
                     <option value={20}>20</option>
                     <option value={50}>50</option>
                 </select>
             </div>
             
             <button
               onClick={() => handlePageChange(pagination.page - 1)}
               disabled={pagination.page <= 1}
               className="px-3 py-1.5 text-sm border border-zinc-700 rounded bg-zinc-800 text-zinc-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-zinc-700"
             >
               Previous
             </button>
             
              <button className="px-3 py-1.5 text-sm border border-zinc-700 rounded bg-zinc-700 text-white hover:bg-zinc-700 cursor-default">
                  {pagination.page}
              </button>

             <button
                onClick={() => handlePageChange(pagination.page + 1)}
                disabled={pagination.page >= pagination.totalPages}
                className="px-3 py-1.5 text-sm border border-zinc-700 rounded bg-zinc-800 text-zinc-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-zinc-700"
             >
               Next
             </button>
         </div>
      </div>
    </div>
  )
}
