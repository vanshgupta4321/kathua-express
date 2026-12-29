"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  PhoneCall,
  Plus,
  Save,
  ShieldAlert,
  Trash2,
  Zap,
} from "lucide-react";
import type {
  DbEmergencyContactRow,
  DbFactCheckRow,
  DbPowerAlertRow,
  DbUtilityRow,
} from "@/lib/use-public-db";

interface ToastFn {
  (type: "success" | "error", text: string): void;
}

const inputCls =
  "w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#262C36] bg-gray-50 dark:bg-[#0E1116] text-sm focus:outline-none focus:ring-2 focus:ring-[#C81E1E]/30 focus:border-[#C81E1E]";
const labelCls =
  "block text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1";
const cardCls =
  "bg-white dark:bg-[#161B22] rounded-2xl border border-gray-200 dark:border-[#262C36] p-4 sm:p-5";

export function UtilitiesManager({ showToast }: { showToast: ToastFn }) {
  const [rows, setRows] = useState<DbUtilityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, DbUtilityRow>>({});
  const [newRow, setNewRow] = useState({
    id: "",
    label: "",
    label_hi: "",
    area: "",
    area_hi: "",
    detail: "",
    detail_hi: "",
    status: "Clear" as DbUtilityRow["status"],
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/admin/utilities", { cache: "no-store" });
      const data = await r.json();
      if (data?.configured && Array.isArray(data.utilities)) {
        setRows(data.utilities);
        const map: Record<string, DbUtilityRow> = {};
        for (const u of data.utilities as DbUtilityRow[]) map[u.id] = { ...u };
        setDrafts(map);
      }
    } catch {
      showToast("error", "Failed to load utilities.");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const updateDraft = (id: string, patch: Partial<DbUtilityRow>) =>
    setDrafts((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));

  const saveRow = async (id: string) => {
    const item = drafts[id];
    if (!item) return;
    setSavingId(id);
    try {
      const res = await fetch("/api/admin/utilities", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Save failed");
      setRows((prev) => prev.map((r) => (r.id === id ? data.utility : r)));
      setDrafts((prev) => ({ ...prev, [id]: { ...data.utility } }));
      showToast("success", `Updated ${item.label}`);
    } catch (e) {
      showToast("error", e instanceof Error ? e.message : "Save failed");
    } finally {
      setSavingId(null);
    }
  };

  const addUtility = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = (newRow.id || newRow.label)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 48);
    if (!id || !newRow.label.trim()) {
      showToast("error", "Label is required.");
      return;
    }
    setSavingId("__new__");
    try {
      const res = await fetch("/api/admin/utilities", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...newRow, id, sort_order: rows.length + 1 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Could not add utility");
      setNewRow({
        id: "",
        label: "",
        label_hi: "",
        area: "",
        area_hi: "",
        detail: "",
        detail_hi: "",
        status: "Clear",
      });
      showToast("success", "Utility card added.");
      await load();
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Add failed");
    } finally {
      setSavingId(null);
    }
  };

  const deleteRow = async (id: string) => {
    setSavingId(id);
    try {
      const res = await fetch(
        `/api/admin/utilities?id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Delete failed");
      setRows((prev) => prev.filter((r) => r.id !== id));
      showToast("success", "Utility removed.");
    } catch {
      showToast("error", "Could not delete utility.");
    } finally {
      setSavingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-gray-500 py-8">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading live utilities...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {rows.map((row) => {
          const d = drafts[row.id] ?? row;
          return (
            <div key={row.id} className={`${cardCls} space-y-3`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-gray-400">
                  ID: {row.id}
                </span>
                <div className="flex items-center gap-2">
                  <select
                    value={d.status}
                    onChange={(e) =>
                      updateDraft(row.id, {
                        status: e.target.value as DbUtilityRow["status"],
                      })
                    }
                    className={`px-3 py-1 rounded-full text-xs font-extrabold border-0 cursor-pointer ${
                      d.status === "Clear"
                        ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300"
                        : d.status === "Caution"
                        ? "bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300"
                        : "bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300"
                    }`}
                  >
                    <option value="Clear">Clear</option>
                    <option value="Caution">Caution</option>
                    <option value="Alert">Alert</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void deleteRow(row.id)}
                    aria-label="Delete utility"
                    className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className={labelCls}>Title (EN)</label>
                  <input
                    className={inputCls}
                    value={d.label}
                    onChange={(e) => updateDraft(row.id, { label: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelCls}>Title (HI)</label>
                  <input
                    className={inputCls}
                    value={d.label_hi ?? ""}
                    onChange={(e) =>
                      updateDraft(row.id, { label_hi: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>Area (EN)</label>
                  <input
                    className={inputCls}
                    value={d.area}
                    onChange={(e) => updateDraft(row.id, { area: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelCls}>Area (HI)</label>
                  <input
                    className={inputCls}
                    value={d.area_hi ?? ""}
                    onChange={(e) =>
                      updateDraft(row.id, { area_hi: e.target.value })
                    }
                  />
                </div>
              </div>

              <div>
                <label className={labelCls}>Detail Message (EN)</label>
                <input
                  className={inputCls}
                  value={d.detail ?? ""}
                  onChange={(e) => updateDraft(row.id, { detail: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>Detail Message (HI)</label>
                <input
                  className={inputCls}
                  value={d.detail_hi ?? ""}
                  onChange={(e) =>
                    updateDraft(row.id, { detail_hi: e.target.value })
                  }
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-gray-400">
                  {row.updated_at
                    ? `Updated ${new Date(row.updated_at).toLocaleString("en-IN")}`
                    : ""}
                </span>
                <button
                  type="button"
                  disabled={savingId === row.id}
                  onClick={() => void saveRow(row.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C81E1E] hover:bg-[#991B1B] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {savingId === row.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  Save Changes
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <form onSubmit={addUtility} className={`${cardCls} space-y-3`}>
        <h3 className="font-bold text-sm flex items-center gap-2">
          <Plus className="w-4 h-4 text-[#C81E1E]" /> Add New Utility Card
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            className={inputCls}
            placeholder="Label (EN) *"
            value={newRow.label}
            onChange={(e) => setNewRow((p) => ({ ...p, label: e.target.value }))}
          />
          <input
            className={inputCls}
            placeholder="Label (HI)"
            value={newRow.label_hi}
            onChange={(e) =>
              setNewRow((p) => ({ ...p, label_hi: e.target.value }))
            }
          />
          <input
            className={inputCls}
            placeholder="Area (EN)"
            value={newRow.area}
            onChange={(e) => setNewRow((p) => ({ ...p, area: e.target.value }))}
          />
          <input
            className={inputCls}
            placeholder="Detail (EN)"
            value={newRow.detail}
            onChange={(e) => setNewRow((p) => ({ ...p, detail: e.target.value }))}
          />
          <input
            className={inputCls}
            placeholder="Detail (HI)"
            value={newRow.detail_hi}
            onChange={(e) =>
              setNewRow((p) => ({ ...p, detail_hi: e.target.value }))
            }
          />
          <select
            className={inputCls}
            value={newRow.status}
            onChange={(e) =>
              setNewRow((p) => ({
                ...p,
                status: e.target.value as DbUtilityRow["status"],
              }))
            }
          >
            <option value="Clear">Clear</option>
            <option value="Caution">Caution</option>
            <option value="Alert">Alert</option>
          </select>
        </div>
        <button
          type="submit"
          disabled={savingId === "__new__"}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-xs font-bold cursor-pointer disabled:opacity-60"
        >
          <Plus className="w-3.5 h-3.5" /> Add Utility
        </button>
      </form>
    </div>
  );
}

function useAdminSiteData(showToast: ToastFn) {
  const [factChecks, setFactChecks] = useState<DbFactCheckRow[]>([]);
  const [powerAlerts, setPowerAlerts] = useState<DbPowerAlertRow[]>([]);
  const [contacts, setContacts] = useState<DbEmergencyContactRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/admin/site-data?scope=admin", {
        cache: "no-store",
      });
      const data = await r.json();
      if (data?.configured) {
        setFactChecks(data.factChecks ?? []);
        setPowerAlerts(data.powerAlerts ?? []);
        setContacts(data.emergencyContacts ?? []);
      }
    } catch {
      showToast("error", "Could not load site data from database.");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const saveItem = async (
    table: "fact_checks" | "power_alerts" | "emergency_contacts",
    payload: Record<string, unknown>
  ) => {
    const res = await fetch("/api/admin/site-data", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ table, ...payload }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || "Save failed");
    await load();
  };

  const deleteItem = async (
    table: "fact_checks" | "power_alerts" | "emergency_contacts",
    id: string
  ) => {
    const res = await fetch(
      `/api/admin/site-data?table=${table}&id=${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    if (!res.ok) throw new Error("Delete failed");
    await load();
  };

  return { factChecks, powerAlerts, contacts, loading, saveItem, deleteItem };
}

export function FactChecksManager({ showToast }: { showToast: ToastFn }) {
  const { factChecks, loading, saveItem, deleteItem } =
    useAdminSiteData(showToast);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    id: "",
    claim: "",
    claim_hi: "",
    verdict: "AFWAAH" as DbFactCheckRow["verdict"],
    explanation: "",
    explanation_hi: "",
    verified_by: "District Administration",
    verified_by_hi: "",
    is_active: true,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.claim.trim()) return showToast("error", "Claim is required.");
    setBusy(true);
    try {
      await saveItem("fact_checks", { ...form, sort_order: factChecks.length + 1 });
      showToast("success", form.id ? "Fact check updated." : "Fact check added.");
      setForm({
        id: "",
        claim: "",
        claim_hi: "",
        verdict: "AFWAAH",
        explanation: "",
        explanation_hi: "",
        verified_by: "District Administration",
        verified_by_hi: "",
        is_active: true,
      });
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-gray-500 py-8">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading fact checks...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <form onSubmit={handleSubmit} className={`${cardCls} space-y-3`}>
        <h3 className="font-bold text-sm flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-amber-500" />
          {form.id ? "Edit Fact Check" : "Add Rumour Buster / Fact Check"}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Claim (EN) *</label>
            <input
              className={inputCls}
              value={form.claim}
              onChange={(e) => setForm((p) => ({ ...p, claim: e.target.value }))}
            />
          </div>
          <div>
            <label className={labelCls}>Claim (HI)</label>
            <input
              className={inputCls}
              value={form.claim_hi}
              onChange={(e) =>
                setForm((p) => ({ ...p, claim_hi: e.target.value }))
              }
            />
          </div>
          <div>
            <label className={labelCls}>Explanation (EN)</label>
            <textarea
              rows={2}
              className={inputCls}
              value={form.explanation}
              onChange={(e) =>
                setForm((p) => ({ ...p, explanation: e.target.value }))
              }
            />
          </div>
          <div>
            <label className={labelCls}>Explanation (HI)</label>
            <textarea
              rows={2}
              className={inputCls}
              value={form.explanation_hi}
              onChange={(e) =>
                setForm((p) => ({ ...p, explanation_hi: e.target.value }))
              }
            />
          </div>
          <div>
            <label className={labelCls}>Verdict</label>
            <select
              className={inputCls}
              value={form.verdict}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  verdict: e.target.value as DbFactCheckRow["verdict"],
                }))
              }
            >
              <option value="AFWAAH">FALSE / AFWAAH</option>
              <option value="SACH">VERIFIED / SACH</option>
              <option value="MISLEADING">MISLEADING</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Verified By (EN)</label>
            <input
              className={inputCls}
              value={form.verified_by}
              onChange={(e) =>
                setForm((p) => ({ ...p, verified_by: e.target.value }))
              }
            />
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C81E1E] hover:bg-[#991B1B] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            {form.id ? "Update Fact Check" : "Publish Fact Check"}
          </button>
          {form.id && (
            <button
              type="button"
              onClick={() =>
                setForm({
                  id: "",
                  claim: "",
                  claim_hi: "",
                  verdict: "AFWAAH",
                  explanation: "",
                  explanation_hi: "",
                  verified_by: "District Administration",
                  verified_by_hi: "",
                  is_active: true,
                })
              }
              className="text-xs font-semibold text-gray-500 hover:underline cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>
      </form>

      <div className="space-y-3">
        {factChecks.map((fc) => (
          <div
            key={fc.id}
            className={`${cardCls} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                    fc.verdict === "SACH"
                      ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300"
                      : "bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300"
                  }`}
                >
                  {fc.verdict}
                </span>
                <span className="text-[11px] text-gray-400">
                  {fc.verified_by}
                </span>
                {!fc.is_active && (
                  <span className="px-2 py-0.5 rounded-full bg-gray-200 dark:bg-white/10 text-[10px] font-bold">
                    Hidden
                  </span>
                )}
              </div>
              <p className="text-sm font-bold">{fc.claim}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                {fc.explanation}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  void saveItem("fact_checks", { ...fc, is_active: !fc.is_active })
                    .then(() => showToast("success", "Visibility updated."))
                    .catch(() => showToast("error", "Failed to toggle."))
                }
                className="px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-white/10 text-xs font-bold cursor-pointer"
              >
                {fc.is_active ? "Hide" : "Show"}
              </button>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    id: fc.id,
                    claim: fc.claim,
                    claim_hi: fc.claim_hi ?? "",
                    verdict: fc.verdict,
                    explanation: fc.explanation,
                    explanation_hi: fc.explanation_hi ?? "",
                    verified_by: fc.verified_by,
                    verified_by_hi: fc.verified_by_hi ?? "",
                    is_active: fc.is_active,
                  })
                }
                className="px-3 py-1.5 rounded-xl bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-xs font-bold cursor-pointer"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() =>
                  void deleteItem("fact_checks", fc.id)
                    .then(() => showToast("success", "Fact check deleted."))
                    .catch(() => showToast("error", "Delete failed."))
                }
                aria-label="Delete fact check"
                className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PowerAlertsManager({ showToast }: { showToast: ToastFn }) {
  const { powerAlerts, loading, saveItem, deleteItem } =
    useAdminSiteData(showToast);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    id: "",
    feeder: "",
    feeder_hi: "",
    areas: "",
    areas_hi: "",
    timing: "",
    timing_hi: "",
    reason: "",
    reason_hi: "",
    is_active: true,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.feeder.trim() || !form.areas.trim() || !form.timing.trim()) {
      return showToast("error", "Feeder, areas, and timing are required.");
    }
    setBusy(true);
    try {
      await saveItem("power_alerts", { ...form, sort_order: powerAlerts.length + 1 });
      showToast("success", form.id ? "Power alert updated." : "Power alert added.");
      setForm({
        id: "",
        feeder: "",
        feeder_hi: "",
        areas: "",
        areas_hi: "",
        timing: "",
        timing_hi: "",
        reason: "",
        reason_hi: "",
        is_active: true,
      });
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-gray-500 py-8">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading power alerts...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <form onSubmit={handleSubmit} className={`${cardCls} space-y-3`}>
        <h3 className="font-bold text-sm flex items-center gap-2">
          <Zap className="w-4 h-4 text-amber-500" />
          {form.id ? "Edit Power Cut Alert" : "Add Scheduled Power Alert"}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Feeder (EN) *</label>
            <input
              className={inputCls}
              value={form.feeder}
              onChange={(e) => setForm((p) => ({ ...p, feeder: e.target.value }))}
            />
          </div>
          <div>
            <label className={labelCls}>Feeder (HI)</label>
            <input
              className={inputCls}
              value={form.feeder_hi}
              onChange={(e) =>
                setForm((p) => ({ ...p, feeder_hi: e.target.value }))
              }
            />
          </div>
          <div>
            <label className={labelCls}>Affected Areas (EN) *</label>
            <input
              className={inputCls}
              value={form.areas}
              onChange={(e) => setForm((p) => ({ ...p, areas: e.target.value }))}
            />
          </div>
          <div>
            <label className={labelCls}>Affected Areas (HI)</label>
            <input
              className={inputCls}
              value={form.areas_hi}
              onChange={(e) =>
                setForm((p) => ({ ...p, areas_hi: e.target.value }))
              }
            />
          </div>
          <div>
            <label className={labelCls}>Timing (EN) *</label>
            <input
              className={inputCls}
              value={form.timing}
              onChange={(e) => setForm((p) => ({ ...p, timing: e.target.value }))}
            />
          </div>
          <div>
            <label className={labelCls}>Timing (HI)</label>
            <input
              className={inputCls}
              value={form.timing_hi}
              onChange={(e) =>
                setForm((p) => ({ ...p, timing_hi: e.target.value }))
              }
            />
          </div>
          <div>
            <label className={labelCls}>Reason (EN)</label>
            <input
              className={inputCls}
              value={form.reason}
              onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))}
            />
          </div>
          <div>
            <label className={labelCls}>Reason (HI)</label>
            <input
              className={inputCls}
              value={form.reason_hi}
              onChange={(e) =>
                setForm((p) => ({ ...p, reason_hi: e.target.value }))
              }
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C81E1E] hover:bg-[#991B1B] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
        >
          <Save className="w-3.5 h-3.5" />
          {form.id ? "Update Alert" : "Publish Power Alert"}
        </button>
      </form>

      <div className="space-y-3">
        {powerAlerts.map((pa) => (
          <div
            key={pa.id}
            className={`${cardCls} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="text-xs font-bold text-amber-700 dark:text-amber-300">
                  {pa.feeder}
                </span>
                <span className="text-[11px] font-bold text-gray-500">
                  {pa.timing}
                </span>
                {!pa.is_active && (
                  <span className="px-2 py-0.5 rounded-full bg-gray-200 dark:bg-white/10 text-[10px] font-bold">
                    Hidden
                  </span>
                )}
              </div>
              <p className="text-sm font-bold">{pa.areas}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {pa.reason}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  void saveItem("power_alerts", { ...pa, is_active: !pa.is_active })
                    .then(() => showToast("success", "Alert visibility updated."))
                    .catch(() => showToast("error", "Failed to toggle."))
                }
                className="px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-white/10 text-xs font-bold cursor-pointer"
              >
                {pa.is_active ? "Hide" : "Show"}
              </button>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    id: pa.id,
                    feeder: pa.feeder,
                    feeder_hi: pa.feeder_hi ?? "",
                    areas: pa.areas,
                    areas_hi: pa.areas_hi ?? "",
                    timing: pa.timing,
                    timing_hi: pa.timing_hi ?? "",
                    reason: pa.reason,
                    reason_hi: pa.reason_hi ?? "",
                    is_active: pa.is_active,
                  })
                }
                className="px-3 py-1.5 rounded-xl bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-xs font-bold cursor-pointer"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() =>
                  void deleteItem("power_alerts", pa.id)
                    .then(() => showToast("success", "Power alert deleted."))
                    .catch(() => showToast("error", "Delete failed."))
                }
                aria-label="Delete power alert"
                className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function EmergencyContactsManager({ showToast }: { showToast: ToastFn }) {
  const { contacts, loading, saveItem, deleteItem } =
    useAdminSiteData(showToast);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    id: "",
    name: "",
    name_hi: "",
    department: "",
    department_hi: "",
    phone: "",
    note: "",
    note_hi: "",
    sort_order: 10,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.phone.trim()) {
      return showToast("error", "Name and phone number are required.");
    }
    setBusy(true);
    try {
      await saveItem("emergency_contacts", form);
      showToast("success", form.id ? "Helpline updated." : "Helpline added.");
      setForm({
        id: "",
        name: "",
        name_hi: "",
        department: "",
        department_hi: "",
        phone: "",
        note: "",
        note_hi: "",
        sort_order: contacts.length + 1,
      });
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-gray-500 py-8">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading helplines...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <form onSubmit={handleSubmit} className={`${cardCls} space-y-3`}>
        <h3 className="font-bold text-sm flex items-center gap-2">
          <PhoneCall className="w-4 h-4 text-[#C81E1E]" />
          {form.id ? "Edit Emergency Helpline" : "Add Emergency Helpline"}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Name (EN) *</label>
            <input
              className={inputCls}
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            />
          </div>
          <div>
            <label className={labelCls}>Name (HI)</label>
            <input
              className={inputCls}
              value={form.name_hi}
              onChange={(e) =>
                setForm((p) => ({ ...p, name_hi: e.target.value }))
              }
            />
          </div>
          <div>
            <label className={labelCls}>Department (EN)</label>
            <input
              className={inputCls}
              value={form.department}
              onChange={(e) =>
                setForm((p) => ({ ...p, department: e.target.value }))
              }
            />
          </div>
          <div>
            <label className={labelCls}>Phone Number *</label>
            <input
              className={inputCls}
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
            />
          </div>
          <div>
            <label className={labelCls}>Note (EN)</label>
            <input
              className={inputCls}
              value={form.note}
              onChange={(e) => setForm((p) => ({ ...p, note: e.target.value }))}
            />
          </div>
          <div>
            <label className={labelCls}>Note (HI)</label>
            <input
              className={inputCls}
              value={form.note_hi}
              onChange={(e) =>
                setForm((p) => ({ ...p, note_hi: e.target.value }))
              }
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C81E1E] hover:bg-[#991B1B] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          {form.id ? "Update Helpline" : "Add Helpline"}
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {contacts.map((c) => (
          <div
            key={c.id}
            className={`${cardCls} flex items-center justify-between gap-3`}
          >
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-gray-500">
                {c.department}
              </p>
              <p className="font-bold text-sm truncate">{c.name}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {c.phone} · {c.note}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  setForm({
                    id: c.id,
                    name: c.name,
                    name_hi: c.name_hi ?? "",
                    department: c.department,
                    department_hi: c.department_hi ?? "",
                    phone: c.phone,
                    note: c.note,
                    note_hi: c.note_hi ?? "",
                    sort_order: c.sort_order ?? 10,
                  })
                }
                className="px-3 py-1.5 rounded-xl bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-xs font-bold cursor-pointer"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() =>
                  void deleteItem("emergency_contacts", c.id)
                    .then(() => showToast("success", "Helpline deleted."))
                    .catch(() => showToast("error", "Delete failed."))
                }
                aria-label="Delete helpline"
                className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
