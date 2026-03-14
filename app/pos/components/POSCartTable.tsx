'use client'

import { useCart } from '@/app/pos/context/CartContext'
import { TrashIcon } from '@heroicons/react/24/outline'
import { useEffect, useRef, useState } from 'react'
import { getAvailableWarrantiesForProducts } from '@/app/actions/pos'
import { motion, AnimatePresence } from 'motion/react'

interface POSCartTableProps {
    selectedIndex?: number
}

// Custom Input Component to handle focus and decimal editing properly
const DiscountPriceInput = ({ value, onChange, className, ...props }: any) => {
    // Initialize with formatted string
    const [localValue, setLocalValue] = useState(value !== undefined && value !== null ? value.toFixed(2) : '')

    useEffect(() => {
        // Only update from prop if the numeric values differ significantly
        // This prevents overwriting the user's input (e.g. "2.") with "2.00" while typing
        const currentFloat = parseFloat(localValue)
        const propFloat = parseFloat(value)
        
        if (isNaN(currentFloat) || Math.abs(currentFloat - propFloat) > 0.005) {
             setLocalValue(value !== undefined && value !== null ? value.toFixed(2) : '')
        }
    }, [value]) 

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setLocalValue(e.target.value)
        onChange(e.target.value)
    }

    return (
        <input 
            value={localValue} 
            onChange={handleChange} 
            className={className} 
            type="number" 
            step="0.01" 
            {...props} 
        />
    )
}

