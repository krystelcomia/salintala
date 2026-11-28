"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Search, ShieldAlert, UserCheck, UserX, Eye, UserPlus, AlertTriangle } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { formatReadingDuration } from "@/lib/sanitize";

interface StudentRow {
  id: number;
  full_name: string;
  student_id: string | null;
  email: string;
  username: string;
  status: "active" | "deactivated" | "restricted";
  restriction_reason: string;
  reading_count: number;
  completed_count: number;
  total_reading_seconds: number;
  reviews_count: number;
  created_at: string;
}

const STATUS_LABELS: Record<string, string> = {
  active: "Aktibo",
  restricted: "Limitado",
  deactivated: "Hindi Aktibo",
};

export default function AdminStudentsPage() {
  const { toast } = useToast();
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [nonPersistentWarning, setNonPersistentWarning] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newStudent, setNewStudent] = useState({
    fullName: "",
    studentId: "",
    email: "",
    username: "",
    password: "",
    recoveryCode: "",
  });

  useEffect(() => {
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && d.persistent === false) setNonPersistentWarning(true);
      })
      .catch(() => {});
  }, []);

  const load = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (statusFilter !== "all") params.set("status", statusFilter);

    fetch(`/api/admin/students?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setStudents(d.students || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, statusFilter]);

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/admin/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newStudent),
      });
      const d = await res.json();
      if (!res.ok) {
        toast(d.error || "Hindi magawa ang account ng mag-aaral.", "error");
        return;
      }
      toast(`Matagumpay na naidagdag si ${d.student.full_name}.`, "success");
      setNewStudent({
        fullName: "",
        studentId: "",
        email: "",
        username: "",
        password: "",
        recoveryCode: "",
      });
      setShowAddForm(false);
      load();
    } finally {
      setCreating(false);
    }
  };

  const updateStatus = async (student: StudentRow, nextStatus: "active" | "restricted" | "deactivated") => {
    let restrictionReason = "";
    const statusWord = STATUS_LABELS[nextStatus] || nextStatus;
    if (nextStatus === "restricted" || nextStatus === "deactivated") {
      const promptRes = window.prompt(
        `Opsyonal na dahilan sa pagtatakda kay ${student.full_name} bilang ${statusWord}:`,
        student.restriction_reason || ""
      );
      if (promptRes === null) return;
      restrictionReason = promptRes;
    }

    const res = await fetch(`/api/admin/students/${student.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus, restrictionReason }),
    });
    if (res.ok) {
      toast(`Na-update ang account ng mag-aaral sa ${statusWord}.`, "success");
      load();
    } else {
      const err = await res.json();
      toast(err.error || "Hindi nagtagumpay ang pag-update.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif-literary text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
            Pamamahala ng Account ng Mag-aaral
          </h1>
          <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
            Maghanap ng account ng mag-aaral, magdagdag ng bagong account, at pamahalaan ang
            katayuan ng pag-access.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#142642] hover:bg-[#1E3A5F] dark:bg-[#C68B2C] dark:text-[#0B1322] px-4 py-2.5 text-xs font-bold text-white transition-colors"
        >
          <UserPlus className="w-4 h-4" />
          {showAddForm ? "Isara ang Pormularyo" : "Magdagdag ng Mag-aaral"}
        </button>
      </div>

      {nonPersistentWarning && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 p-4 text-xs sm:text-sm text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <span>
            Paalala: Hindi pa nakakonekta ang <code>DATABASE_URL</code> (Neon/Postgres) sa proyektong
            ito sa Vercel. Gumagamit ang server ng pansamantalang <code>/tmp/salintala.db</code>{" "}
            kaya nawawala ang mga bagong account pagkatapos mag-deploy o lumipat ng serverless
            instance. Ikonekta ang Neon database sa Vercel Storage upang manatili ang lahat ng
            account.
          </span>
        </div>
      )}

      {showAddForm && (
        <form
          onSubmit={handleCreateStudent}
          className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-5 space-y-4 shadow-xs"
        >
          <h2 className="font-serif-literary text-lg font-bold text-[#142642] dark:text-[#FAF6EE]">
            Magrehistro ng Bagong Account ng Mag-aaral
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              required
              placeholder="Buong Pangalan"
              value={newStudent.fullName}
              onChange={(e) => setNewStudent({ ...newStudent, fullName: e.target.value })}
              className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm"
            />
            <input
              required
              placeholder="ID ng Mag-aaral (hal., 2026-00123)"
              value={newStudent.studentId}
              onChange={(e) => setNewStudent({ ...newStudent, studentId: e.target.value })}
              className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm"
            />
            <input
              required
              type="email"
              placeholder="Email Address"
              value={newStudent.email}
              onChange={(e) => setNewStudent({ ...newStudent, email: e.target.value })}
              className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm"
            />
            <input
              required
              placeholder="Username"
              value={newStudent.username}
              onChange={(e) => setNewStudent({ ...newStudent, username: e.target.value })}
              className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm"
            />
            <input
              required
              type="password"
              minLength={8}
              placeholder="Pansamantalang Password (8+ karakter)"
              value={newStudent.password}
              onChange={(e) => setNewStudent({ ...newStudent, password: e.target.value })}
              className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm"
            />
            <input
              type="text"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              placeholder="6-Digit Code sa Pagbawi (Opsyonal)"
              value={newStudent.recoveryCode}
              onChange={(e) =>
                setNewStudent({
                  ...newStudent,
                  recoveryCode: e.target.value.replace(/\D/g, "").slice(0, 6),
                })
              }
              className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm font-mono"
            />
            <button
              type="submit"
              disabled={creating}
              className="sm:col-span-2 lg:col-span-3 rounded-xl bg-[#142642] hover:bg-[#1E3A5F] dark:bg-[#C68B2C] dark:text-[#0B1322] px-4 py-2.5 text-sm font-bold text-white transition-colors disabled:opacity-60"
            >
              {creating ? "Ginagawa..." : "I-save ang Mag-aaral"}
            </button>
          </div>
        </form>
      )}

      <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4 flex flex-wrap gap-3">
        <div className="flex-1 min-w-[240px] relative">
          <Search className="w-4 h-4 text-[#526074] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Maghanap ayon sa pangalan, username, email, o ID ng mag-aaral..."
            className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] pl-10 pr-4 py-2.5 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm"
        >
          <option value="all">Lahat ng Katayuan</option>
          <option value="active">Aktibo</option>
          <option value="restricted">Limitado</option>
          <option value="deactivated">Hindi Aktibo</option>
        </select>
      </div>

      <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#FAF6EE] dark:bg-[#0E182A] text-xs uppercase text-[#526074] dark:text-[#9FB0C7]">
              <tr>
                <th className="px-4 py-3.5">Mag-aaral</th>
                <th className="px-4 py-3.5">ID ng Mag-aaral</th>
                <th className="px-4 py-3.5">Katayuan</th>
                <th className="px-4 py-3.5">Binabasa / Tapos</th>
                <th className="px-4 py-3.5">Oras ng Pagbabasa</th>
                <th className="px-4 py-3.5">Nakarehistro</th>
                <th className="px-4 py-3.5 text-right">Mga Aksyon</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE7D8] dark:divide-[#243554]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#526074]">
                    Ikinakarga ang talaan ng mga mag-aaral...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#526074]">
                    Walang nakarehistrong mag-aaral na tumutugma sa iyong panala.
                  </td>
                </tr>
              ) : (
                students.map((s) => (
                  <tr key={s.id} className="hover:bg-[#FAF6EE]/60 dark:hover:bg-[#192842]/50">
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-[#142642] dark:text-[#FAF6EE]">{s.full_name}</p>
                      <p className="text-xs text-[#526074] dark:text-[#9FB0C7]">
                        @{s.username} • {s.email}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs">{s.student_id || "—"}</td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          s.status === "active"
                            ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : s.status === "restricted"
                              ? "bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300"
                              : "bg-red-100 text-red-900 dark:bg-red-950/60 dark:text-red-300"
                        }`}
                      >
                        {STATUS_LABELS[s.status] || s.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      {s.reading_count} binabasa • {s.completed_count} tapos
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      {formatReadingDuration(s.total_reading_seconds)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#526074]">
                      {new Date(String(s.created_at).replace(" ", "T") + "Z").toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/admin/students/${s.id}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#142642] dark:bg-[#C68B2C] dark:text-[#0B1322] px-2.5 py-1.5 text-xs font-semibold text-white"
                        >
                          <Eye className="w-3.5 h-3.5" /> Analitika
                        </Link>
                        {s.status !== "active" && (
                          <button
                            type="button"
                            onClick={() => updateStatus(s, "active")}
                            title="I-activate ang account"
                            className="p-1.5 rounded-lg border border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {s.status !== "restricted" && (
                          <button
                            type="button"
                            onClick={() => updateStatus(s, "restricted")}
                            title="Limitahan ang pag-post"
                            className="p-1.5 rounded-lg border border-amber-300 text-amber-700 hover:bg-amber-50"
                          >
                            <ShieldAlert className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {s.status !== "deactivated" && (
                          <button
                            type="button"
                            onClick={() => updateStatus(s, "deactivated")}
                            title="I-deactivate ang account"
                            className="p-1.5 rounded-lg border border-red-300 text-red-700 hover:bg-red-50"
                          >
                            <UserX className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
