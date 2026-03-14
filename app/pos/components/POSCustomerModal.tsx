'use client'

import { Fragment, useState, useEffect } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { AnimatePresence, motion } from 'motion/react'
import {
  X,
  Search,
  UserPlus,
  Loader2,
  Users,
  UserSearch,
  Phone,
  Mail,
  ChevronRight,
  UserRoundPlus,
} from 'lucide-react'
import { getCustomers } from '@/app/actions/customers'
import CustomerFormModal from '@/app/(dashboard)/customers/components/CustomerFormModal'

interface POSCustomerModalProps {
  isOpen: boolean
  onClose: () => void
  onSelect: (customer: any) => void
}

/* ── Avatar colour palette based on initials ──────────────────────── */
const avatarColors = [
  { bg: 'bg-blue-500/15 border-blue-500/25', text: 'text-blue-400' },
  { bg: 'bg-emerald-500/15 border-emerald-500/25', text: 'text-emerald-400' },
  { bg: 'bg-violet-500/15 border-violet-500/25', text: 'text-violet-400' },
  { bg: 'bg-amber-500/15 border-amber-500/25', text: 'text-amber-400' },
  { bg: 'bg-rose-500/15 border-rose-500/25', text: 'text-rose-400' },
  { bg: 'bg-cyan-500/15 border-cyan-500/25', text: 'text-cyan-400' },
]
function getAvatarColor(name: string) {
  const idx = (name.charCodeAt(0) + (name.charCodeAt(1) || 0)) % avatarColors.length
  return avatarColors[idx]
}

