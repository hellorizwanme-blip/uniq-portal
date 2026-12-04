"use client";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Trash2, Megaphone, BookOpen } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { UText, todayPK, niceDate, useUI, SkeletonList, Empty, ErrorBox, PageHead } from "../ui";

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
    else { setSaved(s => ({ ...s, [id]: "saved ✓" })); setRows(r => r && r.map(x => x.diary_id === id ? { ...x, homework_given: hw } : x)); }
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
      <PageHead title="Homework & notices" />
      <ErrorBox msg={err} />

      <h2 style={{ marginTop: 0 }}>Homework</h2>
      <div className="card tight">
        <div className="datebar">
          <button className="btn icon" aria-label="Previous day" onClick={() => setDate(shift(date, -1))}><ChevronLeft size={20} /></button>
          <input type="date" aria-label="Diary date" value={date} onChange={e => e.target.value && setDate(e.target.value)} />
          <button className="btn icon" aria-label="Next day" onClick={() => setDate(shift(date, 1))}><ChevronRight size={20} /></button>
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
                <span className="pill teal">{r.subject_code}</span>
              </div>
              <div>
                <UText className="muted" text={r.planned_topic} />
                <label className="field" style={{ margin: "6px 0 0" }}><span className="row">Homework <span className="grow" /><span className="saved" aria-live="polite">{saved[r.diary_id] ?? ""}</span></span>
                  <textarea dir="auto" style={{ minHeight: 72 }} defaultValue={r.homework_given ?? ""}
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
          <div className="card-head"><Megaphone size={20} color="var(--terra)" /><h3>Post a notice</h3></div>
          <label className="field"><span>Title</span><input dir="auto" value={title} onChange={e => setTitle(e.target.value)} required /></label>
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
                <button className="btn sm danger icon" aria-label={`Delete notice ${n.title}`} onClick={() => removeNotice(n.id)}><Trash2 size={17} /></button>
              </div>
              <div className="row" style={{ marginBottom: 6 }}><span className="muted">Posted {niceDate(n.notice_date)}</span>{expiry(n)}</div>
              {n.body && <UText text={n.body} />}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
