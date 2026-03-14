'use client'

import { Fragment, useEffect, useRef, useState, useCallback } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { motion, AnimatePresence } from 'motion/react'
import {
  Mail,
  MailCheck,
  Printer,
  FileDown,
  FileText,
  UserPlus,
  UserRound,
  X,
  Receipt,
  CheckCircle2,
  ChevronDown,
  Plus,
  Check,
  ShoppingBag,
  Package,
} from 'lucide-react'
import { listPrintersFromOS } from '../utils/print'

interface OrderSuccessModalProps {
  isOpen: boolean
  onClose: () => void
  order: any
  onPrintReceipt: (printerName?: string) => void
  onPrintInvoice: (printerName?: string) => void
  onSendEmail?: (email: string, order: any) => Promise<void>
  onDownloadPdf?: (order: any) => void
}

function KbdBadge({ label }: { label: string }) {
  return (
    <span className="shrink-0 inline-flex items-center justify-center rounded-md border border-zinc-600/60 bg-zinc-700/60 px-1.5 py-0.5 text-[10px] font-mono text-zinc-400 leading-none select-none">
      {label}
    </span>
  )
}

export default function OrderSuccessModal({
  isOpen,
  onClose,
  order,
  onPrintReceipt,
  onPrintInvoice,
  onSendEmail,
  onDownloadPdf,
}: OrderSuccessModalProps) {
  // ── State ────────────────────────────────────────────────────────────────
  const [customerQuery, setCustomerQuery] = useState('')
  const [isWalkIn, setIsWalkIn] = useState(true)
  const [printers, setPrinters] = useState<string[]>([])
  const [selectedPrinter, setSelectedPrinter] = useState<string>('')
  const [emailSending, setEmailSending] = useState(false)
  const [emailSent, setEmailSent] = useState(false)
  const [isAddingPrinter, setIsAddingPrinter] = useState(false)
  const [newPrinterName, setNewPrinterName] = useState('')

  const searchRef = useRef<HTMLInputElement>(null)
  const printerInputRef = useRef<HTMLInputElement>(null)

  // ── Enumerate printers from OS (Tauri) or localStorage fallback ────────────
  useEffect(() => {
    if (!isOpen) return

    const loadPrinters = async () => {
      const osPrinters = await listPrintersFromOS()

      if (osPrinters.length > 0) {
        setPrinters(osPrinters)
        localStorage.setItem('pos_printers', JSON.stringify(osPrinters))
        const saved = localStorage.getItem('pos_selected_printer')
        if (saved && osPrinters.includes(saved)) {
          setSelectedPrinter(saved)
        } else {
          const preferred = osPrinters.find(
            p =>
              p.toLowerCase().includes('xp') ||
              p.toLowerCase().includes('x365') ||
              p.toLowerCase().includes('thermal') ||
              p.toLowerCase().includes('receipt')
          ) ?? osPrinters[0]
          setSelectedPrinter(preferred)
          localStorage.setItem('pos_selected_printer', preferred)
        }
      } else {
        const stored = localStorage.getItem('pos_printers')
        if (stored) {
          try {
            const list: string[] = JSON.parse(stored)
            setPrinters(list)
            const saved = localStorage.getItem('pos_selected_printer')
            if (saved && list.includes(saved)) setSelectedPrinter(saved)
            else if (list.length > 0) setSelectedPrinter(list[0])
          } catch {/* ignore */}
        }
      }
    }

    loadPrinters()
    setTimeout(() => searchRef.current?.focus(), 120)
  }, [isOpen])

  const savePrinterSelection = (name: string) => {
    setSelectedPrinter(name)
    localStorage.setItem('pos_selected_printer', name)
  }

  // ── Parse order data ──────────────────────────────────────────────────────
  let products: any[] = []
  try {
    if (typeof order?.products_data === 'string') products = JSON.parse(order.products_data)
    else if (Array.isArray(order?.products_data)) products = order.products_data
  } catch {/* ignore */}

  const total = Number(order?.total_amount) || 0
  const formatPrice = (n: number) =>
    `Rs. ${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

  // ── Keyboard shortcuts ────────────────────────────────────────────────────
  const handleEmail = useCallback(async () => {
    if (!onSendEmail || emailSent) return
    const email =
      customerQuery.includes('@') ? customerQuery : order?.customer?.email ?? ''
    if (!email) return
    setEmailSending(true)
    try {
      await onSendEmail(email, order)
      setEmailSent(true)
    } finally {
      setEmailSending(false)
    }
  }, [onSendEmail, customerQuery, order, emailSent])

  useEffect(() => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F6') { e.preventDefault(); searchRef.current?.focus() }
      if (e.key === 'F7') { e.preventDefault(); setIsWalkIn(true); setCustomerQuery('') }
      if (e.key === 'F8') { e.preventDefault(); handleEmail() }
      if (e.key === 'F11') { e.preventDefault(); onPrintReceipt(selectedPrinter) }
      if (e.key === 'F12') { e.preventDefault(); onClose() }
      if (e.key === 'Escape') { e.preventDefault(); onClose() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, onClose, onPrintReceipt, selectedPrinter, handleEmail])

  // Reset state when re-opened
  useEffect(() => {
    if (isOpen) {
      setCustomerQuery('')
      setIsWalkIn(true)
      setEmailSent(false)
      setEmailSending(false)
    }
  }, [isOpen])

  if (!order) return null

  return (
    <Transition.Root show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-[200]" onClose={() => {}}>
        {/* ── Backdrop ──────────────────────────────────────────── */}
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300" enterFrom="opacity-0" enterTo="opacity-100"
          leave="ease-in duration-200" leaveFrom="opacity-100" leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" />
        </Transition.Child>

        <div className="fixed inset-0 z-[210] flex items-center justify-center p-4">
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-300" enterFrom="opacity-0 scale-95 translate-y-2" enterTo="opacity-100 scale-100 translate-y-0"
            leave="ease-in duration-200" leaveFrom="opacity-100 scale-100" leaveTo="opacity-0 scale-95"
          >
            <Dialog.Panel className="w-full max-w-5xl bg-gradient-to-b from-zinc-900 to-zinc-950 border border-zinc-800/60 rounded-2xl shadow-2xl shadow-black/40 overflow-hidden flex flex-col">
              {/* ── Top accent bar ────────────────────────────────── */}
              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-violet-500 via-emerald-400 to-amber-400 z-10" />

              {/* ── Body ──────────────────────────────────────────── */}
              <div className="flex flex-1 min-h-0" style={{ height: 520 }}>

                {/* ── LEFT – Items + Total ─────────────────────────── */}
                <div className="flex flex-col flex-1 border-r border-zinc-800/60 overflow-hidden">
                  {/* Header row */}
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-zinc-800/40"
                  >
                    <span className="flex items-center gap-2 text-[11px] font-semibold text-emerald-400/70 uppercase tracking-wider">
                      <ShoppingBag className="w-3.5 h-3.5" />
                      Items
                    </span>
                    <span className="text-[11px] font-semibold text-emerald-400/70 uppercase tracking-wider">Amount</span>
                  </motion.div>

                  {/* Items list */}
                  <div className="flex-1 overflow-y-auto custom-scrollbar px-6 py-3 space-y-1">
                    {products.length === 0 ? (
                      <p className="text-zinc-500 text-sm py-6 text-center">No items</p>
                    ) : (
                      products.map((item: any, i: number) => {
                        const lineTotal = Number(item.quantity ?? 1) * Number(item.price ?? 0)
                        return (
                          <motion.div
                            key={i}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.04, ease: [0.22, 1, 0.36, 1] }}
                            className="group flex items-start justify-between py-3 px-2 -mx-2 rounded-xl hover:bg-zinc-800/30 transition-colors duration-150 border-b border-zinc-800/30 last:border-0"
                          >
                            <div className="flex items-start gap-3">
                              <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 group-hover:bg-emerald-500/20 group-hover:border-emerald-400/40 group-hover:text-emerald-300 transition-colors duration-200 shrink-0 mt-0.5">
                                <Package className="w-4 h-4" />
                              </div>
                              <div>
                                <p className="text-sm font-medium text-zinc-100 leading-snug">
                                  {i + 1}. {item.name}
                                </p>
                                <p className="text-[11px] text-zinc-600 mt-0.5 font-mono">
                                  SKU: {item.variation_sku || item.sku || 'N/A'} &ndash; {item.barcode || order?.order_number?.slice(-6) || '—'}
                                </p>
                                {Number(item.quantity) > 1 && (
                                  <p className="text-[11px] text-zinc-500 mt-0.5">
                                    {item.quantity} &times; {formatPrice(Number(item.price))}
                                  </p>
                                )}
                              </div>
                            </div>
                            <span className="text-sm font-bold text-white whitespace-nowrap ml-4 tabular-nums">
                              {formatPrice(lineTotal)}
                            </span>
                          </motion.div>
                        )
                      })
                    )}
                  </div>

                  {/* Total row */}
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 }}
                    className="px-6 py-4 border-t border-emerald-500/20 flex items-center justify-between bg-gradient-to-r from-emerald-500/10 via-emerald-500/5 to-transparent"
                  >
                    <span className="text-base font-bold text-emerald-100">Total</span>
                    <span className="text-lg font-black text-emerald-400 tabular-nums">{formatPrice(total)}</span>
                  </motion.div>
                </div>

                {/* ── RIGHT – Actions ──────────────────────────────── */}
                <div className="flex flex-col w-80 shrink-0 p-4 gap-3">

                  {/* Customer search input */}
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 }}
                    className="relative"
                  >
                    <input
                      ref={searchRef}
                      type="text"
                      value={customerQuery}
                      onChange={e => { setCustomerQuery(e.target.value); setIsWalkIn(false) }}
                      placeholder="Search or enter customer..."
                      className="w-full bg-zinc-950/60 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white
                                 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500/50
                                 transition-all duration-200"
                    />
                    {customerQuery && (
                      <button
                        onClick={() => { setCustomerQuery(''); setIsWalkIn(true) }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </motion.div>

                  {/* Create customer / Walk-in row */}
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    className="grid grid-cols-2 gap-2"
                  >
                    <button
                      onClick={() => { setIsWalkIn(false) }}
                      className="group flex items-center justify-between gap-1 px-3 py-2.5 rounded-xl border border-blue-500/20 bg-blue-500/5
                                 hover:bg-blue-500/15 hover:border-blue-500/30 text-zinc-200 text-xs font-semibold
                                 active:scale-[0.98] transition-all duration-150"
                    >
                      <span className="flex items-center gap-1.5">
                        <UserPlus className="w-4 h-4 shrink-0 text-blue-400 group-hover:text-blue-300 transition-colors" />
                        <span>Create<br />customer</span>
                      </span>
                      <KbdBadge label="F6" />
                    </button>
                    <button
                      onClick={() => { setIsWalkIn(true); setCustomerQuery('') }}
                      className={`group flex items-center justify-between gap-1 px-3 py-2.5 rounded-xl border text-xs font-semibold
                                 active:scale-[0.98] transition-all duration-150 ${
                        isWalkIn
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-white ring-1 ring-emerald-500/20'
                          : 'border-zinc-800/60 bg-zinc-800/40 hover:bg-zinc-700/60 hover:border-zinc-700 text-zinc-300'
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <UserRound className={`w-4 h-4 shrink-0 transition-colors ${isWalkIn ? 'text-emerald-400' : 'text-zinc-400 group-hover:text-zinc-200'}`} />
                        Walk-in
                      </span>
                      <KbdBadge label="F7" />
                    </button>
                  </motion.div>

                  <div className="flex-1" />

                  {/* ── Secondary action buttons ───────────────────── */}
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.15 }}
                    className="space-y-2"
                  >
                    {/* Email */}
                    <button
                      onClick={handleEmail}
                      disabled={emailSending || emailSent}
                      className="group w-full flex items-center justify-between px-4 py-2.5 rounded-xl border border-sky-500/20 bg-sky-500/5
                                 hover:bg-sky-500/15 hover:border-sky-500/30 disabled:opacity-50 disabled:cursor-not-allowed
                                 text-zinc-200 text-sm font-medium active:scale-[0.99] transition-all duration-150"
                    >
                      <span className="flex items-center gap-2.5">
                        {emailSent ? (
                          <MailCheck className="w-4 h-4 shrink-0 text-emerald-400" />
                        ) : (
                          <Mail className="w-4 h-4 shrink-0 text-sky-400 group-hover:text-sky-300 transition-colors" />
                        )}
                        {emailSent ? 'Email Sent' : emailSending ? 'Sending...' : 'Email'}
                      </span>
                      <div className="flex items-center gap-2">
                        <KbdBadge label="F8" />
                        <Mail className="w-4 h-4 text-sky-500/40" />
                      </div>
                    </button>

                    {/* PDF – download */}
                    <button
                      onClick={() => onDownloadPdf?.(order)}
                      className="group w-full flex items-center justify-between px-4 py-2.5 rounded-xl border border-violet-500/20 bg-violet-500/5
                                 hover:bg-violet-500/15 hover:border-violet-500/30 text-zinc-200 text-sm font-medium
                                 active:scale-[0.99] transition-all duration-150"
                    >
                      <span className="flex items-center gap-2.5">
                        <FileDown className="w-4 h-4 shrink-0 text-violet-400 group-hover:text-violet-300 transition-colors" />
                        PDF
                      </span>
                      <FileDown className="w-4 h-4 text-violet-500/40" />
                    </button>

                    {/* Print Invoice */}
                    <button
                      onClick={() => onPrintInvoice(selectedPrinter)}
                      className="group w-full flex items-center justify-between px-4 py-2.5 rounded-xl border border-amber-500/20 bg-amber-500/5
                                 hover:bg-amber-500/15 hover:border-amber-500/30 text-zinc-200 text-sm font-medium
                                 active:scale-[0.99] transition-all duration-150"
                    >
                      <span className="flex items-center gap-2.5">
                        <FileText className="w-4 h-4 shrink-0 text-amber-400 group-hover:text-amber-300 transition-colors" />
                        Print Invoice
                      </span>
                      <Printer className="w-4 h-4 text-amber-500/40" />
                    </button>
                  </motion.div>

                  {/* ── Print Receipt + Done ───────────────────────── */}
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                    className="grid grid-cols-2 gap-2"
                  >
                    <button
                      onClick={() => onPrintReceipt(selectedPrinter)}
                      className="group flex items-center justify-between px-3 py-3 rounded-xl border border-cyan-500/20 bg-cyan-500/5
                                 hover:bg-cyan-500/15 hover:border-cyan-500/30 text-zinc-200 text-sm font-semibold
                                 active:scale-[0.97] transition-all duration-150"
                    >
                      <span className="flex items-center gap-1.5">
                        <Receipt className="w-4 h-4 text-cyan-400 group-hover:text-cyan-300 transition-colors" />
                        <span>Print<br />Receipt</span>
                      </span>
                      <KbdBadge label="F11" />
                    </button>
                    <button
                      onClick={onClose}
                      className="group flex items-center justify-between px-3 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400
                                 text-white text-sm font-bold shadow-lg shadow-emerald-500/25
                                 active:scale-[0.97] transition-all duration-150"
                    >
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 group-hover:scale-110 transition-transform" />
                        Done
                      </span>
                      <KbdBadge label="F12" />
                    </button>
                  </motion.div>
                </div>
              </div>

              {/* ── Footer – Printer selector ──────────────────────── */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.25 }}
                className="border-t border-zinc-800/60 bg-gradient-to-r from-zinc-950/80 via-zinc-900/60 to-zinc-950/80 px-5 py-2.5 space-y-2"
              >
                {/* Row 1 – Printer info + dropdown + Add */}
                <div className="flex items-center gap-x-6">
                  <span className="flex items-center gap-2 text-xs text-zinc-500">
                    <Printer className="w-3.5 h-3.5 text-cyan-500/60" />
                    Selected Printer:{' '}
                    <span className="text-zinc-300 font-medium">
                      {selectedPrinter || 'None'}
                    </span>
                  </span>
                  <div className="flex items-center gap-2 ml-auto">
                    <span className="text-xs text-zinc-500">Change Printer:</span>
                    <div className="relative">
                      <select
                        value={selectedPrinter}
                        onChange={e => savePrinterSelection(e.target.value)}
                        className="appearance-none bg-zinc-800/60 border border-zinc-700/60 rounded-lg text-xs py-1.5 pl-2.5 pr-7 text-zinc-300
                                   focus:outline-none focus:ring-1 focus:ring-emerald-500/40 transition-colors"
                      >
                        <option value="">-- Select --</option>
                        {printers.map(p => (
                          <option key={p} value={p}>{p}</option>
                        ))}
                      </select>
                      <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-zinc-500 pointer-events-none" />
                    </div>
                    <AnimatePresence mode="wait">
                      {!isAddingPrinter && (
                        <motion.button
                          key="add-btn"
                          initial={{ opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.9 }}
                          title="Add printer name manually"
                          onClick={() => {
                            setIsAddingPrinter(true)
                            setTimeout(() => printerInputRef.current?.focus(), 50)
                          }}
                          className="flex items-center gap-1 text-xs text-cyan-400/70 hover:text-cyan-300 border border-cyan-500/20 rounded-lg px-2.5 py-1.5
                                     bg-cyan-500/5 hover:bg-cyan-500/15 active:scale-[0.97] transition-all duration-150"
                        >
                          <Plus className="w-3 h-3" />
                          Add
                        </motion.button>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                {/* Row 2 – Inline printer name form (slides in) */}
                <div
                  className="grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ gridTemplateRows: isAddingPrinter ? '1fr' : '0fr' }}
                >
                  <div className="overflow-hidden">
                    <form
                      className={`transition-opacity duration-200 ${isAddingPrinter ? 'opacity-100' : 'opacity-0'}`}
                      onSubmit={(e) => {
                        e.preventDefault()
                        const name = newPrinterName.trim()
                        if (!name) return
                        const next = Array.from(new Set([...printers, name]))
                        setPrinters(next)
                        localStorage.setItem('pos_printers', JSON.stringify(next))
                        savePrinterSelection(name)
                        setNewPrinterName('')
                        setIsAddingPrinter(false)
                      }}
                    >
                      <div className="flex items-center gap-2 rounded-xl border border-cyan-500/20 bg-cyan-500/5 px-3 py-2">
                        <Printer className="w-4 h-4 text-cyan-400/70 shrink-0" />
                        <span className="text-xs text-cyan-300/70 font-medium shrink-0">New Printer:</span>
                        <input
                          ref={printerInputRef}
                          type="text"
                          value={newPrinterName}
                          onChange={(e) => setNewPrinterName(e.target.value)}
                          placeholder="Enter printer name..."
                          autoFocus
                          onKeyDown={(e) => { if (e.key === 'Escape') { setIsAddingPrinter(false); setNewPrinterName('') } }}
                          className="flex-1 min-w-0 bg-zinc-900/80 border border-cyan-500/30 rounded-lg text-sm py-1.5 px-3 text-white
                                     placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-500/50
                                     transition-all duration-200"
                        />
                        <button
                          type="submit"
                          disabled={!newPrinterName.trim()}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-500/30
                                     text-cyan-300 text-xs font-medium hover:bg-cyan-500/30 hover:text-cyan-200
                                     disabled:opacity-30 disabled:cursor-not-allowed
                                     active:scale-95 transition-all duration-150"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => { setIsAddingPrinter(false); setNewPrinterName('') }}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800/60 border border-zinc-700/40
                                     text-zinc-400 text-xs font-medium hover:bg-zinc-700/60 hover:text-zinc-300
                                     active:scale-95 transition-all duration-150"
                        >
                          <X className="w-3.5 h-3.5" />
                          Cancel
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              </motion.div>

            </Dialog.Panel>
          </Transition.Child>
        </div>
      </Dialog>
    </Transition.Root>
  )
}
