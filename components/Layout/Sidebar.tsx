"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { signOut } from "next-auth/react";
import { motion, AnimatePresence } from "motion/react";
import {
  LayoutDashboard,
  ShoppingCart,
  Users,
  Package,
  Settings,
  Banknote,
  LayoutList,
  Tag,
  Gift,
  Truck,
  ClipboardCheck,
  Monitor,
  Clock,
  BarChart3,
  FileBarChart,
  Archive,
  SlidersHorizontal,
  CreditCard,
  UserCog,
  ChevronDown,
  LogOut,
  Building2,
  FileText,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen,
  type LucideIcon,
} from "lucide-react";
import { useSidebar } from "./SidebarContext";
import { FloatingDock, type FloatingDockItem } from "@/components/ui/floating-dock";
import SignOutModal from "@/components/Layout/SignOutModal";

type NavigationItem = {
  name: string;
  href?: string;
  icon?: LucideIcon;
  current?: boolean;
  children?: NavigationItem[];
};

const navigation: NavigationItem[] = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { 
    name: "Catalog", 
    icon: LayoutList,
    children: [
      { name: "Products", href: "/products", icon: Package },
      { name: "Categories", href: "/categories", icon: Tag },
      { name: "Offers", href: "/offers", icon: Gift },
    ]
  },
  { 
    name: "Purchases", 
    icon: ShoppingCart,
    children: [
      { name: "Suppliers", href: "/suppliers", icon: Truck },
      { name: "Purchase Orders", href: "/purchase-orders", icon: FileText },
      { name: "Supplier Invoices", href: "/supplier-invoices", icon: FileText },
      { name: "Supplier Returns", href: "/supplier-returns", icon: FileText },
      { name: "GRN", href: "/grn", icon: ClipboardCheck },
    ]
  },
  { 
    name: "Sales", 
    icon: Banknote,
    children: [
      { name: "POS", href: "/pos", icon: Monitor },
      { name: "Orders", href: "/orders", icon: Clock },
      { name: "Quotations", href: "/quotations", icon: FileText },
      { name: "Proforma Invoices", href: "/proforma-invoices", icon: FileText },
      { name: "Warranties", href: "/warranties", icon: FileText },
      { name: "Customers", href: "/customers", icon: Users },
    ]
  },
  { 
    name: "Inventory", 
    icon: Archive,
    children: [
      { name: "Stocks", href: "/stocks", icon: Package },
      { name: "Adjustments", href: "/inventory/adjustments", icon: ClipboardCheck },
    ]
  },
  { 
    name: "Reports", 
    icon: BarChart3,
    children: [
      { name: "Profit Report", href: "/reports/profit-loss", icon: FileBarChart },
      { name: "Stock History", href: "/reports/stock-history", icon: Clock },
    ]
  },
  { 
    name: "Settings", 
    icon: Settings,
    children: [
      { name: "General", href: "/settings/general", icon: SlidersHorizontal },
      { name: "Business", href: "/settings/business", icon: Building2 },
      { name: "Payment Methods", href: "/settings/payment-methods", icon: CreditCard },
      { name: "Receipt Template", href: "/settings/receipt", icon: FileText },
      { name: "Receipt Designer", href: "/settings/receipt-designer", icon: FileText },
      { name: "Price Tags", href: "/tools/price-tags", icon: Tag },
    ]
  },
  { name: "Users", href: "/users", icon: UserCog },
];

