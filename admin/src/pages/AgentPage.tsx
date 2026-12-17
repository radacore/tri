import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Bot, Check, Copy, FileText, Info, Mail, Power, PowerOff, Siren, X } from "lucide-react";
import { API_BASE, get, put } from "../api/client";
import { toast } from "../components/Layout";

// Laporan harian dari agent AI "BrandingPulse PM" (Claude Managed Agents).
// Semua teks berasal dari agent: ditampilkan sebagai teks biasa, tidak pernah sebagai HTML.

type Level = "info" | "warn" | "urgent";
interface Highlight { level: Level; text: string; order_id?: string }
interface Draft {
  id: number;
  order_id: string;
  to_email: string;
  subject: string;
  body: string;
  reason: string;
  status: "pending" | "used" | "dismissed";
  created_at: string;
}
interface Report {
  id: number;
  title: string;
  summary: string;
  highlights: Highlight[];
  session_id: string;
  created_at: string;
  drafts: Draft[];
}

const LEVEL: Record<Level, { label: string; cls: string; Icon: typeof Info }> = {
  urgent: { label: "Urgent", cls: "bg-red-50 text-red-700 ring-red-200", Icon: Siren },
  warn: { label: "Attention", cls: "bg-amber-50 text-amber-800 ring-amber-200", Icon: AlertTriangle },
  info: { label: "Info", cls: "bg-slate-50 text-slate-700 ring-slate-200", Icon: Info },
};

