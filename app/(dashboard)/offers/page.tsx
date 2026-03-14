import { getProductSelectOptions } from '@/app/actions/products'
import { getCategorySelectOptions } from '@/app/actions/categories'
import OffersTable from './components/OffersTable'

export const dynamic = 'force-dynamic'

export default async function OffersPage() {
  const { products } = await getProductSelectOptions({ limit: 2000 })
  const { categories } = await getCategorySelectOptions({ limit: 2000 })

  return (
    <div className="h-full flex flex-col space-y-6">
      <OffersTable products={products || []} categories={categories || []} />
    </div>
  )
}
