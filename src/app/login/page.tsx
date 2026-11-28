"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LogIn, Shield } from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import { useToast } from "@/components/ToastProvider";

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password, rememberMe }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Hindi nagtagumpay ang pag-sign in.");
        return;
      }
      toast(`Maligayang pagbabalik, ${data.user.full_name}!`, "success");
      router.push(data.redirectTo || "/student");
      router.refresh();
    } catch {
      setError("Nagkaroon ng problema sa koneksiyon habang nag-sa-sign in. Pakisubukan muli.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FAF6EE] dark:bg-[#0B1322]">
      {/* Panel ng Pagkakakilanlan */}
      <div className="lg:w-5/12 bg-[#142642] text-[#FAF6EE] p-8 sm:p-12 flex flex-col justify-between relative overflow-hidden">
        <AppLogo href="/" lightText />
        <div className="my-12 space-y-5 relative z-10">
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
        </div>
        <p className="text-xs text-[#E5A93C] italic font-serif-literary">
          &ldquo;Bawat Kuwento, May Pamana. Bawat Pahina, May Kaalaman.&rdquo;
        </p>
      </div>

      {/* Panel ng Pormularyo */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-8 shadow-lg">
          <h2 className="font-serif-literary text-2xl font-bold text-[#142642] dark:text-[#FAF6EE]">
            Mag-sign In sa SALINTALA
          </h2>
          <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
            Ilagay ang iyong email o username at password.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 px-4 py-3 text-sm text-red-800 dark:text-red-200"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="identifier"
                className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-1.5"
              >
                Email o Username
              </label>
              <input
                id="identifier"
                name="identifier"
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="mag-aaral@unibersidad.edu.ph o username"
                className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-4 py-3 text-sm text-[#172030] dark:text-[#F4EFE6] focus:border-[#C68B2C] focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="password"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7]"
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
                  className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-4 py-3 pr-11 text-sm text-[#172030] dark:text-[#F4EFE6] focus:border-[#C68B2C] focus:outline-none"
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

            <label className="flex items-center gap-2.5 text-sm text-[#526074] dark:text-[#9FB0C7] cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-[#E5DCCB] text-[#142642] focus:ring-[#C68B2C]"
              />
              Tandaan ako sa loob ng 30 araw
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

          <p className="mt-6 text-center text-sm text-[#526074] dark:text-[#9FB0C7]">
            Bagong mag-aaral sa SALINTALA?{" "}
            <Link href="/register" className="font-bold text-[#142642] dark:text-[#E5A93C] hover:underline">
              Gumawa ng Account ng Mag-aaral
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
