export interface Supplier {
  id: number
  name: string
}

export interface Category {
  id: number
  name: string
}

export interface Product {
  id: number
  name: string
}

export interface ReportData {
  supplierStats: Record<string, { sales: number; cost: number; profit: number }>
  categoryStats: Record<string, { sales: number; cost: number; profit: number }>
  stockChartData: Array<{ date: string; totalCost: number; profitNoOffer: number; profitWithOffer: number }>
}
