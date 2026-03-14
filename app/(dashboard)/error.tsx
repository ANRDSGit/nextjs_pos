'use client'

import { useEffect } from 'react'

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    // Surface errors in the browser console for easier debugging.
    console.error(error)
  }, [error])

  return (
    <div className="p-6">
      <div className="max-w-2xl rounded-xl border border-red-200 bg-red-50 p-4 text-red-900 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-100">
        <h2 className="text-base font-semibold">Something went wrong</h2>
        <p className="mt-1 text-sm opacity-90">This page crashed while rendering.</p>
        <p className="mt-3 text-xs font-mono whitespace-pre-wrap break-words opacity-90">
          {error?.message || 'Unknown error'}
        </p>
        {error?.digest ? (
          <p className="mt-2 text-xs font-mono opacity-70">digest: {error.digest}</p>
        ) : null}
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => reset()}
            className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700"
          >
            Try again
          </button>
          <button
            type="button"
            onClick={() => {
              window.location.reload()
            }}
            className="rounded-md border border-red-300 bg-transparent px-3 py-1.5 text-sm font-medium text-red-900 hover:bg-red-100 dark:border-red-800 dark:text-red-100 dark:hover:bg-red-900/30"
          >
            Reload
          </button>
        </div>
      </div>
    </div>
  )
}
