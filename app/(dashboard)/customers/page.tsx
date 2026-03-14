import CustomersTable from './components/CustomersTable'

export const dynamic = 'force-dynamic'

export default function CustomersPage() {
  return (
    <div className="h-full flex flex-col p-6">
      <div className="flex-1 min-h-0">
        <CustomersTable />
      </div>
    </div>
  )
}
