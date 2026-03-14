"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import { useThemeTransition } from "@/hooks/useThemeTransition";
import { 
  Sun, 
  Moon, 
  Bell, 
  Search, 
  User, 
  ChevronRight,
  Sparkles,
} from "lucide-react";
import { useSidebar } from "./SidebarContext";

// Map route segments to readable breadcrumb names
function getBreadcrumbs(pathname: string): { label: string; href: string }[] {
  if (!pathname || pathname === '/') return [{ label: 'Home', href: '/' }];
  
  const segments = pathname.split('/').filter(Boolean);
  const crumbs = [{ label: 'Home', href: '/' }];
  
  let currentPath = '';
  for (const segment of segments) {
    currentPath += `/${segment}`;
    const label = segment
      .split('-')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
    crumbs.push({ label, href: currentPath });
  }
  
  return crumbs;
}

export default function Header() {
  const { toggleTheme, isDark } = useThemeTransition();
  const [mounted, setMounted] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const { collapsed } = useSidebar();
  const breadcrumbs = getBreadcrumbs(pathname);
  const isRoot = pathname === '/';
  const pageTitle = isRoot ? 'Dashboard' : (breadcrumbs[breadcrumbs.length - 1]?.label || 'Dashboard');

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const mainEl = document.querySelector('main');
    if (!mainEl) return;

    const handleScroll = () => {
      setScrolled(mainEl.scrollTop > 8);
    };

    mainEl.addEventListener('scroll', handleScroll, { passive: true });
    return () => mainEl.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <motion.header 
      initial={{ y: -10, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className={`flex items-center justify-between h-16 px-6 fixed top-0 right-0 ${collapsed ? 'left-0' : 'left-64'} z-10 transition-all duration-300 ${
        scrolled 
          ? 'bg-white/80 dark:bg-zinc-900/80 backdrop-blur-xl border-b border-zinc-200 dark:border-zinc-700 shadow-sm shadow-zinc-900/5' 
          : 'bg-white/50 dark:bg-zinc-900/50 backdrop-blur-md border-b border-transparent'
      }`}
    >
      {/* Left: Breadcrumbs + Page Title */}
      <div className="flex flex-col justify-center">
        {/* Breadcrumbs - hidden on root */}
        {!isRoot && (
          <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
            {breadcrumbs.map((crumb, i) => (
              <span key={crumb.href} className="flex items-center gap-1.5">
                {i > 0 && <ChevronRight className="w-3 h-3 text-zinc-400 dark:text-zinc-500" />}
                <span className={i === breadcrumbs.length - 1 ? 'text-zinc-700 dark:text-zinc-200 font-medium' : 'hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors cursor-default'}>
                  {crumb.label}
                </span>
              </span>
            ))}
          </div>
        )}
        {/* Page Title */}
        <AnimatePresence mode="wait">
          <motion.h2
            key={pageTitle}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2 }}
            className="text-base font-bold text-zinc-900 dark:text-white tracking-tight leading-tight"
          >
            {pageTitle}
          </motion.h2>
        </AnimatePresence>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-1">
        {/* Search Button */}
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="relative p-2.5 rounded-xl text-zinc-400 dark:text-zinc-500 hover:text-zinc-600 dark:hover:text-zinc-300 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/50 transition-all duration-200"
          aria-label="Search"
        >
          <Search className="w-[18px] h-[18px]" strokeWidth={1.8} />
        </motion.button>

        {/* Theme Toggle */}
        {mounted && (
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={toggleTheme}
            className="relative p-2.5 rounded-xl text-zinc-400 dark:text-zinc-500 hover:text-zinc-600 dark:hover:text-zinc-300 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/50 transition-all duration-200"
            aria-label="Toggle theme"
          >
            <AnimatePresence mode="wait">
              {isDark ? (
                <motion.div
                  key="sun"
                  initial={{ rotate: -90, opacity: 0, scale: 0.5 }}
                  animate={{ rotate: 0, opacity: 1, scale: 1 }}
                  exit={{ rotate: 90, opacity: 0, scale: 0.5 }}
                  transition={{ duration: 0.2 }}
                >
                  <Sun className="w-[18px] h-[18px]" strokeWidth={1.8} />
                </motion.div>
              ) : (
                <motion.div
                  key="moon"
                  initial={{ rotate: 90, opacity: 0, scale: 0.5 }}
                  animate={{ rotate: 0, opacity: 1, scale: 1 }}
                  exit={{ rotate: -90, opacity: 0, scale: 0.5 }}
                  transition={{ duration: 0.2 }}
                >
                  <Moon className="w-[18px] h-[18px]" strokeWidth={1.8} />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.button>
        )}

        {/* Notification Bell */}
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="relative p-2.5 rounded-xl text-zinc-400 dark:text-zinc-500 hover:text-zinc-600 dark:hover:text-zinc-300 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/50 transition-all duration-200"
          aria-label="Notifications"
        >
          <Bell className="w-[18px] h-[18px]" strokeWidth={1.8} />
          {/* Notification dot */}
          <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-zinc-900" />
        </motion.button>

        {/* Divider */}
        <div className="w-px h-8 bg-zinc-200/60 dark:bg-zinc-700/40 mx-2" />

        {/* User Profile */}
        <motion.div 
          whileHover={{ scale: 1.02 }}
          className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl hover:bg-zinc-100/80 dark:hover:bg-zinc-800/50 transition-all duration-200 cursor-pointer"
        >
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center shadow-md shadow-emerald-500/15">
            <User className="w-4 h-4 text-white" strokeWidth={2} />
          </div>
          <div className="hidden md:block">
            <p className="text-sm font-bold text-zinc-800 dark:text-zinc-100 leading-tight">Admin</p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-tight flex items-center gap-1">
              <Sparkles className="w-2.5 h-2.5" />
              Online
            </p>
          </div>
        </motion.div>
      </div>
    </motion.header>
  );
}
