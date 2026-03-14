interface ProfitTableProps {
  title: string
  columnName: string
  data: Record<string, { sales: number; cost: number; profit: number }>
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export default function ProfitTable({ title, columnName, data }: ProfitTableProps) {
  const hasData = Object.keys(data).length > 0

  return (
    <div className="bg-white dark:bg-zinc-900 rounded-xl shadow-sm border border-zinc-200 dark:border-zinc-700 overflow-hidden">
      {/* <div className="p-4 border-b border-zinc-200 dark:border-zinc-700">
        <h3 className="text-lg font-semibold text-zinc-900 dark:text-white">{title}</h3>
      </div> */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="text-xs text-zinc-700 uppercase bg-zinc-50 dark:bg-zinc-800 dark:text-zinc-400">
            <tr>
              <th className="px-6 py-3">{columnName}</th>
              <th className="px-6 py-3 text-right">Total Sales</th>
              <th className="px-6 py-3 text-right">Total Cost</th>
              <th className="px-6 py-3 text-right">Gross Profit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-700">
            {!hasData ? (
              <tr>
                <td colSpan={4} className="px-6 py-8 text-center text-zinc-500">
                  No data available for the selected period
                </td>
              </tr>
            ) : (
                Object.entries(data).map(([name, stats]) => (
                <tr key={name} className="bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                  <td className="px-6 py-4 font-medium text-zinc-900 dark:text-white whitespace-nowrap">
                    {name}
                  </td>
                  <td className="px-6 py-4 text-right">
                    {stats.sales.toFixed(2)}
                  </td>
                  <td className="px-6 py-4 text-right">
                    {stats.cost.toFixed(2)}
                  </td>
                  <td className={`px-6 py-4 text-right font-medium ${stats.profit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {stats.profit.toFixed(2)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
