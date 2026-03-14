import { getStocks } from '@/app/actions/stocks'
import StocksTable from './StocksTable'

export const dynamic = 'force-dynamic'

export default async function StocksPage() {
  const stocks = await getStocks()

  return <StocksTable stocks={stocks} />
}
