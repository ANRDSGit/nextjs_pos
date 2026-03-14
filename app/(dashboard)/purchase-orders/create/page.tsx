import { prisma } from '@/lib/prisma'
import CreatePurchaseOrderClient from './CreatePurchaseOrderClient'

export default async function CreatePurchaseOrderPage() {
  const suppliers = await prisma.$queryRawUnsafe<Array<{ id: number; name: string }>>(
    'SELECT id, name FROM tbl_suppliers WHERE is_active = 1 ORDER BY name'
  )

  return <CreatePurchaseOrderClient suppliers={suppliers} />
}
