import { getProducts } from '@/app/actions/products'
import StockHistoryTable from './components/StockHistoryTable'

export const dynamic = 'force-dynamic'

export default async function StockHistoryPage() {
  const { products } = await getProducts({ limit: 100 }) // Fetch products for filter
  
  return (
    <div className="h-full flex flex-col p-6 dark:bg-black">
      <div className="flex-1 min-h-0">
         <StockHistoryTable products={products || []} />
      </div>
    </div>
  )
}