export default function POSCartTable({ selectedIndex = -1 }: POSCartTableProps) {
  const { state, dispatch } = useCart()
  const selectedRowRef = useRef<HTMLTableRowElement>(null)

    const [availableWarranties, setAvailableWarranties] = useState<Record<number, Array<{ id: number; warranty_number: string }>>>({})

  const handleQuantityChange = (id: string, value: string) => {
      const qty = parseInt(value)
      if (!isNaN(qty)) {
          dispatch({ type: 'UPDATE_QUANTITY', payload: { id, quantity: qty } })
      }
  }

  const handleDiscountTypeChange = (id: string, type: string) => {
      const item = state.items.find(i => i.id === id)
      if (item) {
          dispatch({ 
            type: 'UPDATE_DISCOUNT', 
            payload: { id, type: type as 'fixed' | 'percentage', value: item.discountValue } 
          })
      }
  }

  const handleDiscountValueChange = (id: string, value: string) => {
      const item = state.items.find(i => i.id === id)
      if (item) {
           let val = parseFloat(value)
           if (isNaN(val) || val < 0) val = 0
           dispatch({ 
            type: 'UPDATE_DISCOUNT', 
            payload: { id, type: item.discountType, value: val } 
          })
      }
  }

  const handleDiscountedPriceChange = (id: string, value: string) => {
      const item = state.items.find(i => i.id === id)
      if (item) {
          let newPrice = parseFloat(value)
          if (isNaN(newPrice) || newPrice < 0) newPrice = 0
          
          // Cap at original price (discount cannot be negative)
          if (newPrice > item.price) newPrice = item.price

          let newDiscountValue = 0
          if (item.discountType === 'fixed') {
              newDiscountValue = item.price - newPrice
          } else {
              // Percentage = ((Price - NewPrice) / Price) * 100
              if (item.price > 0) {
                  newDiscountValue = ((item.price - newPrice) / item.price) * 100
              } else {
                  newDiscountValue = 0
              }
          }

          dispatch({ 
            type: 'UPDATE_DISCOUNT', 
            payload: { id, type: item.discountType, value: parseFloat(newDiscountValue.toFixed(2)) } 
          })
      }
  }

  // Scroll into view when selectedIndex changes
  useEffect(() => {
    if (selectedIndex >= 0 && selectedRowRef.current) {
        selectedRowRef.current.scrollIntoView({
            behavior: 'smooth',
            block: 'nearest'
        })
    }
  }, [selectedIndex])

    // Load available (unassigned) warranties for products currently in the cart
    useEffect(() => {
        const productIds = Array.from(new Set(state.items.map(i => Number(i.product_id)).filter(n => Number.isFinite(n) && n > 0)))
        if (productIds.length === 0) {
            setAvailableWarranties({})
            return
        }

        let cancelled = false
        ;(async () => {
            try {
                const res = await getAvailableWarrantiesForProducts(productIds)
                if (cancelled) return
                if (!res?.success) return

                const next: Record<number, Array<{ id: number; warranty_number: string }>> = {}
                for (const w of (res.warranties || []) as any[]) {
                    const pid = Number(w.product_id)
                    if (!Number.isFinite(pid) || pid <= 0) continue
                    if (!next[pid]) next[pid] = []
                    next[pid].push({ id: Number(w.id), warranty_number: String(w.warranty_number) })
                }
                setAvailableWarranties(next)
            } catch (e) {
                // Keep POS functional even if warranty listing fails
                console.error('Failed to fetch available warranties', e)
            }
        })()

        return () => {
            cancelled = true
        }
    }, [state.items])

      // Auto-fill warranty selections for cart lines (per-unit unique warranty numbers).
      // Behavior:
      // - Fills up to quantity using earliest available warranties for the same product.
      // - Does NOT run once a user manually edits warranty selection (warranties_auto === false).
      useEffect(() => {
        const keys = Object.keys(availableWarranties || {})
        if (keys.length === 0) return
        if (!Array.isArray(state.items) || state.items.length === 0) return

        // Track globally used warranty IDs per product_id across the whole cart
        const usedByProduct = new Map<number, Set<number>>()
        for (const item of state.items as any[]) {
          const pid = Number(item?.product_id)
          if (!Number.isFinite(pid) || pid <= 0) continue
          const selected = Array.isArray(item?.warranty_ids) ? item.warranty_ids : []
          const set = usedByProduct.get(pid) ?? new Set<number>()
          for (const wid of selected) {
            const n = Number(wid)
            if (Number.isFinite(n) && n > 0) set.add(n)
          }
          usedByProduct.set(pid, set)
        }

        for (const item of state.items as any[]) {
          const pid = Number(item?.product_id)
          const qty = Math.max(0, Math.floor(Number(item?.quantity ?? 0)))
          if (!Number.isFinite(pid) || pid <= 0 || qty <= 0) continue

          // Skip auto-fill if user has manually overridden this line.
          const autoEnabled = item?.warranties_auto !== false
          if (!autoEnabled) continue

          const current: unknown[] = Array.isArray(item?.warranty_ids) ? (item.warranty_ids as unknown[]) : []
          const normalizedCurrent: number[] = Array.from(
            new Set(
              current
                .map((v) => Number(v))
                .filter((n): n is number => Number.isFinite(n) && n > 0)
            )
          )

          if (normalizedCurrent.length >= qty) continue

          const list = (availableWarranties as any)[pid] || []
          if (!Array.isArray(list) || list.length === 0) continue

          const used = usedByProduct.get(pid) ?? new Set<number>()
          // Ensure the current selections are counted as used
          for (const wid of normalizedCurrent) used.add(wid)

          const nextIds = [...normalizedCurrent]
          for (const w of list) {
            const wid = Number(w?.id)
            if (!Number.isFinite(wid) || wid <= 0) continue
            if (used.has(wid)) continue
            nextIds.push(wid)
            used.add(wid)
            if (nextIds.length >= qty) break
          }

          if (nextIds.length !== normalizedCurrent.length) {
            usedByProduct.set(pid, used)
            dispatch({ type: 'UPDATE_WARRANTIES', payload: { id: String(item.id), warrantyIds: nextIds } })
          }
        }
      }, [availableWarranties, state.items, dispatch])

  return (
    <div className="flex-1 bg-white dark:bg-zinc-950 overflow-auto custom-scrollbar">
      <table className="w-full text-sm text-left">
        <thead className="text-[11px] text-zinc-500 dark:text-zinc-400 uppercase tracking-wider bg-zinc-50/90 dark:bg-zinc-900/90 backdrop-blur-sm sticky top-0 z-10 border-b border-zinc-200/80 dark:border-zinc-800/80">
          <tr>
            <th className="px-4 py-2.5 w-1/4 font-semibold">
              <div className="flex items-center justify-between">
                <span>Product</span>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => dispatch({ type: 'RESET_CART' })}
                  className="text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 text-[10px] font-bold flex items-center gap-1 hover:bg-red-50 dark:hover:bg-red-900/20 px-2 py-0.5 rounded-md transition-colors duration-150"
                >
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                  Clear
                </motion.button>
              </div>
            </th>
            <th className="px-3 py-2.5 w-24 text-center font-semibold">Qty</th>
            <th className="px-3 py-2.5 w-28 text-right font-semibold">Unit Price</th>
            <th className="px-3 py-2.5 w-52 font-semibold">Warranty</th>
            <th className="px-3 py-2.5 w-48 text-center font-semibold">Discount</th>
            <th className="px-3 py-2.5 w-28 text-right font-semibold">Dis. Price</th>
            <th className="px-3 py-2.5 w-28 text-right font-semibold">Amount</th>
            <th className="px-3 py-2.5 w-10"></th>
          </tr>
        </thead>
        <tbody>
          <AnimatePresence mode="popLayout">
          {state.items.length === 0 ? (
            <tr key="empty-cart">
              <td colSpan={8} className="px-4 py-16 text-center">
                <motion.div
                  initial={{ opacity: 0, y: 20, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.95 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                  className="flex flex-col items-center gap-3 text-zinc-400 dark:text-zinc-500"
                >
                  <motion.svg
                    className="w-12 h-12 opacity-30"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    animate={{ y: [0, -4, 0] }}
                    transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                  </motion.svg>
                  <span className="text-sm">Cart is empty — add products to begin</span>
                </motion.div>
              </td>
            </tr>
          ) : (
            state.items.map((item, index) => {
              const discountedUnitPrice = item.price - (item.discount / item.quantity)
              const isSelected = index === selectedIndex

              return (
                <motion.tr
                  key={item.id}
                  ref={isSelected ? selectedRowRef : null}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 30, height: 0 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                  layout
                  className={`border-b border-zinc-100 dark:border-zinc-800/60 ${
                    isSelected
                      ? 'bg-blue-50/80 dark:bg-blue-900/20'
                      : 'bg-white dark:bg-zinc-950 hover:bg-zinc-50/80 dark:hover:bg-zinc-900/40'
                  }`}
                >
                  <td className="px-4 py-2 font-medium text-zinc-900 dark:text-zinc-100 relative">
                    <AnimatePresence>
                      {isSelected && (
                        <motion.div
                          layoutId="cart-selection"
                          className="absolute left-0 top-1 bottom-1 w-[3px] rounded-r-full bg-blue-500"
                          initial={{ scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          exit={{ scaleY: 0 }}
                          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                        />
                      )}
                    </AnimatePresence>
                    <div className="text-sm font-semibold leading-snug">{item.name}</div>
                    {(item as any)?.variation_label && (
                      <div className="text-[11px] text-blue-500 dark:text-blue-400 mt-0.5">{String((item as any).variation_label)}</div>
                    )}
                    {item.barcode && <div className="text-[10px] text-zinc-400 font-mono mt-0.5">{item.barcode}</div>}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex justify-center">
                      <input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) => handleQuantityChange(item.id, e.target.value)}
                        className="w-14 p-1 text-center text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition-all duration-150 outline-none"
                      />
                    </div>
                  </td>
                  <td className="px-3 py-2 text-right text-sm text-zinc-600 dark:text-zinc-400 tabular-nums">
                    {item.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>

                                        <td className="px-3 py-2">
                                            {(() => {
                                                const list = availableWarranties[Number(item.product_id)] || []
                                                if (list.length === 0) return null
                                                const selectedIds = Array.isArray((item as any).warranty_ids) ? (item as any).warranty_ids : []
                                                const used = new Set(selectedIds.filter((n: any) => Number.isFinite(Number(n)) && Number(n) > 0).map((n: any) => String(Number(n))))
                                                return (
                                                    <div className="space-y-1">
                                                        {Array.from({ length: Math.max(1, item.quantity) }).map((_, unitIdx) => {
                                                            const selectedId = selectedIds[unitIdx] ? String(selectedIds[unitIdx]) : ''
                                                            return (
                                                                <select
                                                                    key={`${item.id}-w-${unitIdx}`}
                                                                    value={selectedId}
                                                                    onChange={(e) => {
                                                                        const next = [...selectedIds]
                                                                        const raw = e.target.value
                                                                        if (!raw) {
                                                                            next[unitIdx] = undefined as any
                                                                        } else {
                                                                            next[unitIdx] = Number(raw)
                                                                        }
                                                                        const normalized = next
                                                                            .map(v => Number(v))
                                                                            .filter(v => Number.isFinite(v) && v > 0)
                                                                        dispatch({ type: 'UPDATE_WARRANTIES', payload: { id: item.id, warrantyIds: normalized } })
                                                                    }}
                                                                    className="w-full p-1 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition-all outline-none"
                                                                >
                                                                    <option value="">No warranty</option>
                                                                    {list.map(w => (
                                                                        <option
                                                                            key={w.id}
                                                                            value={String(w.id)}
                                                                            disabled={used.has(String(w.id)) && String(w.id) !== selectedId}
                                                                        >
                                                                            {w.warranty_number}
                                                                        </option>
                                                                    ))}
                                                                </select>
                                                            )
                                                        })}
                                                    </div>
                                                )
                                            })()}
                                        </td>

                  <td className="px-3 py-2">
                    <div className="flex gap-1">
                      <select
                        value={item.discountType}
                        onChange={(e) => handleDiscountTypeChange(item.id, e.target.value)}
                        className="w-16 p-1 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition-all outline-none"
                      >
                        <option value="fixed">Fx</option>
                        <option value="percentage">%</option>
                      </select>
                      <input
                        type="number"
                        min="0"
                        value={item.discountValue}
                        onChange={(e) => handleDiscountValueChange(item.id, e.target.value)}
                        className="w-20 p-1 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg text-right focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition-all outline-none tabular-nums"
                      />
                    </div>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <DiscountPriceInput
                      value={discountedUnitPrice}
                      onChange={(val: string) => handleDiscountedPriceChange(item.id, val)}
                      className="w-24 p-1 text-right text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition-all outline-none tabular-nums font-medium text-zinc-700 dark:text-zinc-300"
                      min="0"
                    />
                  </td>
                  <td className="px-3 py-2 text-right font-bold text-zinc-900 dark:text-white tabular-nums">
                    <motion.span
                      key={item.subtotal}
                      initial={{ opacity: 0.5, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                    >
                      {item.subtotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </motion.span>
                  </td>
                  <td className="px-3 py-2 text-center">
                    <motion.button
                      whileHover={{ scale: 1.2, rotate: -8 }}
                      whileTap={{ scale: 0.8 }}
                      onClick={() => dispatch({ type: 'REMOVE_ITEM', payload: item.id })}
                      className="w-7 h-7 flex items-center justify-center rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors duration-150"
                    >
                      <TrashIcon className="w-4 h-4" />
                    </motion.button>
                  </td>
                </motion.tr>
              )
            })
          )}
          </AnimatePresence>
        </tbody>
      </table>
    </div>
  )
}
