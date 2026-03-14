'use client'

import { signOut } from "next-auth/react"

import { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import { MagnifyingGlassIcon, XMarkIcon, ArrowRightOnRectangleIcon, Squares2X2Icon } from '@heroicons/react/24/outline'
import SignOutModal from '@/components/Layout/SignOutModal'
import { motion, AnimatePresence } from 'motion/react'

interface POSTopBarProps {
  onSearch: (term: string, isEnter?: boolean) => void
  user: any
  searchedTerm?: string
  onClearSearch?: () => void
}

export default function POSTopBar({ onSearch, user, searchedTerm, onClearSearch }: POSTopBarProps) {
  const [searchTerm, setSearchTerm] = useState(searchedTerm || '')
  const [showSignOutModal, setShowSignOutModal] = useState(false)
  const [isFocused, setIsFocused] = useState(false)
  
  // Sync with prop if it changes (e.g. cleared by parent)
  useEffect(() => {
      if (searchedTerm !== undefined) {
          setSearchTerm(searchedTerm)
      }
  }, [searchedTerm])
  const inputRef = useRef<HTMLInputElement>(null)
  
  const isCashier = user?.roles?.includes('cashier') || user?.role === 'cashier';
  const isMounted = useRef(false)
  const lastSearchTerm = useRef(searchTerm)

  useEffect(() => {
    if (!isMounted.current) {
        isMounted.current = true;
        return;
    }
    if (searchTerm === lastSearchTerm.current) return;
    const handler = setTimeout(() => {
      lastSearchTerm.current = searchTerm;
      onSearch(searchTerm, false)
    }, 500)
    return () => clearTimeout(handler)
  }, [searchTerm, onSearch])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
         if (document.activeElement !== inputRef.current) {
            e.preventDefault()
            inputRef.current?.focus()
            inputRef.current?.select()
         }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
          e.preventDefault()
          lastSearchTerm.current = searchTerm
          onSearch(searchTerm, true)
      }
  }

  const userInitial = user?.name ? user.name.charAt(0).toUpperCase() : '?'

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 400, damping: 28 }}
      className="bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border-b border-zinc-200/80 dark:border-zinc-700/80 flex items-center justify-between gap-4 px-4 h-14 shadow-sm"
    >
      {/* Brand */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="flex items-center gap-2">
          <motion.div
            whileHover={{ rotate: [0, -8, 8, 0], scale: 1.05 }}
            transition={{ duration: 0.4 }}
            className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-md"
          >
            <Squares2X2Icon className="w-4 h-4 text-white" />
          </motion.div>
          <Link href="/pos" className="text-lg font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
            LightPOS
          </Link>
        </div>
        {user && !isCashier && (
          <motion.div initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }}>
            <Link href="/" className="hidden sm:flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors duration-200 pl-3 border-l border-zinc-200 dark:border-zinc-700">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
              Dashboard
            </Link>
          </motion.div>
        )}
      </div>
      
      {/* Search Bar */}
      <motion.div
        layout
        className={`relative flex-1 max-w-2xl transition-all duration-300 ${isFocused ? 'max-w-3xl' : ''}`}
      >
        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
          <motion.div animate={{ scale: isFocused ? 1.1 : 1 }} transition={{ type: 'spring', stiffness: 400, damping: 20 }}>
            <MagnifyingGlassIcon className={`h-4 w-4 transition-colors duration-200 ${isFocused ? 'text-blue-500' : 'text-zinc-400'}`} />
          </motion.div>
        </div>
        <input
          ref={inputRef}
          type="text"
          className={`block w-full pl-10 pr-10 py-2 border rounded-xl text-sm leading-5 bg-zinc-50 dark:bg-zinc-800/80 text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none transition-all duration-200 ${
            isFocused 
              ? 'border-blue-400 dark:border-blue-500 ring-2 ring-blue-500/20 bg-white dark:bg-zinc-800 shadow-sm' 
              : 'border-zinc-200 dark:border-zinc-700 hover:border-zinc-300 dark:hover:border-zinc-600'
          }`}
          placeholder="Search products by name or barcode… (Esc)"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          onKeyDown={handleInputKeyDown}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          autoFocus
        />
        <AnimatePresence mode="wait">
          {searchTerm ? (
            <motion.button
              key="clear"
              initial={{ opacity: 0, scale: 0.5, rotate: -90 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.5, rotate: 90 }}
              transition={{ duration: 0.15 }}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 transition-colors"
              onClick={() => setSearchTerm('')}
            >
              <XMarkIcon className="h-4 w-4" />
            </motion.button>
          ) : (
            <motion.div
              key="kbd"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-y-0 right-0 flex py-2 pr-2.5"
            >
              <kbd className="inline-flex items-center rounded-md border border-zinc-200 dark:border-zinc-700 px-1.5 font-mono text-[10px] text-zinc-400 dark:text-zinc-500 bg-zinc-50 dark:bg-zinc-800">
                Esc
              </kbd>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* User Info & Logout */}
      <motion.div
        initial={{ opacity: 0, x: 10 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.15 }}
        className="flex items-center gap-3 shrink-0"
      >
          {user && (
            <div className="flex items-center gap-2.5">
              <motion.div
                whileHover={{ scale: 1.1 }}
                className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-white text-sm font-bold shadow-sm"
              >
                {userInitial}
              </motion.div>
              <div className="hidden sm:flex flex-col items-start leading-tight">
                <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-100">{user.name}</span>
                <span className="text-[10px] text-zinc-400 dark:text-zinc-500 capitalize">{user.roles?.[0] || 'Cashier'}</span>
              </div>
            </div>
          )}
          <div className="h-6 w-px bg-zinc-200 dark:bg-zinc-700"></div>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setShowSignOutModal(true)} 
            className="flex items-center gap-1.5 text-xs text-zinc-500 hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-400 transition-colors duration-200 px-2 py-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
          >
            <ArrowRightOnRectangleIcon className="w-4 h-4" />
            <span className="hidden sm:inline">Sign out</span>
          </motion.button>
      </motion.div>

      <SignOutModal
        isOpen={showSignOutModal}
        onClose={() => setShowSignOutModal(false)}
        onConfirm={() => signOut({ callbackUrl: '/login' })}
      />
    </motion.div>
  )
}
