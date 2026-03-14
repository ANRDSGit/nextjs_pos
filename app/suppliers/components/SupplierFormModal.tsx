'use client'

import { useState, useEffect } from 'react'
import { createSupplier, getSupplierProductIds, updateSupplier } from '@/app/actions/suppliers'
import LocationPicker from '@/app/customers/components/LocationPicker'
import MultiSelect, { Option } from '@/components/ui/MultiSelect'
import { getProductSelectOptions } from '@/app/actions/products'
import { AnimatedInput } from '@/components/ui/animated-input'
import { motion, AnimatePresence } from 'motion/react'
import {
  X,
  Truck,
  ChevronDown,
  Package,
  MapPin,
  StickyNote,
  Power,
  Loader2,
  AlertCircle,
  Mail,
  Phone,
  User,
  Check,
} from 'lucide-react'

interface SupplierFormModalProps {
  isOpen: boolean
  onClose: () => void
  supplier?: any
}

const inputCls =
  'w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-zinc-100 text-sm px-3.5 py-2.5 outline-none transition-all duration-200 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 placeholder-zinc-400 dark:placeholder-zinc-500'

function Section({
  title,
  icon: Icon,
  children,
  defaultOpen = true,
}: {
  title: string
  icon: React.ElementType
  children: React.ReactNode
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="border border-zinc-200 dark:border-zinc-700 rounded-2xl">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-3 px-5 py-3.5 bg-zinc-50/50 dark:bg-zinc-800/30 hover:bg-zinc-100/50 dark:hover:bg-zinc-800/50 transition-colors rounded-2xl"
      >
        <div className="p-1.5 rounded-lg bg-emerald-500/10">
          <Icon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" strokeWidth={1.8} />
        </div>
        <span className="text-sm font-semibold text-zinc-900 dark:text-white flex-1 text-left">{title}</span>
        <motion.div animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }}>
          <ChevronDown className="w-4 h-4 text-zinc-400" />
        </motion.div>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            style={{ overflow: 'hidden' }}
            onAnimationComplete={(def: any) => {
              if (def?.opacity === 1) {
                const el = document.querySelector(`[data-section="${title}"]`) as HTMLElement
                if (el) el.style.overflow = 'visible'
              }
            }}
            data-section={title}
          >
            <div className="px-5 py-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function toStringOrEmpty(value: unknown): string {
  return value == null ? '' : String(value)
}

