import { getSupplierReturns } from '@/app/actions/supplier-returns'
import { getSuppliers } from '@/app/actions/suppliers'
import SupplierReturnClient from './SupplierReturnClient'

export const dynamic = 'force-dynamic'

export default async function SupplierReturnsPage() {
  const [res, suppliersRes] = await Promise.all([
    getSupplierReturns({ page: 1, limit: 200, search: '' }),
    getSuppliers({ page: 1, limit: 200, search: '' }),
  ])

  if (!(res as any).success) {
    return (
      <div className="p-6">
        <div className="rounded border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-4 text-red-700 dark:text-red-300">
          {(res as any).error || 'Failed to load supplier returns'}
        </div>
      </div>
    )
  }

  const suppliers = (suppliersRes as any).success
    ? ((suppliersRes as any).suppliers ?? []).map((s: any) => ({ id: Number(s.id), name: String(s.name) }))
    : []

  return (
    <div className="h-full flex flex-col p-6 dark:bg-black">
      <div className="flex-1 min-h-0">
        <SupplierReturnClient
          returns={(res as any).returns ?? []}
          suppliers={suppliers}
        />
      </div>
    </div>
  )
}
