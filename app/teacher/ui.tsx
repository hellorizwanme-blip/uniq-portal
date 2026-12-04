"use client";
import { createContext, Fragment, useCallback, useContext, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { CheckCircle2, AlertCircle, Inbox } from "lucide-react";

/* ---------- Urdu-aware text ---------- */
// Arabic-script blocks (Urdu). A run may include spaces/punctuation between Urdu words.
const AR = "؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿";
const RUN = new RegExp(`[${AR}](?:[${AR}\\s\\u060C\\u061B\\u061F\\u06D4.,!?:()0-9-]*[${AR}])?`, "g");

/** Renders user text; wraps only Urdu-script runs in the Nastaliq font. */
export function UText({ text, className, as = "div" }: { text?: string | null; className?: string; as?: "div" | "span" }) {
  const s = String(text ?? "");
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const m of s.matchAll(RUN)) {
    const i = m.index ?? 0;
    if (i > last) parts.push(s.slice(last, i));
    parts.push(<span key={i} className="ur" lang="ur">{m[0]}</span>);
    last = i + m[0].length;
  }
  if (last < s.length) parts.push(s.slice(last));
  const Tag = as;
  return <Tag dir="auto" className={clsx("utext", className)}>{parts.map((p, i) => <Fragment key={i}>{p}</Fragment>)}</Tag>;
}

/* ---------- time helpers (Asia/Karachi) ---------- */
export const TZ = "Asia/Karachi";
export const todayPK = () => new Date().toLocaleDateString("en-CA", { timeZone: TZ });
export function ago(iso?: string | null) {
  if (!iso) return "";
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString("en-GB", { timeZone: TZ, day: "numeric", month: "short" });
}
export const fullTime = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString("en-GB", { timeZone: TZ, dateStyle: "medium", timeStyle: "short" }) : "";
export function niceDate(ymd?: string | null, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) {
  if (!ymd) return "";
  const d = new Date(String(ymd).slice(0, 10) + "T12:00:00Z");
  return isNaN(+d) ? String(ymd) : d.toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" });
}

/* ---------- toast + confirm ---------- */
type Toast = { id: number; text: string; err?: boolean; undo?: () => void };
type Confirm = { title: string; body?: string; ok: string; danger?: boolean; resolve: (v: boolean) => void };
const Ctx = createContext<{ toast: (t: string, err?: boolean, undo?: () => void) => void; confirm: (o: Omit<Confirm, "resolve">) => Promise<boolean> }>({
  toast: () => {}, confirm: async () => false,
});
export const useUI = () => useContext(Ctx);

export function UIProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dlg, setDlg] = useState<Confirm | null>(null);
  const toast = useCallback((text: string, err?: boolean, undo?: () => void) => {
    const id = Date.now() + Math.random();
    setToasts(t => [...t, { id, text, err, undo }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), err ? 7000 : undo ? 6000 : 4000);
  }, []);
  const confirm = useCallback((o: Omit<Confirm, "resolve">) => new Promise<boolean>(resolve => setDlg({ ...o, resolve })), []);
  const close = (v: boolean) => { dlg?.resolve(v); setDlg(null); };
  return (
    <Ctx.Provider value={{ toast, confirm }}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map(t => (
          <div key={t.id} className={clsx("toast", t.err && "err")}>
            {t.err ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}<span>{t.text}</span>
            {t.undo && <button className="undo" onClick={() => { t.undo!(); setToasts(x => x.filter(y => y.id !== t.id)); }}>Undo</button>}
          </div>
        ))}
      </div>
      {dlg && <ConfirmModal dlg={dlg} close={close} />}
    </Ctx.Provider>
  );
}

