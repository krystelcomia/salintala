"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Eye,
  EyeOff,
  UserPlus,
  Check,
  CheckCircle2,
  AlertTriangle,
  KeyRound,
  LogIn,
} from "lucide-react";
import { AuthSplitShell } from "@/components/AuthSplitShell";
import { useToast } from "@/components/ToastProvider";

interface CreatedStudentSummary {
  full_name: string;
  student_id: string;
  email: string;
  username: string;
}

const INITIAL_FORM = {
  fullName: "",
  studentId: "",
  email: "",
  username: "",
  password: "",
  confirmPassword: "",
  recoveryCode: "",
  termsAccepted: false,
};

export default function RegisterPage() {
  const { toast } = useToast();
  const [form, setForm] = useState(INITIAL_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [nonPersistentWarning, setNonPersistentWarning] = useState(false);
  const [createdAccount, setCreatedAccount] = useState<CreatedStudentSummary | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && d.persistent === false) {
          setNonPersistentWarning(true);
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (form.password.length < 8) {
      setError("Ang password ay dapat may hindi bababa sa 8 karakter.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("Hindi magkatugma ang password at kumpirmasyon ng password.");
      return;
    }
    if (!/^\d{6}$/.test(form.recoveryCode)) {
      setError("Ang 6-digit na code sa pagbawi ay dapat binubuo ng eksaktong 6 na numero (hal., 123456).");
      return;
    }
    if (!form.termsAccepted) {
      setError("Pakibasa at tanggapin muna ang Mga Tuntunin at Kundisyon.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Hindi magawa ang account.");
        return;
      }

      toast(
        data.message ||
          "Matagumpay na nagawa ang iyong account at handa na itong gamitin! Mag-sign in upang mabuksan ang dashboard.",
        "success"
      );
      setCreatedAccount(data.user || {
        full_name: form.fullName.trim(),
        student_id: form.studentId.trim().toUpperCase(),
        email: form.email.trim().toLowerCase(),
        username: form.username.trim().toLowerCase(),
      });
      setForm(INITIAL_FORM);
    } catch {
      setError("Nagkaroon ng problema sa koneksiyon habang ginagawa ang account.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthSplitShell
      cardMaxWidth="max-w-lg"
      sidebarContent={
        <>
          <h1 className="font-serif-literary text-3xl sm:text-4xl font-bold leading-tight">
            Sumali sa Komunidad ng mga Mambabasa.
          </h1>
          <p className="text-sm sm:text-base text-[#D3DFEE] leading-relaxed">
            Gumawa ng beripikadong account ng mag-aaral upang masubaybayan ang kasaysayan ng
            pagbabasa, mai-save ang mga paborito, makapaglagay ng bookmark, at makahiling ng mga
            aklat Pilipino.
          </p>
          <ul className="space-y-2.5 text-sm text-[#E8EEF6]">
            {[
              "Nakaangkop na dashboard ng pagbabasa at awtomatikong pag-save ng progreso",
              "Piling mga nobelang Pilipino, epiko, tula, at sanaysay",
              "Protektado ng sarili mong 6-digit na code sa pagbawi ng account",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <span className="h-5 w-5 rounded-full bg-[#C68B2C] text-[#0B1322] flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5" />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </>
      }
    >
      <h2 className="font-serif-literary text-2xl font-bold text-[#142642] dark:text-[#FAF6EE]">
        Pagpaparehistro ng Mag-aaral
      </h2>
      <p className="text-sm text-[#39485E] dark:text-[#C5D1E2] mt-1">
        Kinakailangan ang lahat ng patlang. Hiwalay na itinatakda ang mga account ng tagapangasiwa.
      </p>

      {nonPersistentWarning && (
        <div className="mt-4 rounded-xl bg-amber-50/95 dark:bg-amber-950/75 border border-amber-300 dark:border-amber-700 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <span>
            Paalala: Walang nakakonektang <code>DATABASE_URL</code> sa Vercel; ang account ay
            pansamantala lamang hanggang sa mailagay ang Neon/Postgres database.
          </span>
        </div>
      )}

      {createdAccount ? (
        <div
          role="status"
          aria-live="polite"
          className="mt-5 rounded-2xl bg-emerald-50/95 dark:bg-emerald-950/75 border border-emerald-300 dark:border-emerald-700 p-5 space-y-4 text-emerald-950 dark:text-emerald-100"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <h3 className="font-serif-literary text-lg font-bold">
                Nagawa na ang Iyong Account at Handa nang Gamitin!
              </h3>
              <p className="text-sm leading-relaxed">
                Matagumpay na nairehistro ang account para kay{" "}
                <strong>{createdAccount.full_name}</strong>.
              </p>
              <p className="text-xs leading-relaxed">
                Maaari kang mag-sign in gamit ang alinman sa:{" "}
                <strong>{createdAccount.email}</strong>, <strong>{createdAccount.username}</strong>
                , o <strong>{createdAccount.student_id}</strong>.
              </p>
              <p className="text-sm leading-relaxed">
                Upang mabuksan ang iyong dashboard ng mag-aaral, mangyaring mag-sign in gamit ang
                pormularyo ng pag-login.
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 px-3.5 py-2.5 text-xs text-amber-950 dark:text-amber-200 flex items-start gap-2">
            <KeyRound className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <span>
              <strong>Paalala:</strong> Tandaan at huwag kalimutan ang iyong itinakdang{" "}
              <strong>6-digit na code sa pagbawi</strong>. Ito lamang ang tanging paraan kung
              sakaling makalimutan mo ang iyong password.
            </span>
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href={`/login?created=1&identifier=${encodeURIComponent(createdAccount.email)}`}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#142642] hover:bg-[#1E3A5F] dark:bg-[#C68B2C] dark:hover:bg-[#B4781A] dark:text-[#0B1322] px-4 py-3 text-sm font-bold text-white shadow-sm transition-colors"
            >
              <LogIn className="w-4 h-4" />
              Pumunta sa Pag-sign In
            </Link>
            <button
              type="button"
              onClick={() => setCreatedAccount(null)}
              className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-white/80 dark:bg-[#0E182A]/80 px-4 py-3 text-xs font-semibold text-[#142642] dark:text-[#E5A93C] hover:bg-white dark:hover:bg-[#192842] transition-colors"
            >
              Gumawa ng Isa Pa
            </button>
          </div>
        </div>
      ) : (
        <>
          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl bg-red-50/95 dark:bg-red-950/75 border border-red-200 dark:border-red-800 px-4 py-3 text-sm text-red-800 dark:text-red-200"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="fullName"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#39485E] dark:text-[#C5D1E2] mb-1"
                >
                  Buong Pangalan
                </label>
                <input
                  id="fullName"
                  name="fullName"
                  type="text"
                  required
                  autoComplete="name"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="Juan Dela Cruz"
                  className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE]/85 dark:bg-[#0E182A]/80 px-3.5 py-2.5 text-sm text-[#172030] dark:text-[#F4EFE6] focus:border-[#C68B2C] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="studentId"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#39485E] dark:text-[#C5D1E2] mb-1"
                >
                  ID ng Mag-aaral
                </label>
                <input
                  id="studentId"
                  name="studentId"
                  type="text"
                  required
                  autoComplete="off"
                  value={form.studentId}
                  onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                  placeholder="2026-00123"
                  className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE]/85 dark:bg-[#0E182A]/80 px-3.5 py-2.5 text-sm text-[#172030] dark:text-[#F4EFE6] focus:border-[#C68B2C] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="email"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#39485E] dark:text-[#C5D1E2] mb-1"
                >
                  Email Address
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="juan@paaralan.edu.ph"
                  className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE]/85 dark:bg-[#0E182A]/80 px-3.5 py-2.5 text-sm text-[#172030] dark:text-[#F4EFE6] focus:border-[#C68B2C] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="username"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#39485E] dark:text-[#C5D1E2] mb-1"
                >
                  Username
                </label>
                <input
                  id="username"
                  name="username"
                  type="text"
                  required
                  autoComplete="username"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  placeholder="juandelacruz"
                  className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE]/85 dark:bg-[#0E182A]/80 px-3.5 py-2.5 text-sm text-[#172030] dark:text-[#F4EFE6] focus:border-[#C68B2C] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="reg-password"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#39485E] dark:text-[#C5D1E2] mb-1"
                >
                  Password (min. 8 karakter)
                </label>
                <div className="relative">
                  <input
                    id="reg-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Gumawa ng password"
                    className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE]/85 dark:bg-[#0E182A]/80 px-3.5 py-2.5 pr-10 text-sm text-[#172030] dark:text-[#F4EFE6] focus:border-[#C68B2C] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label="Ipakita o itago ang password"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#526074]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="confirmPassword"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#39485E] dark:text-[#C5D1E2] mb-1"
                >
                  Kumpirmahin ang Password
                </label>
                <div className="relative">
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type={showConfirm ? "text" : "password"}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={form.confirmPassword}
                    onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                    placeholder="Ulitin ang password"
                    className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE]/85 dark:bg-[#0E182A]/80 px-3.5 py-2.5 pr-10 text-sm text-[#172030] dark:text-[#F4EFE6] focus:border-[#C68B2C] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label="Ipakita o itago ang kumpirmasyon ng password"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#526074]"
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#C68B2C]/45 bg-amber-50/70 dark:bg-amber-950/35 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="recoveryCode"
                  className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#142642] dark:text-[#E5A93C]"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#C68B2C]" />
                  6-Digit na Code sa Pagbawi
                </label>
                <span className="text-[11px] font-mono text-[#526074] dark:text-[#9FB0C7]">
                  {form.recoveryCode.length}/6 numero
                </span>
              </div>
              <input
                id="recoveryCode"
                name="recoveryCode"
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                autoComplete="off"
                value={form.recoveryCode}
                onChange={(e) =>
                  setForm({
                    ...form,
                    recoveryCode: e.target.value.replace(/\D/g, "").slice(0, 6),
                  })
                }
                placeholder="Hal., 123456"
                className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-white/90 dark:bg-[#0E182A]/90 px-3.5 py-2.5 font-mono text-base tracking-[0.35em] text-[#172030] dark:text-[#F4EFE6] focus:border-[#C68B2C] focus:outline-none"
              />
              <p className="text-xs leading-relaxed text-amber-950 dark:text-amber-200">
                <strong>Mahalagang Paalala:</strong> Tandaan at huwag na huwag kalimutan ang{" "}
                <strong>6-digit code</strong> na ito. Ito lamang ang tanging paraan upang mabawi
                ang iyong account sakaling makalimutan mo ang iyong password.
              </p>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[#39485E] dark:text-[#C5D1E2] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={form.termsAccepted}
                onChange={(e) => setForm({ ...form, termsAccepted: e.target.checked })}
                className="mt-0.5 h-4 w-4 rounded border-[#E5DCCB] text-[#142642]"
              />
              <span>
                Sumasang-ayon ako sa{" "}
                <strong className="text-[#142642] dark:text-[#E5A93C]">
                  Mga Tuntunin at Kundisyon ng SALINTALA
                </strong>
                , kabilang ang magalang na pagbibigay ng pagsusuri at etikal na pagbabasa.
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#142642] hover:bg-[#1E3A5F] dark:bg-[#C68B2C] dark:hover:bg-[#B4781A] dark:text-[#0B1322] py-3.5 text-sm font-bold text-white shadow-sm transition-colors disabled:opacity-60"
            >
              <UserPlus className="w-4 h-4" />
              {loading ? "Ginagawa ang Account..." : "Gumawa ng Account ng Mag-aaral"}
            </button>
          </form>
        </>
      )}

      <p className="mt-5 text-center text-sm text-[#39485E] dark:text-[#C5D1E2]">
        Nakapagrehistro na ba?{" "}
        <Link href="/login" className="font-bold text-[#142642] dark:text-[#E5A93C] hover:underline">
          Mag-sign In
        </Link>
      </p>
    </AuthSplitShell>
  );
}
