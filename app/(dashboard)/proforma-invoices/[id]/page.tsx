import { notFound } from 'next/navigation'

import { prisma } from '@/lib/prisma'
import { getProformaInvoice } from '@/app/actions/proforma-invoices'
import ProformaInvoiceDetail from './ProformaInvoiceDetail'

export default async function ProformaInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id: idParam } = await params
  const id = Number.parseInt(idParam, 10)
  if (!Number.isFinite(id) || id < 1) notFound()

  const result = await getProformaInvoice(id)
  if (!result.header) notFound()

  const customers = await prisma.customers.findMany({
    where: { is_active: true },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, phone: true },
    take: 1000,
  })

  return (
    <ProformaInvoiceDetail
      header={result.header}
      items={result.items}
      customers={customers.map((c) => ({ id: Number(c.id), name: c.name, phone: c.phone }))}
    />
  )
}
