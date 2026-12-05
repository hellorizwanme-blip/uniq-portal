"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { ArrowLeft, Send, MailOpen, Inbox, AlertCircle, HeartPulse, ShieldAlert, HelpCircle, CheckCheck, Bot } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useCounts } from "../shell";
import { UText, ago, fullTime, TopicPill, URGENT, TOPIC, useUI, ErrorBox, Avatar } from "../ui";

const MAX = 1000;
const QUICK = [
  "Thank you, I will look into this today.",
  "Thank you for letting me know. I'll speak with your child and update you.",
  "Please come to school so we can talk in person. You can book a meeting in UniQ.",
  "شکریہ، میں آج ہی اس پر توجہ دوں گی۔",
];
type F = "open" | "urgent" | "health" | "bullying" | "noanswer" | "closed";
const FILTERS: { k: F; label: string; icon: any; test: (m: any) => boolean }[] = [
  { k: "open", label: "Open", icon: Inbox, test: m => m.status === "open" },
  { k: "urgent", label: "Urgent", icon: AlertCircle, test: m => m.status === "open" && URGENT.includes(m.topic) },
  { k: "health", label: "Health & wellbeing", icon: HeartPulse, test: m => m.status === "open" && (m.topic === "health" || m.topic === "wellbeing") },
  { k: "bullying", label: "Bullying", icon: ShieldAlert, test: m => m.status === "open" && m.topic === "bullying" },
  { k: "noanswer", label: "Unanswered by AI", icon: HelpCircle, test: m => m.status === "open" && m.topic === "not_in_material" },
  { k: "closed", label: "Closed", icon: CheckCheck, test: m => m.status === "closed" },
];
const WHY: Record<string, string> = {
  bullying: "Bullying concerns always go to the class teacher.",
  health: "Health concerns always go to the class teacher.",
  wellbeing: "Wellbeing concerns always go to the class teacher.",
  not_in_material: "The answer wasn't in the school's material, so UniQ passed it on instead of guessing.",
};

