import { getDashboardStats, getSalesChartData, getTopItems, getRecentSales } from '@/app/actions/dashboard'
import DashboardStats from '@/components/Dashboard/DashboardStats'
import SalesChart from '@/components/Dashboard/SalesChart'
import TopItemsChart from '@/components/Dashboard/TopItemsChart'
import RecentSalesTable from '@/components/Dashboard/RecentSalesTable'
import DashboardHeader from '@/components/Dashboard/DashboardHeader'

// Force dynamic rendering - don't try to build this at build time
export const dynamic = 'force-dynamic'
export const revalidate = 0

export default async function DashboardPage() {
  const [
    statsRes,
    salesChartRes,
    topProductsRes,
    topCategoriesRes,
    recentSalesRes
  ] = await Promise.all([
     getDashboardStats(),
     getSalesChartData('monthly'),
     getTopItems('products'),
     getTopItems('categories'),
     getRecentSales(5)
  ])
  
  const stats = statsRes.success && statsRes.stats ? statsRes.stats : null
  

  return (
    <div className="space-y-8 pb-8">
      {/* Animated Header */}
      <DashboardHeader />

      {/* Stats Grid */}
      <DashboardStats stats={stats} />

      {/* Main Charts Area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-[420px]">
              <SalesChart initialData={salesChartRes.success ? salesChartRes.data : []} />
          </div>
          <div className="h-[420px]">
              <TopItemsChart 
                  type="products" 
                  title="Top Products" 
                  initialData={topProductsRes.success ? topProductsRes.data : []}
              /> 
          </div>
      </div>

      {/* Secondary Charts & Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 h-[420px]">
              <TopItemsChart 
                  type="categories" 
                  title="Top Categories"
                  initialData={topCategoriesRes.success ? topCategoriesRes.data : []} 
              />
          </div>
          <div className="lg:col-span-2">
              <RecentSalesTable initialData={recentSalesRes.success ? recentSalesRes.data : []} />
          </div>
      </div>
    </div>
  )
}
