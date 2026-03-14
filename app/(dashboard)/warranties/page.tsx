import WarrantiesTable from './components/WarrantiesTable'

export const dynamic = 'force-dynamic'

export default function WarrantiesPage() {
  return (
    <div className="h-full flex flex-col p-6 space-y-8">
      <WarrantiesTable scope="active" title="Active Warranties" />
      <WarrantiesTable scope="expired" title="Expired / Claimed Warranties" />
    </div>
  )
}
