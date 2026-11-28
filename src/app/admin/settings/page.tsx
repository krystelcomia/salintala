"use client";

import React, { useEffect, useState } from "react";
import { ShieldPlus, ClipboardCheck } from "lucide-react";
import { useToast } from "@/components/ToastProvider";

export default function AdminSettingsPage() {
  const { toast } = useToast();
  const [admins, setAdmins] = useState<Array<Record<string, unknown>>>([]);
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([]);
  const [form, setForm] = useState({ fullName: "", email: "", username: "", password: "" });
  const [saving, setSaving] = useState(false);

  const load = () => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((d) => {
        setAdmins(d.admins || []);
        setAuditLogs(d.auditLogs || []);
      });
  };

  useEffect(() => {
    load();
  }, []);

  const handleProvisionAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Hindi magawa ang account ng tagapangasiwa.", "error");
        return;
      }
      toast("Ligtas na nagawa ang bagong Tagapangasiwa.", "success");
      setForm({ fullName: "", email: "", username: "", password: "" });
      load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif-literary text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
          Mga Setting ng Tagapangasiwa at Talaan ng Seguridad
        </h1>
        <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
          Magtakda ng mga awtorisadong account ng tagapangasiwa at suriin ang bawat aksyon sa
          pangangasiwa.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleProvisionAdmin}
          className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 space-y-4 h-fit"
        >
          <div className="flex items-center gap-2">
            <ShieldPlus className="w-5 h-5 text-[#C68B2C]" />
            <h2 className="font-serif-literary text-lg font-bold">
              Gumawa ng Account ng Tagapangasiwa
            </h2>
          </div>
          <p className="text-xs text-[#526074] dark:text-[#9FB0C7]">
            Ang pampublikong pagpaparehistro ay limitado sa mga mag-aaral lamang. Ang mga
            kasalukuyang tagapangasiwa lamang ang maaaring gumawa ng bagong admin account dito o sa
            pamamagitan ng CLI.
          </p>

          <input
            required
            placeholder="Buong Pangalan"
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm"
          />
          <input
            required
            type="email"
            placeholder="Email ng Tagapangasiwa"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm"
          />
          <input
            required
            placeholder="Username"
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
            className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm"
          />
          <input
            required
            type="password"
            minLength={10}
            placeholder="Matibay na Password (10+ karakter)"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-[#142642] dark:bg-[#C68B2C] dark:text-[#0B1322] py-2.5 text-xs font-bold text-white"
          >
            {saving ? "Ginagawa..." : "Magtalaga ng Tagapangasiwa"}
          </button>

          <div className="pt-3 border-t border-[#EFE7D8] dark:border-[#243554] space-y-2">
            <h3 className="text-xs font-bold uppercase text-[#526074]">
              Mga Aktibong Tagapangasiwa ({admins.length})
            </h3>
            {admins.map((a) => (
              <div key={String(a.id)} className="text-xs flex justify-between">
                <span className="font-semibold">{String(a.full_name)}</span>
                <span className="text-[#526074]">{String(a.email)}</span>
              </div>
            ))}
          </div>
        </form>

        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-[#C68B2C]" />
            <h2 className="font-serif-literary text-lg font-bold">
              Talaan ng Pagsusuri sa Pangangasiwa
            </h2>
          </div>

          {auditLogs.length === 0 ? (
            <p className="text-sm text-[#526074]">Wala pang naitalang aksyon ng tagapangasiwa.</p>
          ) : (
            <div className="divide-y divide-[#EFE7D8] dark:divide-[#243554] max-h-[540px] overflow-y-auto text-xs">
              {auditLogs.map((l) => (
                <div key={String(l.id)} className="py-3 space-y-0.5">
                  <div className="flex justify-between font-bold">
                    <span className="text-[#142642] dark:text-[#E5A93C]">{String(l.action)}</span>
                    <span className="text-[#526074]">
                      {new Date(String(l.created_at) + "Z").toLocaleString()}
                    </span>
                  </div>
                  <p className="text-[#39485E] dark:text-[#C5D1E2]">{String(l.details)}</p>
                  <p className="text-[11px] text-[#526074]">
                    Tagapangasiwa: {String(l.admin_name)} (@{String(l.admin_username)})
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
