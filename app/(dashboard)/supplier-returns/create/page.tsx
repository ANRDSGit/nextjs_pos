import Link from 'next/link'
import { getSuppliers } from '@/app/actions/suppliers'
import SupplierReturnForm from '@/app/(dashboard)/supplier-returns/components/SupplierReturnForm'

export const dynamic = 'force-dynamic'

export default async function CreateSupplierReturnPage() {
  const suppliersRes = await getSuppliers({ page: 1, limit: 200, search: '' })
  const suppliers = (suppliersRes as any).success ? ((suppliersRes as any).suppliers ?? []) : []

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="mb-2">
            <Link href="/supplier-returns" className="text-sm text-emerald-600 hover:text-emerald-500">
              ← Back to Supplier Returns
            </Link>
          </div>
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">New Supplier Return</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Create a supplier return draft, then post to reduce stock</p>
        </div>
      </div>

      <SupplierReturnForm suppliers={suppliers.map((s: any) => ({ id: Number(s.id), name: String(s.name) }))} />
    </div>
  )
}
