import React, { useEffect } from 'react'
import { CheckCircleIcon, XCircleIcon, XMarkIcon } from '@heroicons/react/24/outline'

export type ToastType = 'success' | 'error' | 'info'

interface ToastProps {
  message: string
  type?: ToastType
  duration?: number
  onClose: () => void
}

export default function Toast({ message, type = 'info', duration = 3000, onClose }: ToastProps) {
  useEffect(() => {
    if (duration > 0) {
      const timer = setTimeout(() => {
        onClose()
      }, duration)
      return () => clearTimeout(timer)
    }
  }, [duration, onClose])

  const bgColors = {
    success: 'bg-green-100 border-green-400 text-green-700',
    error: 'bg-red-100 border-red-400 text-red-700',
    info: 'bg-blue-100 border-blue-400 text-blue-700'
  }

  const icons = {
    success: <CheckCircleIcon className="w-5 h-5 text-green-500" />,
    error: <XCircleIcon className="w-5 h-5 text-red-500" />,
    info: <CheckCircleIcon className="w-5 h-5 text-blue-500" />
  }

  return (
    <div className={`fixed bottom-5 left-5 z-[500] flex items-center p-4 rounded-lg shadow-lg border ${bgColors[type]} transition-all animate-slide-up max-w-sm`}>
      <div className="mr-3 flex-shrink-0">
        {icons[type]}
      </div>
      <div className="flex-1 mr-2 text-sm font-medium">
        {message}
      </div>
      <button onClick={onClose} className="p-1 hover:bg-black/5 rounded-full transition-colors">
        <XMarkIcon className="w-4 h-4 opacity-50 hover:opacity-100" />
      </button>
    </div>
  )
}
