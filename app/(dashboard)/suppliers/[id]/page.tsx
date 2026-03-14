import SupplierProductsClient from './components/SupplierProductsClient'

export default async function SupplierDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="h-full flex flex-col p-6 dark:bg-black">
      <div className="flex-1 min-h-0">
        <SupplierProductsClient supplierId={Number(id)} />
      </div>
    </div>
  )
}
