'use client'

import { useState, useEffect } from 'react'
import { getProfitLossReport } from '@/app/actions/reports'
import ReportFilters, { FilterState } from './ReportFilters'
import ProfitTable from './ProfitTable'
import CostCharts from './CostCharts'
import StockAnalysisChart from './StockAnalysisChart'
import Toast, { ToastType } from '@/app/pos/components/Toast'

import { Supplier, Category, Product, ReportData } from '../types'

interface ProfitLossClientProps {
  suppliers: Supplier[]
  categories: Category[]
  products: Product[]
}

export default function ProfitLossClient({ suppliers, categories, products }: ProfitLossClientProps) {
  const [activeTab, setActiveTab] = useState<'supplier' | 'category' | 'charts' | 'stock'>('supplier')
  const [isLoading, setIsLoading] = useState(false)
  const [reportData, setReportData] = useState<ReportData | null>(null)
  const [toast, setToast] = useState<{ message: string, type: ToastType } | null>(null)

  const handleFilter = async (filters: FilterState) => {
    setIsLoading(true)
    const result = await getProfitLossReport(filters)
    if (result.success) {
      setReportData(result.data)
    } else {
      setToast({ message: result.error || 'Failed to generate report', type: 'error' })
      console.error('Report Generation Error:', result.error)
    }
    setIsLoading(false)
  }

  // Initial load
  useEffect(() => {
    const today = new Date()
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1)
    
    // Create an async function inside useEffect to handle fetching
    // This avoids calling the handler directly which updates state synchronously
    const fetchData = async () => {
        setIsLoading(true)
        const result = await getProfitLossReport({
            startDate: firstDay.toISOString().split('T')[0],
            endDate: today.toISOString().split('T')[0],
            supplierIds: [],
            categoryIds: [],
            productIds: []
        })
        if (result.success) {
            setReportData(result.data)
        }
        setIsLoading(false)
    }
    
    fetchData()
  }, [])

  return (
    <div className="space-y-6">
      
      <ReportFilters 
        onFilter={handleFilter}
        suppliers={suppliers}
        categories={categories}
        products={products}
        isLoading={isLoading}
      />

      {/* Tabs */}
      <div className="border-b border-zinc-200 dark:border-zinc-700">
        <nav className="-mb-px flex space-x-8" aria-label="Tabs">
          {['supplier', 'category', 'charts', 'stock'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab as 'supplier' | 'category' | 'charts' | 'stock')}
              className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === tab
                  ? 'border-emerald-600 text-emerald-600'
                  : 'border-transparent text-zinc-500 hover:text-zinc-700 hover:border-zinc-300 dark:text-zinc-400 dark:hover:text-zinc-300'
              }`}
            >
              {tab === 'supplier' && 'Supplier Profit'}
              {tab === 'category' && 'Category Performance'}
              {tab === 'charts' && 'Cost Charts'}
              {tab === 'stock' && 'Stock Analysis'}
            </button>
          ))}
        </nav>
      </div>

      {/* Content */}
      <div className="min-h-[400px]">
        {!reportData && isLoading ? (
             <div className="flex justify-center items-center h-64 text-zinc-500">Loading data...</div>
        ) : !reportData ? (
             <div className="flex justify-center items-center h-64 text-zinc-500">Use filters to generate a report.</div>
        ) : (
            <>
                {activeTab === 'supplier' && (
                    <ProfitTable 
                        title="Supplier Profit" 
                        columnName="Supplier" 
                        data={reportData.supplierStats} 
                    />
                )}
                {activeTab === 'category' && (
                    <ProfitTable 
                        title="Category Performance" 
                        columnName="Category" 
                        data={reportData.categoryStats} 
                    />
                )}
                {activeTab === 'charts' && (
                    <CostCharts 
                        supplierStats={reportData.supplierStats} 
                        categoryStats={reportData.categoryStats} 
                    />
                )}
                {activeTab === 'stock' && (
                    <StockAnalysisChart 
                        data={reportData.stockChartData} 
                    />
                )}
            </>
        )}
      </div>



      {toast && (
        <Toast 
            message={toast.message} 
            type={toast.type} 
            onClose={() => setToast(null)} 
        />
      )}
    </div>
  )
}
