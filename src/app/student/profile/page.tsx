"use client";

import React, { useEffect, useState } from "react";
import { Save, Shield, UserCheck } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { useToast } from "@/components/ToastProvider";

interface GenreOption {
  slug: string;
  name: string;
}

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
        toast(data.error || "Unable to save profile.", "error");
        return;
      }
      setTheme(profile.themePreference);
      toast("Profile preferences saved.", "success");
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
        toast(data.error || "Unable to update password.", "error");
        return;
      }
      toast("Password changed successfully.", "success");
      setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } finally {
      setSavingPassword(false);
    }
  };

  if (loading) {
    return <div className="h-44 rounded-2xl bg-[#EFE7D8] dark:bg-[#192842] animate-pulse" />;
  }

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="font-serif-literary text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
          Profile and Settings
        </h1>
        <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
          Manage your reading preferences, favorite Filipino genres, and account security.
        </p>
      </div>

      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 space-y-5 shadow-xs"
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#EFE7D8] dark:border-[#243554] pb-4">
          <div className="flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-[#C68B2C]" />
            <h2 className="font-serif-literary text-lg font-bold">Student Information</h2>
          </div>
          <span className="rounded-full bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300 px-3 py-1 text-xs font-bold uppercase">
            {profile.status}
          </span>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-1">
              Full Name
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
              Student ID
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
            Reader Bio
          </label>
          <textarea
            rows={2}
            value={profile.bio}
            onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
            placeholder="Share your favorite Filipino authors or literary interests..."
            className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-2">
            Preferred Genres (used for book recommendations)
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

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-2">
            Default Reading Theme
          </label>
          <div className="flex gap-3">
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
                {mode === "light" ? "Warm Cream (Day Mode)" : "Midnight Navy (Night Mode)"}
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
          {savingProfile ? "Saving..." : "Save Profile Settings"}
        </button>
      </form>

      {/* Change Password */}
      <form
        onSubmit={handleChangePassword}
        className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 space-y-4 shadow-xs"
      >
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-[#C68B2C]" />
          <h2 className="font-serif-literary text-lg font-bold">Change Password</h2>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <input
            type="password"
            required
            placeholder="Current password"
            value={passwords.currentPassword}
            onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
            className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="New password (8+ chars)"
            value={passwords.newPassword}
            onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
            className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Confirm new password"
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
          {savingPassword ? "Updating..." : "Update Password"}
        </button>
      </form>
    </div>
  );
}
