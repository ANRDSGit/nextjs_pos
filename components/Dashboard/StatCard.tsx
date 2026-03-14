'use client'

import { motion, useMotionValue, useTransform, animate } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { TrendingUp, TrendingDown } from 'lucide-react'

interface StatCardProps {
  title: string
  value: string
  icon: React.ElementType
  trend?: {
    value: number
    label: string
    positive: boolean
  }
  color?: 'emerald' | 'blue' | 'purple' | 'amber'
  index?: number
}

const colorConfig = {
  emerald: {
    gradient: 'from-emerald-500 to-teal-400',
    iconBg: 'bg-emerald-500/10 dark:bg-emerald-400/10',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
    ring: 'ring-emerald-500/20',
    glow: 'shadow-emerald-500/5',
    accent: 'text-emerald-600 dark:text-emerald-400',
    bar: 'bg-emerald-500',
  },
  blue: {
    gradient: 'from-blue-500 to-cyan-400',
    iconBg: 'bg-blue-500/10 dark:bg-blue-400/10',
    iconColor: 'text-blue-600 dark:text-blue-400',
    ring: 'ring-blue-500/20',
    glow: 'shadow-blue-500/5',
    accent: 'text-blue-600 dark:text-blue-400',
    bar: 'bg-blue-500',
  },
  purple: {
    gradient: 'from-purple-500 to-pink-400',
    iconBg: 'bg-purple-500/10 dark:bg-purple-400/10',
    iconColor: 'text-purple-600 dark:text-purple-400',
    ring: 'ring-purple-500/20',
    glow: 'shadow-purple-500/5',
    accent: 'text-purple-600 dark:text-purple-400',
    bar: 'bg-purple-500',
  },
  amber: {
    gradient: 'from-amber-500 to-orange-400',
    iconBg: 'bg-amber-500/10 dark:bg-amber-400/10',
    iconColor: 'text-amber-600 dark:text-amber-400',
    ring: 'ring-amber-500/20',
    glow: 'shadow-amber-500/5',
    accent: 'text-amber-600 dark:text-amber-400',
    bar: 'bg-amber-500',
  },
}

function AnimatedCounter({ value }: { value: string }) {
  const [displayValue, setDisplayValue] = useState(value)
  
  useEffect(() => {
    const numericMatch = value.match(/([\d,]+)/)
    if (!numericMatch) {
      setDisplayValue(value)
      return
    }
    
    const target = parseInt(numericMatch[1].replace(/,/g, ''), 10)
    if (isNaN(target)) {
      setDisplayValue(value)
      return
    }

    const motionVal = { current: 0 }
    const controls = animate(motionVal, { current: target }, {
      duration: 1.5,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        const raw = typeof latest === 'number' ? latest : (latest as any)?.current
        const safeRaw = typeof raw === 'number' && Number.isFinite(raw) ? raw : 0
        const num = Math.round(safeRaw).toLocaleString()
        setDisplayValue(value.replace(numericMatch[1], num))
      },
    })

    return () => controls.stop()
  }, [value])

  return <span>{displayValue}</span>
}

export default function StatCard({ title, value, icon: Icon, trend, color = 'emerald', index = 0 }: StatCardProps) {
  const config = colorConfig[color]

  return (
    <motion.div
      initial={{ opacity: 0, y: 30, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ 
        duration: 0.5, 
        delay: index * 0.1, 
        ease: [0.22, 1, 0.36, 1] 
      }}
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
      className={`group relative bg-white dark:bg-zinc-900/80 overflow-hidden rounded-2xl border border-zinc-200 dark:border-zinc-700 shadow-sm ${config.glow} hover:shadow-lg transition-shadow duration-300`}
    >
      {/* Top gradient accent bar */}
      <div className={`h-1 bg-gradient-to-r ${config.gradient}`} />

      <div className="p-5 pt-4">
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-medium text-zinc-500 dark:text-zinc-400 tracking-wide uppercase mb-2">
              {title}
            </p>
            <div className={`text-2xl font-bold text-zinc-900 dark:text-white tabular-nums`}>
              {value === '****' ? (
                <span className="tracking-widest text-zinc-400 dark:text-zinc-600">****</span>
              ) : (
                <AnimatedCounter value={value} />
              )}
            </div>
          </div>
          
          <motion.div
            initial={{ scale: 0, rotate: -45 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ delay: index * 0.1 + 0.3, type: 'spring', stiffness: 200, damping: 15 }}
            className={`flex-shrink-0 p-3 rounded-xl ${config.iconBg} group-hover:scale-110 transition-transform duration-300`}
          >
            <Icon className={`h-5 w-5 ${config.iconColor}`} aria-hidden="true" />
          </motion.div>
        </div>

        {trend && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: index * 0.1 + 0.5 }}
            className="mt-3 flex items-center gap-1.5"
          >
            <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
              trend.positive 
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' 
                : 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400'
            }`}>
              {trend.positive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {trend.value}%
            </span>
            <span className="text-xs text-zinc-400 dark:text-zinc-500">{trend.label}</span>
          </motion.div>
        )}
      </div>
    </motion.div>
  )
}
