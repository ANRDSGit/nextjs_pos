import { getQuotations } from '@/app/actions/quotations'
import { prisma } from '@/lib/prisma'
import QuotationClient from './QuotationClient'

export default async function QuotationsPage() {
  const [result, customers] = await Promise.all([
    getQuotations({ limit: 100 }),
    prisma.customers.findMany({
      where: { is_active: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, phone: true },
      take: 1000,
    }),
  ])

  return (
    <QuotationClient
      quotations={result.data}
      customers={customers.map((c) => ({ id: Number(c.id), name: c.name, phone: c.phone }))}
    />
  )
}

