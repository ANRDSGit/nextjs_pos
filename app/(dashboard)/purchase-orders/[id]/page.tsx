import { getPurchaseOrder } from '@/app/actions/purchase-orders'
import PurchaseOrderDetail from './PurchaseOrderDetail'
import { notFound } from 'next/navigation'

export default async function PurchaseOrderPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id: idParam } = await params
  const id = Number.parseInt(idParam, 10)
  
  if (isNaN(id)) {
    notFound()
  }

  let result: Awaited<ReturnType<typeof getPurchaseOrder>>
  try {
    result = await getPurchaseOrder(id)
  } catch (error) {
    console.error('Error loading purchase order:', error)
    notFound()
  }

  if (!result.header) {
    notFound()
  }

  return <PurchaseOrderDetail header={result.header} items={result.items} />
}
