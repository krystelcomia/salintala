"use client";

import React, { useEffect, useState } from "react";
import { Save, Shield, UserCheck } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { useToast } from "@/components/ToastProvider";

interface GenreOption {
  slug: string;
  name: string;
}

const STATUS_LABEL: Record<string, string> = {
  active: "Aktibo",
  restricted: "Limitado",
  deactivated: "Hindi Aktibo",
};

export default function StudentProfilePage() {
  const { setTheme } = useTheme();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [genres, setGenres] = useState<GenreOption[]>([]);
  const [profile, setProfile] = useState({
    fullName: "",
    studentId: "",
    email: "",
    username: "",
    status: "active",
    bio: "",
    preferredGenres: [] as string[],
    themePreference: "light" as "light" | "dark",
  });

  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/student/profile").then((r) => r.json()),
      fetch("/api/genres").then((r) => r.json()),
    ])
      .then(([profRes, genRes]) => {
        if (profRes.user) {
          setProfile({
            fullName: profRes.user.full_name || "",
            studentId: profRes.user.student_id || "",
            email: profRes.user.email || "",
            username: profRes.user.username || "",
            status: profRes.user.status || "active",
            bio: profRes.user.bio || "",
            preferredGenres: profRes.user.preferred_genres || [],
            themePreference: profRes.user.theme_preference === "dark" ? "dark" : "light",
          });
        }
        if (Array.isArray(genRes.genres)) setGenres(genRes.genres);
      })
      .finally(() => setLoading(false));
  }, []);

  const togglePreferredGenre = (slug: string) => {
    setProfile((prev) => ({
      ...prev,
      preferredGenres: prev.preferredGenres.includes(slug)
        ? prev.preferredGenres.filter((s) => s !== slug)
        : [...prev.preferredGenres, slug],
    }));
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/student/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: profile.fullName,
          bio: profile.bio,
          preferredGenres: profile.preferredGenres,
          themePreference: profile.themePreference,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Hindi mai-save ang profile.", "error");
        return;
      }
      setTheme(profile.themePreference);
      toast("Nai-save ang mga kagustuhan sa profile.", "success");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      const res = await fetch("/api/student/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "change_password", ...passwords }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Hindi ma-update ang password.", "error");
        return;
      }
      toast("Matagumpay na napalitan ang password.", "success");
      setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } finally {
      setSavingPassword(false);
    }
  };

  if (loading) {
    return <div className="h-44 rounded-2xl bg-[#EFE7D8] dark:bg-[#192842] animate-pulse" />;
  }

  return (
    <div className="space-y-8 w-full">
      <div>
        <h1 className="font-serif-literary text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
          Profile at Mga Setting
        </h1>
        <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
          Pamahalaan ang iyong mga kagustuhan sa pagbabasa, paboritong kategoryang Pilipino, at
          seguridad ng account.
        </p>
      </div>

      <form
        id="profile"
        onSubmit={handleSaveProfile}
        className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 space-y-5 shadow-xs scroll-mt-24"
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#EFE7D8] dark:border-[#243554] pb-4">
          <div className="flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-[#C68B2C]" />
            <h2 className="font-serif-literary text-lg font-bold">Impormasyon ng Mag-aaral</h2>
          </div>
          <span className="rounded-full bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300 px-3 py-1 text-xs font-bold uppercase">
            {STATUS_LABEL[profile.status] || profile.status}
          </span>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-1">
              Buong Pangalan
            </label>
            <input
              type="text"
              required
              value={profile.fullName}
              onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
              className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-1">
              ID ng Mag-aaral
            </label>
            <input
              type="text"
              disabled
              value={profile.studentId}
              className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#EFE7D8] dark:bg-[#192842] px-3.5 py-2.5 text-sm opacity-75"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-1">
              Email
            </label>
            <input
              type="text"
              disabled
              value={profile.email}
              className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#EFE7D8] dark:bg-[#192842] px-3.5 py-2.5 text-sm opacity-75"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-1">
              Username
            </label>
            <input
              type="text"
              disabled
              value={profile.username}
              className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#EFE7D8] dark:bg-[#192842] px-3.5 py-2.5 text-sm opacity-75"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-1">
            Paglalarawan Bilang Mambabasa
          </label>
          <textarea
            rows={2}
            value={profile.bio}
            onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
            placeholder="Ibahagi ang iyong mga paboritong manunulat na Pilipino o interes sa panitikan..."
            className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-2">
            Mga Paboritong Kategorya (ginagamit para sa mga rekomendasyon)
          </label>
          <div className="flex flex-wrap gap-2">
            {genres.map((g) => {
              const selected = profile.preferredGenres.includes(g.slug);
              return (
                <button
                  key={g.slug}
                  type="button"
                  onClick={() => togglePreferredGenre(g.slug)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    selected
                      ? "bg-[#142642] text-white dark:bg-[#C68B2C] dark:text-[#0B1322]"
                      : "bg-[#FAF6EE] dark:bg-[#0E182A] border border-[#E5DCCB] dark:border-[#263858]"
                  }`}
                >
                  {g.name}
                </button>
              );
            })}
          </div>
        </div>

        <div id="settings" className="scroll-mt-24">
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-2">
            Nakatalagang Tema ng Pagbabasa
          </label>
          <div className="flex flex-wrap gap-3">
            {(["light", "dark"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setProfile({ ...profile, themePreference: mode })}
                className={`rounded-xl px-4 py-2 text-xs font-semibold border ${
                  profile.themePreference === mode
                    ? "border-[#C68B2C] bg-[#142642] text-white"
                    : "border-[#E5DCCB] dark:border-[#2C4266]"
                }`}
              >
                {mode === "light" ? "Mainit na Krema (Modong Maliwanag)" : "Madilim na Asul (Modong Madilim)"}
              </button>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={savingProfile}
          className="inline-flex items-center gap-2 rounded-xl bg-[#142642] hover:bg-[#1E3A5F] dark:bg-[#C68B2C] dark:text-[#0B1322] px-5 py-2.5 text-sm font-bold text-white"
        >
          <Save className="w-4 h-4" />
          {savingProfile ? "Sine-save..." : "I-save ang mga Setting ng Profile"}
        </button>
      </form>

      {/* Palitan ang Password */}
      <form
        onSubmit={handleChangePassword}
        className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 space-y-4 shadow-xs"
      >
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-[#C68B2C]" />
          <h2 className="font-serif-literary text-lg font-bold">Palitan ang Password</h2>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <input
            type="password"
            required
            placeholder="Kasalukuyang password"
            value={passwords.currentPassword}
            onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
            className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Bagong password (8+ karakter)"
            value={passwords.newPassword}
            onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
            className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Kumpirmahin ang bagong password"
            value={passwords.confirmPassword}
            onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })}
            className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={savingPassword}
          className="rounded-xl border border-[#142642] dark:border-[#C68B2C] px-5 py-2.5 text-xs font-bold text-[#142642] dark:text-[#E5A93C]"
        >
          {savingPassword ? "Pinapalitan..." : "I-update ang Password"}
        </button>
      </form>
    </div>
  );
}
