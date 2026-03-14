'use client'

import { useRouter } from 'next/navigation'
import PurchaseOrderFormModal from '../components/PurchaseOrderForm'

export default function CreatePurchaseOrderClient({
  suppliers,
}: {
  suppliers: Array<{ id: number; name: string }>
}) {
  const router = useRouter()

  return (
    <PurchaseOrderFormModal
      isOpen
      suppliers={suppliers}
      onClose={() => router.push('/purchase-orders')}
    />
  )
}
