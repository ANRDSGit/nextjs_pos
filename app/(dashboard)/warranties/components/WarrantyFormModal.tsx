'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  X,
  ShieldCheck,
  ShieldPlus,
  Pencil,
  Package,
  User,
  CalendarDays,
  Clock,
  FileText,
  StickyNote,
  Hash,
  Loader2,
  AlertTriangle,
} from 'lucide-react'
import { createWarranty, updateWarranty } from '@/app/actions/warranties'
import { getProductSelectOptions } from '@/app/actions/products'
import { getCustomerSelectOptions } from '@/app/actions/customers'

type Option = { value: number; label: string }

type WarrantyFormValue = {
  id?: number
  warranty_number?: string | null
  product_id?: number | null
  customer_id?: number | null
  start_date?: string | null
  end_date?: string | null
  status?: string | null
  claimed_at?: string | null
  sale_reference?: string | null
  notes?: string | null
}

interface Props {
  isOpen: boolean
  onClose: () => void
  warranty?: WarrantyFormValue | null
}

function toStringOrEmpty(value: unknown): string {
  return value == null ? '' : String(value)
}

function toDateInputValue(value: unknown): string {
  if (!value) return ''
  const str = String(value)
  return str.length >= 10 ? str.slice(0, 10) : ''
}

const inputClass =
  'w-full px-4 py-2.5 border border-zinc-200 dark:border-zinc-700 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 outline-none transition-all duration-200'

const textareaClass =
  'w-full px-4 py-2.5 border border-zinc-200 dark:border-zinc-700 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 outline-none transition-all duration-200 resize-none'

