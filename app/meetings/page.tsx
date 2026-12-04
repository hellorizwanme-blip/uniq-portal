"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function Meetings() {
  const [rows, setRows] = useState<any[]>([]);
  const [reply, setReply] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");

  async function load() {
    const { data: tid } = await supabase.rpc("current_teacher_id");
    const { data } = await supabase.from("bookings").select("*").eq("teacher_id", tid)
      .order("date", { ascending: false }).limit(50);
    setRows(data ?? []);
  }
  useEffect(() => { load(); }, []);

  async function decide(id: string, ok: boolean) {
    const { error } = await supabase.rpc("portal_decide_booking", { p_booking_id: id, p_confirm: ok, p_reply: reply[id] || null });
    setMsg(error ? error.message : ok ? "Meeting confirmed." : "Meeting declined; the slot is open again."); load();
  }

  const pending = rows.filter(r => r.status === "Requested");
  const rest = rows.filter(r => r.status !== "Requested");

  return (
    <>
      <h1>Meetings</h1>
      {msg && <p className="muted">{msg}</p>}
      <h2>Waiting for you ({pending.length})</h2>
      {pending.length === 0 && <p className="muted">No requests.</p>}
      {pending.map(b => (
        <div className="card" key={b.booking_id}>
          <div className="row"><strong>{b.student_name}</strong><span className="muted">{b.type} · {b.date} {b.start}</span></div>
          <p>{b.reason}</p>
          <input placeholder="Message to parent (optional)" value={reply[b.booking_id] ?? ""} onChange={e => setReply({ ...reply, [b.booking_id]: e.target.value })} />
          <div className="row" style={{ marginTop: 8 }}>
            <button className="primary" onClick={() => decide(b.booking_id, true)}>Confirm</button>
            <button className="danger" onClick={() => decide(b.booking_id, false)}>Decline</button>
          </div>
        </div>
      ))}
      <h2>Recent</h2>
      <table><tbody>
        {rest.map(b => (
          <tr key={b.booking_id}><td>{b.date} {b.start}</td><td>{b.student_name}</td><td>{b.type}</td><td><span className="pill">{b.status}</span></td><td className="muted">{b.teacher_reply}</td></tr>
        ))}
      </tbody></table>
    </>
  );
}
