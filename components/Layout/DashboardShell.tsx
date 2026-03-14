"use client";

import { useState, useEffect, useCallback } from "react";
import { SidebarContext } from "./SidebarContext";
import Sidebar from "./Sidebar";
import Header from "./Header";

export default function DashboardShell({
  children,
  user,
}: {
  children: React.ReactNode;
  user?: any;
}) {
  const [collapsed, setCollapsed] = useState(false);

  // Persist in localStorage
  useEffect(() => {
    const saved = localStorage.getItem("sidebar-collapsed");
    if (saved === "true") setCollapsed(true);
  }, []);

  useEffect(() => {
    localStorage.setItem("sidebar-collapsed", String(collapsed));
  }, [collapsed]);

  const toggleCollapsed = useCallback(() => setCollapsed((prev) => !prev), []);

  return (
    <SidebarContext.Provider value={{ collapsed, setCollapsed, toggleCollapsed }}>
      <div className="min-h-screen bg-zinc-50/50 dark:bg-zinc-950 transition-colors duration-300">
        <Sidebar user={user} />
        <Header />
        <main
          className={`${collapsed ? "pl-0" : "pl-64"} pt-16 h-screen overflow-y-auto main-scrollbar scroll-smooth transition-all duration-300`}
        >
          <div className="p-6">{children}</div>
        </main>
      </div>
    </SidebarContext.Provider>
  );
}
