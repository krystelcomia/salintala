"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound, ArrowLeft } from "lucide-react";
import { AppLogo } from "@/components/AppLogo";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!/^\d{6}$/.test(recoveryCode)) {
      setError("Ang code sa pagbawi ay dapat binubuo ng eksaktong 6 na numero (hal., 123456).");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, recoveryCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Hindi maberipika ang mga detalye sa pagbawi ng account.");
        return;
      }
      router.push(data.resetUrl);
    } catch {
      setError("Nagkaroon ng problema sa koneksiyon habang bineripika ang account.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[#FAF6EE] dark:bg-[#0B1322]">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-8 shadow-lg">
        <AppLogo href="/" />
        <h1 className="font-serif-literary text-2xl font-bold text-[#142642] dark:text-[#FAF6EE] mt-6">
          Pagbawi ng Password
        </h1>
        <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1 leading-relaxed">
          Ilagay ang iyong nakarehistrong email, username, o ID ng mag-aaral at ang itinakdang{" "}
          <strong className="text-[#142642] dark:text-[#FAF6EE]">6-digit na code sa pagbawi</strong>.
          Ang code na ito ang tanging paraan upang ma-reset ang iyong password.
        </p>

        {error && (
          <div className="mt-4 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 px-4 py-3 text-sm text-red-800 dark:text-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="fp-email"
              className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-1"
            >
              Email, Username, o ID ng Mag-aaral
            </label>
            <input
              id="fp-email"
              type="text"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="mag-aaral@paaralan.edu.ph, username, o 2026-00123"
              className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-4 py-3 text-sm focus:border-[#C68B2C] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="fp-recovery-code"
              className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-1"
            >
              6-Digit na Code sa Pagbawi
            </label>
            <input
              id="fp-recovery-code"
              type="text"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              required
              autoComplete="off"
              value={recoveryCode}
              onChange={(e) => setRecoveryCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="Hal., 123456"
              className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-4 py-3 font-mono text-base tracking-[0.35em] focus:border-[#C68B2C] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#142642] hover:bg-[#1E3A5F] dark:bg-[#C68B2C] dark:text-[#0B1322] py-3 text-sm font-bold text-white transition-colors"
          >
            <KeyRound className="w-4 h-4" />
            {loading ? "Bineberipika..." : "Beripikahin at Magpatuloy"}
          </button>
        </form>

        <Link
          href="/login"
          className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#526074] dark:text-[#9FB0C7] hover:text-[#142642]"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Bumalik sa Pag-sign In
        </Link>
      </div>
    </div>
  );
}
