'use client'

import { useState } from 'react'

import { Supplier, Category, Product } from '../types'
import MultiSelect, { Option } from '@/components/ui/MultiSelect'

interface ReportFiltersProps {
  onFilter: (filters: FilterState) => void
  suppliers: Supplier[]
  categories: Category[]
  products: Product[]
  isLoading?: boolean
}

export interface FilterState {
  startDate: string
  endDate: string
  supplierIds: string[]
  categoryIds: string[]
  productIds: string[]
}

export default function ReportFilters({ onFilter, suppliers, categories, products, isLoading }: ReportFiltersProps) {
  const [filters, setFilters] = useState<FilterState>({
    startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0], // First day of month
    endDate: new Date().toISOString().split('T')[0],
    supplierIds: [],
    categoryIds: [],
    productIds: []
  })

  // Format options for MultiSelect
  const supplierOptions: Option[] = suppliers.map(s => ({ value: s.id.toString(), label: s.name }))
  const categoryOptions: Option[] = categories.map(c => ({ value: c.id.toString(), label: c.name }))
  const productOptions: Option[] = products.map(p => ({ value: p.id.toString(), label: p.name }))

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFilters(prev => ({ ...prev, [name]: value }))
  }

  const handleMultiSelectChange = (name: keyof FilterState, selected: (string | number)[]) => {
      setFilters(prev => ({ ...prev, [name]: selected as string[] }))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onFilter(filters)
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white dark:bg-zinc-900 p-4 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700 space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <div>
          <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">Start Date</label>
          <input 
            type="date" 
            name="startDate"
            value={filters.startDate}
            onChange={handleChange}
            className="w-full rounded-md border-zinc-300 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white p-2 border text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">End Date</label>
          <input 
            type="date" 
            name="endDate"
            value={filters.endDate}
            onChange={handleChange}
            className="w-full rounded-md border-zinc-300 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white p-2 border text-sm"
          />
        </div>
        <div>
           <MultiSelect 
             label="Suppliers"
             options={supplierOptions}
             selected={filters.supplierIds}
             onChange={(selected) => handleMultiSelectChange('supplierIds', selected)}
             placeholder="All Suppliers"
           />
        </div>
        <div>
            <MultiSelect 
             label="Categories"
             options={categoryOptions}
             selected={filters.categoryIds}
             onChange={(selected) => handleMultiSelectChange('categoryIds', selected)}
             placeholder="All Categories"
           />
        </div>
        <div>
           <MultiSelect 
             label="Products"
             options={productOptions}
             selected={filters.productIds}
             onChange={(selected) => handleMultiSelectChange('productIds', selected)}
             placeholder="All Products"
           />
        </div>
      </div>
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isLoading}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-50"
        >
          {isLoading ? 'Generating...' : 'Generate Report'}
        </button>
      </div>
    </form>
  )
}
