"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Compass,
  Library,
  BookOpenCheck,
  History,
  Heart,
  BookPlus,
  Bell,
  UserCog,
  Users,
  BookMarked,
  Globe2,
  ClipboardList,
  BarChart3,
  Activity,
  MessageSquareQuote,
  FileSpreadsheet,
  Settings,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
} from "lucide-react";
import { AppLogo } from "./AppLogo";
import { useTheme } from "./ThemeProvider";

export interface NavUser {
  id: number;
  full_name: string;
  username: string;
  email: string;
  student_id: string | null;
  role: "student" | "admin";
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeKey?: "notifications";
}

const STUDENT_NAV: NavItem[] = [
  { label: "Pangunahing Talaan", href: "/student", icon: LayoutDashboard },
  { label: "Galugarin ang mga Aklat", href: "/student/explore", icon: Compass },
  { label: "Aking Aklatan", href: "/student/library", icon: Library },
  { label: "Magpatuloy sa Pagbabasa", href: "/student/continue-reading", icon: BookOpenCheck },
  { label: "Kasaysayan ng Pagbabasa", href: "/student/history", icon: History },
  { label: "Mga Paborito", href: "/student/favorites", icon: Heart },
  { label: "Mga Hiling na Aklat", href: "/student/requests", icon: BookPlus },
  { label: "Mga Abiso", href: "/student/notifications", icon: Bell, badgeKey: "notifications" },
  { label: "Profile at Mga Setting", href: "/student/profile", icon: UserCog },
];

const ADMIN_NAV: NavItem[] = [
  { label: "Pangunahing Talaan", href: "/admin", icon: LayoutDashboard },
  { label: "Pamamahala ng Mag-aaral", href: "/admin/students", icon: Users },
  { label: "Pamamahala ng mga Aklat", href: "/admin/books", icon: BookMarked },
  { label: "Maghanap ng Aklat Online", href: "/admin/discover", icon: Globe2 },
  { label: "Mga Hiling na Aklat", href: "/admin/requests", icon: ClipboardList },
  { label: "Analitika ng mga Aklat", href: "/admin/analytics", icon: BarChart3 },
  { label: "Aktibidad sa Pagbabasa", href: "/admin/activity", icon: Activity },
  { label: "Mga Pagsusuri at Komento", href: "/admin/reviews", icon: MessageSquareQuote },
  { label: "Mga Abiso", href: "/admin/notifications", icon: Bell, badgeKey: "notifications" },
  { label: "Mga Ulat", href: "/admin/reports", icon: FileSpreadsheet },
  { label: "Mga Setting", href: "/admin/settings", icon: Settings },
];

