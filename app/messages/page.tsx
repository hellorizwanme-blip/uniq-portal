"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

const TOPIC: Record<string, string> = {
  bullying: "Bullying", health: "Health", wellbeing: "Wellbeing", not_in_material: "Question the AI couldn't answer",
  report: "Report", booking: "Booking", other: "Other",
};
const URGENT = ["bullying", "health", "wellbeing"];

export default function Messages() {
  const [tab, setTab] = useState<"open" | "closed">("open");
  const [rows, setRows] = useState<any[]>([]);
  const [draft, setDraft] = useState<Record<number, string>>({});
  const [msg, setMsg] = useState("");

  async function load() {
    const { data } = await supabase.from("teacher_messages")
      .select("id,created_at,topic,message,status,reply,replied_at,students(name),families(father_name,mother_name)")
      .eq("status", tab).order("created_at", { ascending: false }).limit(100);
    const list = data ?? [];
    if (tab === "open") list.sort((a, b) => Number(URGENT.includes(b.topic)) - Number(URGENT.includes(a.topic)));
    setRows(list);
  }
  useEffect(() => { load(); }, [tab]);

  async function send(id: number) {
    const text = (draft[id] ?? "").trim();
    if (!text) return;
    const { error } = await supabase.rpc("portal_reply_message", { p_id: id, p_reply: text });
    setMsg(error ? error.message : "Reply sent — the parent sees it next time they open UniQ."); load();
  }

  return (
    <>
      <h1>Parent messages</h1>
      <div className="row">
        <button className={tab === "open" ? "primary" : ""} onClick={() => setTab("open")}>Open</button>
        <button className={tab === "closed" ? "primary" : ""} onClick={() => setTab("closed")}>Answered</button>
      </div>
      {msg && <p className="muted">{msg}</p>}
      {rows.length === 0 && <p className="muted">Nothing here.</p>}
      {rows.map(m => (
        <div className="card" key={m.id}>
          <div className="row">
            <span className="pill" style={URGENT.includes(m.topic) ? { background: "#fde7e5", color: "#b42318" } : {}}>{TOPIC[m.topic] ?? m.topic}</span>
            <strong>{m.students?.name ?? "—"}</strong>
            <span className="muted">{m.families?.father_name || m.families?.mother_name} · {new Date(m.created_at).toLocaleString("en-GB", { timeZone: "Asia/Karachi" })}</span>
          </div>
          <pre>{m.message}</pre>
          {tab === "open" ? (
            <>
              <textarea placeholder="Your reply to the parent" value={draft[m.id] ?? ""} onChange={e => setDraft({ ...draft, [m.id]: e.target.value })} />
              <button className="primary" onClick={() => send(m.id)}>Send reply</button>
            </>
          ) : (
            <p className="muted">Your reply: {m.reply || "(closed without reply)"}</p>
          )}
        </div>
      ))}
    </>
  );
}
