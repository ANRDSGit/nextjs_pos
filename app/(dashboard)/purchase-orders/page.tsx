import { getPurchaseOrders } from '@/app/actions/purchase-orders'
import { prisma } from '@/lib/prisma'
import PurchaseOrderClient from './PurchaseOrderClient'

export default async function PurchaseOrdersPage() {
  const [result, suppliers] = await Promise.all([
    getPurchaseOrders({ limit: 100 }),
    prisma.$queryRawUnsafe<Array<{ id: number; name: string }>>(
      'SELECT id, name FROM tbl_suppliers WHERE is_active = 1 ORDER BY name'
    ),
  ])

  return <PurchaseOrderClient orders={result.data} suppliers={suppliers} />
}
