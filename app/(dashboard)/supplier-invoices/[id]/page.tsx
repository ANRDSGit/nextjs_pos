import Link from 'next/link'
import { getSupplierInvoice } from '@/app/actions/supplier-invoices'
import SupplierInvoiceDetail from './SupplierInvoiceDetail'

export const dynamic = 'force-dynamic'

export default async function SupplierInvoiceDetailPage({ params }: { params: Promise<{ id: string }> | { id: string } }) {
  const resolvedParams = params instanceof Promise ? await params : params
  const invoiceId = Number(resolvedParams.id)

  if (!Number.isFinite(invoiceId) || invoiceId <= 0) {
    return (
      <div className="p-6">
        <div className="mb-4">
          <Link href="/supplier-invoices" className="inline-flex items-center gap-1.5 text-sm font-medium text-violet-600 hover:text-violet-700 dark:text-violet-400 transition-colors">
            ← Back to Supplier Invoices
          </Link>
        </div>
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-4 text-zinc-700 dark:text-zinc-300">
          Invalid supplier invoice id.
        </div>
      </div>
    )
  }

  const res = await getSupplierInvoice(invoiceId)
  if (!res || !res.header) {
    return (
      <div className="p-6">
        <div className="mb-4">
          <Link href="/supplier-invoices" className="inline-flex items-center gap-1.5 text-sm font-medium text-violet-600 hover:text-violet-700 dark:text-violet-400 transition-colors">
            ← Back to Supplier Invoices
          </Link>
        </div>
        <div className="rounded-2xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-4 text-red-700 dark:text-red-300">
          Failed to load supplier invoice.
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 dark:bg-black">
      <SupplierInvoiceDetail header={res.header} items={res.items} charges={res.charges} linkedPurchaseOrders={res.linked_purchase_orders} />
    </div>
  )
}
