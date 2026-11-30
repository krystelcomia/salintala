"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Eye,
  EyeOff,
  LogIn,
  Shield,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import { AuthSplitShell } from "@/components/AuthSplitShell";
import { useToast } from "@/components/ToastProvider";

interface ActiveSessionSummary {
  full_name: string;
  username: string;
  role: "student" | "admin";
}

function LoginFormContent() {
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const isCreated = searchParams.get("created") === "1";
  const initialIdentifier = searchParams.get("identifier") || "";

  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [nonPersistentWarning, setNonPersistentWarning] = useState(false);
  const [activeSession, setActiveSession] = useState<ActiveSessionSummary | null>(null);

  useEffect(() => {
    fetch("/api/health", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && d.persistent === false) {
          setNonPersistentWarning(true);
        }
      })
      .catch(() => {});

    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.user) {
          setActiveSession({
            full_name: d.user.full_name,
            username: d.user.username,
            role: d.user.role,
          });
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const cleanedIdentifier = identifier.trim();
    if (!cleanedIdentifier || !password) {
      setError("Pakilagay ang iyong email, username, o ID ng mag-aaral at password.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          identifier: cleanedIdentifier,
          password,
          rememberMe,
        }),
      });
      let data: { error?: string; redirectTo?: string; user?: { full_name?: string } } = {};
      try {
        data = await res.json();
      } catch {
        data = {};
      }
      if (!res.ok) {
        setError(data.error || "Hindi nagtagumpay ang pag-sign in. Pakisubukan muli.");
        setLoading(false);
        return;
      }
      toast(`Maligayang pagbabalik, ${data.user?.full_name || "mambabasa"}!`, "success");
      window.location.assign(data.redirectTo || "/student");
    } catch {
      setError("Nagkaroon ng problema sa koneksiyon habang nag-sa-sign in. Pakisubukan muli.");
      setLoading(false);
    }
  };

  return (
    <>
      {nonPersistentWarning && (
        <div className="mt-4 rounded-xl bg-amber-50/95 dark:bg-amber-950/75 border border-amber-300 dark:border-amber-700 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <span>
            Paalala: Pansamantalang database lamang ang aktibo sa Vercel (walang{" "}
            <code>DATABASE_URL</code>). Hindi mapapanatili ang mga bagong rehistro kapag muling
            nag-deploy hanggang sa maikonekta ang Neon/Postgres database.
          </span>
        </div>
      )}

      {isCreated && (
        <div
          role="status"
          className="mt-4 rounded-xl bg-emerald-50/95 dark:bg-emerald-950/75 border border-emerald-300 dark:border-emerald-700 px-4 py-3 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
          <span>
            Nagawa na ang iyong account at handa na itong gamitin. Mag-sign in sa ibaba upang
            mabuksan ang iyong dashboard.
          </span>
        </div>
      )}

      {activeSession && (
        <div className="mt-4 rounded-xl bg-blue-50/95 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800 px-4 py-3 text-xs text-blue-950 dark:text-blue-100 flex flex-wrap items-center justify-between gap-2">
          <span>
            Naka-sign in ka ngayon bilang <strong>{activeSession.full_name}</strong> (@
            {activeSession.username}).
          </span>
          <Link
            href={activeSession.role === "admin" ? "/admin" : "/student"}
            className="inline-flex items-center gap-1 font-bold text-[#142642] dark:text-[#E5A93C] hover:underline"
          >
            Buksan ang Dashboard <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-xl bg-red-50/95 dark:bg-red-950/75 border border-red-200 dark:border-red-800 px-4 py-3 text-sm text-red-800 dark:text-red-200 space-y-1.5"
        >
          <p>{error}</p>
          <p className="text-xs">
            Siguraduhing tama ang iyong email/username/ID at password, o{" "}
            <Link href="/forgot-password" className="font-bold underline">
              i-reset ito gamit ang iyong 6-digit code
            </Link>
            .
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <div>
          <label
            htmlFor="identifier"
            className="block text-xs font-semibold uppercase tracking-wider text-[#39485E] dark:text-[#C5D1E2] mb-1.5"
          >
            Email, Username, o ID ng Mag-aaral
          </label>
          <input
            id="identifier"
            name="identifier"
            type="text"
            required
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="email@paaralan.edu.ph, username, o 2026-00123"
            className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE]/85 dark:bg-[#0E182A]/80 px-4 py-3 text-sm text-[#172030] dark:text-[#F4EFE6] focus:border-[#C68B2C] focus:outline-none"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="password"
              className="block text-xs font-semibold uppercase tracking-wider text-[#39485E] dark:text-[#C5D1E2]"
            >
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-semibold text-[#B4781A] dark:text-[#E5A93C] hover:underline"
            >
              Nakalimutan ang password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Ilagay ang iyong password"
              className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE]/85 dark:bg-[#0E182A]/80 px-4 py-3 pr-11 text-sm text-[#172030] dark:text-[#F4EFE6] focus:border-[#C68B2C] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Itago ang password" : "Ipakita ang password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#526074] hover:text-[#142642] dark:text-[#9FB0C7]"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm text-[#39485E] dark:text-[#C5D1E2] cursor-pointer">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="h-4 w-4 rounded border-[#E5DCCB] text-[#142642] focus:ring-[#C68B2C]"
          />
          Panatilihing naka-sign in sa loob ng 30 araw
        </label>

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#142642] hover:bg-[#1E3A5F] dark:bg-[#C68B2C] dark:hover:bg-[#B4781A] dark:text-[#0B1322] py-3.5 text-sm font-bold text-white shadow-sm transition-colors disabled:opacity-60"
        >
          <LogIn className="w-4 h-4" />
          {loading ? "Nag-sa-sign in..." : "Mag-sign In"}
        </button>
      </form>
    </>
  );
}

export default function LoginPage() {
  return (
    <AuthSplitShell
      cardMaxWidth="max-w-md"
      sidebarContent={
        <>
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-xs font-semibold text-[#E5A93C]">
            <Shield className="w-3.5 h-3.5" /> Protektadong Pag-access Batay sa Tungkulin
          </p>
          <h1 className="font-serif-literary text-3xl sm:text-4xl font-bold leading-tight">
            Magpatuloy sa Iyong Pagbabasa.
          </h1>
          <p className="text-sm sm:text-base text-[#D3DFEE] leading-relaxed max-w-md">
            Buksan ang iyong sariling istante ng mga aklat, naka-save na bookmark, progreso ng
            kabanata, at mga piling klasikong panitikang Pilipino mula sa anumang kagamitan.
          </p>
        </>
      }
    >
      <h2 className="font-serif-literary text-2xl font-bold text-[#142642] dark:text-[#FAF6EE]">
        Mag-sign In sa SALINTALA
      </h2>
      <p className="text-sm text-[#526074] dark:text-[#C5D1E2] mt-1">
        Ilagay ang iyong email, username, o ID ng mag-aaral at password.
      </p>

      <Suspense fallback={null}>
        <LoginFormContent />
      </Suspense>

      <p className="mt-6 text-center text-sm text-[#39485E] dark:text-[#C5D1E2]">
        Bagong mag-aaral sa SALINTALA?{" "}
        <Link href="/register" className="font-bold text-[#142642] dark:text-[#E5A93C] hover:underline">
          Gumawa ng Account ng Mag-aaral
        </Link>
      </p>
    </AuthSplitShell>
  );
}
