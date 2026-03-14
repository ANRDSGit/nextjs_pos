'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { AlertTriangle, Loader2, X } from 'lucide-react'

interface DeleteConfirmationModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => Promise<void>
  title: string
  message: string
  confirmText?: string
  confirmingText?: string
  variant?: 'danger' | 'warning' | 'success' | 'primary'
}

const variantConfig = {
  danger: {
    iconBg: 'bg-red-100 dark:bg-red-900/20',
    iconColor: 'text-red-500',
    ringColor: 'ring-red-500/20',
    btnGradient: 'from-red-500 to-rose-600 hover:from-red-600 hover:to-rose-700',
    shadow: 'shadow-red-500/20',
  },
  warning: {
    iconBg: 'bg-amber-100 dark:bg-amber-900/20',
    iconColor: 'text-amber-500',
    ringColor: 'ring-amber-500/20',
    btnGradient: 'from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700',
    shadow: 'shadow-amber-500/20',
  },
  success: {
    iconBg: 'bg-emerald-100 dark:bg-emerald-900/20',
    iconColor: 'text-emerald-500',
    ringColor: 'ring-emerald-500/20',
    btnGradient: 'from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700',
    shadow: 'shadow-emerald-500/20',
  },
  primary: {
    iconBg: 'bg-blue-100 dark:bg-blue-900/20',
    iconColor: 'text-blue-500',
    ringColor: 'ring-blue-500/20',
    btnGradient: 'from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700',
    shadow: 'shadow-blue-500/20',
  },
} as const

export default function DeleteConfirmationModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Delete',
  confirmingText = 'Deleting...',
  variant = 'danger',
}: DeleteConfirmationModalProps) {
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting) onClose()
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [onClose, isDeleting])

  const handleConfirm = async () => {
    setIsDeleting(true)
    try {
      await onConfirm()
    } finally {
      setIsDeleting(false)
      onClose()
    }
  }

  const styles = variantConfig[variant]

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => !isDeleting && onClose()}
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 350 }}
            className="relative w-full max-w-md bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl overflow-hidden"
          >
            {/* Content */}
            <div className="p-6">
              {/* Close button */}
              <motion.button
                whileHover={{ scale: 1.1, rotate: 90 }}
                whileTap={{ scale: 0.9 }}
                type="button"
                onClick={onClose}
                disabled={isDeleting}
                className="absolute top-4 right-4 p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </motion.button>

              {/* Icon */}
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', delay: 0.1, stiffness: 300 }}
                className={`w-14 h-14 rounded-2xl ${styles.iconBg} ring-4 ${styles.ringColor} flex items-center justify-center mb-5`}
              >
                <AlertTriangle className={`w-7 h-7 ${styles.iconColor}`} strokeWidth={1.8} />
              </motion.div>

              {/* Text */}
              <motion.h3
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.12 }}
                className="text-lg font-bold text-zinc-900 dark:text-white mb-2"
              >
                {title}
              </motion.h3>
              <motion.p
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.16 }}
                className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed"
              >
                {message}
              </motion.p>
            </div>

            {/* Actions */}
            <div className="px-6 py-4 border-t border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-900/50 flex items-center justify-end gap-3">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={onClose}
                disabled={isDeleting}
                className="px-4 py-2.5 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 border border-zinc-200 dark:border-zinc-700 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50"
              >
                Cancel
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={handleConfirm}
                disabled={isDeleting}
                className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white rounded-xl bg-gradient-to-r ${styles.btnGradient} shadow-lg ${styles.shadow} transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {confirmingText}
                  </>
                ) : (
                  confirmText
                )}
              </motion.button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
