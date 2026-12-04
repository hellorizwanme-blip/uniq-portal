"use client";
import { useEffect, useState } from "react";
import { Check, X, FileCheck2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useCounts } from "../shell";
import { ago, fullTime, useUI, SkeletonList, Empty, ErrorBox, PageHead } from "../ui";

export default function Reports() {
  const { toast, confirm } = useUI();
  const { refreshCounts } = useCounts();
  const [rows, setRows] = useState<any[] | null>(null);
  const [edit, setEdit] = useState<Record<number, string>>({});
  const [note, setNote] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<number | null>(null);
  const [err, setErr] = useState("");

  async function load() {
    const { data, error } = await supabase.from("report_requests")
      .select("id,created_at,draft,family_id,status")
      .eq("status", "Pending").order("created_at", { ascending: false });
    if (error) setErr(error.message);
    const fams = [...new Set((data ?? []).map(r => r.family_id))];
    const { data: kids } = await supabase.from("students").select("family_id,name").in("family_id", fams.length ? fams : ["-"]);
    const names: Record<string, string> = {};
    (kids ?? []).forEach(k => { names[k.family_id] = names[k.family_id] ? names[k.family_id] + ", " + k.name : k.name; });
    setRows((data ?? []).map(r => ({ ...r, child: names[r.family_id] ?? "" })));
  }
  useEffect(() => { load(); }, []);

  async function decide(id: number, ok: boolean) {
    if (busy !== null) return;
    if (!ok && !(await confirm({ title: "Reject this report?", body: "Are you sure? The parent will not see it.", ok: "Reject report", danger: true }))) return;
    setBusy(id); setErr("");
    const { error } = await supabase.rpc("portal_decide_report", {
      p_id: id, p_approve: ok, p_draft: edit[id] ?? null, p_note: note[id] || null,
    });
    setBusy(null);
    if (error) { setErr(error.message); toast(error.message, true); return; }
    toast(ok ? "Approved. The parent can now read this report in UniQ." : "Report rejected.");
    load(); refreshCounts();
  }

  return (
    <>
      <PageHead title="Reports to approve" sub="AI-drafted progress reports. Edit anything before you approve; parents only see approved text." />
      <ErrorBox msg={err} />
      {rows === null ? <SkeletonList n={2} lines={6} /> : rows.length === 0 ? (
        <Empty icon={<FileCheck2 size={26} />} title="All caught up" text="No reports are waiting for approval." />
      ) : rows.map(r => (
        <article className="card" key={r.id} aria-labelledby={`r${r.id}`}>
          <div className="readable">
            <div className="card-head">
              <h3 id={`r${r.id}`} style={{ fontSize: 18 }}>{r.child.includes(", ") ? `Family: ${r.child}` : r.child || "Unknown child"}</h3>
              <span className="pill amber">Waiting</span>
              {r.child.includes(", ") && <span className="pill terra">More than one child</span>}
            </div>
            {r.child.includes(", ") && (
              <div className="alert info" style={{ marginBottom: 10 }}>This family has more than one child. Check that the report is about the right child before approving.</div>
            )}
            <div className="muted" style={{ marginBottom: 12 }} title={fullTime(r.created_at)}>Family {r.family_id} · requested {ago(r.created_at)}</div>
            <label className="field"><span>Report text</span>
              <textarea dir="auto" className="report-text"
                value={edit[r.id] ?? String(r.draft ?? "").replace(/^\s*DRAFT for teacher approval\.?\s*/i, "")}
                onChange={e => setEdit({ ...edit, [r.id]: e.target.value })} />
            </label>
            <label className="field"><span>Note to parent (optional)</span>
              <input dir="auto" value={note[r.id] ?? ""} onChange={e => setNote({ ...note, [r.id]: e.target.value })} />
            </label>
            <div className="row">
              <button className="btn primary" disabled={busy !== null} onClick={() => decide(r.id, true)}><Check size={18} /> {busy === r.id ? "Saving…" : "Approve & send"}</button>
              <button className="btn danger" disabled={busy !== null} onClick={() => decide(r.id, false)}><X size={18} /> Reject</button>
            </div>
          </div>
        </article>
      ))}
    </>
  );
}
