import { Suspense } from 'react'
import { getSuppliers } from '@/app/actions/suppliers'
import { getCategories } from '@/app/actions/categories'
import { getProducts } from '@/app/actions/products'
import ProfitLossClient from '../components/ProfitLossClient'

export const dynamic = 'force-dynamic'

export default async function ProfitReportPage() {
  const [suppliersRes, categoriesRes, productsRes] = await Promise.all([
    getSuppliers(),
    getCategories(),
    getProducts()
  ])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">Profit & Cost Report</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Analyze profit margins and cost distribution</p>
      </div>

      <Suspense fallback={<div>Loading options...</div>}>
         <ProfitLossClient 
            suppliers={suppliersRes.suppliers || []} 
            categories={categoriesRes.categories || []}
            products={productsRes.products || []}
         />
      </Suspense>
    </div>
  )
}
