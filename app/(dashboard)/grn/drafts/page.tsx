import GRNDraftsTable from './components/GRNDraftsTable'

export const dynamic = 'force-dynamic'

export default function GRNDraftsPage() {
  return (
    <div className="h-full flex flex-col p-4 sm:p-6">
      <div className="flex-1 min-h-0">
        <GRNDraftsTable />
      </div>
    </div>
  )
}