export default function POSCustomerModal({ isOpen, onClose, onSelect }: POSCustomerModalProps) {
  const [view, setView] = useState<'list'>('list')
  const [query, setQuery] = useState('')
  const [customers, setCustomers] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)

  useEffect(() => {
      if (isOpen) {
        setView('list')
        setIsCreateModalOpen(false)
      }
  }, [isOpen])

  // Debounced search
  useEffect(() => {
    if (!isOpen || view !== 'list') return;
    
    const timer = setTimeout(async () => {
      setIsLoading(true)
      try {
        const result = await getCustomers({ search: query })
        if (result.success && result.customers) {
            setCustomers(result.customers)
        }
      } catch (error) {
        console.error('Failed to fetch customers', error)
      } finally {
        setIsLoading(false)
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [query, isOpen, view]) 

  return (
    <>
    <Transition.Root show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-[200]" onClose={onClose}>
        {/* ── Backdrop ────────────────────────────────────────── */}
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity" />
        </Transition.Child>

        <div className="fixed inset-0 z-[200] w-screen overflow-y-auto">
          <div className="flex min-h-full items-end justify-center p-4 text-center sm:items-center sm:p-0">
            {/* ── Panel ─────────────────────────────────────────── */}
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
              enterTo="opacity-100 translate-y-0 sm:scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 translate-y-0 sm:scale-100"
              leaveTo="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
            >
              <Dialog.Panel className="relative transform overflow-hidden rounded-2xl bg-gradient-to-b from-zinc-900 to-zinc-950 border border-zinc-800/60 text-left shadow-2xl shadow-black/40 sm:my-8 sm:w-full sm:max-w-lg">
                {/* ── Top accent bar ───────────────────────────── */}
                <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-blue-500/0 via-blue-500 to-blue-500/0" />

                {/* ── Header ───────────────────────────────────── */}
                <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-zinc-800/60">
                  <motion.div
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex items-center gap-3"
                  >
                    <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-blue-500/10 border border-blue-500/20">
                      <Users className="w-4.5 h-4.5 text-blue-400" />
                    </div>
                    <Dialog.Title as="h3" className="text-base font-semibold leading-6 text-white">
                      Select Customer
                    </Dialog.Title>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, x: 8 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex items-center gap-2"
                  >
                    {view === 'list' && (
                      <button
                        onClick={() => { setIsCreateModalOpen(true); onClose() }}
                        className="group flex items-center gap-1.5 text-white bg-blue-600 hover:bg-blue-500 px-3.5 py-1.5 rounded-xl text-sm font-medium
                                   shadow-sm shadow-blue-900/30 active:scale-[0.97] transition-all duration-150"
                      >
                        <UserPlus className="w-4 h-4 group-hover:scale-110 transition-transform duration-150" />
                        New
                      </button>
                    )}
                    <button
                      type="button"
                      className="group flex items-center justify-center w-8 h-8 rounded-lg text-zinc-500 hover:text-white hover:bg-zinc-800 transition-all duration-200"
                      onClick={onClose}
                    >
                      <X className="w-5 h-5 group-hover:rotate-90 transition-transform duration-200" />
                    </button>
                  </motion.div>
                </div>

                <div className="px-5 pb-5 pt-4">
                  {view === 'list' ? (
                    <>
                      {/* ── Search Input ──────────────────────────── */}
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.05 }}
                        className="relative"
                      >
                        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
                          <Search className="h-4 w-4 text-zinc-500" />
                        </div>
                        <input
                          type="text"
                          className="block w-full rounded-xl border border-zinc-800 bg-zinc-950/60 py-2.5 pl-10 pr-3 text-white text-sm
                                     placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500/50
                                     transition-all duration-200"
                          placeholder="Search by name, phone or email..."
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                          autoFocus
                        />
                      </motion.div>

                      {/* ── Customer List ─────────────────────────── */}
                      <div className="mt-3 max-h-64 overflow-y-auto scrollbar-thin scrollbar-thumb-zinc-700 -mx-1 px-1">
                        <AnimatePresence mode="wait">
                          {isLoading ? (
                            <motion.div
                              key="loading"
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -6 }}
                              className="flex flex-col items-center justify-center py-12 text-zinc-400"
                            >
                              <Loader2 className="w-7 h-7 animate-spin mb-2 text-blue-400" />
                              <p className="text-xs text-zinc-500">Searching customers...</p>
                            </motion.div>
                          ) : customers.length === 0 ? (
                            <motion.div
                              key="empty"
                              initial={{ opacity: 0, scale: 0.96 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.96 }}
                              className="flex flex-col items-center justify-center py-10"
                            >
                              <div className="flex items-center justify-center w-12 h-12 rounded-2xl bg-zinc-800/60 border border-zinc-700/40 mb-3">
                                <UserSearch className="w-6 h-6 text-zinc-500" />
                              </div>
                              <p className="text-sm text-zinc-500 mb-2">No customers found.</p>
                              <button
                                onClick={() => { setIsCreateModalOpen(true); onClose() }}
                                className="group flex items-center gap-1.5 text-blue-400 hover:text-blue-300 text-sm font-medium transition-colors duration-150"
                              >
                                <UserRoundPlus className="w-4 h-4 group-hover:scale-110 transition-transform duration-150" />
                                Create New Customer
                              </button>
                            </motion.div>
                          ) : (
                            <motion.ul
                              key="list"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              className="space-y-1 py-1"
                            >
                              {customers.map((customer, idx) => {
                                const color = getAvatarColor(customer.name)
                                const contactInfo = customer.phone || customer.email || null
                                return (
                                  <motion.li
                                    key={customer.id}
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: idx * 0.03, ease: [0.22, 1, 0.36, 1] }}
                                  >
                                    <button
                                      type="button"
                                      className="group w-full flex items-center gap-3 py-2.5 px-3 rounded-xl text-left
                                                 hover:bg-zinc-800/60 active:scale-[0.99] transition-all duration-150"
                                      onClick={() => {
                                        onSelect(customer)
                                        onClose()
                                      }}
                                    >
                                      {/* Avatar */}
                                      <div className={`h-10 w-10 flex-none rounded-xl border flex items-center justify-center text-sm font-bold uppercase
                                                       ${color.bg} ${color.text} group-hover:scale-105 transition-transform duration-150`}>
                                        {customer.name.substring(0, 2)}
                                      </div>

                                      {/* Info */}
                                      <div className="min-w-0 flex-auto">
                                        <p className="text-sm font-medium text-zinc-100 truncate group-hover:text-white transition-colors">
                                          {customer.name}
                                        </p>
                                        {contactInfo && (
                                          <p className="flex items-center gap-1 mt-0.5 truncate text-xs text-zinc-500">
                                            {customer.phone ? (
                                              <Phone className="w-3 h-3 shrink-0" />
                                            ) : (
                                              <Mail className="w-3 h-3 shrink-0" />
                                            )}
                                            {contactInfo}
                                          </p>
                                        )}
                                        {!contactInfo && (
                                          <p className="mt-0.5 text-xs text-zinc-600 italic">No contact info</p>
                                        )}
                                      </div>

                                      {/* Arrow */}
                                      <ChevronRight className="w-4 h-4 text-zinc-600 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200 shrink-0" />
                                    </button>
                                  </motion.li>
                                )
                              })}
                            </motion.ul>
                          )}
                        </AnimatePresence>
                      </div>
                    </>
                  ) : null}
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition.Root>

    <CustomerFormModal
      isOpen={isCreateModalOpen}
      onClose={() => setIsCreateModalOpen(false)}
      onSaved={(customer) => {
        onSelect(customer)
        setIsCreateModalOpen(false)
        onClose()
      }}
      zIndexClassName="z-[300]"
    />
    </>
  )
}
