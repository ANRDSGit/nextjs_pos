import { auth } from '@/auth'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getProduct } from '@/app/actions/products'
import ProductDetailsClient from './product-details-client'

export const dynamic = 'force-dynamic'

export default async function POSProductDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user) {
    // POS is typically authenticated; if not, route to login via middleware.
    notFound()
  }

  const { id } = await params
  const productId = Number(id)
  if (!Number.isFinite(productId)) notFound()

  const product = await getProduct(productId)
  if (!product) notFound()

  return (
    <div className="absolute inset-0 z-[100] bg-zinc-50 dark:bg-zinc-950">
      <div className="h-full flex flex-col">
        <div className="px-5 py-3 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between shadow-sm">
          <Link href="/pos" className="flex items-center gap-2 text-sm text-zinc-500 hover:text-blue-600 dark:text-zinc-400 dark:hover:text-blue-400 transition-colors duration-200 font-medium">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
            Back to POS
          </Link>
          <div className="text-xs font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">Select Variation</div>
        </div>

        <div className="flex-1 overflow-auto">
          <ProductDetailsClient product={product} />
        </div>
      </div>
    </div>
  )
}
