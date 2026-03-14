'use client'

import { Package, BarChart3, ShoppingCart, Wallet } from 'lucide-react'
import StatCard from '@/components/Dashboard/StatCard'

interface DashboardStatsProps {
    stats: {
        totalProducts: number | string
        activeProducts: number | string
        todaySales: number | string
        todayProfit: number | string
    } | null
}

function toFiniteNumber(value: unknown, fallback = 0): number {
    if (value === null || value === undefined) return fallback
    if (typeof value === 'number') return Number.isFinite(value) ? value : fallback
    if (typeof value === 'string') {
        const normalized = value.replace(/[^0-9.-]/g, '')
        if (!normalized || normalized === '-' || normalized === '.' || normalized === '-.') return fallback
        const num = Number(normalized)
        return Number.isFinite(num) ? num : fallback
    }

    try {
        const asString = String(value)
        const normalized = asString.replace(/[^0-9.-]/g, '')
        const num = Number(normalized)
        return Number.isFinite(num) ? num : fallback
    } catch {
        return fallback
    }
}

export default function DashboardStats({ stats }: DashboardStatsProps) {
    const totalProducts = stats ? toFiniteNumber(stats.totalProducts) : 0
    const activeProducts = stats ? toFiniteNumber(stats.activeProducts) : 0
    const todaySales = stats ? toFiniteNumber(stats.todaySales) : 0
    const todayProfit = stats ? toFiniteNumber(stats.todayProfit) : 0

    const fmtNumber = (n: number) => (Number.isFinite(n) ? n.toLocaleString() : '0')
    const fmtCurrency = (n: number) => `Rs. ${fmtNumber(n)}`

    const metrics = stats ? [
        { 
            name: 'Total Products', 
            value: fmtNumber(totalProducts), 
            icon: Package, 
            color: 'blue' as const,
        },
        { 
            name: 'Active Products', 
            value: fmtNumber(activeProducts), 
            icon: BarChart3, 
            color: 'purple' as const,
        },
        { 
            name: "Today's Sales", 
            value: fmtCurrency(todaySales), 
            icon: ShoppingCart, 
            color: 'emerald' as const,
        },
        { 
            name: "Today's Profit", 
            value: fmtCurrency(todayProfit), 
            icon: Wallet, 
            color: 'amber' as const,
        },
    ] : []

    return (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {metrics.map((metric, index) => (
                <StatCard
                    key={metric.name}
                    title={metric.name}
                    value={metric.value}
                    icon={metric.icon}
                    color={metric.color}
                    index={index}
                />
            ))}
        </div>
    )
}
