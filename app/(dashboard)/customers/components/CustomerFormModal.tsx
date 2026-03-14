'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  X,
  User,
  UserPlus,
  Pencil,
  Mail,
  Phone,
  MapPin,
  CreditCard,
  StickyNote,
  Check,
  DollarSign,
  Loader2,
  AlertTriangle,
  Map,
} from 'lucide-react'
import { createCustomer, updateCustomer } from '@/app/actions/customers'
import LocationPicker from './LocationPicker'

interface CustomerFormModalProps {
  isOpen: boolean
  onClose: () => void
  customer?: any
  onSaved?: (customer: any) => void
  zIndexClassName?: string
}

const inputClass =
  'w-full px-4 py-2.5 border border-zinc-200 dark:border-zinc-700 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-white text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500/50 outline-none transition-all duration-200'

const textareaClass =
  'w-full px-4 py-2.5 border border-zinc-200 dark:border-zinc-700 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 text-zinc-900 dark:text-white text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500/50 outline-none transition-all duration-200 resize-none'

export default function CustomerFormModal({
  isOpen,
  onClose,
  customer,
  onSaved,
  zIndexClassName,
}: CustomerFormModalProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [creditEnabled, setCreditEnabled] = useState<boolean>(customer?.credit_enabled ?? false)
  const [addressText, setAddressText] = useState<string>(customer?.address ?? '')
  const [addressTouched, setAddressTouched] = useState(false)
  const [location, setLocation] = useState({
    latitude: (customer?.latitude ?? null) as number | null,
    longitude: (customer?.longitude ?? null) as number | null,
    place_id: (customer?.place_id ?? null) as string | null,
    map_url: (customer?.map_url ?? null) as string | null,
  })

  const isEditing = !!customer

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
    setCreditEnabled(customer?.credit_enabled ?? false)
    setAddressText(customer?.address ?? '')
    setAddressTouched(false)
    setLocation({
      latitude: (customer?.latitude ?? null) as number | null,
      longitude: (customer?.longitude ?? null) as number | null,
      place_id: (customer?.place_id ?? null) as string | null,
      map_url: (customer?.map_url ?? null) as string | null,
    })
  }, [isOpen, customer])

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    const formData = new FormData(e.currentTarget)

    try {
      let result
      if (customer) {
        result = await updateCustomer(customer.id, formData)
      } else {
        result = await createCustomer(formData)
      }

      if (result.success) {
        if (onSaved && result.data) {
          onSaved(result.data)
        }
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
        <div className={`fixed inset-0 ${zIndexClassName || 'z-50'} overflow-hidden`}>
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
            className="absolute top-0 right-0 h-full w-full max-w-2xl bg-white dark:bg-zinc-900 shadow-2xl shadow-black/20 flex flex-col"
          >
            {/* Panel Header */}
            <div className="relative overflow-hidden">
              <div
                className={`px-6 py-5 bg-gradient-to-r ${
                  isEditing
                    ? 'from-amber-500 via-orange-500 to-red-500'
                    : 'from-indigo-500 via-purple-500 to-pink-500'
                }`}
              >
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
                        <UserPlus className="w-5 h-5 text-white" strokeWidth={2} />
                      )}
                    </motion.div>
                    <div>
                      <motion.h3
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.15 }}
                        className="text-lg font-bold text-white"
                      >
                        {isEditing ? 'Edit Customer' : 'New Customer'}
                      </motion.h3>
                      <motion.p
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.25 }}
                        className="text-white/70 text-xs mt-0.5"
                      >
                        {isEditing ? `Editing ${customer?.name}` : 'Add a new customer to your database'}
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

                {/* Name */}
                <motion.div custom={0} variants={formItemVariants} initial="hidden" animate="visible" className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                    <User className="w-3 h-3 text-indigo-500" />
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="name"
                    required
                    defaultValue={customer?.name}
                    className={inputClass}
                    placeholder="e.g. John Doe"
                  />
                </motion.div>

                {/* Contact */}
                <motion.div custom={1} variants={formItemVariants} initial="hidden" animate="visible" className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                      <Mail className="w-3 h-3 text-blue-500" />
                      Email
                    </label>
                    <input
                      type="email"
                      name="email"
                      defaultValue={customer?.email}
                      className={inputClass}
                      placeholder="customer@example.com"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                      <Phone className="w-3 h-3 text-emerald-500" />
                      Phone
                    </label>
                    <input
                      type="text"
                      name="phone"
                      defaultValue={customer?.phone}
                      className={inputClass}
                      placeholder="+94 77 123 4567"
                    />
                  </div>
                </motion.div>

                {/* Address */}
                <motion.div custom={2} variants={formItemVariants} initial="hidden" animate="visible" className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                    <MapPin className="w-3 h-3 text-red-500" />
                    Address
                  </label>
                  <textarea
                    name="address"
                    rows={2}
                    value={addressText}
                    onChange={(e) => {
                      setAddressText(e.target.value)
                      setAddressTouched(true)
                    }}
                    className={textareaClass}
                    placeholder="123 Main St, City, Country"
                  />
                </motion.div>

                {/* Location details */}
                <motion.div
                  custom={3}
                  variants={formItemVariants}
                  initial="hidden"
                  animate="visible"
                  className="border-t border-zinc-200 dark:border-zinc-700 pt-4"
                >
                  <div className="flex items-center gap-2 mb-3">
                    <div className="p-1.5 rounded-lg bg-gradient-to-br from-green-500 to-teal-400 shadow-lg">
                      <Map className="w-3.5 h-3.5 text-white" strokeWidth={2} />
                    </div>
                    <h4 className="text-sm font-bold text-zinc-900 dark:text-white uppercase tracking-wider">Location & Map</h4>
                  </div>

                  <LocationPicker
                    initial={location}
                    onChange={(value) => setLocation(value)}
                    externalQuery={addressText}
                    autoSearchExternalQuery={addressTouched}
                  />

                  {/* Hidden fields persisted to DB */}
                  <input type="hidden" name="latitude" value={location.latitude ?? ''} />
                  <input type="hidden" name="longitude" value={location.longitude ?? ''} />
                  <input type="hidden" name="place_id" value={location.place_id ?? ''} />
                  <input type="hidden" name="map_url" value={location.map_url ?? ''} />
                </motion.div>

                {/* Credit */}
                <motion.div
                  custom={4}
                  variants={formItemVariants}
                  initial="hidden"
                  animate="visible"
                  className="border-t border-zinc-200 dark:border-zinc-700 pt-4"
                >
                  <div className="flex items-center gap-2 mb-3">
                    <div className="p-1.5 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-400 shadow-lg">
                      <CreditCard className="w-3.5 h-3.5 text-white" strokeWidth={2} />
                    </div>
                    <h4 className="text-sm font-bold text-zinc-900 dark:text-white uppercase tracking-wider">Credit Settings</h4>
                  </div>

                  <div className="flex items-center mb-3 p-3 bg-zinc-50 dark:bg-zinc-800/50 rounded-xl">
                    <input
                      id="credit_enabled"
                      name="credit_enabled"
                      type="checkbox"
                      checked={creditEnabled}
                      onChange={(e) => setCreditEnabled(e.target.checked)}
                      className="h-4 w-4 text-indigo-600 border-zinc-300 dark:border-zinc-700 rounded focus:ring-indigo-500"
                    />
                    <label htmlFor="credit_enabled" className="ml-2.5 block text-sm font-medium text-zinc-900 dark:text-zinc-300">
                      Enable credit for this customer
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                        <DollarSign className="w-3 h-3 text-emerald-500" />
                        Credit Limit
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        name="credit_limit"
                        disabled={!creditEnabled}
                        defaultValue={customer?.credit_limit}
                        className={inputClass}
                        placeholder="0.00"
                      />
                      <p className="text-[10px] text-zinc-500 dark:text-zinc-500 mt-1">Leave blank for no limit</p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                        <DollarSign className="w-3 h-3 text-zinc-400" />
                        Current Balance
                      </label>
                      <input
                        type="text"
                        readOnly
                        value={`Rs. ${Number(customer?.credit_balance ?? 0).toLocaleString()}`}
                        className="w-full px-4 py-2.5 border border-zinc-200 dark:border-zinc-700 rounded-xl bg-zinc-100 dark:bg-zinc-800/60 text-zinc-600 dark:text-zinc-400 text-sm outline-none cursor-not-allowed"
                      />
                      <p className="text-[10px] text-zinc-500 dark:text-zinc-500 mt-1">Updated by sales/payments</p>
                    </div>
                  </div>
                </motion.div>

                {/* Notes */}
                <motion.div custom={5} variants={formItemVariants} initial="hidden" animate="visible" className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
                    <StickyNote className="w-3 h-3 text-violet-500" />
                    Notes
                  </label>
                  <textarea
                    name="notes"
                    rows={2}
                    defaultValue={customer?.notes}
                    className={textareaClass}
                    placeholder="Additional customer notes..."
                  />
                </motion.div>

                {/* Is Active */}
                <motion.div custom={6} variants={formItemVariants} initial="hidden" animate="visible" className="flex items-center p-3 bg-zinc-50 dark:bg-zinc-800/50 rounded-xl">
                  <input
                    id="is_active"
                    name="is_active"
                    type="checkbox"
                    defaultChecked={customer?.is_active ?? true}
                    className="h-4 w-4 text-indigo-600 border-zinc-300 dark:border-zinc-700 rounded focus:ring-indigo-500"
                  />
                  <label htmlFor="is_active" className="ml-2.5 block text-sm font-medium text-zinc-900 dark:text-zinc-300">
                    Active customer
                  </label>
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
                      : 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-500/20'
                  }`}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving…
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      {isEditing ? 'Update Customer' : 'Create Customer'}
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
