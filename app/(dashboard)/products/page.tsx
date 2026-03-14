import { prisma } from '@/lib/prisma'
import { serializeData } from '@/lib/utils'
import ProductsTable from './components/ProductsTable'
import { getProductStats } from '@/app/actions/products'

export const dynamic = 'force-dynamic'

async function getCategories() {
  const categories = await prisma.product_categories.findMany({
    where: { is_active: true },
    select: { id: true, name: true },
    orderBy: { name: 'asc' }
  })
  return serializeData(categories)
}

export default async function ProductsPage() {
  const categories = await getCategories()
  const statsRes = await getProductStats()
  const stats = statsRes.success && statsRes.stats ? statsRes.stats : null

  return (
      <div className="h-full flex flex-col space-y-6">
        <ProductsTable categories={categories} stats={stats} />
      </div>
  )
}

