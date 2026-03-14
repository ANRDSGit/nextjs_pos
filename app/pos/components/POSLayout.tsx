'use client'

import { useState } from 'react'

export default function POSLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full overflow-hidden bg-zinc-50 dark:bg-zinc-950">
      {children}
    </div>
  )
}