export function PortalShell({
  user,
  children,
}: {
  user: NavUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);

  const navItems = user.role === "admin" ? ADMIN_NAV : STUDENT_NAV;
  const notifEndpoint = user.role === "admin" ? "/api/admin/notifications" : "/api/student/notifications";

  useEffect(() => {
    let active = true;
    fetch(notifEndpoint)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data && typeof data.unreadCount === "number") {
          setUnreadCount(data.unreadCount);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [notifEndpoint, pathname]);

  const handleLogout = async () => {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const renderLinks = (onNavigate?: () => void) => (
    <nav className="space-y-1 px-3 py-4 flex-1 overflow-y-auto">
      {navItems.map((item) => {
        const isRoot = item.href === "/student" || item.href === "/admin";
        const active = isRoot ? pathname === item.href : pathname.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
              active
                ? "bg-[#142642] text-[#FAF6EE] shadow-sm dark:bg-[#C68B2C] dark:text-[#0B1322] font-semibold"
                : "text-[#39485E] hover:bg-[#EFE7D8] dark:text-[#C5D1E2] dark:hover:bg-[#1B2B47]"
            }`}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </span>
            {item.badgeKey === "notifications" && unreadCount > 0 && (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  active
                    ? "bg-[#C68B2C] text-white dark:bg-[#0B1322] dark:text-[#E5A93C]"
                    : "bg-[#C68B2C] text-white"
                }`}
              >
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  const roleLabel = user.role === "admin" ? "Tagapangasiwa" : "Mag-aaral";

  return (
    <div className="min-h-screen flex bg-[#FAF6EE] dark:bg-[#0B1322]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-[#131E33] border-r border-[#E5DCCB] dark:border-[#243554] z-30">
        <div className="px-5 py-5 border-b border-[#EFE7D8] dark:border-[#243554] flex items-center justify-between gap-2">
          <AppLogo href={user.role === "admin" ? "/admin" : "/student"} />
          <span className="rounded-full bg-[#F3ECE0] dark:bg-[#1F3150] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#142642] dark:text-[#E5A93C] shrink-0">
            {roleLabel}
          </span>
        </div>

        {renderLinks()}

        <div className="p-4 border-t border-[#EFE7D8] dark:border-[#243554] space-y-3">
          <div className="rounded-xl bg-[#FAF6EE] dark:bg-[#0E182A] p-3 border border-[#E5DCCB] dark:border-[#243554]">
            <p className="text-sm font-semibold text-[#172030] dark:text-[#F4EFE6] truncate">
              {user.full_name}
            </p>
            <p className="text-xs text-[#526074] dark:text-[#9FB0C7] truncate">
              @{user.username} {user.student_id ? `• ${user.student_id}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] px-3 py-2 text-xs font-semibold text-[#142642] dark:text-[#F4EFE6] hover:bg-red-50 hover:text-red-700 hover:border-red-200 dark:hover:bg-red-950/50 dark:hover:text-red-300 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            {loggingOut ? "Nagla-log out..." : "Mag-sign Out"}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex h-dvh">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-[#131E33] flex flex-col h-dvh max-h-dvh overflow-hidden shadow-2xl z-10">
            <div className="px-5 py-4 border-b border-[#EFE7D8] dark:border-[#243554] flex items-center justify-between shrink-0">
              <AppLogo href={user.role === "admin" ? "/admin" : "/student"} />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Isara ang menu ng nabigasyon"
                className="p-2 rounded-lg hover:bg-[#F3ECE0] dark:hover:bg-[#1F3150]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto flex flex-col">
              {renderLinks(() => setMobileOpen(false))}
            </div>
            <div className="p-4 border-t border-[#EFE7D8] dark:border-[#243554] shrink-0 bg-white dark:bg-[#131E33]">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#142642] text-white py-2.5 text-xs font-semibold"
              >
                <LogOut className="w-4 h-4" />
                Mag-sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Pangunahing Nilalaman */}
      <div className="flex-1 lg:pl-72 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-[#FAF6EE]/90 dark:bg-[#0B1322]/90 backdrop-blur-md border-b border-[#E5DCCB] dark:border-[#243554]">
          <div className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Buksan ang menu ng nabigasyon"
                className="lg:hidden p-2 rounded-xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554]"
              >
                <Menu className="w-5 h-5" />
              </button>
              <p className="hidden sm:block text-xs font-medium tracking-wide text-[#526074] dark:text-[#9FB0C7] truncate">
                &ldquo;Bawat Kuwento, May Pamana. Bawat Pahina, May Kaalaman.&rdquo;
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Palitan ang tema ng pagbabasa"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] px-3 py-2 text-xs font-semibold text-[#142642] dark:text-[#E5A93C] hover:border-[#C68B2C] transition-colors"
              >
                {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                <span className="hidden sm:inline">
                  {theme === "dark" ? "Modong Maliwanag" : "Modong Madilim"}
                </span>
              </button>

              <Link
                href={user.role === "admin" ? "/admin/notifications" : "/student/notifications"}
                aria-label="Mga Abiso"
                className="relative p-2.5 rounded-xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] hover:border-[#C68B2C] transition-colors"
              >
                <Bell className="w-4 h-4 text-[#142642] dark:text-[#F4EFE6]" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-[#C68B2C] text-[10px] font-bold text-white flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </Link>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
