import Link from 'next/link'
import { ArrowLeftIcon } from '@heroicons/react/24/outline'

import { prisma } from '@/lib/prisma'
import QuotationForm from '../components/QuotationForm'

export default async function CreateQuotationPage() {
  const customers = await prisma.customers.findMany({
    where: { is_active: true },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, phone: true },
    take: 1000,
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/quotations" className="p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors">
          <ArrowLeftIcon className="w-5 h-5 text-zinc-600 dark:text-zinc-400" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">Create Quotation</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Create a new customer quotation</p>
        </div>
      </div>

      <QuotationForm customers={customers.map((c) => ({ id: Number(c.id), name: c.name, phone: c.phone }))} />
    </div>
  )
}
