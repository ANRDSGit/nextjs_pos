'use client'

import OrdersTable from './components/OrdersTable'
import { motion } from 'motion/react'

export default function OrdersPage() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
      className="h-full flex flex-col p-4 md:p-6 dark:bg-black"
    >
      <div className="flex-1 min-h-0">
        <OrdersTable />
      </div>
    </motion.div>
  )
}
