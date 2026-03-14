import { useCart } from '@/app/pos/context/CartContext'
import { TrashIcon, UserIcon } from '@heroicons/react/24/outline'
import { useState, useEffect } from 'react'
import { createSale, holdBillFromCart } from '@/app/actions/pos'
import POSCustomerModal from './POSCustomerModal'
import ReturnLastOrderModal from './ReturnLastOrderModal'
import ReturnsManagerModal from './ReturnsManagerModal'
import OrderSuccessModal from './OrderSuccessModal'
import { downloadInvoicePdf, printReceipt, printInvoice } from '../utils/print'
import { useTransactionQueue } from '../hooks/useTransactionQueue'
import Toast, { ToastType } from './Toast'
import { motion, AnimatePresence } from 'motion/react'
import HeldBillsModal from './HeldBillsModal'
import SplitBillModal from './SplitBillModal'

interface POSSummaryPanelProps {
  paymentMethods: any[]
  user?: any
  onSaleSuccess?: () => void
}

export default function POSSummaryPanel({ paymentMethods, user, onSaleSuccess }: POSSummaryPanelProps) {
  const { state, dispatch, totals } = useCart()
  
  // Debug State
  useEffect(() => {
      console.log('Current Customer State:', state.customer);
  }, [state.customer]);

  const [isProcessing, setIsProcessing] = useState(false)
  
  // Multiple Payment Methods State
  const [visibleMethods, setVisibleMethods] = useState<string[]>(['cash'])
  const [shouldPrintReceipt, setShouldPrintReceipt] = useState(true)
  
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false)
  const [isReturnLastOrderOpen, setIsReturnLastOrderOpen] = useState(false)
  const [isReturnsManagerOpen, setIsReturnsManagerOpen] = useState(false)
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false)
  const [lastCompletedOrder, setLastCompletedOrder] = useState<any>(null)
  // Toast State
  const [toast, setToast] = useState<{ message: string, type: ToastType } | null>(null)

  const [isHeldBillsOpen, setIsHeldBillsOpen] = useState(false)
  const [isHolding, setIsHolding] = useState(false)
  const [isSplitBillOpen, setIsSplitBillOpen] = useState(false)

  // Transaction Queue
  const { addToQueue, pendingCount } = useTransactionQueue({
      onSuccess: (order) => {
          setLastCompletedOrder(order)
          setIsSuccessModalOpen(true)
          onSaleSuccess?.()
      },
      onError: (err) => {
          setToast({ message: `Order Failed: ${err}`, type: 'error' })
      }
  })

  // Initialize payment methods if empty or defaults
  
  // Initialize payment methods if empty or defaults
  useEffect(() => {
     if (paymentMethods.length > 0 && visibleMethods.length === 0) {
         setVisibleMethods(['cash'])
     }
  }, [paymentMethods])

  // Auto-Sync Data: If only 1 method is visible, ensure it equals total (Default behavior)
  useEffect(() => {
      if (visibleMethods.length === 1) {
          const method = visibleMethods[0]
          // Update only if different to avoid infinite loops, though dispatch should be stable
          if (state.paymentMethods[method] !== totals.total) {
             dispatch({ 
                type: 'UPDATE_PAYMENT', 
                payload: { method: method, amount: totals.total } 
             })
          }
      }
  }, [totals.total, visibleMethods, dispatch]) // Warning: Check dependencies carefully

  const togglePaymentMethod = (slug: string) => {
      let newVisible = [...visibleMethods];
      
      if (newVisible.includes(slug)) {
          // Remove functionality
          if (newVisible.length > 1) {
              newVisible = newVisible.filter(m => m !== slug)
              // Reset the removed method amount to 0
              dispatch({ 
                  type: 'UPDATE_PAYMENT', 
                  payload: { method: slug, amount: 0 } 
              })
          } else {
              // Cannot remove last one - maybe alert or just ignore?
              // Logic: Generally we keep at least one.
              return; 
          }
      } else {
          // Add functionality
          newVisible.push(slug)
          
          // Auto-fill logic: Fill with REMAINING amount
          const currentPaid = Object.entries(state.paymentMethods).reduce((acc, [key, val]) => {
              // Only count visible methods? Or all in state? 
              // State might have stale data from non-visible, but we zero them out on remove.
              return acc + (val || 0)
          }, 0)
          
          const remaining = Math.max(0, totals.total - currentPaid)
          if (remaining > 0) {
               dispatch({ 
                  type: 'UPDATE_PAYMENT', 
                  payload: { method: slug, amount: remaining } 
              })
          }
      }
      
      setVisibleMethods(newVisible)
  }

  const handlePaymentChange = (method: string, amount: string) => {
    dispatch({ 
        type: 'UPDATE_PAYMENT', 
        payload: { method: method, amount: parseFloat(amount) || 0 } 
    })
  }

  const handleNewSale = () => {
      dispatch({ type: 'RESET_CART' })
      setVisibleMethods(['cash']) // Reset to default
      // Amount will auto-sync to 0 via useEffect
  }

    const handleHoldBill = async () => {
      if (state.items.length === 0) {
        setToast({ message: 'Cart is empty', type: 'error' })
        return
      }

      setIsHolding(true)
      try {
        const res = await holdBillFromCart({
          label: '',
          customerId: state.customer?.id ?? null,
          userId: user?.id ?? null,
          items: state.items.map((it: any) => ({
            product_id: Number(it.product_id),
            variation_id: it.variation_id != null ? Number(it.variation_id) : null,
            name: String(it.name ?? ''),
            barcode: it.barcode ?? null,
            variation_sku: it.variation_sku ?? null,
            variation_label: it.variation_label ?? null,
            price: Number(it.price ?? 0),
            original_price: Number(it.original_price ?? it.price ?? 0),
            cost: Number(it.cost ?? 0),
            quantity: Number(it.quantity ?? 1),
            discountType: it.discountType,
            discountValue: Number(it.discountValue ?? 0),
            warranty_ids: Array.isArray(it.warranty_ids) ? it.warranty_ids : [],
          })),
        })

        if (!res.success) {
          throw new Error(res.error || 'Failed to hold bill')
        }

        dispatch({ type: 'RESET_CART' })
        setVisibleMethods(['cash'])
        setToast({ message: `Bill held: ${res.billNumber ?? ''}`.trim(), type: 'success' })
      } catch (error: any) {
        console.error('Hold bill error:', error)
        setToast({ message: error.message || 'Failed to hold bill', type: 'error' })
      } finally {
        setIsHolding(false)
      }
    }

  const handleCheckout = async () => {
    // setIsProcessing(true) // No longer blocking UI
    
    try {
        // Validation: checking if paid amount >= total
        if (totals.change < 0) {
            setToast({ message: 'Insufficient payment amount!', type: 'error' })
            return
        }

        const activePayments: Record<string, number> = {};
        visibleMethods.forEach(m => {
             activePayments[m] = state.paymentMethods[m] || 0;
        });

        const saleData = {
            products: state.items,
            payment_methods: activePayments,
            customer_id: state.customer?.id,
            user_id: 1, // TODO: Replace with actual auth user ID
            notes: '', 
        }

        console.log('Queueing sale data:', saleData)

        // Add to Queue
        addToQueue(saleData)
        
        // Optimistic UI Reset
        dispatch({ type: 'RESET_CART' })
        setVisibleMethods(['cash'])
        
    } catch (error: any) {
        console.error('Checkout error:', error)
        setToast({ message: error.message || 'Failed to process order', type: 'error' })
    } 
  }

  const formatPrice = (amount: number) => {
      return amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }

  // Keyboard Shortcuts for Payment Methods
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
        // F1: New Sale
        if (e.key === 'F1') {
            e.preventDefault();
            handleNewSale();
            return;
        }

        // Ctrl + Enter: Place Order
        if (e.ctrlKey && e.key === 'Enter') {
            e.preventDefault();
            handleCheckout();
            return;
        }

        // Ctrl + R: Returns Manager (or Last Order?) - User said "returns popup", assuming Manager for general access or Last for quickness. 
        // Logic: Ctrl+R was "Return Last" in legacy. But user said "returns popup".
        // Let's open Returns Manager as it's the "popup" for returns.
        // Wait, "Return Last" is also a popup (modal).
        // I will trigger Returns Manager as it is the more comprehensive "Returns Window".
        // Use logic from button: setIsReturnsManagerOpen(true)
        if (e.ctrlKey && (e.key === 'r' || e.key === 'R')) {
            e.preventDefault();
            setIsReturnsManagerOpen(true);
            return;
        }

        // Check for Ctrl + Number (1-9)
        if (e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey) {
            const key = e.key;
            if (/^[1-9]$/.test(key)) {
                e.preventDefault();
                const index = parseInt(key) - 1;
                if (index >= 0 && index < paymentMethods.length) {
                    togglePaymentMethod(paymentMethods[index].slug);
                }
            }
        }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [paymentMethods, visibleMethods, dispatch, totals.total, state.paymentMethods, shouldPrintReceipt, state.items]); 

  // Listen for Focus Payment Input Event (from POSClient Double Enter)
  useEffect(() => {
      const handleFocusPayment = () => {
          if (visibleMethods.length > 0) {
              const firstMethod = visibleMethods[0];
              const input = document.getElementById(`payment-input-${firstMethod}`) as HTMLInputElement;
              if (input) {
                  input.focus();
                  input.select();
              }
          }
      }
      window.addEventListener('focus-payment-input', handleFocusPayment);
      return () => window.removeEventListener('focus-payment-input', handleFocusPayment);
  }, [visibleMethods]); 

  return (
    <>
    <motion.div
      initial={{ opacity: 0, x: 30 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 26, delay: 0.1 }}
      className="flex flex-col h-full bg-white dark:bg-zinc-900 border-l border-zinc-100 dark:border-zinc-800 shadow-xl z-20"
    >
      {/* 1. Header & Actions */}
      <div className="p-3 border-b border-zinc-100 dark:border-zinc-800 space-y-2">
        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-2">
          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.97 }}
            onClick={handleNewSale}
            className="col-span-2 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold rounded-xl shadow-sm shadow-blue-500/25 transition-colors duration-200 text-sm"
          >
            ✦ New Sale <span className="opacity-70 font-normal text-xs ml-1">(Ctrl+/)</span>
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.02, y: -1 }}
            whileTap={{ scale: 0.96 }}
            onClick={handleHoldBill}
            disabled={isHolding || state.items.length === 0}
            className="py-2 bg-zinc-500/10 dark:bg-zinc-800/60 hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 hover:text-white font-semibold rounded-xl border border-zinc-200/60 dark:border-zinc-700/60 hover:border-zinc-700 text-xs transition-colors duration-200 disabled:opacity-50"
          >
            ⏸ Hold Bill
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.02, y: -1 }}
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => setIsHeldBillsOpen(true)}
            className="py-2 bg-blue-500/10 dark:bg-blue-900/20 hover:bg-blue-600 text-blue-700 dark:text-blue-300 hover:text-white font-semibold rounded-xl border border-blue-200/60 dark:border-blue-800/60 hover:border-blue-600 text-xs transition-colors duration-200"
          >
            Held Bills
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.02, y: -1 }}
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => setIsSplitBillOpen(true)}
            disabled={state.items.length === 0}
            className="col-span-2 py-2 bg-violet-500/10 dark:bg-violet-900/20 hover:bg-violet-600 text-violet-700 dark:text-violet-300 hover:text-white font-semibold rounded-xl border border-violet-200/60 dark:border-violet-800/60 hover:border-violet-600 text-xs transition-colors duration-200 flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            ✂ Split Bill
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.02, y: -1 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => {
              console.log('Opening Return Last Order Modal')
              setIsReturnLastOrderOpen(true)
            }}
            className="py-2 bg-red-500/10 dark:bg-red-900/20 hover:bg-red-500 text-red-600 dark:text-red-400 hover:text-white font-semibold rounded-xl border border-red-200/60 dark:border-red-800/60 hover:border-red-500 text-xs transition-colors duration-200 flex items-center justify-center gap-1.5"
          >
            <span className="text-base leading-none">↺</span> Return Last
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.02, y: -1 }}
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => {
              console.log('Opening Returns Manager Modal')
              setIsReturnsManagerOpen(true)
            }}
            className="py-2 bg-orange-500/10 dark:bg-orange-900/20 hover:bg-orange-500 text-orange-600 dark:text-orange-400 hover:text-white font-semibold rounded-xl border border-orange-200/60 dark:border-orange-800/60 hover:border-orange-500 text-xs transition-colors duration-200"
          >
            Returns
          </motion.button>
        </div>

        {/* Customer Selector */}
        <motion.button
          whileHover={{ scale: 1.01, y: -1 }}
          whileTap={{ scale: 0.99 }}
          type="button"
          onClick={() => {
            console.log('Change Customer Button Clicked')
            setIsCustomerModalOpen(true)
          }}
          className="w-full relative z-30 flex items-center justify-between p-2.5 bg-zinc-50 dark:bg-zinc-800/60 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-200/60 dark:border-zinc-700/60 hover:border-zinc-300 dark:hover:border-zinc-600 transition-colors duration-200 cursor-pointer group"
        >
          <div className="flex items-center gap-2.5 text-zinc-700 dark:text-zinc-300">
            <motion.div
              whileHover={{ rotate: [0, -10, 10, 0] }}
              transition={{ duration: 0.4 }}
              className="w-7 h-7 rounded-full bg-violet-100 dark:bg-violet-900/40 flex items-center justify-center shrink-0"
            >
              <UserIcon className="w-4 h-4 text-violet-600 dark:text-violet-400" />
            </motion.div>
            <div className="flex flex-col items-start">
              <AnimatePresence mode="wait">
                <motion.span
                  key={state.customer?.id ?? 'walk-in'}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="font-semibold text-sm leading-tight"
                >
                  {state.customer ? state.customer.name : 'Walk-in Customer'}
                </motion.span>
              </AnimatePresence>
              {state.customer && (
                <span className="text-[10px] text-zinc-400">{state.customer.phone}</span>
              )}
            </div>
          </div>
          <span className="text-xs text-blue-600 dark:text-blue-400 font-medium group-hover:text-blue-700 dark:group-hover:text-blue-300 transition-colors">Change →</span>
        </motion.button>
      </div>

      {/* Spacer */}
      <div className="flex-1 bg-zinc-50/40 dark:bg-zinc-900/30"></div>

      {/* 2. Totals & Payment */}
      <div className="p-3 bg-white dark:bg-zinc-900 border-t border-zinc-100 dark:border-zinc-800 space-y-3">

        {/* Queue & Payment Method Toggles */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">Payment Methods</span>
            <div className="text-[10px] text-zinc-400 font-mono">
              Queue: <motion.span
                key={pendingCount}
                initial={{ scale: 1.3, color: '#3b82f6' }}
                animate={{ scale: 1, color: 'currentColor' }}
                className="font-bold text-zinc-600 dark:text-zinc-300 inline-block"
              >
                {pendingCount}
              </motion.span>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {paymentMethods.map((method, index) => (
              <motion.button
                key={method.id}
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.93 }}
                onClick={() => togglePaymentMethod(method.slug)}
                className={`relative py-2 px-1 text-xs font-semibold rounded-lg capitalize border transition-colors duration-200 overflow-hidden ${
                  visibleMethods.includes(method.slug)
                    ? 'text-white border-blue-600 shadow-sm shadow-blue-500/30'
                    : 'bg-zinc-50 dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-400 border-zinc-200/80 dark:border-zinc-700/80'
                }`}
              >
                {visibleMethods.includes(method.slug) && (
                  <motion.div
                    layoutId="payment-method-active"
                    className="absolute inset-0 bg-blue-600"
                    transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                  />
                )}
                <span className="relative z-10">{method.name}</span>
                <span className="relative z-10 absolute top-0.5 right-0.5 text-[8px] opacity-60 px-0.5 font-mono">
                  ^{index + 1}
                </span>
              </motion.button>
            ))}
          </div>
        </div>

        {/* Totals Summary */}
        <motion.div
          layout
          className="bg-zinc-50/80 dark:bg-zinc-800/40 rounded-xl p-3 space-y-1.5 border border-zinc-100 dark:border-zinc-800/80"
        >
          <div className="flex justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>Subtotal</span>
            <span className="tabular-nums">{formatPrice(totals.subtotal)}</span>
          </div>
          <div className="flex justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>Discount</span>
            <span className="tabular-nums text-orange-600 dark:text-orange-400">− {formatPrice(totals.discount)}</span>
          </div>
          <div className="flex justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>Tax</span>
            <span className="tabular-nums">{formatPrice(totals.tax)}</span>
          </div>
          <div className="h-px bg-zinc-200/80 dark:bg-zinc-700/60 my-1" />
          <div className="flex justify-between items-baseline">
            <span className="text-sm font-bold text-zinc-800 dark:text-zinc-100">Total</span>
            <AnimatePresence mode="wait">
              <motion.span
                key={totals.total}
                initial={{ opacity: 0.5, y: 8, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                className="text-xl font-black text-zinc-900 dark:text-white tabular-nums"
              >
                {formatPrice(totals.total)}
              </motion.span>
            </AnimatePresence>
          </div>
        </motion.div>

        {/* Payment Inputs */}
        <div className="space-y-1.5">
          <AnimatePresence>
          {visibleMethods.map(methodSlug => {
            const method = paymentMethods.find(p => p.slug === methodSlug) || { name: methodSlug }
            return (
              <motion.div
                key={methodSlug}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                className="overflow-hidden"
              >
                <div className="flex items-center justify-between bg-zinc-50 dark:bg-zinc-800/60 px-3 py-2 rounded-xl border border-zinc-200/60 dark:border-zinc-700/60">
                  <label className="text-xs font-semibold capitalize text-zinc-600 dark:text-zinc-300">
                    {method.name}
                  </label>
                  <input
                    id={`payment-input-${methodSlug}`}
                    type="number"
                    step="0.01"
                    className="w-28 text-right bg-transparent border-0 focus:ring-0 p-0 font-bold text-base text-zinc-900 dark:text-white outline-none tabular-nums"
                    placeholder="0.00"
                    value={state.paymentMethods[methodSlug] || ''}
                    onChange={(e) => handlePaymentChange(methodSlug, e.target.value)}
                  />
                </div>
              </motion.div>
            )
          })}
          </AnimatePresence>
        </div>

        {/* Change/Due */}
        <AnimatePresence mode="wait">
          <motion.div
            key={totals.change < 0 ? 'due' : 'change'}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ type: 'spring', stiffness: 350, damping: 25 }}
            className={`flex justify-between items-center px-3 py-2 rounded-xl font-bold text-sm ${
              totals.change < 0
                ? 'bg-red-50 dark:bg-red-900/20 border border-red-200/60 dark:border-red-800/60'
                : 'bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200/60 dark:border-emerald-800/60'
            }`}
          >
            <span className={totals.change < 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'}>
              {totals.change < 0 ? '⚠ Amount Due' : '↩ Change'}
            </span>
            <span className={`text-base tabular-nums ${totals.change < 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
              {formatPrice(Math.abs(totals.change))}
            </span>
          </motion.div>
        </AnimatePresence>

        {/* Print Receipt Checkbox */}
        <div className="flex items-center justify-end">
          <label className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 cursor-pointer select-none hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors">
            <input
              type="checkbox"
              checked={shouldPrintReceipt}
              onChange={(e) => setShouldPrintReceipt(e.target.checked)}
              className="rounded border-zinc-300 text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
            />
            <span>Print Receipt</span>
          </label>
        </div>

        {/* Checkout Button */}
        <motion.button
          whileHover={{ scale: 1.01, y: -1 }}
          whileTap={{ scale: 0.97 }}
          onClick={handleCheckout}
          disabled={isProcessing || state.items.length === 0}
          className="w-full py-3.5 bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 disabled:from-zinc-300 disabled:to-zinc-400 dark:disabled:from-zinc-700 dark:disabled:to-zinc-600 disabled:cursor-not-allowed text-white font-black rounded-xl shadow-md shadow-emerald-500/25 hover:shadow-emerald-500/40 disabled:shadow-none text-sm transition-colors duration-200 tracking-wide"
        >
          {isProcessing ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
              Processing…
            </span>
          ) : (
            <span className="flex items-center justify-center gap-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>
              Place Order
              <span className="opacity-60 font-normal text-xs">(Ctrl+Enter)</span>
            </span>
          )}
        </motion.button>

      </div>
    </motion.div>
    
    <POSCustomerModal 
        isOpen={isCustomerModalOpen} 
        onClose={() => setIsCustomerModalOpen(false)}
        onSelect={(customer) => {
            console.log('Customer Selected:', customer);
            dispatch({ type: 'SET_CUSTOMER', payload: customer });
        }}
    />

    <ReturnLastOrderModal 
        isOpen={isReturnLastOrderOpen}
        onClose={() => setIsReturnLastOrderOpen(false)}
    />

    <ReturnsManagerModal
        isOpen={isReturnsManagerOpen}
        onClose={() => setIsReturnsManagerOpen(false)}
    />

    <OrderSuccessModal
        isOpen={isSuccessModalOpen}
        onClose={() => {
            setIsSuccessModalOpen(false)
            setToast({ message: `Order ${lastCompletedOrder?.order_number ?? ''} completed!`, type: 'success' })
        }}
        order={lastCompletedOrder}
        onPrintReceipt={(printerName) => lastCompletedOrder && printReceipt(lastCompletedOrder, printerName)}
        onPrintInvoice={(printerName) => lastCompletedOrder && printInvoice(lastCompletedOrder, printerName)}
      onDownloadPdf={(order) => order && downloadInvoicePdf(order)}
    />

    <HeldBillsModal
      isOpen={isHeldBillsOpen}
      onClose={() => setIsHeldBillsOpen(false)}
      userId={user?.id ?? null}
      onLoadCart={(cart) => {
        dispatch({ type: 'SET_CART', payload: cart as any })
        setVisibleMethods(['cash'])
      }}
      onToast={(message, type) => setToast({ message, type })}
    />

    <SplitBillModal
      isOpen={isSplitBillOpen}
      onClose={() => setIsSplitBillOpen(false)}
      cartItems={state.items}
      customerId={state.customer?.id ?? null}
      userId={user?.id ?? null}
      onSplit={(moved) => {
        moved.forEach(({ id, moveQty }) => {
          const item = state.items.find((i) => i.id === id)
          if (!item) return
          if (moveQty >= item.quantity) {
            dispatch({ type: 'REMOVE_ITEM', payload: id })
          } else {
            dispatch({ type: 'UPDATE_QUANTITY', payload: { id, quantity: item.quantity - moveQty } })
          }
        })
      }}
      onToast={(message, type) => setToast({ message, type })}
    />

    {toast && (
        <Toast 
            message={toast.message} 
            type={toast.type} 
            onClose={() => setToast(null)} 
        />
    )}
    </>
  )
}