export default function Sidebar({ user }: { user?: any }) {
  const pathname = usePathname();
  const [openGroups, setOpenGroups] = useState<string[]>([]);
  const [hoveredItem, setHoveredItem] = useState<string | null>(null);
  const { collapsed, toggleCollapsed } = useSidebar();
  const [showSignOutModal, setShowSignOutModal] = useState(false);

  const roles = user?.roles || [];
  const isAdmin = roles.includes('admin');
  const isCashier = roles.includes('cashier') && !isAdmin;
  const isSuperAdmin = roles.includes('super_admin') && !isAdmin;

  // Auto-expand the group that contains the current active route
  useEffect(() => {
    navigation.forEach(item => {
      if (item.children) {
        const hasActive = item.children.some(child => 
          child.href === pathname || (child.href !== "/" && pathname?.startsWith(child.href || ""))
        );
        if (hasActive && !openGroups.includes(item.name)) {
          setOpenGroups(prev => [...prev, item.name]);
        }
      }
    });
  }, [pathname]);

  const filteredNavigation = navigation.reduce<NavigationItem[]>((acc, item) => {
      if (isCashier) {
          if (item.name === "Sales") {
               const posChild = item.children?.find(c => c.name === "POS");
               if (posChild) {
                   acc.push(posChild);
                   return acc; 
               }
          }
          return acc;
      }

      if (isSuperAdmin) {
        if (item.href === '/pos') return acc;
        if (item.children?.length) {
          const filteredChildren = item.children.filter((child) => child.href !== '/pos');
          if (filteredChildren.length === 0) return acc;
          acc.push({ ...item, children: filteredChildren });
          return acc;
        }
        acc.push(item);
        return acc;
      }

      acc.push(item);
      return acc;
  }, []);

  // Build floating dock items from navigation
  const dockNavItems = filteredNavigation
    .map((item): FloatingDockItem | null => {
      const Icon = item.icon
      if (!Icon) return null

      const href = item.href || item.children?.[0]?.href || '#'
      const dockChildren = item.children?.map((child) => {
        const ChildIcon = child.icon
        return {
          title: child.name,
          icon: ChildIcon ? <ChildIcon className="h-full w-full text-zinc-500 dark:text-zinc-400" /> : <></>,
          href: child.href || '#',
        }
      })

      return {
        title: item.name,
        icon: <Icon className="h-full w-full text-zinc-600 dark:text-zinc-300" />,
        href,
        children: dockChildren,
      }
    })
    .filter((item): item is FloatingDockItem => item !== null)

  const dockItems: FloatingDockItem[] = [
    {
      title: "Expand",
      icon: <PanelLeftOpen className="h-full w-full text-emerald-600 dark:text-emerald-400" />,
      href: "#",
      onClick: toggleCollapsed,
    },
    ...dockNavItems,
    {
      title: "Sign Out",
      icon: <LogOut className="h-full w-full text-red-500 dark:text-red-400" />,
      href: "#",
      onClick: () => setShowSignOutModal(true),
    },
  ];

  const toggleGroup = (name: string) => {
    setOpenGroups((prev) => 
      prev.includes(name) 
        ? prev.filter((item) => item !== name) 
        : [...prev, name]
    );
  };

  const isActive = (href?: string) => {
    if (!href || !pathname) return false;

    const normalize = (value: string) => {
      const trimmed = value.replace(/\/+$/, "");
      return trimmed === "" ? "/" : trimmed;
    };

    const current = normalize(pathname);
    const target = normalize(href);

    if (target === "/") return current === "/";
    return current === target || current.startsWith(`${target}/`);
  };

  const renderMenuItem = (item: NavigationItem, depth = 0) => {
    const isGroup = item.children && item.children.length > 0;
    const isOpen = openGroups.includes(item.name);
    const Icon = item.icon;
    
    if (isGroup) {
      const hasActiveChild = item.children?.some(child => isActive(child.href));
      return (
        <div key={item.name} className="mb-0.5">
          <button
            onClick={() => toggleGroup(item.name)}
            onMouseEnter={() => setHoveredItem(item.name)}
            onMouseLeave={() => setHoveredItem(null)}
            className={`relative w-full flex items-center justify-between px-3 py-2.5 text-sm font-semibold rounded-xl transition-all duration-200 group ${
              hasActiveChild
                ? 'text-zinc-900 dark:text-white'
                : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            {(hoveredItem === item.name || hasActiveChild) && (
              <motion.div
                layoutId="sidebarHover"
                className={`absolute inset-0 rounded-xl ${
                  hasActiveChild
                    ? 'bg-emerald-50/80 dark:bg-emerald-900/15'
                    : 'bg-zinc-100/80 dark:bg-zinc-800/50'
                }`}
                transition={{ type: 'spring', stiffness: 350, damping: 30 }}
              />
            )}
            <div className="relative flex items-center gap-3">
              {Icon && (
                <Icon className={`w-[18px] h-[18px] transition-colors duration-200 ${
                  hasActiveChild
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-700 dark:group-hover:text-zinc-200'
                }`} strokeWidth={1.8} />
              )}
              <span>{item.name}</span>
            </div>
            <motion.div
              animate={{ rotate: isOpen ? 180 : 0 }}
              transition={{ duration: 0.2, ease: 'easeInOut' }}
              className="relative"
            >
              <ChevronDown className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
            </motion.div>
          </button>
          
          <AnimatePresence initial={false}>
            {isOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="ml-4 pl-3 border-l-[1.5px] border-zinc-200 dark:border-zinc-700 space-y-0.5 py-1">
                  {item.children?.map((child) => renderMenuItem(child, depth + 1))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      );
    }

    const active = isActive(item.href);
    return (
      <Link
        key={item.name}
        href={item.href || "#"}
        onMouseEnter={() => setHoveredItem(item.name)}
        onMouseLeave={() => setHoveredItem(null)}
        className={`relative flex items-center gap-3 px-3 py-2 text-[13px] font-semibold rounded-xl transition-all duration-200 group ${
          active
            ? "text-emerald-700 dark:text-emerald-300"
            : "text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white"
        }`}
      >
        {active && (
          <motion.div
            layoutId="sidebarActive"
            className="absolute inset-0 bg-emerald-50 dark:bg-emerald-900/20 rounded-xl"
            transition={{ type: 'spring', stiffness: 350, damping: 30 }}
          />
        )}
        {Icon && (
          <Icon
            className={`relative w-[18px] h-[18px] transition-all duration-200 ${
              active
                ? "text-emerald-600 dark:text-emerald-300"
                : "text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-700 dark:group-hover:text-zinc-200"
            }`}
            strokeWidth={1.8}
          />
        )}
        <span className="relative">{item.name}</span>
        {active && depth === 0 && (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="relative ml-auto w-1.5 h-1.5 rounded-full bg-emerald-500"
          />
        )}
      </Link>
    );
  };

  return (
    <>
    <div className={`flex flex-col w-64 bg-white/80 dark:bg-zinc-900/90 backdrop-blur-xl border-r border-zinc-200 dark:border-zinc-700 h-screen fixed left-0 top-0 z-20 transition-all duration-300 ${collapsed ? '-translate-x-full' : 'translate-x-0'}`}>
      {/* Branding Section */}
      <div className="flex items-center justify-between h-16 flex-shrink-0 px-5 border-b border-zinc-200 dark:border-zinc-700">
        <div className="flex items-center gap-3">
          <motion.div
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 200, damping: 15 }}
            className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-400 flex items-center justify-center shadow-lg shadow-emerald-500/20"
          >
            <Sparkles className="w-5 h-5 text-white" strokeWidth={2} />
          </motion.div>
          <motion.div
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.15 }}
          >
            <h1 className="text-[15px] font-bold text-zinc-900 dark:text-white tracking-tight">
              LightPOS
            </h1>
            <p className="text-[10px] text-zinc-500 dark:text-zinc-400 -mt-0.5 font-semibold tracking-wider uppercase">
              Management
            </p>
          </motion.div>
        </div>
        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          onClick={toggleCollapsed}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          aria-label="Collapse sidebar"
        >
          <PanelLeftClose className="w-4 h-4" strokeWidth={1.8} />
        </motion.button>
      </div>

      {/* Navigation */}
      <nav className="flex flex-col flex-1 px-3 py-3 space-y-0.5 overflow-y-auto overflow-x-hidden sidebar-scrollbar">
        {filteredNavigation.map((item, index) => (
          <motion.div
            key={item.name}
            initial={{ opacity: 0, x: -15 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.03, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            {renderMenuItem(item)}
          </motion.div>
        ))}
      </nav>

      {/* User / Logout Section */}
      <div className="p-3 border-t border-zinc-200 dark:border-zinc-700">
        <motion.button
          whileHover={{ x: 4 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setShowSignOutModal(true)}
          className="flex items-center gap-3 w-full px-3 py-2.5 text-[13px] font-medium text-red-500 dark:text-red-400 hover:bg-red-50/80 dark:hover:bg-red-900/15 rounded-xl transition-colors duration-200 group"
        >
          <LogOut className="w-[18px] h-[18px] group-hover:rotate-12 transition-transform duration-200" strokeWidth={1.8} />
          <span>Sign Out</span>
        </motion.button>
      </div>
    </div>

    {/* Floating Dock when sidebar is collapsed */}
    <AnimatePresence>
      {collapsed && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30"
        >
          <FloatingDock items={dockItems} />
        </motion.div>
      )}
    </AnimatePresence>

    {/* Sign Out Confirmation Modal */}
    <SignOutModal
      isOpen={showSignOutModal}
      onClose={() => setShowSignOutModal(false)}
      onConfirm={() => signOut({ callbackUrl: '/login' })}
    />
    </>
  );
}