export default function WarrantyFormModal({ isOpen, onClose, warranty }: Props) {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [products, setProducts] = useState<Option[]>([])
  const [customers, setCustomers] = useState<Option[]>([])

  const isEditing = !!warranty?.id

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [onClose])

  useEffect(() => {
    if (!isOpen) return
    setError(null)

    ;(async () => {
      const res = (await getProductSelectOptions({ limit: 3000 })) as unknown
      if (typeof res !== 'object' || res == null) return
      const obj = res as Record<string, unknown>
      if (obj.success !== true || !Array.isArray(obj.products)) return

      const opts: Option[] = (obj.products as unknown[])
        .map((p) => {
          if (typeof p !== 'object' || p == null) return null
          const prod = p as Record<string, unknown>
          const id = Number(prod.id)
          const name = typeof prod.name === 'string' ? prod.name : ''
          const sku = typeof prod.sku === 'string' ? prod.sku : null
          if (!Number.isFinite(id) || id <= 0 || !name) return null
          return { value: id, label: sku ? `${name} (${sku})` : name }
        })
        .filter((o): o is Option => o != null)

      setProducts(opts)
    })()

    ;(async () => {
      const res = (await getCustomerSelectOptions({ limit: 3000, activeOnly: true })) as unknown
      if (typeof res !== 'object' || res == null) return
      const obj = res as Record<string, unknown>
      if (obj.success !== true || !Array.isArray(obj.customers)) return

      const opts: Option[] = (obj.customers as unknown[])
        .map((c) => {
          if (typeof c !== 'object' || c == null) return null
          const cust = c as Record<string, unknown>
          const id = Number(cust.id)
          const name = typeof cust.name === 'string' ? cust.name : ''
          const phone = typeof cust.phone === 'string' ? cust.phone : null
          if (!Number.isFinite(id) || id <= 0 || !name) return null
          return { value: id, label: phone ? `${name} (${phone})` : name }
        })
        .filter((o): o is Option => o != null)

      setCustomers(opts)
    })()
  }, [isOpen])

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    const formData = new FormData(e.currentTarget)

    try {
      const res = warranty?.id
        ? await updateWarranty(Number(warranty.id), formData)
        : await createWarranty(formData)

      if (res.success) {
        onClose()
      } else {
        setError((res as any).error || 'Something went wrong')
      }
    } catch {
      setError('An unexpected error occurred')
    } finally {
      setIsLoading(false)
    }
  }

  /* ─── Slide-in animation variants ─── */
  const overlayVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1 },
    exit: { opacity: 0 },
  }

  const panelVariants = {
    hidden: { x: '100%', opacity: 0.5 },
    visible: {
      x: 0,
      opacity: 1,
      transition: { type: 'spring' as const, stiffness: 300, damping: 30, mass: 0.8 },
    },
    exit: {
      x: '100%',
      opacity: 0,
      transition: { type: 'spring' as const, stiffness: 400, damping: 35 },
    },
  }

  const formItemVariants = {
    hidden: { opacity: 0, x: 30 },
    visible: (i: number) => ({
      opacity: 1,
      x: 0,
      transition: { type: 'spring' as const, stiffness: 300, damping: 24, delay: 0.15 + i * 0.04 },
    }),
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          {/* Backdrop */}
          <motion.div
            variants={overlayVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            transition={{ duration: 0.2 }}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Slide-in Panel */}
          <motion.div
            variants={panelVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="absolute top-0 right-0 h-full w-full max-w-lg bg-white dark:bg-zinc-900 shadow-2xl shadow-black/20 flex flex-col"
          >
            {/* Panel Header */}
            <div className="relative overflow-hidden">
              <div className={`px-6 py-5 bg-gradient-to-r ${isEditing ? 'from-amber-500 via-orange-500 to-red-500' : 'from-emerald-500 via-teal-500 to-cyan-500'}`}>
                <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wNSI+PHBhdGggZD0iTTM2IDM0djItSDJ2LTJoMzR6bTAtMzBoMnYyOGgtMlY0em0tNCA0aDJ2MjRoLTJWOHptLTQgNGgydjE2aC0yVjEyem0tNCAwaDJ2MTZoLTJWMTJ6Ii8+PC9nPjwvZz48L3N2Zz4=')] opacity-30" />
                <div className="relative flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <motion.div
                      initial={{ scale: 0, rotate: -180 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', delay: 0.2, stiffness: 200 }}
                      className="p-2.5 rounded-xl bg-white/15 backdrop-blur-sm"
                    >
                      {isEditing ? (
                        <Pencil className="w-5 h-5 text-white" strokeWidth={2} />
                      ) : (
                        <ShieldPlus className="w-5 h-5 text-white" strokeWidth={2} />
                      )}
                    </motion.div>
                    <div>
                      <motion.h3
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.15 }}
                        className="text-lg font-bold text-white"
                      >
                        {isEditing ? 'Edit Warranty' : 'New Warranty'}
                      </motion.h3>
                      <motion.p
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.25 }}
                        className="text-white/70 text-xs mt-0.5"
                      >
                        {isEditing ? `Editing ${warranty?.warranty_number}` : 'Register a new product warranty'}
                      </motion.p>
                    </div>
                  </div>
                  <motion.button
                    whileHover={{ scale: 1.1, rotate: 90 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={onClose}
                    className="p-2 rounded-xl bg-white/10 hover:bg-white/20 backdrop-blur-sm transition-colors"
                  >
                    <X className="w-5 h-5 text-white" />
                  </motion.button>
                </div>
              </div>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
              <div className="p-6 space-y-5">
                {/* Error */}
                <AnimatePresence>
                  {error && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="flex items-center gap-2.5 p-3.5 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-red-700 dark:text-red-300 text-sm">
                        <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                        {error}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Warranty Number */}
                <motion.div custom={0} variants={formItemVariants} initial="hidden" animate="visible" className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                    <Hash className="w-3 h-3 text-emerald-500" />
                    Warranty Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="warranty_number"
                    required
                    defaultValue={toStringOrEmpty(warranty?.warranty_number)}
                    className={inputClass}
                    placeholder="e.g. WRN-2026-001"
                  />
                </motion.div>

                {/* Product */}
                <motion.div custom={1} variants={formItemVariants} initial="hidden" animate="visible" className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                    <Package className="w-3 h-3 text-blue-500" />
                    Product <span className="text-red-500">*</span>
                  </label>
                  <select
                    name="product_id"
                    required
                    defaultValue={toStringOrEmpty(warranty?.product_id)}
                    className={inputClass}
                  >
                    <option value="">Select product</option>
                    {products.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </motion.div>

                {/* Customer */}
                <motion.div custom={2} variants={formItemVariants} initial="hidden" animate="visible" className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                    <User className="w-3 h-3 text-purple-500" />
                    Customer
                  </label>
                  <select
                    name="customer_id"
                    defaultValue={toStringOrEmpty(warranty?.customer_id)}
                    className={inputClass}
                  >
                    <option value="">No customer</option>
                    {customers.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </motion.div>

                {/* Dates */}
                <motion.div custom={3} variants={formItemVariants} initial="hidden" animate="visible" className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                      <CalendarDays className="w-3 h-3 text-teal-500" />
                      Start Date <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      name="start_date"
                      required
                      defaultValue={toDateInputValue(warranty?.start_date)}
                      className={inputClass}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                      <Clock className="w-3 h-3 text-amber-500" />
                      End Date
                    </label>
                    <input
                      type="date"
                      name="end_date"
                      defaultValue={toDateInputValue(warranty?.end_date)}
                      className={inputClass}
                    />
                  </div>
                </motion.div>

                {/* Status & Claimed */}
                <motion.div custom={4} variants={formItemVariants} initial="hidden" animate="visible" className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                      <ShieldCheck className="w-3 h-3 text-emerald-500" />
                      Status
                    </label>
                    <select
                      name="status"
                      defaultValue={toStringOrEmpty(warranty?.status || 'ACTIVE')}
                      className={inputClass}
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="EXPIRED">EXPIRED</option>
                      <option value="CLAIMED">CLAIMED</option>
                      <option value="VOID">VOID</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                      <CalendarDays className="w-3 h-3 text-red-500" />
                      Claimed At
                    </label>
                    <input
                      type="datetime-local"
                      name="claimed_at"
                      defaultValue={warranty?.claimed_at ? String(warranty.claimed_at).slice(0, 16) : ''}
                      className={inputClass}
                    />
                  </div>
                </motion.div>

                {/* Sale Reference */}
                <motion.div custom={5} variants={formItemVariants} initial="hidden" animate="visible" className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                    <FileText className="w-3 h-3 text-indigo-500" />
                    Sale Reference
                  </label>
                  <input
                    type="text"
                    name="sale_reference"
                    defaultValue={toStringOrEmpty(warranty?.sale_reference)}
                    className={inputClass}
                    placeholder="e.g. INV-2026-001"
                  />
                </motion.div>

                {/* Notes */}
                <motion.div custom={6} variants={formItemVariants} initial="hidden" animate="visible" className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                    <StickyNote className="w-3 h-3 text-violet-500" />
                    Notes
                  </label>
                  <textarea
                    name="notes"
                    rows={3}
                    defaultValue={toStringOrEmpty(warranty?.notes)}
                    className={textareaClass}
                    placeholder="Additional warranty notes..."
                  />
                </motion.div>
              </div>

              {/* Footer */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.45, type: 'spring', stiffness: 300, damping: 24 }}
                className="sticky bottom-0 px-6 py-4 bg-zinc-50/80 dark:bg-zinc-900/80 backdrop-blur-lg border-t border-zinc-200 dark:border-zinc-700 flex items-center gap-3"
              >
                <motion.button
                  type="submit"
                  disabled={isLoading}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className={`flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-white text-sm font-bold rounded-xl transition-all duration-200 shadow-lg disabled:opacity-50 ${
                    isEditing
                      ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-500/20'
                      : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20'
                  }`}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving…
                    </>
                  ) : (
                    <>
                      {isEditing ? <Pencil className="w-4 h-4" /> : <ShieldPlus className="w-4 h-4" />}
                      {isEditing ? 'Update Warranty' : 'Create Warranty'}
                    </>
                  )}
                </motion.button>
                <motion.button
                  type="button"
                  onClick={onClose}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="px-5 py-2.5 text-sm font-semibold text-zinc-600 dark:text-zinc-300 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors"
                >
                  Cancel
                </motion.button>
              </motion.div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
