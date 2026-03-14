import { getProformaInvoices } from '@/app/actions/proforma-invoices'
import ProformaInvoiceClient from './ProformaInvoiceClient'

export const dynamic = 'force-dynamic'

export default async function ProformaInvoicesPage() {
  const result = await getProformaInvoices({ limit: 100 })
  return <ProformaInvoiceClient invoices={result.data} meta={result.meta} />
}
