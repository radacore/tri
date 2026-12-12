import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Bot, Check, Copy, Info, Mail, Siren, X } from "lucide-react";
import { get, put } from "../api/client";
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

function fmt(at: string) {
  return new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function DraftCard({ d }: { d: Draft }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const m = useMutation({
    mutationFn: (status: Draft["status"]) => put(`/admin/agent/drafts/${d.id}`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agent-reports"] }),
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
      <button type="button" onClick={() => setOpen((v) => !v)} className="mt-2 text-xs font-medium text-[#0158fe]">
        {open ? "Hide draft" : "Show draft"}
      </button>
      {open && <pre className="mt-2 whitespace-pre-wrap rounded-xl bg-surface-muted p-3 font-sans text-sm text-ink-primary">{d.body}</pre>}
    </div>
  );
}

export default function AgentPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["agent-reports"],
    queryFn: () => get<Report[]>("/admin/agent/reports?limit=10"),
  });
  const [idx, setIdx] = useState(0);
  const reports = data ?? [];
  const r = reports[idx];

  return (
    <div className="space-y-6">
      <div className="anim-rise flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-2xl font-bold tracking-tight text-ink-primary">
            <Bot className="h-6 w-6" /> AI Project Manager
          </p>
          <p className="mt-1 text-sm text-ink-secondary">Daily report and reply drafts. Nothing is ever sent without you.</p>
        </div>
        {reports.length > 1 && (
          <select value={idx} onChange={(e) => setIdx(Number(e.target.value))} className="rounded-full border border-[#d6e5e4] bg-white px-3 py-2 text-sm">
            {reports.map((x, i) => (
              <option key={x.id} value={i}>{fmt(x.created_at)}</option>
            ))}
          </select>
        )}
      </div>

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
  );
}
