'use client'

import React, { useEffect, useState, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useCart } from '@/app/pos/context/CartContext'
import POSTopBar from './components/POSTopBar'
import POSProductList from './components/POSProductList'
import POSCartTable from './components/POSCartTable'
import POSSummaryPanel from './components/POSSummaryPanel'
import POSLayout from './components/POSLayout'
import { getPOSProducts, getActiveOfferForProduct, getProductVariationsMeta, getSingleProductVariationForCart } from '@/app/actions/pos'
import OfferApplyModal from './components/OfferApplyModal'
import { motion } from 'motion/react'

function toNumber(value: unknown): number {
    if (value == null) return 0
    if (typeof value === 'number') return Number.isFinite(value) ? value : 0
    if (typeof value === 'string') {
        const n = Number(value)
        return Number.isFinite(n) ? n : 0
    }
    const anyVal = value as any
    if (typeof anyVal.toNumber === 'function') {
        const n = anyVal.toNumber()
        return Number.isFinite(n) ? n : 0
    }
    if (typeof anyVal.toString === 'function') {
        const n = Number(anyVal.toString())
        return Number.isFinite(n) ? n : 0
    }
    return 0
}

function getVariationLabel(v: any): string {
    const sku = String(v?.sku ?? '').trim()
    const parts = [v?.size, v?.color, v?.material].map((x) => String(x ?? '').trim()).filter(Boolean)
    const attrs = parts.length ? parts.join(' • ') : ''
    if (sku && attrs) return `${sku} • ${attrs}`
    return sku || attrs || 'Variation'
}

