import Link from 'next/link'
import { getGRN, type GRNHeader, type GRNItemRow } from '@/app/actions/grn'
import {
  ArrowLeft,
  Package,
  Calendar,
  CheckCircle2,
  Clock,
  Truck,
  Hash,
  AlertTriangle,
  FileText,
  Layers,
  DollarSign,
  BarChart3,
  User,
  ClipboardList,
  Box,
} from 'lucide-react'

/* ------------------------------------------------------------------ */
/*  Helpers                                                           */
/* ------------------------------------------------------------------ */

function formatDateTime(value: any) {
  if (!value) return '-'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return String(value)
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function formatDate(value: any) {
  if (!value) return '-'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return String(value)
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

function money(value: any) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '-'
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function StatusBadge({ status }: { status: string }) {
  const s = String(status || '').toUpperCase()
  const isComplete = s === 'COMPLETE'
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-full tracking-wide ${
        isComplete
          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
          : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
      }`}
    >
      {isComplete ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
      {isComplete ? 'Complete' : 'Partial'}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/*  Page                                                              */
/* ------------------------------------------------------------------ */

export default async function GRNDetailPage({ params }: { params: Promise<{ id: string }> | { id: string } }) {
  const resolvedParams = params instanceof Promise ? await params : params
  const { id } = resolvedParams
  const grnId = Number(id)

  /* ---- Error states ---- */
  if (!Number.isFinite(grnId) || grnId <= 0) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <Link href="/grn" className="inline-flex items-center gap-2 text-sm font-medium text-emerald-600 hover:text-emerald-500 mb-6 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to GRNs
        </Link>
        <div className="flex flex-col items-center gap-3 py-20 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-700/80">
          <p className="text-xs text-zinc-500">Please check the URL and try again.</p>
        </div>
      </div>
    )
  }

  const res = await getGRN(grnId)

  if (!res || !res.header) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <Link href="/grn" className="inline-flex items-center gap-2 text-sm font-medium text-emerald-600 hover:text-emerald-500 mb-6 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to GRNs
        </Link>
        <div className="flex flex-col items-center gap-3 py-20 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-700/80">
          <p className="text-xs text-zinc-500">The requested GRN could not be found.</p>
        </div>
      </div>
    )
  }

  const header = res.header as GRNHeader
  const items = res.items as GRNItemRow[]

  /* ---- Computed totals ---- */
  const totals = items.reduce(
    (acc, it) => {
      const received = Number(it.quantity_received || 0)
      const rejected = Number(it.quantity_rejected || 0)
      const net = Math.max(0, received - rejected)
      const cost = Number(it.unit_cost || 0)
      const price = Number(it.unit_price || 0)
      acc.received += received
      acc.rejected += rejected
      acc.net += net
      acc.totalCost += net * cost
      acc.totalSelling += net * price
      return acc
    },
    { received: 0, rejected: 0, net: 0, totalCost: 0, totalSelling: 0 },
  )

  const profitMargin = totals.totalCost > 0 ? ((totals.totalSelling - totals.totalCost) / totals.totalCost) * 100 : 0

  return (
    <div className="h-full flex flex-col gap-5 p-4 sm:p-6 max-w-[1400px] mx-auto w-full">

      {/* ---- Breadcrumb + Title ---- */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-4">
          <Link
            href="/grn"
            className="p-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-zinc-500 hover:text-emerald-600 dark:hover:text-emerald-400 hover:border-emerald-300 dark:hover:border-emerald-700 transition-all duration-200 shadow-sm"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-white tracking-tight">
                {header.grn_number || `GRN #${grnId}`}
              </h1>
              <StatusBadge status={header.status} />
            </div>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
              Received from <span className="font-medium text-zinc-700 dark:text-zinc-300">{header.supplier_name}</span>
            </p>
          </div>
        </div>
      </div>

      {/* ---- Summary Stats Bar ---- */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
        {[
          { label: 'Items', value: items.length, icon: Layers, gradient: 'from-emerald-400 to-emerald-600', iconWrap: 'bg-emerald-100 dark:bg-emerald-900/30', iconClr: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'Total Qty', value: totals.net, icon: Package, gradient: 'from-blue-400 to-blue-600', iconWrap: 'bg-blue-100 dark:bg-blue-900/30', iconClr: 'text-blue-600 dark:text-blue-400' },
          { label: 'Total Cost', value: money(totals.totalCost), icon: DollarSign, gradient: 'from-violet-400 to-violet-600', iconWrap: 'bg-violet-100 dark:bg-violet-900/30', iconClr: 'text-violet-600 dark:text-violet-400' },
          { label: 'Selling Value', value: money(totals.totalSelling), icon: BarChart3, gradient: 'from-cyan-400 to-cyan-600', iconWrap: 'bg-cyan-100 dark:bg-cyan-900/30', iconClr: 'text-cyan-600 dark:text-cyan-400' },
          { label: 'Profit Margin', value: `${profitMargin.toFixed(1)}%`, icon: BarChart3, gradient: 'from-amber-400 to-amber-600', iconWrap: 'bg-amber-100 dark:bg-amber-900/30', iconClr: 'text-amber-600 dark:text-amber-400' },
        ].map((stat) => (
          <div key={stat.label} className="relative bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-700/80 p-4 overflow-hidden shadow-sm">
            <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${stat.gradient}`} />
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${stat.iconWrap}`}>
                <stat.icon className={`w-4 h-4 ${stat.iconClr}`} />
              </div>
              <div>
                <p className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">{stat.label}</p>
                <p className="text-lg font-bold text-zinc-900 dark:text-white tabular-nums">{stat.value}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ---- Header Info Card ---- */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-700 flex items-center gap-3">
          <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-900/30">
            <FileText className="w-5 h-5 text-emerald-600 dark:text-emerald-400" strokeWidth={1.8} />
          </div>
          <h2 className="text-sm font-bold text-zinc-900 dark:text-white uppercase tracking-wider">GRN Details</h2>
        </div>
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <InfoField icon={Truck} label="Supplier" value={header.supplier_name} />
          <InfoField icon={Hash} label="GRN Number" value={header.grn_number} />
          <InfoField icon={Calendar} label="Received Date" value={formatDate(header.received_date)} />
          <InfoField icon={User} label="Received By" value={header.received_by_name ?? '-'} />
          {header.purchase_order_id && (
            <InfoField icon={ClipboardList} label="Purchase Order" value={`PO #${header.purchase_order_id}`} link={`/purchase-orders/${header.purchase_order_id}`} />
          )}
          <InfoField icon={Calendar} label="Created" value={formatDateTime(header.created_at)} />
          {header.updated_at && <InfoField icon={Calendar} label="Last Updated" value={formatDateTime(header.updated_at)} />}
        </div>
      </div>

      {/* ---- Items Table ---- */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 rounded-2xl shadow-sm overflow-hidden flex flex-col">
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-700 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-blue-100 dark:bg-blue-900/30">
              <Box className="w-5 h-5 text-blue-600 dark:text-blue-400" strokeWidth={1.8} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-zinc-900 dark:text-white uppercase tracking-wider">Items</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{items.length} product{items.length !== 1 ? 's' : ''} received</p>
            </div>
          </div>
          <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
            {totals.rejected > 0 && (
              <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="w-3.5 h-3.5" />
                {totals.rejected} rejected
              </span>
            )}
          </span>
        </div>

        <div className="overflow-auto flex-1">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50/80 dark:bg-zinc-800/60 text-zinc-600 dark:text-zinc-300 text-xs font-semibold uppercase tracking-wider border-b border-zinc-200 dark:border-zinc-700 sticky top-0 backdrop-blur-sm">
              <tr>
                <th className="px-5 py-3.5 text-left w-10">#</th>
                <th className="px-5 py-3.5 text-left">Product</th>
                <th className="px-5 py-3.5 text-left">SKU</th>
                <th className="px-5 py-3.5 text-left">Variant</th>
                <th className="px-5 py-3.5 text-right">Received</th>
                <th className="px-5 py-3.5 text-right">Rejected</th>
                <th className="px-5 py-3.5 text-right">Net Qty</th>
                <th className="px-5 py-3.5 text-right">Unit Cost</th>
                <th className="px-5 py-3.5 text-right">Selling Price</th>
                <th className="px-5 py-3.5 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-6 py-16 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="p-3 rounded-full bg-zinc-100 dark:bg-zinc-800">
                        <Package className="w-6 h-6 text-zinc-400" />
                      </div>
                      <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">No items in this GRN</p>
                    </div>
                  </td>
                </tr>
              ) : (
                items.map((it, idx) => {
                  const received = Number(it.quantity_received || 0)
                  const rejected = Number(it.quantity_rejected || 0)
                  const net = Math.max(0, received - rejected)
                  const subtotal = net * Number(it.unit_cost || 0)
                  const variantParts = [it.variant_size, it.variant_color, it.variant_material].filter(Boolean)
                  return (
                    <tr key={it.id} className="group hover:bg-emerald-50/60 dark:hover:bg-emerald-900/15 transition-colors duration-200">
                      <td className="px-5 py-3.5 text-zinc-400 tabular-nums text-xs">{idx + 1}</td>
                      <td className="px-5 py-3.5">
                        <span className="font-medium text-zinc-900 dark:text-zinc-100">{it.product_name}</span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-xs font-mono text-zinc-700 dark:text-zinc-200">
                          {it.variant_sku || '-'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-zinc-500 dark:text-zinc-400 text-xs">
                        {variantParts.length > 0
                          ? variantParts.map((part, pi) => (
                              <span key={pi}>
                                {pi > 0 && <span className="mx-1 text-zinc-300 dark:text-zinc-600">&middot;</span>}
                                {part}
                              </span>
                            ))
                          : '-'}
                      </td>
                      <td className="px-5 py-3.5 text-right tabular-nums text-zinc-700 dark:text-zinc-200">{received}</td>
                      <td className="px-5 py-3.5 text-right tabular-nums">
                        {rejected > 0 ? (
                          <span className="text-red-600 dark:text-red-400 font-medium">{rejected}</span>
                        ) : (
                          <span className="text-zinc-400">0</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right tabular-nums font-semibold text-zinc-900 dark:text-white">{net}</td>
                      <td className="px-5 py-3.5 text-right tabular-nums text-zinc-700 dark:text-zinc-200">{money(it.unit_cost)}</td>
                      <td className="px-5 py-3.5 text-right tabular-nums text-zinc-700 dark:text-zinc-200">{money(it.unit_price)}</td>
                      <td className="px-5 py-3.5 text-right tabular-nums font-semibold text-zinc-900 dark:text-white">{money(subtotal)}</td>
                    </tr>
                  )
                })
              )}
            </tbody>
            {items.length > 0 && (
              <tfoot>
                <tr className="bg-zinc-50/80 dark:bg-zinc-800/60 border-t-2 border-zinc-200 dark:border-zinc-600">
                  <td className="px-5 py-4" colSpan={4}>
                    <span className="text-sm font-bold text-zinc-900 dark:text-white uppercase tracking-wider">Grand Total</span>
                  </td>
                  <td className="px-5 py-4 text-right font-bold tabular-nums text-zinc-900 dark:text-white">{totals.received}</td>
                  <td className="px-5 py-4 text-right font-bold tabular-nums">
                    {totals.rejected > 0 ? (
                      <span className="text-red-600 dark:text-red-400">{totals.rejected}</span>
                    ) : (
                      <span className="text-zinc-400">0</span>
                    )}
                  </td>
                  <td className="px-5 py-4 text-right font-bold tabular-nums text-zinc-900 dark:text-white">{totals.net}</td>
                  <td className="px-5 py-4 text-right" colSpan={2}>
                    <div className="flex flex-col items-end gap-0.5">
                      <span className="text-xs text-zinc-500 dark:text-zinc-400">Total Cost</span>
                      <span className="text-base font-bold text-zinc-900 dark:text-white tabular-nums">{money(totals.totalCost)}</span>
                    </div>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <div className="flex flex-col items-end gap-0.5">
                      <span className="text-xs text-zinc-500 dark:text-zinc-400">Selling Value</span>
                      <span className="text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">{money(totals.totalSelling)}</span>
                    </div>
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* Item remarks summary */}
        {items.some((it) => it.remarks) && (
          <div className="border-t border-zinc-200 dark:border-zinc-700 px-5 py-4">
            <p className="text-xs font-bold text-zinc-700 dark:text-zinc-200 uppercase tracking-wider mb-3">Item Remarks</p>
            <div className="space-y-2">
              {items
                .filter((it) => it.remarks)
                .map((it) => (
                  <div key={it.id} className="flex gap-3 text-sm">
                    <span className="text-zinc-500 dark:text-zinc-400 shrink-0 font-mono text-xs">{it.variant_sku || '-'}:</span>
                    <span className="text-zinc-700 dark:text-zinc-200">{it.remarks}</span>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Sub-components                                                    */
/* ------------------------------------------------------------------ */

function InfoField({
  icon: Icon,
  label,
  value,
  link,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: string
  link?: string
}) {
  const content = (
    <div className="flex items-start gap-3 group/field">
      <div className="p-2 rounded-lg bg-zinc-100 dark:bg-zinc-800 group-hover/field:bg-emerald-50 dark:group-hover/field:bg-emerald-900/20 transition-colors duration-200">
        <Icon className="w-4 h-4 text-zinc-500 dark:text-zinc-400 group-hover/field:text-emerald-600 dark:group-hover/field:text-emerald-400 transition-colors duration-200" />
      </div>
      <div>
        <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">{label}</p>
        <p className={`text-sm font-semibold mt-0.5 ${link ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-900 dark:text-white'}`}>
          {value}
        </p>
      </div>
    </div>
  )

  if (link) {
    return (
      <Link href={link} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50 -m-2 p-2 rounded-xl transition-colors duration-200">
        {content}
      </Link>
    )
  }

  return content
}
