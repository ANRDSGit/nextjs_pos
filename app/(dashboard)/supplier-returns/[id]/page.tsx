import Link from 'next/link'
import { getSupplierReturn } from '@/app/actions/supplier-returns'
import SupplierReturnDetail from './SupplierReturnDetail'

export const dynamic = 'force-dynamic'

export default async function SupplierReturnDetailPage({ params }: { params: Promise<{ id: string }> | { id: string } }) {
  const resolvedParams = params instanceof Promise ? await params : params
  const returnId = Number(resolvedParams.id)

  if (!Number.isFinite(returnId) || returnId <= 0) {
    return (
      <div className="p-6">
        <div className="mb-4">
          <Link href="/supplier-returns" className="text-sm text-emerald-600 hover:text-emerald-500">
            ← Back to Supplier Returns
          </Link>
        </div>
        <div className="rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-4 text-zinc-700 dark:text-zinc-300">
          Invalid supplier return id.
        </div>
      </div>
    )
  }

  const res = await getSupplierReturn(returnId)
  if (!res || !res.header) {
    return (
      <div className="p-6">
        <div className="mb-4">
          <Link href="/supplier-returns" className="text-sm text-emerald-600 hover:text-emerald-500">
            ← Back to Supplier Returns
          </Link>
        </div>
        <div className="rounded border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-4 text-red-700 dark:text-red-300">
          Failed to load supplier return.
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">
      <div className="mb-2">
        <Link href="/supplier-returns" className="inline-flex items-center gap-1.5 text-sm font-medium text-orange-600 dark:text-orange-400 hover:text-orange-500 dark:hover:text-orange-300 transition-colors">
          ← Back to Supplier Returns
        </Link>
      </div>

      <SupplierReturnDetail header={res.header} items={res.items} />
    </div>
  )
}
