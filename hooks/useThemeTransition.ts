'use client'

import { useTheme } from 'next-themes'
import { useCallback } from 'react'

/**
 * Circular spread theme transition using the View Transition API.
 * Falls back to an instant swap in browsers that don't support it.
 */
export function useThemeTransition() {
  const { setTheme, resolvedTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'

  const toggleTheme = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      const newTheme = isDark ? 'light' : 'dark'

      // Fallback for browsers without View Transition API
      if (
        !document.startViewTransition ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        setTheme(newTheme)
        return
      }

      // Get click coordinates (center of the button)
      const x = e.clientX
      const y = e.clientY

      // Calculate the max radius so the circle covers the entire viewport
      const maxRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      )

      // Set CSS custom properties for the clip-path animation
      document.documentElement.style.setProperty('--theme-x', `${x}px`)
      document.documentElement.style.setProperty('--theme-y', `${y}px`)
      document.documentElement.style.setProperty('--theme-r', `${maxRadius}px`)

      const transition = document.startViewTransition(() => {
        setTheme(newTheme)
      })

      transition.ready.then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${maxRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 500,
            easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
            pseudoElement: '::view-transition-new(root)',
          }
        )
      })
    },
    [isDark, setTheme]
  )

  return { toggleTheme, isDark, resolvedTheme }
}
