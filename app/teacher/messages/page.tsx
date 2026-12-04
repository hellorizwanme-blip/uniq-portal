"use client";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { ArrowLeft, Send, MailOpen } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useCounts } from "../shell";
import { UText, ago, fullTime, TopicPill, URGENT, useUI, SkeletonList, Empty, ErrorBox, PageHead } from "../ui";

const MAX = 1000;
const QUICK = [
  "Thank you, I will look into this today.",
  "Thank you for letting me know. I'll speak with your child and update you.",
  "Please come to school so we can talk in person. You can book a meeting in UniQ.",
  "شکریہ، میں آج ہی اس پر توجہ دوں گی۔",
];

export default function Messages() {
  const { toast } = useUI();
  const { refreshCounts } = useCounts();
  const [tab, setTab] = useState<"open" | "closed">("open");
  const [rows, setRows] = useState<any[] | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [draft, setDraft] = useState<Record<number, string>>({});
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const { data, error } = await supabase.from("teacher_messages")
      .select("id,created_at,topic,message,status,reply,replied_at,students(name),families(father_name,mother_name)")
      .eq("status", tab).order("created_at", { ascending: false }).limit(100);
    setErr(error ? error.message : "");
    const list = data ?? [];
    if (tab === "open") list.sort((a, b) => Number(URGENT.includes(b.topic)) - Number(URGENT.includes(a.topic)));
    setRows(list);
    return list;
  }
  useEffect(() => { setRows(null); setSel(null); load(); }, [tab]);
  // desktop: auto-select first item
  useEffect(() => {
    if (rows && sel === null && rows.length && window.matchMedia("(min-width: 769px)").matches) setSel(rows[0].id);
  }, [rows, sel]);

  async function send(id: number) {
    const text = (draft[id] ?? "").trim();
    if (!text || busy) return;
    setBusy(true);
    const { error } = await supabase.rpc("portal_reply_message", { p_id: id, p_reply: text });
    setBusy(false);
    if (error) { setErr(error.message); toast(error.message, true); return; }
    toast("Reply sent. It's now under Answered; the parent sees it next time they open UniQ.");
    setDraft(d => { const n = { ...d }; delete n[id]; return n; });
    setSel(null);
    load(); refreshCounts();
  }

  const m = rows?.find(r => r.id === sel);
  const parent = (x: any) => x.families?.father_name || x.families?.mother_name || "Parent";

  return (
    <>
      <PageHead title="Parent messages" sub="Urgent topics (bullying, health, wellbeing) are shown first.">
        <div className="seg" role="tablist">
          <button role="tab" aria-selected={tab === "open"} className={clsx(tab === "open" && "on")} onClick={() => setTab("open")}>Open</button>
          <button role="tab" aria-selected={tab === "closed"} className={clsx(tab === "closed" && "on")} onClick={() => setTab("closed")}>Answered</button>
        </div>
      </PageHead>
      <ErrorBox msg={err} />
      {rows === null ? <SkeletonList n={4} /> : rows.length === 0 ? (
        <Empty icon={<MailOpen size={26} />} title={tab === "open" ? "All caught up" : "No answered messages yet"}
          text={tab === "open" ? "No parent messages are waiting for you." : undefined} />
      ) : (
        <div className={clsx("panes", m && "has-sel")}>
          <div className="card list list-card">
            {rows.map(x => (
              <button key={x.id} className={clsx("item", x.id === sel && "on")} onClick={() => setSel(x.id)} aria-current={x.id === sel}>
                <div className="line1">
                  <TopicPill topic={x.topic} />
                  <span className="grow" />
                  <span className="muted">{ago(x.created_at)}</span>
                </div>
                <div style={{ fontWeight: 600, marginBottom: 2 }}>{x.students?.name ?? "—"} <span className="muted" style={{ fontWeight: 400 }}>· {parent(x)}</span></div>
                <UText className="preview" text={x.message} />
              </button>
            ))}
          </div>

          <div className="detail">
            {m && (
              <div className="card">
                <button className="btn ghost sm back" onClick={() => setSel(null)} style={{ marginBottom: 8 }}><ArrowLeft size={18} /> All messages</button>
                <div className="card-head">
                  <TopicPill topic={m.topic} />
                  <h3 style={{ fontSize: 17 }}>{m.students?.name ?? "—"}</h3>
                </div>
                <div className="muted">From {parent(m)} · {fullTime(m.created_at)} ({ago(m.created_at)})</div>
                <UText className="bubble" text={m.message} />

                {tab === "open" ? (
                  <form onSubmit={e => { e.preventDefault(); send(m.id); }}>
                    <div className="row" style={{ marginBottom: 8 }}>
                      {QUICK.map(q => (
                        <button type="button" key={q} className="chip" dir="auto" onClick={() => setDraft({ ...draft, [m.id]: q })}>
                          <UText as="span" text={q} />
                        </button>
                      ))}
                    </div>
                    <label className="field" style={{ marginBottom: 0 }}><span>Your reply to the parent</span>
                      <textarea dir="auto" maxLength={MAX} value={draft[m.id] ?? ""} onChange={e => setDraft({ ...draft, [m.id]: e.target.value })} />
                    </label>
                    <div className={clsx("counter", (draft[m.id] ?? "").length >= MAX && "over")}>{(draft[m.id] ?? "").length} / {MAX}</div>
                    <div className="row" style={{ justifyContent: "flex-end", marginTop: 8 }}>
                      <button className="btn primary" disabled={busy || !(draft[m.id] ?? "").trim()}><Send size={18} /> {busy ? "Sending…" : "Send reply"}</button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="muted">Your reply {m.replied_at ? `· ${fullTime(m.replied_at)}` : ""}</div>
                    {m.reply ? <UText className="bubble mine" text={m.reply} /> : <p className="muted"><em>Closed without a reply.</em></p>}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