const TZ = "Asia/Jakarta";
function fmt(at: string) {
  return `${new Date(at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: TZ })} WIB`;
}
function fmtTime(at: string) {
  return new Date(at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
}
function fmtDay(ymd: string) {
  return new Date(`${ymd}T12:00:00+07:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: TZ });
}
// Tanggal kalender WIB (YYYY-MM-DD) untuk sebuah waktu.
function wibDate(d: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
function daysAgo(n: number) {
  return wibDate(new Date(Date.now() - n * 86400000));
}

function DraftCard({ d }: { d: Draft }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const m = useMutation({
    mutationFn: (status: Draft["status"]) => put(`/admin/agent/drafts/${d.id}`, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["agent-reports"] });
      qc.invalidateQueries({ queryKey: ["agent-history"] });
    },
    onError: (e: Error) => toast(e.message),
  });
  const copy = async () => {
    await navigator.clipboard.writeText(`Subject: ${d.subject}\n\n${d.body}`);
    toast("Draft copied");
  };
  const done = d.status !== "pending";
  return (
    <div className={`rounded-[18px] border border-[#e4eeed] p-4 ${done ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink-primary">{d.subject}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-secondary">
            <Mail className="h-3.5 w-3.5" />
            {d.to_email || "No recipient"}
            {d.status !== "pending" && <span className="ml-2 rounded-full bg-surface-muted px-2 py-0.5">{d.status}</span>}
          </p>
        </div>
        <div className="flex gap-1.5">
          <button type="button" onClick={copy} className="flex items-center gap-1 rounded-full border border-[#d6e5e4] px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-surface-muted">
            <Copy className="h-3.5 w-3.5" /> Copy
          </button>
          {d.status === "pending" ? (
            <>
              <button type="button" disabled={m.isPending} onClick={() => m.mutate("used")} className="flex items-center gap-1 rounded-full bg-ink-primary px-3 py-1.5 text-xs font-medium text-white">
                <Check className="h-3.5 w-3.5" /> Mark sent
              </button>
              <button type="button" disabled={m.isPending} onClick={() => m.mutate("dismissed")} aria-label="Dismiss draft" className="rounded-full border border-[#d6e5e4] p-1.5 text-ink-secondary hover:text-ink-primary">
                <X className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <button type="button" disabled={m.isPending} onClick={() => m.mutate("pending")} className="rounded-full border border-[#d6e5e4] px-3 py-1.5 text-xs font-medium text-ink-secondary">
              Undo
            </button>
          )}
        </div>
      </div>
      {d.reason && <p className="mt-2 text-xs text-ink-secondary">Why: {d.reason}</p>}
      <button type="button" onClick={() => setOpen((v) => !v)} className="mt-2 text-xs font-medium text-[#4f58b8]">
        {open ? "Hide draft" : "Show draft"}
      </button>
      {open && <pre className="mt-2 whitespace-pre-wrap rounded-xl bg-surface-muted p-3 font-sans text-sm text-ink-primary">{d.body}</pre>}
    </div>
  );
}

interface AgentStatus {
  enabled: boolean;
  updated_by: string | null;
  updated_at: string;
  deployment: {
    connected: boolean;
    status?: "active" | "paused";
    paused_by?: "manual" | "error";
    paused_error?: string;
    scheduled: boolean;
    next_run_at?: string;
    last_run_at?: string;
    error?: string;
  };
}

// PUT langsung (bukan helper put) agar field "warning" dari server tetap terbaca.
async function setAgentEnabled(enabled: boolean): Promise<{ data: AgentStatus; warning?: string }> {
  const token = localStorage.getItem("brandingpulse_token");
  const res = await fetch(`${API_BASE}/admin/agent/status`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ enabled }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || `API ${res.status}`);
  return j;
}

function StatusCard() {
  const qc = useQueryClient();
  const { data: st, isLoading } = useQuery({
    queryKey: ["agent-status"],
    queryFn: () => get<AgentStatus>("/admin/agent/status"),
  });
  const m = useMutation({
    mutationFn: setAgentEnabled,
    onSuccess: (r) => {
      qc.setQueryData(["agent-status"], r.data);
      qc.invalidateQueries({ queryKey: ["agent-history"] });
      toast(r.warning ?? (r.data.enabled ? "Agent enabled" : "Agent disabled"));
    },
    onError: (e: Error) => toast(e.message),
  });
  if (isLoading || !st) return <div className="h-24 animate-pulse rounded-[26px] bg-surface-muted" />;
  const d = st.deployment;
  const on = st.enabled;
  let line: string;
  if (!on) line = "The agent is off. It cannot read orders or write reports until you turn it back on.";
  else if (!d.connected) line = "Agent access is on. Scheduling is managed in Claude (not connected to this dashboard).";
  else if (d.error) line = d.error;
  else if (d.status === "paused" && d.paused_by === "error") line = `Claude paused the schedule after an error (${d.paused_error ?? "unknown"}). Turn the agent off and on again after fixing it.`;
  else if (!d.scheduled) line = "On, but no schedule is set yet. Runs start only when triggered by hand.";
  else if (d.next_run_at) line = `Next report: ${fmt(d.next_run_at)}.`;
  else line = "On.";
  return (
    <section className="anim-rise flex flex-wrap items-center justify-between gap-4 rounded-[26px] bg-white p-5 shadow-sm md:p-6">
      <div className="flex min-w-0 items-start gap-3">
        <span className={`mt-1 h-2.5 w-2.5 flex-none rounded-full ${on ? "bg-emerald-500" : "bg-slate-300"}`} />
        <div className="min-w-0">
          <p className="text-base font-semibold tracking-tight text-ink-primary">{on ? "Agent is active" : "Agent is inactive"}</p>
          <p className="mt-0.5 text-sm text-ink-secondary">{line}</p>
          {st.updated_by && <p className="mt-1 text-xs text-ink-secondary">Last changed by {st.updated_by} · {fmt(st.updated_at)}</p>}
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        disabled={m.isPending}
        onClick={() => m.mutate(!on)}
        className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition disabled:opacity-60 ${on ? "border border-[#d6e5e4] text-ink-primary hover:bg-surface-muted" : "bg-[#4f58b8] text-white hover:bg-[#0147d4]"}`}
      >
        <Power className="h-4 w-4" />
        {m.isPending ? "Saving…" : on ? "Turn off" : "Turn on"}
      </button>
    </section>
  );
}

interface HistoryItem {
  kind: "report" | "status";
  id: number;
  created_at: string;
  title?: string;
  urgent?: number;
  drafts?: number;
  pending?: number;
  enabled?: boolean;
  actor?: string | null;
  note?: string | null;
}
interface HistoryResp { from: string; to: string; items: HistoryItem[]; truncated: boolean }

const RANGES: { label: string; days: number }[] = [
  { label: "Hari ini", days: 0 },
  { label: "7 hari", days: 6 },
  { label: "30 hari", days: 29 },
  { label: "90 hari", days: 89 },
];

function HistoryPanel({ selected, onSelect }: { selected: number | null; onSelect: (id: number) => void }) {
  const [from, setFrom] = useState(daysAgo(29));
  const [to, setTo] = useState(daysAgo(0));
  const { data, isLoading, error } = useQuery({
    queryKey: ["agent-history", from, to],
    queryFn: () => get<HistoryResp>(`/admin/agent/history?from=${from}&to=${to}`),
    enabled: !!from && !!to && from <= to,
  });
  const groups = useMemo(() => {
    const m = new Map<string, HistoryItem[]>();
    for (const it of data?.items ?? []) {
      const k = wibDate(new Date(it.created_at));
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(it);
    }
    return [...m.entries()];
  }, [data]);
  const today = daysAgo(0);
  const input = "w-full rounded-xl border border-[#d6e5e4] bg-white px-2.5 py-1.5 text-sm text-ink-primary";

  return (
    <section className="anim-rise rounded-[26px] bg-white p-5 shadow-sm md:p-6">
      <h2 className="text-base font-semibold tracking-tight text-ink-primary">Riwayat</h2>
      <p className="mt-0.5 text-xs text-ink-secondary">Laporan dan perubahan status, waktu WIB.</p>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {RANGES.map((r) => {
          const f = daysAgo(r.days);
          const active = from === f && to === today;
          return (
            <button key={r.label} type="button" onClick={() => { setFrom(f); setTo(today); }}
              className={`rounded-full px-3 py-1 text-xs font-medium ${active ? "bg-ink-primary text-white" : "border border-[#d6e5e4] text-ink-secondary hover:text-ink-primary"}`}>
              {r.label}
            </button>
          );
        })}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <label className="text-xs text-ink-secondary">Dari
          <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className={`mt-1 ${input}`} />
        </label>
        <label className="text-xs text-ink-secondary">Sampai
          <input type="date" value={to} min={from} max={today} onChange={(e) => setTo(e.target.value)} className={`mt-1 ${input}`} />
        </label>
      </div>

      <div className="mt-4 max-h-[560px] overflow-y-auto pr-1">
        {isLoading && <div className="h-24 animate-pulse rounded-xl bg-surface-muted" />}
        {error && <p className="text-sm text-red-700">{(error as Error).message}</p>}
        {!isLoading && !error && groups.length === 0 && <p className="py-6 text-center text-sm text-ink-secondary">Tidak ada riwayat di rentang ini.</p>}
        {groups.map(([day, items]) => (
          <div key={day} className="mb-4">
            <p className="sticky top-0 bg-white py-1 text-xs font-semibold uppercase tracking-wide text-ink-secondary">{fmtDay(day)}</p>
            <ul className="mt-1 space-y-1">
              {items.map((it) =>
                it.kind === "report" ? (
                  <li key={`r${it.id}`}>
                    <button type="button" onClick={() => onSelect(it.id)}
                      className={`flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition ${selected === it.id ? "bg-[#eef4ff] ring-1 ring-[#bcd3ff]" : "hover:bg-surface-muted"}`}>
                      <FileText className="mt-0.5 h-4 w-4 flex-none text-[#4f58b8]" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-ink-primary">{it.title}</span>
                        <span className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-ink-secondary">
                          <span className="tabular">{fmtTime(it.created_at)}</span>
                          {!!it.urgent && <span className="text-red-700">{it.urgent} urgent</span>}
                          {!!it.drafts && <span>{it.pending}/{it.drafts} draf menunggu</span>}
                        </span>
                      </span>
                    </button>
                  </li>
                ) : (
                  <li key={`s${it.id}`} className="flex items-start gap-2.5 px-2.5 py-2">
                    {it.enabled ? <Power className="mt-0.5 h-4 w-4 flex-none text-emerald-600" /> : <PowerOff className="mt-0.5 h-4 w-4 flex-none text-slate-400" />}
                    <span className="min-w-0 text-sm text-ink-primary">
                      Agent {it.enabled ? "dinyalakan" : "dimatikan"}
                      <span className="mt-0.5 block text-xs text-ink-secondary">
                        <span className="tabular">{fmtTime(it.created_at)}</span>{it.actor ? ` · ${it.actor}` : ""}{it.note ? ` · ${it.note}` : ""}
                      </span>
                    </span>
                  </li>
                ),
              )}
            </ul>
          </div>
        ))}
        {data?.truncated && <p className="text-xs text-ink-secondary">Menampilkan 500 entri terbaru. Persempit rentang tanggal untuk melihat sisanya.</p>}
      </div>
    </section>
  );
}

export default function AgentPage() {
  const [selected, setSelected] = useState<number | null>(null);
  const { data, isLoading, error } = useQuery({
    queryKey: ["agent-reports", selected],
    queryFn: () => get<Report[]>(selected ? `/admin/agent/reports?id=${selected}` : "/admin/agent/reports?limit=1"),
  });
  const r = (data ?? [])[0];

  return (
    <div className="space-y-6">
      <div className="anim-rise flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-2xl font-bold tracking-tight text-ink-primary">
            <Bot className="h-6 w-6" /> AI Project Manager
          </p>
          <p className="mt-1 text-sm text-ink-secondary">Daily report and reply drafts. Nothing is ever sent without you.</p>
        </div>
        {selected !== null && (
          <button type="button" onClick={() => setSelected(null)} className="rounded-full border border-[#d6e5e4] bg-white px-3 py-2 text-sm text-ink-primary hover:bg-surface-muted">
            Kembali ke laporan terbaru
          </button>
        )}
      </div>

      <StatusCard />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-8">
      {isLoading && <div className="h-48 animate-pulse rounded-[26px] bg-surface-muted" />}
      {error && <p className="text-sm text-red-700">{(error as Error).message}</p>}
      {!isLoading && !error && !r && (
        <section className="rounded-[26px] bg-white p-8 text-center shadow-sm">
          <p className="text-base font-semibold text-ink-primary">No reports yet</p>
          <p className="mt-1 text-sm text-ink-secondary">The agent runs every morning at 08:00 WIB. Its first report will appear here.</p>
        </section>
      )}

      {r && (
        <>
          <section className="anim-rise rounded-[26px] bg-white p-5 shadow-sm md:p-6">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold tracking-tight text-ink-primary">{r.title}</h2>
              <span className="text-xs text-ink-secondary">{fmt(r.created_at)}</span>
            </div>
            {r.highlights.length > 0 && (
              <ul className="mb-5 space-y-2">
                {[...r.highlights]
                  .sort((a, b) => ["urgent", "warn", "info"].indexOf(a.level) - ["urgent", "warn", "info"].indexOf(b.level))
                  .map((h, i) => {
                    const L = LEVEL[h.level] ?? LEVEL.info;
                    return (
                      <li key={i} className={`flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-sm ring-1 ${L.cls}`}>
                        <L.Icon className="mt-0.5 h-4 w-4 flex-none" />
                        <span><b className="font-semibold">{L.label}:</b> {h.text}</span>
                      </li>
                    );
                  })}
              </ul>
            )}
            <div className="whitespace-pre-wrap text-sm leading-relaxed text-ink-primary">{r.summary}</div>
          </section>

          <section className="anim-rise rounded-[26px] bg-white p-5 shadow-sm md:p-6">
            <h2 className="mb-4 text-base font-semibold tracking-tight text-ink-primary">
              Reply drafts <span className="text-ink-secondary">({r.drafts.filter((d) => d.status === "pending").length} waiting)</span>
            </h2>
            {r.drafts.length === 0 ? (
              <p className="text-sm text-ink-secondary">No drafts in this report.</p>
            ) : (
              <div className="space-y-3">{r.drafts.map((d) => <DraftCard key={d.id} d={d} />)}</div>
            )}
          </section>
        </>
      )}
      </div>
      <div className="lg:col-span-4">
        <HistoryPanel
          selected={selected ?? r?.id ?? null}
          onSelect={(id) => {
            setSelected(id);
            // Di layar sempit riwayat ada di bawah: gulir ke laporan yang dipilih.
            const top = { top: 0, behavior: "smooth" as const };
            window.scrollTo(top);
            document.querySelector("main")?.scrollTo(top);
          }}
        />
      </div>
      </div>
    </div>
  );
}
