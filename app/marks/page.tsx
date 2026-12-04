"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function Marks() {
  const [tests, setTests] = useState<any[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [marks, setMarks] = useState<any[]>([]);
  const [msg, setMsg] = useState("");

  async function load() {
    const a = await supabase.from("assessments").select("assessment_id,date,subject_code,title,total_marks").order("date", { ascending: false });
    const m = await supabase.from("test_marks").select("assessment_id,released");
    const rel: Record<string, { n: number; r: number }> = {};
    (m.data ?? []).forEach(x => { const k = (rel[x.assessment_id] ??= { n: 0, r: 0 }); k.n++; if (x.released) k.r++; });
    setTests((a.data ?? []).map(t => ({ ...t, ...(rel[t.assessment_id] ?? { n: 0, r: 0 }) })));
  }
  useEffect(() => { load(); }, []);

  async function show(id: string) {
    if (open === id) return setOpen(null);
    const { data } = await supabase.from("test_marks").select("mark_id,student_name,marks_obtained,total_marks,attendance,remark")
      .eq("assessment_id", id).order("student_name");
    setMarks(data ?? []); setOpen(id);
  }

  async function saveMark(id: string, field: string, value: string) {
    const { error } = await supabase.from("test_marks").update({ [field]: value }).eq("mark_id", id);
    setMsg(error ? error.message : "Saved.");
  }

  async function release(id: string, on: boolean) {
    if (on && !confirm("Release these marks to parents?")) return;
    const { data, error } = await supabase.rpc("portal_release_marks", { p_assessment_id: id, p_release: on });
    setMsg(error ? error.message : `${data} marks ${on ? "released to parents" : "hidden from parents"}.`); load();
  }

  return (
    <>
      <h1>Marks</h1>
      {msg && <p className="muted">{msg}</p>}
      {tests.map(t => (
        <div className="card" key={t.assessment_id}>
          <div className="row">
            <strong>{t.subject_code} · {t.title}</strong><span className="muted">{t.date} · out of {t.total_marks}</span>
            <span className="pill">{t.r === t.n && t.n > 0 ? "Released" : t.r > 0 ? `${t.r}/${t.n} released` : "Not released"}</span>
            <span className="grow" />
            <button onClick={() => show(t.assessment_id)}>{open === t.assessment_id ? "Close" : "Edit marks"}</button>
            {t.r < t.n
              ? <button className="primary" onClick={() => release(t.assessment_id, true)}>Release</button>
              : <button onClick={() => release(t.assessment_id, false)}>Unrelease</button>}
          </div>
          {open === t.assessment_id && (
            <table><thead><tr><th>Student</th><th>Marks</th><th>Attendance</th><th>Remark</th></tr></thead><tbody>
              {marks.map(m => (
                <tr key={m.mark_id}>
                  <td>{m.student_name}</td>
                  <td><input style={{ width: 70 }} defaultValue={m.marks_obtained ?? ""} onBlur={e => saveMark(m.mark_id, "marks_obtained", e.target.value)} /> / {m.total_marks}</td>
                  <td>{m.attendance}</td>
                  <td><input defaultValue={m.remark ?? ""} onBlur={e => saveMark(m.mark_id, "remark", e.target.value)} /></td>
                </tr>
              ))}
            </tbody></table>
          )}
        </div>
      ))}
    </>
  );
}
