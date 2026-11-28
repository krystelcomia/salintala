"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, UserPlus, Check } from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import { useToast } from "@/components/ToastProvider";

export default function RegisterPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [form, setForm] = useState({
    fullName: "",
    studentId: "",
    email: "",
    username: "",
    password: "",
    confirmPassword: "",
    termsAccepted: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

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
      toast("Matagumpay na nagawa ang account! Maligayang pagdating sa SALINTALA.", "success");
      router.push(data.redirectTo || "/student");
      router.refresh();
    } catch {
      setError("Nagkaroon ng problema sa koneksiyon habang ginagawa ang account.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FAF6EE] dark:bg-[#0B1322]">
      <div className="lg:w-5/12 bg-[#142642] text-[#FAF6EE] p-8 sm:p-12 flex flex-col justify-between">
        <AppLogo href="/" lightText />
        <div className="my-12 space-y-5">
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
              "Mga hiling na aklat na sinusuri ng mga tagapangasiwa ng aklatan",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <span className="h-5 w-5 rounded-full bg-[#C68B2C] text-[#0B1322] flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5" />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-[#E5A93C] italic font-serif-literary">
          &ldquo;Bawat Kuwento, May Pamana. Bawat Pahina, May Kaalaman.&rdquo;
        </p>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-7 sm:p-8 shadow-lg">
          <h2 className="font-serif-literary text-2xl font-bold text-[#142642] dark:text-[#FAF6EE]">
            Pagpaparehistro ng Mag-aaral
          </h2>
          <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
            Kinakailangan ang lahat ng patlang. Hiwalay na itinatakda ang mga account ng
            tagapangasiwa.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 px-4 py-3 text-sm text-red-800 dark:text-red-200"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="fullName"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-1"
                >
                  Buong Pangalan
                </label>
                <input
                  id="fullName"
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="Juan Dela Cruz"
                  className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm focus:border-[#C68B2C] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="studentId"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-1"
                >
                  ID ng Mag-aaral
                </label>
                <input
                  id="studentId"
                  type="text"
                  required
                  value={form.studentId}
                  onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                  placeholder="2026-00123"
                  className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm focus:border-[#C68B2C] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="email"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-1"
                >
                  Email Address
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="juan@paaralan.edu.ph"
                  className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm focus:border-[#C68B2C] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="username"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-1"
                >
                  Username
                </label>
                <input
                  id="username"
                  type="text"
                  required
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  placeholder="juandelacruz"
                  className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm focus:border-[#C68B2C] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="reg-password"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-1"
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
                    className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 pr-10 text-sm focus:border-[#C68B2C] focus:outline-none"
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
                  className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-1"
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
                    className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 pr-10 text-sm focus:border-[#C68B2C] focus:outline-none"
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

            <label className="flex items-start gap-2.5 text-xs text-[#526074] dark:text-[#9FB0C7] cursor-pointer pt-1">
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

          <p className="mt-5 text-center text-sm text-[#526074] dark:text-[#9FB0C7]">
            Nakapagrehistro na ba?{" "}
            <Link href="/login" className="font-bold text-[#142642] dark:text-[#E5A93C] hover:underline">
              Mag-sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
