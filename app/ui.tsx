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
type Toast = { id: number; text: string; err?: boolean };
type Confirm = { title: string; body?: string; ok: string; danger?: boolean; resolve: (v: boolean) => void };
const Ctx = createContext<{ toast: (t: string, err?: boolean) => void; confirm: (o: Omit<Confirm, "resolve">) => Promise<boolean> }>({
  toast: () => {}, confirm: async () => false,
});
export const useUI = () => useContext(Ctx);

export function UIProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dlg, setDlg] = useState<Confirm | null>(null);
  const toast = useCallback((text: string, err?: boolean) => {
    const id = Date.now() + Math.random();
    setToasts(t => [...t, { id, text, err }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), err ? 7000 : 4000);
  }, []);
  const confirm = useCallback((o: Omit<Confirm, "resolve">) => new Promise<boolean>(resolve => setDlg({ ...o, resolve })), []);
  const close = (v: boolean) => { dlg?.resolve(v); setDlg(null); };
  return (
    <Ctx.Provider value={{ toast, confirm }}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map(t => (
          <div key={t.id} className={clsx("toast", t.err && "err")}>
            {t.err ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}<span>{t.text}</span>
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

export function Empty({ title, text, icon }: { title: string; text?: string; icon?: React.ReactNode }) {
  return (
    <div className="card empty">
      <div className="ico">{icon ?? <Inbox size={26} />}</div>
      <strong>{title}</strong>{text && <span>{text}</span>}
    </div>
  );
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
  return <span className={clsx("pill", urgent ? "red" : "teal")}>{urgent && "● "}{TOPIC[topic] ?? topic}</span>;
}
export function StatusPill({ status }: { status: string }) {
  const c = status === "Confirmed" ? "green" : status === "Requested" ? "amber" : status === "Declined" ? "grey" : "teal";
  return <span className={clsx("pill", c)}>{status}</span>;
}
