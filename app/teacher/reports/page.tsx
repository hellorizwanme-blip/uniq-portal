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
  const [records, setRecords] = useState<Record<string, any[]>>({});

  async function load() {
    const { data, error } = await supabase.from("report_requests")
      .select("id,created_at,draft,family_id,student_id,status")
      .eq("status", "Pending").order("created_at", { ascending: false });
    if (error) setErr(error.message);
    const fams = [...new Set((data ?? []).map(r => r.family_id))];
    const { data: kids } = await supabase.from("students").select("student_id,family_id,name").in("family_id", fams.length ? fams : ["-"]);
    const names: Record<string, string> = {}, byId: Record<string, string> = {};
    (kids ?? []).forEach(k => { byId[k.student_id] = k.name; names[k.family_id] = names[k.family_id] ? names[k.family_id] + ", " + k.name : k.name; });
    const list = (data ?? []).map(r => ({ ...r, child: (r.student_id && byId[r.student_id]) || names[r.family_id] || "" }));
    setRows(list);
    // learner record beside each draft: recent marks for that child
    const kidNames = [...new Set(list.map(r => r.child).filter(c => c && !c.includes(", ")))];
    if (kidNames.length) {
      const { data: tm } = await supabase.from("test_marks").select("student_name,marks_obtained,total_marks,remark,released,assessment_id")
        .in("student_name", kidNames).limit(400);
      const { data: as } = await supabase.from("assessments").select("assessment_id,title,subject_code,date");
      const A: Record<string, any> = {}; (as ?? []).forEach(a => { A[a.assessment_id] = a; });
      const rec: Record<string, any[]> = {};
      (tm ?? []).forEach(m => (rec[m.student_name] ??= []).push({ ...m, a: A[m.assessment_id] }));
      Object.values(rec).forEach(l => l.sort((x, y) => String(y.a?.date).localeCompare(String(x.a?.date))));
      setRecords(rec);
    }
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
      <PageHead title="Reports" sub="AI-drafted learning reports. Edit anything, then approve." />
      <div className="alert info"><span><b style={{ fontWeight: 600 }}>Drafts are not visible to parents.</b> A parent only sees a report after you approve it.</span></div>
      <ErrorBox msg={err} />
      {rows === null ? <SkeletonList n={2} lines={6} /> : rows.length === 0 ? (
        <Empty icon={<FileCheck2 size={20} strokeWidth={1.5} />} title="All caught up" text="No reports are waiting for approval." />
      ) : rows.map(r => (
        <article className="card split" key={r.id} aria-labelledby={`r${r.id}`}>
          <div>
            <div className="card-head">
              <h3 id={`r${r.id}`} style={{ fontSize: 16 }}>{r.child.includes(", ") ? `Family: ${r.child}` : r.child || "Unknown child"}</h3>
              <span className="pill grey">Draft · not visible to parents</span>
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
              <button className="btn primary" disabled={busy !== null} onClick={() => decide(r.id, true)}><Check size={14} /> {busy === r.id ? "Saving…" : "Approve & send"}</button>
              <button className="btn danger" disabled={busy !== null} onClick={() => decide(r.id, false)}><X size={14} /> Reject</button>
            </div>
          </div>
          <aside aria-label="Learner record" style={{ borderLeft: "1px solid var(--border)", paddingLeft: 16, minWidth: 0 }}>
            <div className="muted" style={{ fontWeight: 600, marginBottom: 8 }}>Learner record · recent marks</div>
            {(records[r.child] ?? []).length === 0 ? <p className="muted">No marks found for this child.</p> : (
              <table><tbody>
                {(records[r.child] ?? []).slice(0, 10).map((m, i) => (
                  <tr key={i}>
                    <td><span className="tag mono">{m.a?.subject_code ?? ""}</span> {m.a?.title ?? m.assessment_id}</td>
                    <td className="num">{m.marks_obtained ?? "—"}/{m.total_marks}</td>
                    <td>{m.released ? <span className="pill green">Released</span> : <span className="pill grey">Draft</span>}</td>
                  </tr>))}
              </tbody></table>
            )}
          </aside>
        </article>
      ))}
    </>
  );
}
