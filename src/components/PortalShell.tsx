"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import { AppLogo } from "./AppLogo";
import { useTheme } from "./ThemeProvider";
import { useToast } from "./ToastProvider";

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
];

interface PortalNotificationSummary {
  id: number;
  title: string;
  message: string;
  is_read: number;
}

export function PortalShell({
  user,
  children,
}: {
  user: NavUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);
  const latestUnreadIdRef = useRef<number | null>(null);

  const navItems = user.role === "admin" ? ADMIN_NAV : STUDENT_NAV;
  const notifEndpoint = user.role === "admin" ? "/api/admin/notifications" : "/api/student/notifications";

  useEffect(() => {
    let active = true;

    const checkNotifications = (announceNew: boolean) => {
      fetch(notifEndpoint, { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then(
          (
            data: {
              unreadCount?: number;
              notifications?: PortalNotificationSummary[];
            } | null
          ) => {
            if (!active || !data) return;
            if (typeof data.unreadCount === "number") {
              setUnreadCount(data.unreadCount);
            }
            const latestUnread = (data.notifications || []).find((item) => item.is_read === 0);
            if (latestUnread) {
              if (
                announceNew &&
                latestUnreadIdRef.current !== null &&
                latestUnread.id > latestUnreadIdRef.current
              ) {
                toast(`${latestUnread.title}: ${latestUnread.message}`, "info");
              }
              if (
                latestUnreadIdRef.current === null ||
                latestUnread.id > latestUnreadIdRef.current
              ) {
                latestUnreadIdRef.current = latestUnread.id;
              }
            } else if (latestUnreadIdRef.current === null) {
              latestUnreadIdRef.current = 0;
            }
          }
        )
        .catch(() => {});
    };

    checkNotifications(false);

    const handleFocus = () => checkNotifications(true);
    const handleCustom = () => checkNotifications(false);
    const interval = setInterval(() => checkNotifications(true), 20000);
    window.addEventListener("focus", handleFocus);
    window.addEventListener("salintala:notifications-updated", handleCustom);
    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("salintala:notifications-updated", handleCustom);
    };
  }, [notifEndpoint, pathname, toast]);

  const handleLogout = async () => {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.assign("/login");
  };

  const renderLinks = (onNavigate?: () => void) => (
    <nav className="space-y-0.5 px-3 py-2.5 flex-1 overflow-y-auto no-scrollbar">
      {navItems.map((item) => {
        const isRoot = item.href === "/student" || item.href === "/admin";
        const active = isRoot ? pathname === item.href : pathname.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`flex items-center justify-between gap-3 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
              active
                ? "bg-[#142642] text-[#FAF6EE] shadow-sm dark:bg-[#C68B2C] dark:text-[#0B1322] font-semibold"
                : "text-[#39485E] hover:bg-[#EFE7D8] dark:text-[#C5D1E2] dark:hover:bg-[#1B2B47]"
            }`}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Icon className="w-4 h-4 shrink-0" />
              <span className="leading-snug">{item.label}</span>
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

  const isAccountRouteActive =
    user.role === "admin"
      ? pathname.startsWith("/admin/settings")
      : pathname.startsWith("/student/profile");

  const accountLinks =
    user.role === "admin"
      ? [{ label: "Profile at Mga Setting", href: "/admin/settings", icon: Settings }]
      : [
          { label: "Profile", href: "/student/profile#profile", icon: UserCog },
          { label: "Mga Setting", href: "/student/profile#settings", icon: Settings },
        ];

  const renderUserAccountArea = (onNavigate?: () => void) => (
    <div className="p-3.5 border-t border-[#E5DCCB] dark:border-[#243554] space-y-2.5 shrink-0 bg-white dark:bg-[#131E33]">
      {accountMenuOpen && (
        <div className="rounded-xl border border-[#E5DCCB] dark:border-[#243554] bg-[#FAF6EE] dark:bg-[#0E182A] p-1.5 space-y-1 shadow-xs">
          {accountLinks.map((link) => {
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => {
                  setAccountMenuOpen(false);
                  onNavigate?.();
                }}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                  isAccountRouteActive
                    ? "bg-[#142642] text-[#FAF6EE] dark:bg-[#C68B2C] dark:text-[#0B1322]"
                    : "text-[#172030] hover:bg-[#EFE7D8] dark:text-[#F4EFE6] dark:hover:bg-[#1B2B47]"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{link.label}</span>
              </Link>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={() => setAccountMenuOpen((prev) => !prev)}
        aria-expanded={accountMenuOpen}
        aria-label="Buksan ang profile at mga setting ng account"
        className={`w-full text-left rounded-xl p-3 border transition-colors flex items-center justify-between gap-2 ${
          accountMenuOpen || isAccountRouteActive
            ? "bg-[#F3ECE0] dark:bg-[#192842] border-[#C68B2C]"
            : "bg-[#FAF6EE] dark:bg-[#0E182A] border-[#E5DCCB] dark:border-[#243554] hover:border-[#C68B2C]"
        }`}
      >
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#172030] dark:text-[#F4EFE6] break-words leading-snug">
            {user.full_name}
          </p>
          <p className="text-xs text-[#526074] dark:text-[#9FB0C7] break-words leading-snug">
            @{user.username} {user.student_id ? `• ${user.student_id}` : ""}
          </p>
        </div>
        {accountMenuOpen ? (
          <ChevronDown className="w-4 h-4 text-[#526074] dark:text-[#9FB0C7] shrink-0" />
        ) : (
          <ChevronUp className="w-4 h-4 text-[#526074] dark:text-[#9FB0C7] shrink-0" />
        )}
      </button>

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
  );

  const roleLabel = user.role === "admin" ? "Tagapangasiwa" : "Mag-aaral";

  return (
    <div className="min-h-screen flex bg-[#FAF6EE] dark:bg-[#0B1322]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-80 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-[#131E33] border-r border-[#E5DCCB] dark:border-[#243554] z-30 overflow-hidden">
        <div className="h-16 px-3.5 border-b border-[#E5DCCB] dark:border-[#243554] flex items-center justify-between gap-2 shrink-0">
          <AppLogo size="sidebar" href={user.role === "admin" ? "/admin" : "/student"} />
          <span className="rounded-full bg-[#F3ECE0] dark:bg-[#1F3150] px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-normal text-[#142642] dark:text-[#E5A93C] shrink-0 whitespace-nowrap">
            {roleLabel}
          </span>
        </div>

        {renderLinks()}

        {renderUserAccountArea()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex h-dvh">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-80 max-w-[92vw] bg-white dark:bg-[#131E33] flex flex-col h-dvh max-h-dvh overflow-hidden shadow-2xl z-10">
            <div className="h-16 px-3.5 border-b border-[#E5DCCB] dark:border-[#243554] flex items-center justify-between gap-2 shrink-0">
              <AppLogo size="sidebar" href={user.role === "admin" ? "/admin" : "/student"} />
              <div className="flex items-center gap-1 shrink-0">
                <span className="rounded-full bg-[#F3ECE0] dark:bg-[#1F3150] px-2 py-0.5 text-[9px] font-bold uppercase tracking-normal text-[#142642] dark:text-[#E5A93C] whitespace-nowrap">
                  {roleLabel}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Isara ang menu ng nabigasyon"
                  className="p-1.5 rounded-lg hover:bg-[#F3ECE0] dark:hover:bg-[#1F3150]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar flex flex-col">
              {renderLinks(() => setMobileOpen(false))}
            </div>
            {renderUserAccountArea(() => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Pangunahing Nilalaman */}
      <div className="flex-1 lg:pl-80 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-[#FAF6EE]/90 dark:bg-[#0B1322]/90 backdrop-blur-md border-b border-[#E5DCCB] dark:border-[#243554]">
          <div className="px-3 sm:px-4 h-16 flex items-center justify-between gap-4">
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

        <main className="flex-1 px-3 sm:px-4 py-5 w-full">
          {children}
        </main>
      </div>
    </div>
  );
}
