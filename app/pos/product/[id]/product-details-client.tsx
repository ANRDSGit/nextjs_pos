'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useCart } from '@/app/pos/context/CartContext'
import { motion, AnimatePresence, type Variants } from 'motion/react'

function getImageUrls(images: any[]): string[] {
  if (!Array.isArray(images)) return []
  return images
    .map((img) => String(img?.image_url ?? '').trim())
    .filter(Boolean)
}

function getVariationLabel(v: any): string {
  const sku = String(v?.sku ?? '').trim()
  const parts = [v?.size, v?.color, v?.material].map((x) => String(x ?? '').trim()).filter(Boolean)
  const attrs = parts.length ? parts.join(' • ') : ''
  if (sku && attrs) return `${sku} • ${attrs}`
  return sku || attrs || 'Variation'
}

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.06, delayChildren: 0.1 },
  },
}

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring' as const, stiffness: 350, damping: 26 },
  },
}

export default function ProductDetailsClient({ product }: { product: any }) {
  const router = useRouter()
  const { dispatch } = useCart()

  const variations = useMemo(() => (Array.isArray(product?.variations) ? product.variations : []), [product])
  const productImages = useMemo(() => getImageUrls(product?.images), [product])

  const [selectedVariationId, setSelectedVariationId] = useState<number | null>(null)
  const [qty, setQty] = useState<number>(1)

  const selectedVariation = useMemo(() => {
    if (!selectedVariationId) return null
    return variations.find((v: any) => Number(v?.id) === selectedVariationId) ?? null
  }, [selectedVariationId, variations])

  const galleryImages = useMemo(() => {
    const variationImages = selectedVariation ? getImageUrls(selectedVariation?.images) : []
    return variationImages.length ? variationImages : productImages
  }, [selectedVariation, productImages])

  const [activeImage, setActiveImage] = useState<string>('')

  // Keep active image in sync when gallery changes
  useMemo(() => {
    const next = galleryImages[0] || ''
    if (next && next !== activeImage) setActiveImage(next)
    if (!next) setActiveImage('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [galleryImages.join('|')])

  const variationRequired = variations.length > 0
  const canAdd = !variationRequired || !!selectedVariation

  const handleAddToCart = () => {
    if (!canAdd) return

    const q = Number.isFinite(qty) && qty > 0 ? Math.floor(qty) : 1

    const variation = selectedVariation
    const unitPrice = variation ? Number(variation?.selling_price ?? 0) : Number(product?.price ?? 0)
    const unitCost = variation ? Number(variation?.cost_price ?? 0) : Number(product?.cost ?? 0)

    dispatch({
      type: 'ADD_ITEM',
      payload: {
        ...product,
        id: product.id,
        price: unitPrice,
        cost: unitCost,
        // Attach variation identity so the cart can keep separate lines
        variation_id: variation ? Number(variation.id) : null,
        variation_sku: variation ? String(variation.sku ?? '') : null,
        variation_label: variation ? getVariationLabel(variation) : null,
        quantity: q,
        applyOffer: false,
      },
    })

    router.push('/pos')
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 26 }}
      className="max-w-5xl mx-auto p-6"
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Gallery */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 26, delay: 0.1 }}
        >
          <div className="w-full aspect-video rounded-2xl border-2 border-zinc-200/80 dark:border-zinc-700/60 bg-zinc-100 dark:bg-zinc-900 overflow-hidden shadow-sm">
            <AnimatePresence mode="wait">
              {activeImage ? (
                <motion.img
                  key={activeImage}
                  src={activeImage}
                  alt="Product"
                  className="w-full h-full object-cover"
                  initial={{ opacity: 0, scale: 1.03 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.25 }}
                />
              ) : (
                <motion.div
                  key="no-image"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="w-full h-full flex flex-col items-center justify-center gap-2 text-zinc-400 dark:text-zinc-600"
                >
                  <svg className="w-16 h-16 opacity-30" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                  <span className="text-sm">No images</span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {galleryImages.length > 1 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="mt-3 flex gap-2 overflow-auto custom-scrollbar pb-1"
            >
              {galleryImages.map((url, idx) => {
                const isActive = url === activeImage
                return (
                  <motion.button
                    key={url + idx}
                    type="button"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setActiveImage(url)}
                    className={`w-20 h-14 rounded-xl border-2 overflow-hidden shrink-0 transition-colors duration-200 ${
                      isActive
                        ? 'border-blue-500 shadow-sm shadow-blue-500/30'
                        : 'border-zinc-200/80 dark:border-zinc-700/60 hover:border-zinc-300 dark:hover:border-zinc-600 opacity-70 hover:opacity-100'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="Thumb" className="w-full h-full object-cover" />
                  </motion.button>
                )
              })}
            </motion.div>
          )}
        </motion.div>

        {/* Details */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 26, delay: 0.15 }}
          className="flex flex-col gap-5"
        >
          <div>
            <motion.h1
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="text-2xl font-bold text-zinc-900 dark:text-white leading-tight"
            >
              {product?.name}
            </motion.h1>
            {product?.product_categories?.name && (
              <motion.span
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.25 }}
                className="inline-flex items-center mt-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
              >
                {product.product_categories.name}
              </motion.span>
            )}
          </div>

          <div>
            <div className="text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-2.5">Choose a Variation</div>

            {variations.length === 0 ? (
              <div className="text-sm text-zinc-500 italic">This product has no variations.</div>
            ) : (
              <motion.div
                variants={containerVariants}
                initial="hidden"
                animate="visible"
                className="space-y-2 max-h-72 overflow-y-auto custom-scrollbar pr-1"
              >
                {variations.map((v: any) => {
                  const id = Number(v?.id)
                  const selected = id === selectedVariationId
                  const stock = Number(v?.stock ?? v?.quantity ?? 0)
                  return (
                    <motion.button
                      key={String(v?.id)}
                      variants={itemVariants}
                      whileHover={{ scale: 1.01, y: -1 }}
                      whileTap={{ scale: 0.99 }}
                      type="button"
                      onClick={() => setSelectedVariationId(id)}
                      className={`w-full text-left rounded-xl border-2 p-3 group relative overflow-hidden transition-colors duration-200 ${
                        selected
                          ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/25 shadow-sm shadow-blue-500/20'
                          : 'border-zinc-200/80 dark:border-zinc-700/80 hover:border-blue-300 dark:hover:border-blue-700 hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
                      }`}
                    >
                      <AnimatePresence>
                        {selected && (
                          <motion.div
                            initial={{ scale: 0, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0, opacity: 0 }}
                            transition={{ type: 'spring', stiffness: 500, damping: 25 }}
                            className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-blue-500 flex items-center justify-center"
                          >
                            <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                          </motion.div>
                        )}
                      </AnimatePresence>
                      <div className="flex items-start justify-between gap-4 pr-6">
                        <div className="min-w-0">
                          <div className={`text-sm font-bold truncate transition-colors ${selected ? 'text-blue-700 dark:text-blue-300' : 'text-zinc-800 dark:text-zinc-100'}`}>
                            {getVariationLabel(v)}
                          </div>
                          <div className="text-[11px] text-zinc-400 font-mono mt-0.5">SKU: {v?.sku || '—'}</div>
                        </div>
                        <div className="flex flex-col items-end shrink-0">
                          <div className="text-base font-black text-blue-600 dark:text-blue-400">
                            Rs. {Number(v?.selling_price ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </div>
                        </div>
                      </div>
                    </motion.button>
                  )
                })}
              </motion.div>
            )}
          </div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <div className="text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-2.5">Quantity</div>
            <div className="flex items-center gap-2">
              <motion.button
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.85 }}
                type="button"
                onClick={() => setQty((p) => Math.max(1, (Number.isFinite(p) ? p : 1) - 1))}
                className="w-10 h-10 rounded-xl border-2 border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:border-blue-400 hover:text-blue-600 font-bold text-lg transition-colors duration-150"
              >
                −
              </motion.button>
              <input
                type="number"
                min={1}
                value={qty}
                onChange={(e) => setQty(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
                className="w-20 h-10 rounded-xl border-2 border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 text-center text-zinc-900 dark:text-white font-bold focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all"
              />
              <motion.button
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.85 }}
                type="button"
                onClick={() => setQty((p) => (Number.isFinite(p) ? p + 1 : 2))}
                className="w-10 h-10 rounded-xl border-2 border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:border-blue-400 hover:text-blue-600 font-bold text-lg transition-colors duration-150"
              >
                +
              </motion.button>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
          >
            <motion.button
              whileHover={{ scale: 1.01, y: -1 }}
              whileTap={{ scale: 0.98 }}
              type="button"
              disabled={!canAdd}
              onClick={handleAddToCart}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 disabled:from-zinc-300 disabled:to-zinc-400 dark:disabled:from-zinc-700 dark:disabled:to-zinc-600 disabled:cursor-not-allowed text-white font-black shadow-md shadow-emerald-500/25 hover:shadow-emerald-500/40 disabled:shadow-none transition-colors duration-200 flex items-center justify-center gap-2 text-sm"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
              Add to Cart
            </motion.button>
            <AnimatePresence>
              {variationRequired && !selectedVariation && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="mt-2 text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1 overflow-hidden"
                >
                  <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                  Please select a variation to continue
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      </div>
    </motion.div>
  )
}
