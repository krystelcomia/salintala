"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import { useToast } from "@/components/ToastProvider";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { toast } = useToast();
  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Ang bagong password ay dapat may hindi bababa sa 8 karakter.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Hindi magkatugma ang mga password.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password, confirmPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Hindi napalitan ang password.");
        return;
      }
      toast("Matagumpay na na-reset ang password! Mangyaring mag-sign in.", "success");
      router.push("/login");
    } catch {
      setError("Nagkaroon ng problema sa koneksiyon habang pinapalitan ang password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-8 shadow-lg">
      <AppLogo href="/" />
      <h1 className="font-serif-literary text-2xl font-bold text-[#142642] dark:text-[#FAF6EE] mt-6">
        Magtakda ng Bagong Password
      </h1>
      <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
        Pumili ng matibay na bagong password para sa iyong account sa SALINTALA.
      </p>

      {!token && (
        <div className="mt-4 rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900">
          Kulang ang token sa pag-reset. Mangyaring magsimula sa{" "}
          <Link href="/forgot-password" className="underline font-semibold">
            Pagbawi ng Password
          </Link>
          .
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 px-4 py-3 text-sm text-red-800 dark:text-red-200">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="np-pass"
            className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-1"
          >
            Bagong Password
          </label>
          <div className="relative">
            <input
              id="np-pass"
              type={showPass ? "text" : "password"}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-4 py-3 pr-10 text-sm focus:border-[#C68B2C] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              aria-label="Ipakita o itago ang bagong password"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#526074]"
            >
              {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="np-confirm"
            className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-1"
          >
            Kumpirmahin ang Bagong Password
          </label>
          <input
            id="np-confirm"
            type={showPass ? "text" : "password"}
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-4 py-3 text-sm focus:border-[#C68B2C] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={loading || !token}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#142642] hover:bg-[#1E3A5F] dark:bg-[#C68B2C] dark:text-[#0B1322] py-3 text-sm font-bold text-white disabled:opacity-60"
        >
          <ShieldCheck className="w-4 h-4" />
          {loading ? "Pinapalitan..." : "I-update ang Password"}
        </button>
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[#FAF6EE] dark:bg-[#0B1322]">
      <Suspense fallback={<div className="text-sm">Ikinakarga ang pormularyo sa pag-reset...</div>}>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
