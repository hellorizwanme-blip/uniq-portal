"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function Reports() {
  const [rows, setRows] = useState<any[]>([]);
  const [edit, setEdit] = useState<Record<number, string>>({});
  const [note, setNote] = useState<Record<number, string>>({});
  const [msg, setMsg] = useState("");

  async function load() {
    const { data } = await supabase.from("report_requests")
      .select("id,created_at,draft,family_id,status")
      .eq("status", "Pending").order("created_at", { ascending: false });
    const fams = [...new Set((data ?? []).map(r => r.family_id))];
    const { data: kids } = await supabase.from("students").select("family_id,name").in("family_id", fams.length ? fams : ["-"]);
    const names: Record<string, string> = {};
    (kids ?? []).forEach(k => { names[k.family_id] = names[k.family_id] ? names[k.family_id] + ", " + k.name : k.name; });
    setRows((data ?? []).map(r => ({ ...r, child: names[r.family_id] ?? "" })));
  }
  useEffect(() => { load(); }, []);

  async function decide(id: number, ok: boolean) {
    if (!ok && !confirm("Reject this report? The parent will not see it.")) return;
    const { error } = await supabase.rpc("portal_decide_report", {
      p_id: id, p_approve: ok, p_draft: edit[id] ?? null, p_note: note[id] || null,
    });
    setMsg(error ? error.message : ok ? "Approved — the parent can now read this report in UniQ." : "Rejected."); load();
  }

  return (
    <>
      <h1>Reports to approve</h1>
      {msg && <p className="muted">{msg}</p>}
      {rows.length === 0 && <p className="muted">No reports waiting.</p>}
      {rows.map(r => (
        <div className="card" key={r.id}>
          <div className="row"><strong>{r.child || "Unknown child"}</strong><span className="muted">Family {r.family_id} · requested {new Date(r.created_at).toLocaleString("en-GB", { timeZone: "Asia/Karachi" })}</span></div>
          <textarea style={{ minHeight: 200 }} value={edit[r.id] ?? String(r.draft ?? "").replace(/^\s*DRAFT for teacher approval\.?\s*/i, "")} onChange={e => setEdit({ ...edit, [r.id]: e.target.value })} />
          <input placeholder="Note to parent (optional)" value={note[r.id] ?? ""} onChange={e => setNote({ ...note, [r.id]: e.target.value })} />
          <div className="row" style={{ marginTop: 8 }}>
            <button className="primary" onClick={() => decide(r.id, true)}>Approve & send</button>
            <button className="danger" onClick={() => decide(r.id, false)}>Reject</button>
          </div>
        </div>
      ))}
    </>
  );
}
