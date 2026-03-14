import { useState, useEffect, useCallback, useRef } from 'react'
import { createSale } from '@/app/actions/pos'

// crypto.randomUUID() requires a secure context (HTTPS).
// The Tauri webview loads over HTTP so we need a fallback.
function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  // RFC-4122 v4 UUID fallback using Math.random()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

export interface TransactionItem {
  id: string
  data: any
  timestamp: number
  status: 'pending' | 'processing' | 'completed' | 'failed'
  retryCount: number
}

interface UseTransactionQueueProps {
  onSuccess?: (order: any) => void
  onError?: (error: string) => void
}

export function useTransactionQueue({ onSuccess, onError }: UseTransactionQueueProps = {}) {
  const [queue, setQueue] = useState<TransactionItem[]>([])
  const [isProcessing, setIsProcessing] = useState(false)
  const [processedCount, setProcessedCount] = useState(0)

  const addToQueue = useCallback((saleData: any) => {
    const newItem: TransactionItem = {
      id: generateId(),
      data: saleData,
      timestamp: Date.now(),
      status: 'pending',
      retryCount: 0
    }
    
    setQueue(prev => [...prev, newItem])
    return newItem.id
  }, [])

  const processNext = useCallback(async () => {
    if (isProcessing) return

    // Find next pending item
    // We use a functional update to get the latest queue, but we need to act on it.
    // However, since we need to modify state asynchronously, we'll use a ref or just rely on the effect dependency.
    // Let's rely on the effect to trigger this function.
    
    // Actually, finding the item needs access to current 'queue' state
    // So we will do the finding inside the useEffect or pass queue as dependency.
  }, [isProcessing])

  useEffect(() => {
    const processQueue = async () => {
      if (isProcessing) return
      
      const nextItem = queue.find(item => item.status === 'pending')
      if (!nextItem) return

      setIsProcessing(true)

      // Mark as processing
      setQueue(prev => prev.map(item => 
        item.id === nextItem.id ? { ...item, status: 'processing' } : item
      ))

      try {
        console.log(`[Queue] Processing transaction ${nextItem.id}...`)
        const result = await createSale(nextItem.data)

        if (result.success) {
          console.log(`[Queue] Transaction ${nextItem.id} successful`)
          // Remove from queue on success
          setQueue(prev => prev.filter(item => item.id !== nextItem.id))
          setProcessedCount(c => c + 1)
          if (onSuccess) onSuccess(result.order)
        } else {
          console.error(`[Queue] Transaction ${nextItem.id} failed: ${result.error}`)
          // Mark as failed? Or remove?
          // Plan says: "Failure: Removes item, calls onError"
          // We probably shouldn't block the queue forever on a failure.
          setQueue(prev => prev.filter(item => item.id !== nextItem.id))
          if (onError) onError(result.error || 'Transaction failed')
        }
      } catch (error: any) {
         console.error(`[Queue] Transaction ${nextItem.id} exception:`, error)
         setQueue(prev => prev.filter(item => item.id !== nextItem.id))
         if (onError) onError(error.message || 'Unknown error during processing')
      } finally {
        setIsProcessing(false)
      }
    }

    processQueue()
  }, [queue, isProcessing, onSuccess, onError])

  return {
    queue,
    addToQueue,
    pendingCount: queue.length,
    processedCount
  }
}
