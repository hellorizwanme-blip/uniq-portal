"use client";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { ChevronDown, ChevronUp, Eye, EyeOff, ClipboardList } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useTeacher } from "../shell";
import { niceDate, useUI, SkeletonList, Skeleton, Empty, ErrorBox, PageHead } from "../ui";

type Save = "wait" | "ok" | string;

export default function Marks() {
  const { toast, confirm } = useUI();
  const { canEdit, isClass, subjects } = useTeacher();
  const [tests, setTests] = useState<any[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [marks, setMarks] = useState<any[] | null>(null);
  const [saving, setSaving] = useState<Record<string, Save>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");

  async function load() {
    const a = await supabase.from("assessments").select("assessment_id,date,subject_code,title,total_marks").order("date", { ascending: false });
    const m = await supabase.from("test_marks").select("assessment_id,released,released_at");
    if (a.error || m.error) setErr((a.error ?? m.error)!.message);
    const rel: Record<string, { n: number; r: number; at: string }> = {};
    (m.data ?? []).forEach((x: any) => { const k = (rel[x.assessment_id] ??= { n: 0, r: 0, at: "" }); k.n++; if (x.released) { k.r++; if (String(x.released_at ?? "") > k.at) k.at = String(x.released_at); } });
    setTests((a.data ?? []).map(t => ({ ...t, ...(rel[t.assessment_id] ?? { n: 0, r: 0, at: "" }) })));
  }
  useEffect(() => { load(); }, []);

  async function show(id: string) {
    if (open === id) return setOpen(null);
    setOpen(id); setMarks(null); setSaving({});
    const { data, error } = await supabase.from("test_marks").select("mark_id,student_name,marks_obtained,total_marks,attendance,remark")
      .eq("assessment_id", id).order("student_name");
    if (error) setErr(error.message);
    setMarks(data ?? []);
  }

  async function saveMark(id: string, field: string, value: string, before: any) {
    if (value === String(before ?? "")) return;
    const key = id + field;
    setSaving(s => ({ ...s, [key]: "wait" }));
    const { error } = await supabase.from("test_marks").update({ [field]: value }).eq("mark_id", id);
    setSaving(s => ({ ...s, [key]: error ? error.message : "ok" }));
    if (error) { setErr(error.message); toast(error.message, true); }
    else setMarks(ms => ms && ms.map(m => m.mark_id === id ? { ...m, [field]: value } : m));
  }

  async function release(id: string, on: boolean) {
    if (busy) return;
    const t = tests?.find(x => x.assessment_id === id);
    if (on && !(await confirm({
      title: `Release “${t?.title ?? id}” to ${t?.n ?? 0} families?`,
      body: `Parents of all ${t?.n ?? 0} students will see their own child's mark (out of ${t?.total_marks ?? "—"}) and your remark in UniQ straight away. Each family sees only their own child. You can hide them again later.`,
      ok: `Release to ${t?.n ?? 0} families`,
    }))) return;
    if (!on && !(await confirm({ title: `Hide “${t?.title ?? id}” from parents?`, body: "Parents will no longer see these marks in UniQ.", ok: "Hide marks" }))) return;
    setBusy(id);
    const { data, error } = await supabase.rpc("portal_release_marks", { p_assessment_id: id, p_release: on });
    setBusy(null);
    if (error) { setErr(error.message); toast(error.message, true); return; }
    toast(`${data} marks ${on ? "released to parents" : "hidden from parents"}.`); load();
  }

  const anySaving = Object.values(saving).includes("wait");

  return (
    <>
      <PageHead title="Marks" sub={isClass ? "Edit marks and remarks (saved when you leave a box). Release works per assessment, for every student at once." : `You can edit and release marks for your own subjects (${subjects.join(", ")}). Other subjects are read-only.`} />
      <ErrorBox msg={err} />
      {tests === null ? <SkeletonList n={4} lines={1} /> : tests.length === 0 ? (
        <Empty icon={<ClipboardList size={26} />} title="No tests yet" />
      ) : tests.map(t => {
        const pill = t.r === t.n && t.n > 0 ? <span className="pill green">Released{t.at ? ` · ${niceDate(t.at, { day: "numeric", month: "short" })}` : ""}</span>
          : t.r > 0 ? <span className="pill amber">{t.r} of {t.n} released</span> : <span className="pill grey">Draft · not released</span>;
        const isOpen = open === t.assessment_id;
        const mine = canEdit(t.subject_code);
        return (
          <div className="card tight" key={t.assessment_id} style={{ marginBottom: 8 }}>
            <div className="row">
              <span className="tag mono" style={{ minWidth: 48, justifyContent: "center" }}>{t.subject_code}</span>
              <div style={{ minWidth: 0 }}>
                <h3>{t.title}</h3>
                <div className="muted"><span className="mono">{niceDate(t.date, { day: "numeric", month: "short", year: "numeric" })}</span> · out of <span className="mono">{t.total_marks}</span> · {t.n} {t.n === 1 ? "student" : "students"}</div>
              </div>
              {pill}
              <span className="grow" />
              <button className="btn sm" aria-expanded={isOpen} onClick={() => show(t.assessment_id)}>
                {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />} {isOpen ? "Close" : mine ? "Edit marks" : "View marks"}
              </button>
              {!mine ? <span className="muted" style={{ fontSize: 12 }}>Read-only · not your subject</span> : t.r < t.n
                ? <button className="btn sm primary" disabled={!!busy || (isOpen && anySaving)} onClick={() => release(t.assessment_id, true)}><Eye size={14} /> {busy === t.assessment_id ? "Releasing…" : `Release to ${t.n}`}</button>
                : <button className="btn sm" disabled={!!busy || (isOpen && anySaving)} onClick={() => release(t.assessment_id, false)}><EyeOff size={14} /> {busy === t.assessment_id ? "Saving…" : "Unrelease"}</button>}
            </div>
            {isOpen && (
              <div style={{ marginTop: 14 }}>
                {marks === null ? <Skeleton lines={5} card={false} /> : (
                  <div className="tablewrap tall">
                    <table className="stacked">
                      <thead><tr><th>Student</th><th className="num">Marks</th><th>Attendance</th><th>Remark</th></tr></thead>
                      <tbody>
                        {marks.map(m => (
                          <tr key={m.mark_id}>
                            <td data-l="Student" style={{ fontWeight: 500 }}>{m.student_name}</td>
                            <td data-l="Marks" className={clsx("num", t.r < t.n && "draft")}>
                              <span className="cellwrap">
                                <SavedTag s={saving[m.mark_id + "marks_obtained"]} />
                                <input className="num" inputMode="decimal" readOnly={!mine} aria-label={`Marks for ${m.student_name}`} defaultValue={m.marks_obtained ?? ""}
                                  onBlur={e => saveMark(m.mark_id, "marks_obtained", e.target.value, m.marks_obtained)} />
                                <span className="muted">/ {m.total_marks}</span>
                              </span>
                            </td>
                            <td data-l="Attendance"><span className={clsx("pill", /absent/i.test(m.attendance ?? "") ? "terra" : "grey")}>{m.attendance ?? "—"}</span></td>
                            <td data-l="Remark">
                              <span className="cellwrap" style={{ width: "100%" }}>
                                <input dir="auto" readOnly={!mine} aria-label={`Remark for ${m.student_name}`} defaultValue={m.remark ?? ""} style={{ minWidth: 160 }}
                                  onBlur={e => saveMark(m.mark_id, "remark", e.target.value, m.remark)} />
                                <SavedTag s={saving[m.mark_id + "remark"]} />
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

function SavedTag({ s }: { s?: Save }) {
  if (!s) return <span className="saved" aria-hidden="true" />;
  if (s === "wait") return <span className="saved wait" aria-live="polite">saving…</span>;
  if (s === "ok") return <span className="saved" aria-live="polite">saved</span>;
  return <span className="saved bad" role="alert" title={s}>not saved</span>;
}
