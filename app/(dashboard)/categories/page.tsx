import CategoriesTable from './components/CategoriesTable'
import { getCategoryStats } from '@/app/actions/categories'

export const dynamic = 'force-dynamic'

export default async function CategoriesPage() {
  const statsRes = await getCategoryStats()
  const stats = statsRes.success && statsRes.stats ? statsRes.stats : null

  return (
    <div className="h-full flex flex-col space-y-6">
      <CategoriesTable stats={stats} />
    </div>
  )
}
