import GRNsTable from './components/GRNsTable'
import { getGRNStats } from '@/app/actions/grn'
import { getSuppliers } from '@/app/actions/suppliers'

export const dynamic = 'force-dynamic'

export default async function GRNsPage() {
  const [stats, suppliersRes] = await Promise.all([
    getGRNStats(),
    getSuppliers({ page: 1, limit: 500, search: '' }),
  ])

  const suppliers = suppliersRes.success
    ? ((suppliersRes as any).suppliers ?? []).map((s: any) => ({ id: Number(s.id), name: String(s.name) }))
    : []

  return (
    <div className="h-full flex flex-col gap-5 p-4 sm:p-6">
      <GRNsTable stats={stats} suppliers={suppliers} />
    </div>
  )
}