export default function SupplierFormModal({ isOpen, onClose, supplier }: SupplierFormModalProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [addressText, setAddressText] = useState<string>(toStringOrEmpty(supplier?.address))
  const [addressTouched, setAddressTouched] = useState(false)
  const [location, setLocation] = useState({
    latitude: (supplier?.latitude ?? null) as number | null,
    longitude: (supplier?.longitude ?? null) as number | null,
    place_id: (supplier?.place_id ?? null) as string | null,
    map_url: (supplier?.map_url ?? null) as string | null,
  })

  const [productOptions, setProductOptions] = useState<Option[]>([])
  const [selectedProductIds, setSelectedProductIds] = useState<(string | number)[]>([])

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
    setAddressText(toStringOrEmpty(supplier?.address))
    setAddressTouched(false)
    setLocation({
      latitude: (supplier?.latitude ?? null) as number | null,
      longitude: (supplier?.longitude ?? null) as number | null,
      place_id: (supplier?.place_id ?? null) as string | null,
      map_url: (supplier?.map_url ?? null) as string | null,
    })

    // Load products for mapping
    ;(async () => {
      const res = await getProductSelectOptions({ limit: 2000 })
      if (res?.success && Array.isArray((res as any).products)) {
        const opts: Option[] = (res as any).products.map((p: any) => ({
          value: p.id,
          label: p.sku ? `${p.name} (${p.sku})` : p.name,
        }))
        setProductOptions(opts)
      }
    })()

    // Load existing mapping
    ;(async () => {
      if (!supplier?.id) {
        setSelectedProductIds([])
        return
      }
      const res = await getSupplierProductIds(Number(supplier.id))
      if (res?.success && Array.isArray((res as any).productIds)) {
        setSelectedProductIds((res as any).productIds)
      }
    })()
  }, [isOpen, supplier])

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    const formData = new FormData(e.currentTarget)
    
    try {
      let result;
      if (supplier) {
        result = await updateSupplier(supplier.id, formData)
      } else {
        result = await createSupplier(formData)
      }

      if (result.success) {
        onClose()
      } else {
        setError(result.error || 'Something went wrong')
      }
    } catch (err) {
      setError('An unexpected error occurred')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Slide-over Panel */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="relative w-full max-w-2xl bg-white dark:bg-zinc-900 shadow-2xl flex flex-col h-full"
          >
            {/* Header */}
            <div className="flex-shrink-0 px-6 py-5 border-b border-zinc-200 dark:border-zinc-700">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <motion.div
                    initial={{ scale: 0, rotate: -180 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', delay: 0.15 }}
                    className="p-2.5 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 shadow-lg shadow-emerald-500/20"
                  >
                    <Truck className="w-5 h-5 text-white" />
                  </motion.div>
                  <div>
                    <motion.h2
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.1 }}
                      className="text-lg font-bold text-zinc-900 dark:text-white"
                    >
                      {supplier ? 'Edit Supplier' : 'New Supplier'}
                    </motion.h2>
                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.2 }}
                      className="text-xs text-zinc-500 dark:text-zinc-300"
                    >
                      {supplier ? 'Update supplier details below' : 'Fill in the details to add a new supplier'}
                    </motion.p>
                  </div>
                </div>
                <motion.button
                  whileHover={{ scale: 1.1, rotate: 90 }}
                  whileTap={{ scale: 0.9 }}
                  type="button"
                  onClick={onClose}
                  className="p-2 rounded-xl text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  <X className="w-5 h-5" />
                </motion.button>
              </div>
            </div>

            {/* Scrollable Body */}
            <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
              <div className="flex-1 overflow-y-auto main-scrollbar px-6 py-5 space-y-4">

                {/* Error Banner */}
                <AnimatePresence>
                  {error && (
                    <motion.div
                      initial={{ opacity: 0, y: -10, height: 0 }}
                      animate={{ opacity: 1, y: 0, height: 'auto' }}
                      exit={{ opacity: 0, y: -10, height: 0 }}
                      className="flex items-start gap-3 p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/60"
                    >
                      <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-red-700 dark:text-red-400">{error}</p>
                      </div>
                      <button type="button" onClick={() => setError(null)} className="text-red-400 hover:text-red-600">
                        <X className="w-4 h-4" />
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Section: Basic Information */}
                <Section title="Basic Information" icon={User} defaultOpen>
                  <div className="space-y-4">
                    {/* Supplier Name */}
                    <div>
                      <label htmlFor="name" className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                        Supplier Name <span className="text-red-400">*</span>
                      </label>
                      <AnimatedInput
                        type="text"
                        name="name"
                        id="name"
                        required
                        defaultValue={supplier?.name}
                        placeholders={[
                          "Enter supplier name...",
                          "e.g. ABC Furniture Co.",
                          "Wood Masters Ltd.",
                          "Quality Imports Inc.",
                        ]}
                        className={inputCls}
                      />
                    </div>

                    {/* Email & Phone row */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="email" className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                          <span className="flex items-center gap-1.5">
                            <Mail className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                            Email
                          </span>
                        </label>
                        <input
                          type="email"
                          name="email"
                          id="email"
                          defaultValue={supplier?.email}
                          placeholder="supplier@example.com"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label htmlFor="phone" className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                          <span className="flex items-center gap-1.5">
                            <Phone className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                            Phone
                          </span>
                        </label>
                        <input
                          type="text"
                          name="phone"
                          id="phone"
                          defaultValue={supplier?.phone}
                          placeholder="+94 77 123 4567"
                          className={inputCls}
                        />
                      </div>
                    </div>

                    {/* Active toggle */}
                    <div className="flex items-end gap-5 pb-1">
                      <label className="flex items-center gap-2 cursor-pointer group select-none">
                        <input
                          id="is_active"
                          name="is_active"
                          type="checkbox"
                          defaultChecked={supplier?.is_active ?? true}
                          className="h-4 w-4 rounded border-zinc-300 dark:border-zinc-600 text-emerald-500 focus:ring-emerald-500/30 bg-zinc-50 dark:bg-zinc-800"
                        />
                        <span className="text-sm text-zinc-700 dark:text-zinc-300 group-hover:text-zinc-900 dark:group-hover:text-zinc-100 transition-colors flex items-center gap-1">
                          <Power className="w-3.5 h-3.5" /> Active
                        </span>
                      </label>
                    </div>
                  </div>
                </Section>

                {/* Section: Address & Location */}
                <Section title="Address & Location" icon={MapPin} defaultOpen>
                  <div className="space-y-4">
                    {/* Address */}
                    <div>
                      <label htmlFor="address" className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                        Address
                      </label>
                      <textarea
                        id="address"
                        name="address"
                        rows={2}
                        value={addressText}
                        onChange={(e) => {
                          setAddressText(e.target.value)
                          setAddressTouched(true)
                        }}
                        placeholder="Enter supplier address..."
                        className={`${inputCls} resize-none`}
                      />
                    </div>

                    {/* Location Picker */}
                    <div>
                      <LocationPicker
                        initial={location}
                        onChange={(value) => setLocation(value)}
                        externalQuery={addressText}
                        autoSearchExternalQuery={addressTouched}
                      />
                      <input type="hidden" name="latitude" value={location.latitude ?? ''} />
                      <input type="hidden" name="longitude" value={location.longitude ?? ''} />
                      <input type="hidden" name="place_id" value={location.place_id ?? ''} />
                      <input type="hidden" name="map_url" value={location.map_url ?? ''} />
                    </div>
                  </div>
                </Section>

                {/* Section: Notes */}
                <Section title="Notes" icon={StickyNote} defaultOpen={false}>
                  <div>
                    <label htmlFor="notes" className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                      Notes
                    </label>
                    <textarea
                      id="notes"
                      name="notes"
                      rows={3}
                      defaultValue={supplier?.notes ?? ''}
                      placeholder="Add any notes about this supplier..."
                      className={`${inputCls} resize-none`}
                    />
                  </div>
                </Section>

                {/* Section: Supplied Products */}
                <Section title="Supplied Products" icon={Package} defaultOpen={false}>
                  <div>
                    <MultiSelect
                      options={productOptions}
                      selected={selectedProductIds}
                      onChange={(selected) => setSelectedProductIds(selected)}
                      placeholder="Select products supplied by this supplier..."
                      label="Products"
                    />
                    <input type="hidden" name="product_ids" value={JSON.stringify(selectedProductIds)} />
                    {selectedProductIds.length > 0 && (
                      <motion.p
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="mt-2 text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1"
                      >
                        <Check className="w-3 h-3" />
                        {selectedProductIds.length} product{selectedProductIds.length !== 1 ? 's' : ''} selected
                      </motion.p>
                    )}
                  </div>
                </Section>

              </div>

              {/* Footer */}
              <div className="flex-shrink-0 px-6 py-4 border-t border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-800/30">
                <div className="flex items-center justify-end gap-3">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={onClose}
                    disabled={isLoading}
                    className="px-5 py-2.5 text-sm font-semibold text-zinc-700 dark:text-zinc-300 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="submit"
                    disabled={isLoading}
                    className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-xl shadow-md shadow-emerald-500/15 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        {supplier ? 'Update Supplier' : 'Create Supplier'}
                      </>
                    )}
                  </motion.button>
                </div>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