export default function POSClient({ paymentMethods, user, initialData }: { paymentMethods: any[], user: any, initialData?: any }) {
  const { state: cartState, dispatch } = useCart()
    const router = useRouter()
  const [products, setProducts] = useState<any[]>(initialData?.products || [])
  const [isLoading, setIsLoading] = useState(false)
  const [query, setQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
    const [totalPages, setTotalPages] = useState<number>(initialData?.totalPages || 1)

    // Keep cart items in a ref so callbacks don’t change identity on every cart update.
    // This prevents re-running the initial fetch effect (which causes the product list to flicker).
    const cartItemsRef = useRef(cartState.items)
    useEffect(() => {
        cartItemsRef.current = cartState.items
    }, [cartState.items])

        const [offerPrompt, setOfferPrompt] = useState<{ product: any; offerAmount: number; existingCartItemId?: string } | null>(null)
  
  // Selection State
  const [selectedProductIndex, setSelectedProductIndex] = useState<number>(-1)
  const [selectedCartIndex, setSelectedCartIndex] = useState<number>(-1)
  const lastEnterTime = useRef<number>(0)
  const addItemTimeoutRef = useRef<NodeJS.Timeout | null>(null)

    const requestAddProduct = useCallback(async (product: any) => {
                // Only open the variation chooser if the product has rows in tbl_product_variations.
                // Use stored procedure check (with server-side fallback) for correctness.
                const productId = Number(product?.id)
                const meta = await getProductVariationsMeta(productId)
                const fallbackCount = Number(product?.variations_count ?? 0)
                const variationsCount = meta?.success ? Number(meta.variationsCount ?? 0) : fallbackCount

                // If there are multiple variations, we still need the chooser.
                if (variationsCount > 1) {
                    router.push(`/pos/product/${productId}`)
                    return
                }

                // If there is exactly one variation, skip chooser and add directly.
                let productForCart = product
                if (variationsCount === 1) {
                    const one = await getSingleProductVariationForCart(productId)
                    if (one?.success && one.variation) {
                        const v: any = one.variation
                        const vPrice = Number(v?.selling_price ?? 0)
                        const vCost = Number(v?.cost_price ?? 0)

                        productForCart = {
                            ...product,
                            price: Number.isFinite(vPrice) && vPrice > 0 ? vPrice : Number(product?.price ?? 0),
                            cost: Number.isFinite(vCost) && vCost >= 0 ? vCost : Number(product?.cost ?? 0),
                            variation_id: Number(v?.id),
                            variation_sku: String(v?.sku ?? ''),
                            variation_label: getVariationLabel(v),
                        }
                    } else {
                        // If we can't resolve the single variation, fall back to chooser.
                        router.push(`/pos/product/${productId}`)
                        return
                    }
                }

        // Prefer the precomputed list value, but fall back to a direct server lookup
        // (we've seen cases where list serialization/mapping caused offer to be missing).
        let offerAmount = toNumber(productForCart?.active_offer_amount)
        if (offerAmount <= 0) {
            const res = await getActiveOfferForProduct(productId)
            offerAmount = toNumber(res?.offerAmount)
        }

        const incomingVariationId = productForCart?.variation_id != null ? Number(productForCart.variation_id) : null
        const existingItem = cartItemsRef.current.find(i => {
            const sameProduct = Number(i.product_id) === productId
            const sameVariation = (i.variation_id != null ? Number(i.variation_id) : null) === incomingVariationId
            return sameProduct && sameVariation
        })
        const offerAvailable = offerAmount > 0

        // Prompt rules:
        // - First add: always prompt when an offer exists.
        // - Already in cart: prompt if offer exists and hasn't been applied yet.
        if (offerAvailable) {
            if (!existingItem) {
                setOfferPrompt({ product: productForCart, offerAmount })
                return
            }
            if (Number(existingItem.discountValue || 0) <= 0) {
                setOfferPrompt({ product: productForCart, offerAmount, existingCartItemId: existingItem.id })
                return
            }
        }

        // Default add: no offer prompt / offer not applied.
        dispatch({ type: 'ADD_ITEM', payload: { ...productForCart, applyOffer: false } })
    }, [dispatch, router])

  const fetchProducts = useCallback(async (searchQuery: string, autoAddFirstResult = false, page: number = 1) => {
    setIsLoading(true)
    try {
         // For cashier view we want the full list when no search query.
         // When searching, keep results small and fast.
         const limit = searchQuery ? 30 : 1000
         const result = await getPOSProducts(searchQuery, page, limit)
       
       // "Enter-to-Add" logic: If Enter was pressed and we have results, add the FIRST one.
       if (autoAddFirstResult && result.products && result.products.length > 0 && searchQuery) {
           const product = result.products[0]
                     // Route through offer prompt logic
                     requestAddProduct(product)
           setQuery('') // Clear search
           setSelectedProductIndex(-1) // Reset selection
       }

       setProducts(result.products || [])
         setCurrentPage(result.currentPage || page)
         setTotalPages(result.totalPages || 1)
       // Reset product selection on new search
       setSelectedProductIndex(-1)
    } catch (error) {
       console.error(error)
    } finally {
       setIsLoading(false)
    }
    }, [requestAddProduct])

  useEffect(() => {
        // Always refresh from server on mount so cashier doesn't get stuck with the initial SSR page size.
        fetchProducts('', false, 1)
    }, [fetchProducts])

  // Memoize handleSearch to prevent infinite loop in POSTopBar
  const handleSearch = useCallback((term: string, isEnter = false) => {
    setQuery(term)
        fetchProducts(term, isEnter, 1)
    }, [fetchProducts])


  // Keyboard Navigation Logic
  useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
          // Ignore if focus is in an input field (except for Escape which is handled globally to focus search)
          // But wait, the requirements say "Pressing esc should focus on the search bar". 
          // POSTopBar handles Esc to focus itself.
          // We need to handle Arrow keys and Page keys.
          
          const target = e.target as HTMLElement;
          const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT';

          // 1. Esc refocussing search is handled in POSTopBar, but let's ensure we don't block it.
          // In fact, if we are in an input and press Arrow keys, we probably want normal input behavior?
          // Requirement: "Arrow keys should navigate and select the rows of the product table."
          
          if (isInput) {
            // Allow Escape to propagate (POSTopBar handles it)
            // Allow Arrow keys inside search box to move cursor? 
            // If user wants to navigate product list, they typically shouldn't be focused on search text?
            // Actually, typical POS behavior: search -> enter -> adds item.
            // If just navigating: Up/Down should probably steal focus or work if search isn't "consuming" them?
            // Let's assume if search has focus, Up/Down might be needed for autocomplete? 
            // But here we rely on the table.
            // Let's only hijack keys if NOT in input OR if it is a specific navigation key we want to override carefully.
            
            if (e.key === 'Escape') return; // Let POSTopBar handle it
            // For now, let's say if you are typing, Arrows move cursor.
            // But if you hit arrow down from search bar, maybe you want to jump to list?
            if (e.key === 'ArrowDown' && target.getAttribute('placeholder')?.includes('Search')) {
                 // Special case: Arrow Down from search bar -> focus list (select index 0)
                 e.preventDefault();
                 setSelectedProductIndex(0);
                 (document.activeElement as HTMLElement)?.blur(); // blur input
                 return;
            }
            return; 
          }

          // Global Enter Check for Double-Press (Focus Payment)
          if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
              const now = Date.now();
              if (now - lastEnterTime.current < 500) {
                  e.preventDefault();
                  // Cancel any pending add item action
                  if (addItemTimeoutRef.current) {
                      clearTimeout(addItemTimeoutRef.current)
                      addItemTimeoutRef.current = null
                  }
                  
                  // Dispatch Custom Event for SummaryPanel
                  window.dispatchEvent(new Event('focus-payment-input'));
                  lastEnterTime.current = 0; // Reset
                  return;
              }
              lastEnterTime.current = now;
          }

          // 2. Product Table Navigation (Arrow Keys)
          if (products.length > 0) {
              if (e.key === 'ArrowDown') {
                  e.preventDefault()
                  setSelectedProductIndex(prev => Math.min(prev + 1, products.length - 1))
              } else if (e.key === 'ArrowUp') {
                  e.preventDefault()
                  setSelectedProductIndex(prev => Math.max(prev - 1, 0))
              } else if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && selectedProductIndex >= 0) {
                  e.preventDefault()
                  const product = products[selectedProductIndex]
                  if (product) {
                      // Add delay to allow catching double enter
                      const timeoutId = setTimeout(() => {
                           requestAddProduct(product)
                           addItemTimeoutRef.current = null
                      }, 250)
                      addItemTimeoutRef.current = timeoutId
                  }
              }
          }

          // 3. Cart Navigation (PageUp / PageDown)
          const cartItems = cartState.items;
          if (cartItems.length > 0) {
              if (e.key === 'PageDown') {
                  e.preventDefault()
                  setSelectedCartIndex(prev => {
                      const next = prev + 1;
                      return next >= cartItems.length ? prev : next; 
                      // or wrap around? "Navigate and select". Let's clamp.
                      // Actually requirement: "Page up and page down should navigate the cart item rows"
                      // Default PageUp/Down scrolls page. We preventDefault.
                  })
                  // If nothing selected yet, select first
                  if (selectedCartIndex === -1) setSelectedCartIndex(0)
              } else if (e.key === 'PageUp') {
                  e.preventDefault()
                  setSelectedCartIndex(prev => Math.max(prev - 1, 0))
              }
          }

          // 4. Cart Quantity (+ / -)
          if (selectedCartIndex >= 0 && selectedCartIndex < cartItems.length) {
              const item = cartItems[selectedCartIndex];
              if (e.key === '+' || e.key === '=') { // + often needs shift on some layouts, but key property handles char usually. '=' is unshifted '+' key on standard US.
                   e.preventDefault()
                   dispatch({ type: 'UPDATE_QUANTITY', payload: { id: item.id, quantity: item.quantity + 1 } })
              } else if (e.key === '-') {
                   e.preventDefault()
                   if (item.quantity > 1) {
                       dispatch({ type: 'UPDATE_QUANTITY', payload: { id: item.id, quantity: item.quantity - 1 } })
                   } else {
                       // Optional: Remove if 0? usually better to explicit remove.
                       // Requirement just says change item count.
                   }
              } else if (e.key === 'Backspace' || e.key === 'Delete') {
                   // Bonus: Delete item
                   e.preventDefault()
                   dispatch({ type: 'REMOVE_ITEM', payload: item.id })
                   setSelectedCartIndex(prev => Math.min(prev, cartItems.length - 2)) // Adjust selection
              }
          }
      }

      window.addEventListener('keydown', handleKeyDown)
      return () => window.removeEventListener('keydown', handleKeyDown)
    }, [products, selectedProductIndex, cartState.items, selectedCartIndex, dispatch, requestAddProduct])

  // Reset cart selection if items empty
  useEffect(() => {
      if (cartState.items.length === 0) setSelectedCartIndex(-1)
      else if (selectedCartIndex >= cartState.items.length) setSelectedCartIndex(cartState.items.length - 1)
  }, [cartState.items.length])

  return (
    <POSLayout>
            <OfferApplyModal
                isOpen={!!offerPrompt}
                productName={offerPrompt?.product?.name || ''}
                originalPrice={Number(offerPrompt?.product?.price || 0)}
                offerAmount={Number(offerPrompt?.offerAmount || 0)}
                onApply={() => {
                    if (!offerPrompt) return
                    const product = offerPrompt.product
                    const offerAmount = Number(offerPrompt.offerAmount || 0)

                    // If item already exists in cart and currently has no discount,
                    // apply the offer discount to that existing line.
                    if (offerPrompt.existingCartItemId) {
                        dispatch({
                            type: 'UPDATE_DISCOUNT',
                            payload: { id: offerPrompt.existingCartItemId, type: 'fixed', value: offerAmount }
                        })
                        setOfferPrompt(null)
                        return
                    }

                    dispatch({ type: 'ADD_ITEM', payload: { ...product, applyOffer: true } })
                    setOfferPrompt(null)
                }}
                onSkip={() => {
                    if (!offerPrompt) return
                    dispatch({ type: 'ADD_ITEM', payload: { ...offerPrompt.product, applyOffer: false } })
                    setOfferPrompt(null)
                }}
                onClose={() => setOfferPrompt(null)}
            />
      <div className="flex h-full w-full bg-zinc-950">
         {/* Left Side (2/3) - Products & Cart */}
         <motion.div
           initial={{ opacity: 0, x: -20 }}
           animate={{ opacity: 1, x: 0 }}
           transition={{ type: 'spring', stiffness: 300, damping: 26 }}
           className="flex-[2] flex flex-col min-w-0 border-r border-zinc-800"
         >
             {/* Search Bar & User Info */}
             <POSTopBar 
                onSearch={handleSearch} 
                user={user} 
                searchedTerm={query} 
                onClearSearch={() => setQuery('')}
             />

             {/* Product List Area (Top 55%) */}
             <div className="h-[55%] flex flex-col border-b border-zinc-800">
                 <POSProductList 
                    products={products} 
                    isLoading={isLoading} 
                    currentPage={currentPage}
                                        totalPages={totalPages}
                                        onPageChange={(p) => {
                                            setCurrentPage(p)
                                            fetchProducts(query, false, p)
                                        }}
                    selectedIndex={selectedProductIndex}
                    onAddProduct={requestAddProduct}
                 />
             </div>
             
             {/* Cart Table Area (Bottom 45%) */}
             <motion.div
               initial={{ opacity: 0, y: 20 }}
               animate={{ opacity: 1, y: 0 }}
               transition={{ type: 'spring', stiffness: 300, damping: 26, delay: 0.15 }}
               className="flex-1 min-h-0 bg-zinc-900 overflow-hidden flex flex-col"
             >
                 <POSCartTable 
                    selectedIndex={selectedCartIndex}
                 />
             </motion.div>
         </motion.div>
         
         {/* Right Side (1/3) - Summary & Actions */}
         <div className="flex-1 flex flex-col min-w-[350px] max-w-[450px] bg-zinc-900 border-l border-zinc-800">
             <POSSummaryPanel paymentMethods={paymentMethods} user={user} onSaleSuccess={() => fetchProducts(query, false, currentPage)} />
         </div>
      </div>
    </POSLayout>
  )
}