export default function Messages() {
  const { toast } = useUI();
  const { refreshCounts } = useCounts();
  const [filter, setFilter] = useState<F>("open");
  const [rows, setRows] = useState<any[] | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [draft, setDraft] = useState<Record<number, string>>({});
  const [ctx, setCtx] = useState<Record<number, any | null | undefined>>({});
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [famFilter, setFam] = useState<string | null>(null);
  const replyRef = useRef<HTMLTextAreaElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const sel = "id,created_at,topic,message,status,reply,replied_at,family_id,students(name),families(father_name,mother_name)";
    const [o, c] = await Promise.all([
      supabase.from("teacher_messages").select(sel).eq("status", "open").order("created_at", { ascending: false }).limit(200),
      supabase.from("teacher_messages").select(sel).eq("status", "closed").order("created_at", { ascending: false }).limit(100),
    ]);
    setErr(o.error?.message ?? c.error?.message ?? "");
    setRows([...(o.data ?? []), ...(c.data ?? [])]);
  }, []);
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    if (p.get("id")) setSel(Number(p.get("id")));
    if (p.get("family")) setFam(p.get("family"));
    load();
  }, [load]);

  const counts = useMemo(() => Object.fromEntries(FILTERS.map(f => [f.k, (rows ?? []).filter(f.test).length])), [rows]);
  const list = useMemo(() => {
    const f = FILTERS.find(x => x.k === filter)!;
    const l = (rows ?? []).filter(f.test).filter(m => !famFilter || m.family_id === famFilter);
    if (filter !== "closed") l.sort((a, b) => Number(URGENT.includes(b.topic)) - Number(URGENT.includes(a.topic)) || b.created_at.localeCompare(a.created_at));
    return l;
  }, [rows, filter, famFilter]);

  // desktop: auto-select first item
  useEffect(() => {
    if (!rows) return;
    if (sel !== null && list.some(m => m.id === sel)) return;
    if (sel !== null && rows.some(m => m.id === sel)) { const r = rows.find(m => m.id === sel)!; setFilter(r.status === "closed" ? "closed" : "open"); return; }
    if (window.matchMedia("(min-width: 761px)").matches) setSel(list[0]?.id ?? null); else setSel(null);
  }, [rows, list, sel]);

  const m = rows?.find(r => r.id === sel);

  // "What UniQ answered": the run_log row for the same family closest in time (within 15 minutes).
  useEffect(() => {
    if (!m || ctx[m.id] !== undefined || !m.family_id) return;
    (async () => {
      const t = new Date(m.created_at).getTime();
      const { data } = await supabase.from("run_log").select("created_at,route,outcome,masked_input,masked_output")
        .eq("family_id", m.family_id)
        .gte("created_at", new Date(t - 15 * 60000).toISOString()).lte("created_at", new Date(t + 15 * 60000).toISOString())
        .order("created_at", { ascending: false }).limit(10);
      const best = (data ?? []).sort((a: any, b: any) => Math.abs(new Date(a.created_at).getTime() - t) - Math.abs(new Date(b.created_at).getTime() - t))[0] ?? null;
      setCtx(c => ({ ...c, [m.id]: best }));
    })();
  }, [m, ctx]);

  async function send(id: number) {
    const text = (draft[id] ?? "").trim();
    if (!text || busy) return;
    setBusy(true);
    const { error } = await supabase.rpc("portal_reply_message", { p_id: id, p_reply: text });
    setBusy(false);
    if (error) { setErr(error.message); toast(error.message, true); return; }
    toast("Reply sent and conversation closed. The parent sees it next time they open UniQ.");
    setDraft(d => { const n = { ...d }; delete n[id]; return n; });
    const idx = list.findIndex(x => x.id === id);
    setSel(list[idx + 1]?.id ?? list[idx - 1]?.id ?? null);
    load(); refreshCounts();
  }

  // keyboard: J/K move, R reply, Ctrl/⌘+Enter send
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === "TEXTAREA" && (e.metaKey || e.ctrlKey) && e.key === "Enter" && sel) { e.preventDefault(); send(sel); return; }
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector(".cmdk-wrap, .backdrop")) return;
      const i = list.findIndex(x => x.id === sel);
      if (e.key === "j" || e.key === "ArrowDown") { e.preventDefault(); const n = list[Math.min(i + 1, list.length - 1)]; if (n) setSel(n.id); }
      else if (e.key === "k" || e.key === "ArrowUp") { e.preventDefault(); const n = list[Math.max(i - 1, 0)]; if (n) setSel(n.id); }
      else if (e.key === "r" && m?.status === "open") { e.preventDefault(); replyRef.current?.focus(); }
    };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  });
  useEffect(() => { listRef.current?.querySelector(".citem.on")?.scrollIntoView({ block: "nearest" }); }, [sel]);

  const parent = (x: any) => x.families?.father_name || x.families?.mother_name || "Parent";
  const kid = (x: any) => x.students?.name ? `parent of ${x.students.name}` : "";
  const c = m ? ctx[m.id] : undefined;

  return (
    <div className={clsx("inbox", m && "has-sel")}>
      <nav className="filters" aria-label="Message filters">
        <div className="navgroup" style={{ paddingTop: 4 }}>Inbox</div>
        {FILTERS.map(f => (
          <button key={f.k} className={clsx("navlink", filter === f.k && "on")} aria-pressed={filter === f.k} onClick={() => { setFilter(f.k); setSel(null); }}>
            <f.icon size={16} strokeWidth={1.5} aria-hidden="true" /><span className="lbl">{f.label}</span>
            {rows && counts[f.k] > 0 && <span className="badge">{counts[f.k]}</span>}
          </button>
        ))}
        <div className="muted" style={{ padding: "16px 8px", fontSize: 12, lineHeight: 1.7 }}>
          <kbd>J</kbd> <kbd>K</kbd> move · <kbd>R</kbd> reply<br /><kbd>Ctrl</kbd> <kbd>↵</kbd> reply &amp; close
        </div>
      </nav>

      <div className="clist-wrap" style={{ display: "flex", flexDirection: "column", minHeight: 0, borderRight: "1px solid var(--border)" }}>
        <div className="inbox-filter-sm" role="tablist">
          {FILTERS.map(f => <button key={f.k} role="tab" aria-selected={filter === f.k} className={clsx("chip", filter === f.k && "on")} onClick={() => { setFilter(f.k); setSel(null); }}>{f.label} {rows && <span className="ct">{counts[f.k]}</span>}</button>)}
        </div>
        <div className="section-h" style={{ height: 44 }}>
          {FILTERS.find(f => f.k === filter)!.label}<span className="muted">{list.length}</span>
          {famFilter && <button className="chip on" style={{ marginLeft: "auto", height: 22 }} onClick={() => setFam(null)}>{famFilter} ✕</button>}
        </div>
        <div className="clist" ref={listRef} style={{ overflow: "auto", flex: 1, borderRight: 0 }}>
          <ErrorBox msg={err} />
          {rows === null ? Array.from({ length: 6 }).map((_, i) => <div key={i} style={{ padding: "12px 16px", borderBottom: "1px solid var(--border)" }}><div className="sk" style={{ height: 12, width: "50%", marginBottom: 8 }} /><div className="sk" style={{ height: 10, width: "85%" }} /></div>)
            : list.length === 0 ? <div className="empty"><MailOpen size={20} strokeWidth={1.5} className="ico" /><strong>{filter === "closed" ? "No closed conversations" : "No messages here"}</strong><span>New parent messages will appear here.</span></div>
            : list.map(x => (
              <button key={x.id} className={clsx("citem", x.id === sel && "on")} onClick={() => setSel(x.id)} aria-current={x.id === sel}>
                <div className="l1">{URGENT.includes(x.topic) && x.status === "open" && <span className="dot" role="img" aria-label="Urgent" />}<b>{parent(x)}</b>{kid(x) && <span className="muted" style={{ fontSize: 12, marginLeft: 6 }}>{kid(x)}</span>}<span className="tm">{ago(x.created_at)}</span></div>
                <div className="l2">{x.students?.name ?? "—"} · {x.family_id ?? ""} · {TOPIC[x.topic] ?? x.topic}</div>
                <UText as="div" className="pv" text={x.message} />
              </button>
            ))}
        </div>
      </div>

      <section className="thread" aria-label="Conversation">
        {!m ? (rows && <div className="empty" style={{ margin: "auto" }}><Inbox size={20} strokeWidth={1.5} className="ico" /><strong>Select a conversation</strong><span>Use J and K to move through the list.</span></div>) : (
          <>
            <div className="thread-h">
              <button className="btn ghost sm back" onClick={() => setSel(null)}><ArrowLeft size={14} /> Back</button>
              <Avatar name={m.students?.name} />
              <h3>{m.students?.name ?? "—"}</h3>
              <span className="muted">{parent(m)}{kid(m) ? ` · ${kid(m)}` : ""} · {m.family_id}</span>
              <TopicPill topic={m.topic} />
              <span className="grow" />
              <span className={clsx("pill", m.status === "open" ? "teal" : "grey")}>{m.status === "open" ? "Open" : "Closed"}</span>
            </div>
            <div className="thread-b">
              <div className="msg">
                <Avatar name={parent(m)} lg />
                <div><div className="who"><b>{parent(m)}</b>{kid(m) && <span className="muted">{kid(m)}</span>}<span className="muted" title={fullTime(m.created_at)}>{fullTime(m.created_at)}</span></div>
                  <UText className="body" text={m.message} /></div>
              </div>
              <div className="msg sys">
                <span className="mark" style={{ width: 32, height: 32, borderRadius: 8 }} aria-hidden="true"><Bot size={16} /></span>
                <div className="body">
                  <div className="k">What UniQ answered</div>
                  {c === undefined ? <div className="sk" style={{ height: 12, width: "60%" }} />
                    : c ? <UText text={(() => { let t = String(c.masked_output ?? "").replace(/\n?Rate this answer[^\n]*/i, ""); if (/don.t have that|not in the school|maloomat nahi/i.test(t)) t = t.replace(/\n*\s*\**Sources?:[^\n]*/gi, ""); return t.trim(); })() || "—"} />
                    : <span className="muted">No matching chat entry was found for this message.</span>}
                  <div className="k" style={{ marginTop: 10 }}>Why it was handed off</div>
                  <div>{WHY[m.topic] ?? "UniQ passed this to the class teacher."}{c?.route ? <span className="muted"> · route <span className="mono">{c.route}</span></span> : null}</div>
                </div>
              </div>
              {m.status === "closed" && (
                <div className="msg">
                  <span className="avatar lg t5" aria-hidden="true">You</span>
                  <div><div className="who"><b>Your reply</b><span className="muted">{m.replied_at ? fullTime(m.replied_at) : ""}</span></div>
                    {m.reply ? <UText className="body" text={m.reply} /> : <span className="muted"><em>Closed without a reply.</em></span>}</div>
                </div>
              )}
            </div>
            {m.status === "open" && (
              <form className="thread-f" onSubmit={e => { e.preventDefault(); send(m.id); }}>
                <div className="quick">
                  {QUICK.map(q => (
                    <button type="button" key={q} className="chip" dir="auto" onClick={() => { setDraft({ ...draft, [m.id]: q }); replyRef.current?.focus(); }}>
                      <UText as="span" text={q.length > 48 ? q.slice(0, 46) + "…" : q} />
                    </button>
                  ))}
                </div>
                <div className="composer">
                  <label className="sr" htmlFor="reply">Your reply to the parent</label>
                  <textarea id="reply" ref={replyRef} dir="auto" maxLength={MAX} placeholder={`Reply to ${parent(m)}…`} value={draft[m.id] ?? ""} onChange={e => setDraft({ ...draft, [m.id]: e.target.value })} />
                  <div className="bar">
                    <span className={clsx("counter", (draft[m.id] ?? "").length >= MAX && "over")} style={{ margin: 0 }}>{(draft[m.id] ?? "").length}/{MAX}</span>
                    <span className="muted" style={{ fontSize: 12 }}>Replying always closes the conversation.</span>
                    <span className="grow" />
                    <button className="btn primary sm" disabled={busy || !(draft[m.id] ?? "").trim()} data-tip="Ctrl + Enter">
                      {busy ? <span className="spinner" /> : <Send size={14} />} {busy ? "Sending…" : "Reply & close"}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </>
        )}
      </section>
    </div>
  );
}
