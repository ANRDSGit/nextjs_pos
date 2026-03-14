'use client'

import React, { createContext, useContext, useReducer, useEffect } from 'react'

// Types
export interface CartItem {
  id: string
  product_id: number
  variation_id?: number | null
  variation_sku?: string | null
  variation_label?: string | null
  name: string
  price: number
  original_price: number
  cost: number
  quantity: number
  subtotal: number
  discount: number
  barcode?: string
  discountType: 'fixed' | 'percentage'
  discountValue: number
  // Warranty allocation at checkout (per-unit warranty IDs, length <= quantity)
  warranty_ids?: number[]
  // When true/undefined, POS may auto-fill warranties up to quantity.
  // Set to false once the user manually edits warranty selection.
  warranties_auto?: boolean
}

interface CartState {
  items: CartItem[]
  customer: any | null
  paymentMethods: Record<string, number>
  discount: number
  taxRate: number
}

type Action =
  | { type: 'ADD_ITEM'; payload: any }
  | { type: 'UPDATE_QUANTITY'; payload: { id: string; quantity: number } }
  | { type: 'UPDATE_DISCOUNT'; payload: { id: string; type: 'fixed' | 'percentage'; value: number } }
  | { type: 'UPDATE_WARRANTIES'; payload: { id: string; warrantyIds: number[] } }
  | { type: 'REMOVE_ITEM'; payload: string }
  | { type: 'SET_CUSTOMER'; payload: any }
  | { type: 'UPDATE_PAYMENT'; payload: { method: string; amount: number } }
  | { type: 'RESET_CART' }
  | { type: 'SET_CART'; payload: CartState }

const initialState: CartState = {
  items: [],
  customer: null,
  paymentMethods: {},
  discount: 0,
  taxRate: 0
}

const CartContext = createContext<{
  state: CartState
  dispatch: React.Dispatch<Action>
  totals: {
    subtotal: number
    tax: number
    discount: number
    total: number
    paid: number
    change: number
  }
}>({
  state: initialState,
  dispatch: () => null,
  totals: { subtotal: 0, tax: 0, discount: 0, total: 0, paid: 0, change: 0 }
})

function calculateItemSubtotal(item: CartItem): CartItem {
    let discountAmount = 0
    if (item.discountType === 'fixed') {
        discountAmount = item.discountValue
    } else {
        discountAmount = (item.price * item.discountValue) / 100
    }
    
    // Ensure discount doesn't exceed price
    if (discountAmount > item.price) discountAmount = item.price
    
    item.discount = discountAmount
    item.subtotal = (item.price - discountAmount) * item.quantity
    return item
}

function cartReducer(state: CartState, action: Action): CartState {
  console.log('Cart Reducer Action:', action.type, action);
  switch (action.type) {
    case 'ADD_ITEM': {
      const product = action.payload
      const incomingProductId = Number(product?.id)
      const incomingVariationId = product?.variation_id != null ? Number(product.variation_id) : null
      const incomingKey = `${incomingProductId}:${incomingVariationId ?? ''}`
      const existingItemIndex = state.items.findIndex(i => {
        const existingKey = `${Number(i.product_id)}:${i.variation_id != null ? Number(i.variation_id) : ''}`
        return existingKey === incomingKey
      })

      const addQtyRaw = product?.quantity
      const addQty = Number.isFinite(Number(addQtyRaw)) ? Math.max(1, Math.floor(Number(addQtyRaw))) : 1
      
      // Calculate initial discount from offer only if explicitly applied
      const initialDiscountType: 'fixed' | 'percentage' = 'fixed'
      let initialDiscountValue = 0

      const applyOffer = !!product.applyOffer
      if (applyOffer && product.active_offer_amount) {
        initialDiscountValue = Number(product.active_offer_amount)
      }

      if (existingItemIndex > -1) {
        const newItems = [...state.items]
        const item = { ...newItems[existingItemIndex] } // Copy item to avoid mutation
        item.quantity += addQty
        calculateItemSubtotal(item) // Recalculate
        newItems[existingItemIndex] = item
        return { ...state, items: newItems }
      } else {
        const newItem: CartItem = {
          id: Math.random().toString(36).substr(2, 9),
          product_id: product.id,
          variation_id: incomingVariationId,
          variation_sku: product?.variation_sku ?? null,
          variation_label: product?.variation_label ?? null,
          name: product.name,
          barcode: product?.variation_sku || product.barcode,
          price: Number(product.price),
          original_price: Number(product.price),
          cost: Number(product.cost || 0),
          quantity: addQty,
          subtotal: 0, // calc below
          discount: 0, // calc below
          discountType: initialDiscountType,
          discountValue: initialDiscountValue,
          warranty_ids: [],
          warranties_auto: true,
        }
        calculateItemSubtotal(newItem)
        return { ...state, items: [...state.items, newItem] }
      }
    }
    case 'UPDATE_QUANTITY': {
      const { id, quantity } = action.payload
      if (quantity < 0) return state // Allow 0, but maybe handle remove elsewhere?
      
      const newItems = state.items.map(item => {
        if (item.id === id) {
            const updated = { ...item, quantity }
            // Keep warranty allocation aligned to quantity
            if (Array.isArray(updated.warranty_ids)) {
              updated.warranty_ids = updated.warranty_ids.slice(0, Math.max(0, quantity))
            }
            return calculateItemSubtotal(updated)
        }
        return item
      })
      return { ...state, items: newItems }
    }
    case 'UPDATE_DISCOUNT': {
        const { id, type, value } = action.payload
        const newItems = state.items.map(item => {
            if (item.id === id) {
                const updated = { ...item, discountType: type, discountValue: value }
                return calculateItemSubtotal(updated)
            }
            return item
        })
        return { ...state, items: newItems }
    }
    case 'UPDATE_WARRANTIES': {
      const { id, warrantyIds } = action.payload
      const normalized = Array.isArray(warrantyIds)
        ? warrantyIds.map(n => Number(n)).filter(n => Number.isFinite(n) && n > 0)
        : []

      const newItems = state.items.map(item => {
        if (item.id !== id) return item
        const capped = normalized.slice(0, Math.max(0, item.quantity))
        // Mark as manual override to prevent auto-fill from re-assigning.
        return { ...item, warranty_ids: capped, warranties_auto: false }
      })

      return { ...state, items: newItems }
    }
    case 'REMOVE_ITEM':
      return { ...state, items: state.items.filter(i => i.id !== action.payload) }
    case 'SET_CUSTOMER':
      return { ...state, customer: action.payload }
    case 'UPDATE_PAYMENT':
      return { 
        ...state, 
        paymentMethods: { ...state.paymentMethods, [action.payload.method]: action.payload.amount }
      }
    case 'RESET_CART':
      return initialState
    case 'SET_CART':
      return action.payload
    default:
      return state
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, initialState)

  // Calculate totals
  const lineGross = state.items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const lineDiscount = state.items.reduce((sum, item) => sum + (item.discount || 0) * item.quantity, 0)
  const subtotal = lineGross
  const netSubtotal = Math.max(lineGross - lineDiscount, 0)
  const tax = netSubtotal * state.taxRate
  const total = netSubtotal + tax - state.discount
  
  const paid = Object.values(state.paymentMethods).reduce((a, b) => a + (Number(b) || 0), 0)
  const change = paid - total

  return (
    <CartContext.Provider
      value={{
        state,
        dispatch,
        totals: {
          subtotal,
          tax,
          discount: lineDiscount + state.discount,
          total,
          paid,
          change
        }
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export const useCart = () => useContext(CartContext)
