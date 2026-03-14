'use client'

import { useEffect, useMemo } from 'react'
import { motion, AnimatePresence } from 'motion/react'

interface OfferApplyModalProps {
  isOpen: boolean
  productName: string
  originalPrice: number
  offerAmount: number
  onApply: () => void
  onSkip: () => void
  onClose: () => void
}

function formatPrice(value: number) {
  return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export default function OfferApplyModal({
  isOpen,
  productName,
  originalPrice,
  offerAmount,
  onApply,
  onSkip,
  onClose
}: OfferApplyModalProps) {
  useEffect(() => {
    if (!isOpen) return
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [isOpen, onClose])

  const clampedOffer = useMemo(() => Math.min(Math.max(offerAmount || 0, 0), originalPrice || 0), [offerAmount, originalPrice])
  const finalUnitPrice = useMemo(() => Math.max((originalPrice || 0) - clampedOffer, 0), [originalPrice, clampedOffer])

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[60] overflow-y-auto" aria-labelledby="modal-title" role="dialog" aria-modal="true">
          <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-zinc-950/60 backdrop-blur-sm"
              aria-hidden="true"
              onClick={onClose}
            />

            <span className="hidden sm:inline-block sm:align-middle sm:h-screen" aria-hidden="true">
              &#8203;
            </span>

            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: 'spring', stiffness: 400, damping: 28 }}
              className="relative z-10 inline-block align-bottom bg-white dark:bg-zinc-900 rounded-2xl text-left overflow-hidden shadow-2xl sm:my-8 sm:align-middle sm:max-w-lg sm:w-full"
            >
              <div className="px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                <div className="sm:flex sm:items-start">
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 25, delay: 0.1 }}
                    className="mx-auto flex-shrink-0 flex items-center justify-center h-12 w-12 rounded-full bg-blue-100 dark:bg-blue-900/30 sm:mx-0 sm:h-10 sm:w-10"
                  >
                    <svg
                      className="h-6 w-6 text-blue-600 dark:text-blue-400"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      aria-hidden="true"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 1.343-3 3v1h6v-1c0-1.657-1.343-3-3-3z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 12h14v7a2 2 0 01-2 2H7a2 2 0 01-2-2v-7z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 12V9a5 5 0 0110 0v3" />
                    </svg>
                  </motion.div>

                  <div className="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left w-full">
                    <motion.h3
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.15 }}
                      className="text-lg leading-6 font-medium text-zinc-900 dark:text-white"
                      id="modal-title"
                    >
                      Offer available
                    </motion.h3>

                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.2 }}
                      className="mt-2 space-y-2"
                    >
                      <p className="text-sm text-zinc-600 dark:text-zinc-400">
                        Apply offer discount for <span className="font-medium text-zinc-900 dark:text-white">{productName}</span>?
                      </p>

                      <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950/40 p-3 text-sm">
                        <div className="flex justify-between">
                          <span className="text-zinc-600 dark:text-zinc-400">Original</span>
                          <span className="font-mono text-zinc-900 dark:text-white">Rs. {formatPrice(originalPrice || 0)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-zinc-600 dark:text-zinc-400">Offer discount (per item)</span>
                          <span className="font-mono text-blue-700 dark:text-blue-300">- Rs. {formatPrice(clampedOffer)}</span>
                        </div>
                        <div className="flex justify-between pt-2 mt-2 border-t border-zinc-200 dark:border-zinc-700">
                          <span className="text-zinc-600 dark:text-zinc-400">Final unit price</span>
                          <span className="font-mono font-semibold text-zinc-900 dark:text-white">Rs. {formatPrice(finalUnitPrice)}</span>
                        </div>
                      </div>

                      <p className="text-xs text-zinc-500 dark:text-zinc-500">
                        Discount multiplies with quantity (e.g. qty 3 saves Rs. {formatPrice(clampedOffer * 3)}).
                      </p>
                    </motion.div>
                  </div>
                </div>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25 }}
                className="bg-zinc-50 dark:bg-zinc-800/50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse gap-2 rounded-b-2xl"
              >
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  className="w-full inline-flex justify-center rounded-xl border border-transparent shadow-sm px-4 py-2 bg-blue-600 text-base font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 sm:ml-3 sm:w-auto sm:text-sm transition-colors duration-150"
                  onClick={onApply}
                >
                  Apply offer
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  className="w-full inline-flex justify-center rounded-xl border border-zinc-300 dark:border-zinc-700 shadow-sm px-4 py-2 bg-white dark:bg-zinc-900 text-base font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-zinc-500 sm:w-auto sm:text-sm transition-colors duration-150"
                  onClick={onSkip}
                >
                  No, add without offer
                </motion.button>
              </motion.div>
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  )
}
