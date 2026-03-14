import { prisma } from '@/lib/prisma'
import ProformaInvoiceForm from '../components/ProformaInvoiceForm'

export const dynamic = 'force-dynamic'

export default async function CreateProformaInvoicePage() {
  const customers = await prisma.customers.findMany({
    where: { is_active: true },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, phone: true },
    take: 1000,
  })

  return (
    <ProformaInvoiceForm customers={customers.map((c) => ({ id: Number(c.id), name: c.name, phone: c.phone }))} />
  )
}
