"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Trash2, Megaphone, BookOpen, Plus } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useTeacher } from "../shell";
import { UText, todayPK, niceDate, useUI, SkeletonList, Empty, ErrorBox, PageHead, Sheet } from "../ui";

const shift = (ymd: string, n: number) => {
  const d = new Date(ymd + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
};

export default function Homework() {
  const { toast, confirm } = useUI();
  const [date, setDate] = useState(todayPK());
  const [rows, setRows] = useState<any[] | null>(null);
  const [notices, setNotices] = useState<any[] | null>(null);
  const [saved, setSaved] = useState<Record<string, string>>({});
  const [title, setTitle] = useState(""); const [body, setBody] = useState(""); const [expires, setExpires] = useState("");
  const [posting, setPosting] = useState(false);
  const [err, setErr] = useState("");
  const [upcoming, setUpcoming] = useState<any[] | null>(null);
  const [sheet, setSheet] = useState(false);
  const [nDate, setNDate] = useState(todayPK());
  const [nRows, setNRows] = useState<any[] | null>(null);
  const [nId, setNId] = useState("");
  const [nText, setNText] = useState("");
  const [nBusy, setNBusy] = useState(false);
  const router = useRouter();
  const { canEdit } = useTeacher();

  useEffect(() => {
    const p = new URLSearchParams(location.search);
    if (p.get("new")) { setSheet(true); router.replace("/teacher/homework"); }
    if (p.get("notice")) { setTimeout(() => document.getElementById("notice-title")?.focus(), 300); router.replace("/teacher/homework"); }
  }, [router]);

  async function loadUpcoming() {
    const t = todayPK();
    const { data } = await supabase.from("daily_diary").select("diary_id,date,period,subject_code,planned_topic,homework_given")
      .gte("date", t).lte("date", shift(t, 14)).order("date").order("period");
    setUpcoming((data ?? []).filter(x => String(x.homework_given ?? "").trim()));
  }
  useEffect(() => { loadUpcoming(); }, []);

  // New homework: pick a date + period/subject, then write homework_given on that diary row.
  useEffect(() => {
    if (!sheet) return;
    setNRows(null);
    supabase.from("daily_diary").select("diary_id,period,subject_code,planned_topic,homework_given").eq("date", nDate).order("period")
      .then(({ data }) => { const own = (data ?? []).filter(r => canEdit(r.subject_code)); setNRows(own); setNId(own[0]?.diary_id ?? ""); setNText(own[0]?.homework_given ?? ""); });
  }, [sheet, nDate]); // eslint-disable-line react-hooks/exhaustive-deps
  async function saveNew() {
    if (!nId || nBusy) return;
    setNBusy(true);
    const before = nRows?.find(r => r.diary_id === nId)?.homework_given ?? "";
    const { error } = await supabase.from("daily_diary").update({ homework_given: nText }).eq("diary_id", nId);
    setNBusy(false);
    if (error) { toast(error.message, true); return; }
    setSheet(false); loadUpcoming(); if (nDate === date) load();
    toast("Homework saved. Parents see it in the chat right away.", false, async () => {
      await supabase.from("daily_diary").update({ homework_given: before }).eq("diary_id", nId);
      loadUpcoming(); if (nDate === date) load(); toast("Homework change undone.");
    });
  }

  async function load() {
    const d = await supabase.from("daily_diary").select("diary_id,period,subject_code,planned_topic,homework_given")
      .eq("date", date).order("period");
    if (d.error) setErr(d.error.message);
    setRows(d.data ?? []);
    const n = await supabase.from("notices").select("*").order("notice_date", { ascending: false }).limit(20);
    if (n.error) setErr(n.error.message);
    setNotices(n.data ?? []);
  }
  useEffect(() => { setRows(null); setSaved({}); load(); }, [date]);

  async function saveHw(id: string, hw: string) {
    setSaved(s => ({ ...s, [id]: "saving…" }));
    const { error } = await supabase.from("daily_diary").update({ homework_given: hw }).eq("diary_id", id);
    if (error) { setErr(error.message); setSaved(s => ({ ...s, [id]: "not saved" })); toast(error.message, true); }
    else { loadUpcoming(); setSaved(s => ({ ...s, [id]: "saved" })); setRows(r => r && r.map(x => x.diary_id === id ? { ...x, homework_given: hw } : x)); }
  }

  async function addNotice(e: React.FormEvent) {
    e.preventDefault();
    if (posting) return;
    setPosting(true);
    const { data: tid } = await supabase.rpc("current_teacher_id");
    const { error } = await supabase.from("notices").insert({ title, body, expires_on: expires || null, created_by: tid });
    setPosting(false);
    if (error) { setErr(error.message); toast(error.message, true); return; }
    setTitle(""); setBody(""); setExpires(""); toast("Notice posted."); load();
  }

  async function removeNotice(id: number) {
    if (!(await confirm({ title: "Delete this notice?", body: "Are you sure? Parents will no longer see it.", ok: "Delete", danger: true }))) return;
    const { error } = await supabase.from("notices").delete().eq("id", id);
    if (error) { setErr(error.message); toast(error.message, true); return; }
    toast("Notice deleted."); load();
  }

  const today = todayPK();
  const expiry = (n: any) => {
    if (!n.expires_on) return <span className="pill grey">No expiry</span>;
    const e = String(n.expires_on).slice(0, 10);
    if (e < today) return <span className="pill grey">Expired {niceDate(e)}</span>;
    if (e === today) return <span className="pill terra">Expires today</span>;
    return <span className="pill amber">Until {niceDate(e)}</span>;
  };

  return (
    <>
      <PageHead title="Homework & notices" sub="Homework is stored per diary period (date + period + subject).">
        <button className="btn primary" onClick={() => setSheet(true)} data-tip="Shortcut: C"><Plus size={14} /> New homework</button>
      </PageHead>
      <ErrorBox msg={err} />

      <h2 style={{ marginTop: 0 }}>Coming up</h2>
      {upcoming === null ? <SkeletonList n={1} lines={3} /> : upcoming.length === 0 ? (
        <Empty bare icon={<BookOpen size={20} strokeWidth={1.5} />} title="No homework set for the next two weeks"
          action={<button className="btn sm" onClick={() => setSheet(true)}><Plus size={14} /> New homework</button>} />
      ) : (
        <div className="tablewrap" style={{ marginBottom: 8 }}>
          <table className="stacked">
            <thead><tr><th style={{ width: 120 }}>Date</th><th style={{ width: 70 }}>Period</th><th style={{ width: 90 }}>Subject</th><th>Homework</th></tr></thead>
            {(["Today", "Tomorrow", "Later"] as const).map(g => {
              const t = todayPK();
              const items = upcoming.filter(x => g === "Today" ? x.date === t : g === "Tomorrow" ? x.date === shift(t, 1) : x.date > shift(t, 1));
              if (!items.length) return null;
              return (
                <tbody key={g}>
                  <tr><td colSpan={4} className="group-h" style={{ height: 30 }}>{g} <span className="mono" style={{ fontWeight: 400 }}>{items.length}</span></td></tr>
                  {items.map(x => (
                    <tr key={x.diary_id} style={{ cursor: "pointer" }} onClick={() => setDate(x.date)}>
                      <td data-l="Date" className="mono" style={{ whiteSpace: "nowrap" }}>{niceDate(x.date)}</td>
                      <td data-l="Period" className="mono">P{x.period}</td>
                      <td data-l="Subject"><span className="tag">{x.subject_code}</span></td>
                      <td data-l="Homework"><UText as="span" text={x.homework_given} /></td>
                    </tr>
                  ))}
                </tbody>
              );
            })}
          </table>
        </div>
      )}

      <h2>Diary by day</h2>
      <div className="card tight">
        <div className="datebar">
          <button className="btn icon" aria-label="Previous day" onClick={() => setDate(shift(date, -1))}><ChevronLeft size={16} /></button>
          <input type="date" aria-label="Diary date" value={date} onChange={e => e.target.value && setDate(e.target.value)} />
          <button className="btn icon" aria-label="Next day" onClick={() => setDate(shift(date, 1))}><ChevronRight size={16} /></button>
          {date !== today && <button className="btn sm ghost" onClick={() => setDate(today)}>Today</button>}
          <span className="grow" />
          <strong>{niceDate(date, { weekday: "long", day: "numeric", month: "long" })}</strong>
        </div>
      </div>
      {rows === null ? <SkeletonList n={3} /> : rows.length === 0 ? (
        <Empty icon={<BookOpen size={26} />} title="No diary periods for this date" text="Try another day with the arrows above." />
      ) : (
        <>
          {rows.map(r => (
            <div className="card tight period" key={r.diary_id}>
              <div>
                <div className="pno">Period {r.period}</div>
                <span className="tag">{r.subject_code}</span>
              </div>
              <div>
                <UText className="muted" text={r.planned_topic} />
                <label className="field" style={{ margin: "6px 0 0" }}><span className="row">Homework <span className="grow" /><span className="saved" aria-live="polite">{saved[r.diary_id] ?? ""}</span></span>
                  <textarea dir="auto" style={{ minHeight: 72 }} readOnly={!canEdit(r.subject_code)} title={canEdit(r.subject_code) ? undefined : "Read-only: not your subject"} defaultValue={r.homework_given ?? ""}
                    onBlur={e => e.target.value !== (r.homework_given ?? "") && saveHw(r.diary_id, e.target.value)} />
                </label>
              </div>
            </div>
          ))}
          <p className="muted">Homework saves when you leave the box. Parents see it in the chat right away.</p>
        </>
      )}

      <h2>Notices</h2>
      <div className="grid2">
        <form className="card" onSubmit={addNotice}>
          <div className="card-head"><Megaphone size={16} color="var(--muted)" /><h3>Post a notice</h3></div>
          <label className="field"><span>Title</span><input id="notice-title" dir="auto" value={title} onChange={e => setTitle(e.target.value)} required /></label>
          <label className="field"><span>Details for parents</span><textarea dir="auto" value={body} onChange={e => setBody(e.target.value)} /></label>
          <label className="field"><span>Expires on (optional)</span><input type="date" value={expires} onChange={e => setExpires(e.target.value)} /></label>
          <button className="btn primary" disabled={posting}>{posting ? "Posting…" : "Post notice"}</button>
        </form>
        <div>
          {notices === null ? <SkeletonList n={2} /> : notices.length === 0 ? <Empty icon={<Megaphone size={26} />} title="No notices" /> : notices.map(n => (
            <div className="card tight" key={n.id}>
              <div className="card-head">
                <h3><UText as="span" text={n.title} /></h3>
                <span className="grow" />
                <button className="btn sm danger icon" aria-label={`Delete notice ${n.title}`} onClick={() => removeNotice(n.id)}><Trash2 size={14} /></button>
              </div>
              <div className="row" style={{ marginBottom: 6 }}><span className="muted">Posted {niceDate(n.notice_date)}</span>{expiry(n)}</div>
              {n.body && <UText text={n.body} />}
            </div>
          ))}
        </div>
      </div>

      {sheet && (
        <Sheet title="New homework" onClose={() => setSheet(false)} footer={<>
          <button className="btn" onClick={() => setSheet(false)}>Cancel</button>
          <button className="btn primary" disabled={!nId || nBusy} onClick={saveNew}>{nBusy ? <span className="spinner" /> : null} Save homework</button></>}>
          <label className="field"><span>Date</span><input type="date" value={nDate} onChange={e => e.target.value && setNDate(e.target.value)} />
            <div className="help">Homework belongs to a diary period on this date.</div></label>
          <label className="field"><span>Period and subject</span>
            {nRows === null ? <div className="sk" style={{ height: 32 }} /> : nRows.length === 0 ? <div className="field-err">No diary periods you can edit on {niceDate(nDate)}. Pick another date.</div> : (
              <select value={nId} onChange={e => { setNId(e.target.value); setNText(nRows.find(r => r.diary_id === e.target.value)?.homework_given ?? ""); }}>
                {nRows.filter(r => canEdit(r.subject_code)).map(r => <option key={r.diary_id} value={r.diary_id}>Period {r.period} · {r.subject_code}{r.planned_topic ? ` · ${String(r.planned_topic).slice(0, 40)}` : ""}</option>)}
              </select>)}
          </label>
          <label className="field"><span>Task (page and questions)</span>
            <textarea dir="auto" value={nText} onChange={e => setNText(e.target.value)} placeholder="e.g. Maths book p. 42, Q1–5" disabled={!nId} />
            <div className="help">This replaces any homework already set for that period.</div></label>
        </Sheet>
      )}
    </>
  );
}
