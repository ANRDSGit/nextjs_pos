import { getSuppliers } from '@/app/actions/suppliers'
import { getCategorySelectOptions } from '@/app/actions/categories'
import GRNCreateForm from '../components/GRNCreateForm'

export const dynamic = 'force-dynamic'

export default async function CreateGRNPage() {
  const [suppliersRes, categoriesRes] = await Promise.all([
    getSuppliers({ page: 1, limit: 500, search: '' }),
    getCategorySelectOptions({ limit: 1000 }),
  ])

  const suppliers = suppliersRes.success
    ? ((suppliersRes as any).suppliers ?? []).map((s: any) => ({ id: Number(s.id), name: String(s.name) }))
    : []

  const categories = (categoriesRes as any)?.success
    ? ((categoriesRes as any).categories ?? []).map((c: any) => ({ id: Number(c.id), name: String(c.name) }))
    : []

  return <GRNCreateForm suppliers={suppliers} initialCategories={categories} />
}
