"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" });

export default function Homework() {
  const [date, setDate] = useState(today());
  const [rows, setRows] = useState<any[]>([]);
  const [notices, setNotices] = useState<any[]>([]);
  const [title, setTitle] = useState(""); const [body, setBody] = useState(""); const [expires, setExpires] = useState("");
  const [msg, setMsg] = useState("");

  async function load() {
    const d = await supabase.from("daily_diary").select("diary_id,period,subject_code,planned_topic,homework_given")
      .eq("date", date).order("period");
    setRows(d.data ?? []);
    const n = await supabase.from("notices").select("*").order("notice_date", { ascending: false }).limit(20);
    setNotices(n.data ?? []);
  }
  useEffect(() => { load(); }, [date]);

  async function saveHw(id: string, hw: string) {
    const { error } = await supabase.from("daily_diary").update({ homework_given: hw }).eq("diary_id", id);
    setMsg(error ? error.message : "Homework saved — parents see it in the chat now.");
  }

  async function addNotice(e: React.FormEvent) {
    e.preventDefault();
    const { data: tid } = await supabase.rpc("current_teacher_id");
    const { error } = await supabase.from("notices").insert({ title, body, expires_on: expires || null, created_by: tid });
    if (error) return setMsg(error.message);
    setTitle(""); setBody(""); setExpires(""); setMsg("Notice posted."); load();
  }

  async function removeNotice(id: number) {
    if (!confirm("Delete this notice?")) return;
    await supabase.from("notices").delete().eq("id", id); load();
  }

  return (
    <>
      <h1>Homework & notices</h1>
      {msg && <p className="muted">{msg}</p>}
      <h2>Homework</h2>
      <div className="row"><input type="date" value={date} onChange={e => setDate(e.target.value)} style={{ width: 200 }} /></div>
      {rows.length === 0 && <p className="muted">No diary periods for this date.</p>}
      {rows.map(r => (
        <div className="card" key={r.diary_id}>
          <div className="muted">Period {r.period} · {r.subject_code} · {r.planned_topic}</div>
          <textarea defaultValue={r.homework_given ?? ""} onBlur={e => e.target.value !== (r.homework_given ?? "") && saveHw(r.diary_id, e.target.value)} />
        </div>
      ))}
      <p className="muted">Homework saves when you click outside the box.</p>

      <h2>Post a notice</h2>
      <form className="card" onSubmit={addNotice}>
        <p><input placeholder="Title" value={title} onChange={e => setTitle(e.target.value)} required /></p>
        <p><textarea placeholder="Details for parents" value={body} onChange={e => setBody(e.target.value)} /></p>
        <div className="row"><label className="muted">Expires on</label><input type="date" value={expires} onChange={e => setExpires(e.target.value)} style={{ width: 200 }} /></div>
        <p><button className="primary">Post notice</button></p>
      </form>
      {notices.map(n => (
        <div className="card" key={n.id}>
          <div className="row"><strong>{n.title}</strong><span className="muted">{n.notice_date}{n.expires_on ? ` → ${n.expires_on}` : ""}</span><span className="grow" />
            <button className="danger" onClick={() => removeNotice(n.id)}>Delete</button></div>
          <pre>{n.body}</pre>
        </div>
      ))}
    </>
  );
}