function ConfirmModal({ dlg, close }: { dlg: Confirm; close: (v: boolean) => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") close(false); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  });
  return (
    <div className="backdrop" onClick={() => close(false)}>
      <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" onClick={e => e.stopPropagation()}>
        <h3 id="dlg-t">{dlg.title}</h3>
        {dlg.body && <p className="muted" style={{ fontSize: 14 }}>{dlg.body}</p>}
        <div className="row">
          <button className="btn" onClick={() => close(false)}>Cancel</button>
          <button ref={ref} className={clsx("btn", dlg.danger ? "danger solid" : "primary")} onClick={() => close(true)}>{dlg.ok}</button>
        </div>
      </div>
    </div>
  );
}

/* ---------- small pieces ---------- */
export function Skeleton({ lines = 3, card = true }: { lines?: number; card?: boolean }) {
  const inner = (
    <div aria-hidden="true">
      <div className="sk" style={{ height: 16, width: "40%", marginBottom: 12 }} />
      {Array.from({ length: lines }).map((_, i) => <div key={i} className="sk" style={{ height: 12, width: `${90 - i * 12}%`, marginBottom: 8 }} />)}
    </div>
  );
  return card ? <div className="card" aria-busy="true">{inner}</div> : inner;
}
export function SkeletonList({ n = 3, lines = 2 }: { n?: number; lines?: number }) {
  return <>{Array.from({ length: n }).map((_, i) => <Skeleton key={i} lines={lines} />)}<span className="muted" style={{ position: "absolute", left: -9999 }}>Loading…</span></>;
}

export function Empty({ title, text, icon, action, bare }: { title: string; text?: string; icon?: React.ReactNode; action?: React.ReactNode; bare?: boolean }) {
  return (
    <div className={clsx("empty", !bare && "card")}>
      <div className="ico">{icon ?? <Inbox size={20} strokeWidth={1.5} />}</div>
      <strong>{title}</strong>{text && <span>{text}</span>}{action}
    </div>
  );
}

/** Right-hand side sheet for viewing/editing a record without leaving the list. */
export function Sheet({ title, onClose, children, footer }: { title: React.ReactNode; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="sheet-wrap" onMouseDown={onClose}>
      <aside className="sheet" role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : "Details"} onMouseDown={e => e.stopPropagation()}>
        <div className="sheet-h"><h3 style={{ flex: 1 }}>{title}</h3><button className="btn ghost sm icon" onClick={onClose} aria-label="Close"><span aria-hidden="true">✕</span></button></div>
        <div className="sheet-b">{children}</div>
        {footer && <div className="sheet-f">{footer}</div>}
      </aside>
    </div>
  );
}

/** Initials avatar coloured from the primary scale. */
export function Avatar({ name, lg }: { name?: string | null; lg?: boolean }) {
  const n = String(name ?? "?");
  const ini = n.replace(/^(Ms|Mr|Mrs|Miss|Dr)\.?\s+/i, "").split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase();
  let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return <span className={clsx("avatar", lg && "lg", "t" + (1 + (h % 5)))} aria-hidden="true">{ini}</span>;
}

export function ErrorBox({ msg }: { msg?: string | null }) {
  if (!msg) return null;
  return <div className="alert err" role="alert"><AlertCircle size={18} style={{ flex: "none", marginTop: 1 }} /><span>{msg}</span></div>;
}

export function PageHead({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="pagehead">
      <div><h1>{title}</h1>{sub && <div className="sub">{sub}</div>}</div>
      <span className="grow" />{children}
    </div>
  );
}

export const TOPIC: Record<string, string> = {
  bullying: "Bullying", health: "Health", wellbeing: "Wellbeing", not_in_material: "Question the AI couldn't answer",
  report: "Report", booking: "Booking", other: "Other",
};
export const URGENT = ["bullying", "health", "wellbeing"];
export function TopicPill({ topic }: { topic: string }) {
  const urgent = URGENT.includes(topic);
  return urgent ? <span className="pill red">{TOPIC[topic] ?? topic}</span> : <span className="tag">{TOPIC[topic] ?? topic}</span>;
}
const STATUS_TONE: Record<string, string> = {
  Confirmed: "green", Released: "green", Approved: "green", Requested: "amber", Pending: "amber", Draft: "grey",
  Declined: "grey", Rejected: "grey", Closed: "grey", closed: "grey", Open: "teal", open: "teal", Urgent: "red", Booked: "green", Held: "amber",
};
export function StatusPill({ status }: { status: string }) {
  return <span className={clsx("pill", STATUS_TONE[status] ?? "teal")}>{status === "Pending" ? "Draft" : status === "open" ? "Open" : status === "closed" ? "Closed" : status}</span>;
}
