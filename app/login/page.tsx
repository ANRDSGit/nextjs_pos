
'use client'

import { useActionState } from 'react'
import { useEffect, useState, useRef } from 'react'
import { authenticate, type AuthActionState } from '@/app/actions/auth'
import { BackgroundBeamsWithCollision } from '@/components/ui/background-beams-with-collision'
import { motion, AnimatePresence } from 'motion/react'
import { toast } from 'sonner'
import { useThemeTransition } from '@/hooks/useThemeTransition'

export default function Page() {
  const [authState, dispatch, isPending] = useActionState<AuthActionState | undefined, FormData>(authenticate, undefined)
  const [dbStatus, setDbStatus] = useState<{ state: 'checking' | 'ok' | 'down'; latencyMs?: number }>(
    { state: 'checking' }
  )
  const [mounted, setMounted] = useState(false)
  const [focusedField, setFocusedField] = useState<string | null>(null)
  const prevError = useRef<string | undefined>(undefined)
  const { toggleTheme, isDark } = useThemeTransition()

  // next-themes resolves theme client-side; keep SSR + first client render deterministic.
  const isDarkSafe = mounted ? isDark : false

  useEffect(() => {
    setMounted(true)
  }, [])

  // Toast on error change
  useEffect(() => {
    const errorMessage = authState && !authState.ok ? authState.error : undefined
    if (errorMessage && errorMessage !== prevError.current) {
      toast.error('Authentication Failed', {
        description: errorMessage,
      })
    }
    prevError.current = errorMessage
  }, [authState])

  // On successful login, force a hard navigation so the auth cookie
  // is definitely applied before the next page's server components load.
  useEffect(() => {
    if (authState?.ok) {
      window.location.assign(authState.redirectTo)
    }
  }, [authState])

  // Toast on DB status
  useEffect(() => {
    let cancelled = false

    async function checkDb() {
      try {
        const res = await fetch('/api/health/db', { cache: 'no-store' })
        const data = await res.json().catch(() => null)

        if (cancelled) return

        if (res.ok && data?.ok) {
          setDbStatus({ state: 'ok', latencyMs: typeof data?.latencyMs === 'number' ? data.latencyMs : undefined })
          toast.success('Database Connected', {
            description: typeof data?.latencyMs === 'number' ? `Latency: ${data.latencyMs}ms` : 'Connection healthy',
          })
          return
        }

        setDbStatus({ state: 'down' })
        toast.error('Database Offline', {
          description: 'Cannot reach the database server',
        })
      } catch {
        if (!cancelled) {
          setDbStatus({ state: 'down' })
          toast.error('Database Offline', {
            description: 'Cannot reach the database server',
          })
        }
      }
    }

    checkDb()

    return () => {
      cancelled = true
    }
  }, [])

  const pillStyles =
    dbStatus.state === 'ok'
      ? 'bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-400 dark:border-emerald-500/30'
      : dbStatus.state === 'down'
        ? 'bg-red-100 text-red-700 border-red-300 dark:bg-red-500/20 dark:text-red-400 dark:border-red-500/30'
        : 'bg-zinc-100 text-zinc-500 border-zinc-300 dark:bg-white/10 dark:text-white/60 dark:border-white/20'

  const pillDot =
    dbStatus.state === 'ok'
      ? 'bg-emerald-500 dark:bg-emerald-400'
      : dbStatus.state === 'down'
        ? 'bg-red-500 dark:bg-red-400'
        : 'bg-zinc-400 dark:bg-white/40'

  const pillText =
    dbStatus.state === 'ok'
      ? `Connected${typeof dbStatus.latencyMs === 'number' ? ` · ${dbStatus.latencyMs}ms` : ''}`
      : dbStatus.state === 'down'
        ? 'Offline'
        : 'Checking...'

  const errorMessage = authState && !authState.ok ? authState.error : undefined

  return (
    <BackgroundBeamsWithCollision className="!h-screen !min-h-screen dark:from-zinc-950 dark:to-zinc-900 from-slate-50 to-slate-100">
      {/* Theme toggle */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1, duration: 0.5, ease: 'easeOut' }}
        className="fixed top-6 right-6 z-50"
      >
        <button
          onClick={toggleTheme}
          className="group relative p-2.5 rounded-full bg-white/70 dark:bg-zinc-800/70 backdrop-blur-xl border border-zinc-200 dark:border-zinc-700 shadow-lg shadow-black/5 dark:shadow-black/20 hover:shadow-xl hover:scale-110 active:scale-95 transition-all duration-300"
          aria-label="Toggle theme"
        >
          <div className="relative w-5 h-5">
            {/* Sun icon */}
            <svg
              className={`absolute inset-0 w-5 h-5 text-amber-500 transition-all duration-500 ${isDarkSafe ? 'opacity-0 rotate-90 scale-0' : 'opacity-100 rotate-0 scale-100'}`}
              fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z" />
            </svg>
            {/* Moon icon */}
            <svg
              className={`absolute inset-0 w-5 h-5 text-indigo-400 transition-all duration-500 ${isDarkSafe ? 'opacity-100 rotate-0 scale-100' : 'opacity-0 -rotate-90 scale-0'}`}
              fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z" />
            </svg>
          </div>
        </button>
      </motion.div>

      {/* Floating DB status pill */}
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ delay: 1.2, duration: 0.5, ease: 'easeOut' }}
        className="fixed bottom-6 right-6 z-50"
      >
        <div className={`flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-medium backdrop-blur-xl border shadow-lg shadow-black/5 dark:shadow-black/10 ${pillStyles}`}>
          <span className="relative flex h-2 w-2">
            <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${pillDot}`} />
            <span className={`relative inline-flex rounded-full h-2 w-2 ${pillDot}`} />
          </span>
          {pillText}
        </div>
      </motion.div>

      {/* Login Card */}
      <AnimatePresence>
        {mounted && (
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-md mx-4"
          >
            {/* Glow effect behind card */}
            <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-2xl blur-xl opacity-20 dark:opacity-30 animate-pulse" />
            
            <div className="relative w-full space-y-8 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-2xl p-10 rounded-2xl shadow-2xl shadow-black/10 dark:shadow-black/40 border border-white/40 dark:border-white/10">
              {/* Header */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2, duration: 0.5, ease: 'easeOut' }}
                className="text-center space-y-3"
              >
                {/* Logo icon */}
                <motion.div
                  initial={{ scale: 0, rotate: -180 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ delay: 0.3, duration: 0.6, type: 'spring', stiffness: 200, damping: 15 }}
                  className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-lg shadow-indigo-500/25"
                >
                  <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 21v-7.5a.75.75 0 0 1 .75-.75h3a.75.75 0 0 1 .75.75V21m-4.5 0H2.36m11.14 0H18m0 0h3.64m-1.39 0V9.349M3.75 21V9.349m0 0a3.001 3.001 0 0 0 3.75-.615A2.993 2.993 0 0 0 9.75 9.75c.896 0 1.7-.393 2.25-1.016a2.993 2.993 0 0 0 2.25 1.016c.896 0 1.7-.393 2.25-1.015a3.001 3.001 0 0 0 3.75.614m-16.5 0a3.004 3.004 0 0 1-.621-4.72l1.189-1.19A1.5 1.5 0 0 1 5.378 3h13.243a1.5 1.5 0 0 1 1.06.44l1.19 1.189a3 3 0 0 1-.621 4.72M6.75 18h3.75a.75.75 0 0 0 .75-.75V13.5a.75.75 0 0 0-.75-.75H6.75a.75.75 0 0 0-.75.75v3.75c0 .414.336.75.75.75Z" />
                  </svg>
                </motion.div>

                <div>
                  <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-zinc-900 via-zinc-700 to-zinc-900 dark:from-white dark:via-zinc-300 dark:to-white bg-clip-text text-transparent">
                    Welcome Back
                  </h1>
                  <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
                    Sign in to your POS terminal
                  </p>
                </div>
              </motion.div>

              {/* Form */}
              <motion.form
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.4, duration: 0.5 }}
                action={dispatch}
                className="space-y-5"
              >
                {/* Email / Username field */}
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.5, duration: 0.4, ease: 'easeOut' }}
                >
                  <label className="block text-sm font-medium text-zinc-600 dark:text-zinc-300 mb-1.5" htmlFor="email">
                    Username or Email
                  </label>
                  <div className="relative group">
                    <div className={`absolute -inset-0.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-500 opacity-0 blur transition-all duration-300 ${focusedField === 'email' ? '!opacity-40' : 'group-hover:opacity-20'}`} />
                    <div className="relative flex items-center">
                      <svg className="absolute left-3.5 w-4 h-4 text-zinc-400 dark:text-zinc-500" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" />
                      </svg>
                      <input
                        className="block w-full rounded-xl border border-zinc-200 dark:border-zinc-700 pl-10 pr-4 py-3 text-sm bg-white/50 dark:bg-zinc-800/50 text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-0 focus:border-transparent transition-all duration-200"
                        id="email"
                        type="text"
                        name="email"
                        placeholder="Enter your username"
                        required
                        onFocus={() => setFocusedField('email')}
                        onBlur={() => setFocusedField(null)}
                      />
                    </div>
                  </div>
                </motion.div>

                {/* Password field */}
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.6, duration: 0.4, ease: 'easeOut' }}
                >
                  <label className="block text-sm font-medium text-zinc-600 dark:text-zinc-300 mb-1.5" htmlFor="password">
                    Password
                  </label>
                  <div className="relative group">
                    <div className={`absolute -inset-0.5 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 opacity-0 blur transition-all duration-300 ${focusedField === 'password' ? '!opacity-40' : 'group-hover:opacity-20'}`} />
                    <div className="relative flex items-center">
                      <svg className="absolute left-3.5 w-4 h-4 text-zinc-400 dark:text-zinc-500" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
                      </svg>
                      <input
                        className="block w-full rounded-xl border border-zinc-200 dark:border-zinc-700 pl-10 pr-4 py-3 text-sm bg-white/50 dark:bg-zinc-800/50 text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-0 focus:border-transparent transition-all duration-200"
                        id="password"
                        type="password"
                        name="password"
                        placeholder="Enter your password"
                        required
                        minLength={6}
                        onFocus={() => setFocusedField('password')}
                        onBlur={() => setFocusedField(null)}
                      />
                    </div>
                  </div>
                </motion.div>

                {/* Error message */}
                <AnimatePresence>
                  {errorMessage && (
                    <motion.div
                      initial={{ opacity: 0, y: -10, height: 0 }}
                      animate={{ opacity: 1, y: 0, height: 'auto' }}
                      exit={{ opacity: 0, y: -10, height: 0 }}
                      transition={{ duration: 0.3 }}
                      className="flex items-center gap-2 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20"
                    >
                      <svg className="w-4 h-4 text-red-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z" />
                      </svg>
                      <p className="text-sm text-red-600 dark:text-red-400">{errorMessage}</p>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Submit button */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.7, duration: 0.4, ease: 'easeOut' }}
                >
                  <button
                    className="relative flex w-full justify-center items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 overflow-hidden group disabled:opacity-60 disabled:cursor-not-allowed disabled:shadow-none transition-all duration-300 hover:shadow-xl hover:shadow-indigo-500/30 hover:scale-[1.02] active:scale-[0.98]"
                    aria-disabled={isPending}
                    disabled={isPending}
                  >
                    {/* Button gradient background */}
                    <div className="absolute inset-0 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 transition-all duration-300" />
                    <div className="absolute inset-0 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                    
                    {/* Shimmer effect */}
                    <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                    
                    <span className="relative flex items-center gap-2">
                      {isPending ? (
                        <>
                          <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                          </svg>
                          Signing in...
                        </>
                      ) : (
                        <>
                          Sign in
                          <svg className="w-4 h-4 group-hover:translate-x-1 transition-transform duration-200" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
                          </svg>
                        </>
                      )}
                    </span>
                  </button>
                </motion.div>
              </motion.form>

              {/* Footer */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.9, duration: 0.5 }}
                className="text-center"
              >
                <p className="text-xs text-zinc-400 dark:text-zinc-500">
                  Furniture Shop POS System
                </p>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </BackgroundBeamsWithCollision>
  )
}
