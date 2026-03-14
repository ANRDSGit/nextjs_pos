import SuppliersTable from './components/SuppliersTable'

export default function SuppliersPage() {
  return (
    <div className="h-full flex flex-col p-6">
      <div className="flex-1 min-h-0">
          <SuppliersTable />
      </div>
    </div>
  )
}
