"use client";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { Check, X, CalendarCheck, Clock } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useCounts, useTeacher } from "../shell";
import { UText, niceDate, useUI, SkeletonList, Empty, ErrorBox, PageHead, StatusPill } from "../ui";

const hhmm = (t: any) => String(t ?? "").slice(0, 5);

export default function Meetings() {
  const { toast } = useUI();
  const { refreshCounts } = useCounts();
  const { isClass } = useTeacher();
  const [rows, setRows] = useState<any[] | null>(null);
  const [reply, setReply] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [slots, setSlots] = useState<any[] | null>(null);
  const [tab, setTab] = useState<"ptm" | "teacher">("teacher");

  async function load() {
    const { data: tid } = await supabase.rpc("current_teacher_id");
    const { data, error } = await supabase.from("bookings").select("*").eq("teacher_id", tid)
      .order("date", { ascending: false }).limit(50);
    if (error) setErr(error.message);
    setRows(data ?? []);
    const sl = await supabase.from("slots").select("slot_id,type,date,start,end,status").eq("teacher_id", tid).order("date").order("start");
    if (sl.error) setErr(sl.error.message);
    setSlots(sl.data ?? []);
  }
  useEffect(() => { load(); }, []);

  async function decide(id: string, ok: boolean) {
    if (busy) return;
    setBusy(id); setErr("");
    const { error } = await supabase.rpc("portal_decide_booking", { p_booking_id: id, p_confirm: ok, p_reply: reply[id] || null });
    setBusy(null);
    if (error) { setErr(error.message); toast(error.message, true); return; }
    toast(ok ? "Meeting confirmed. The parent will see it in UniQ." : "Meeting declined; the slot is open again.");
    load(); refreshCounts();
  }

  const pending = (rows ?? []).filter(r => r.status === "Requested")
    .sort((a, b) => String(a.date + a.start).localeCompare(String(b.date + b.start)));
  const rest = (rows ?? []).filter(r => r.status !== "Requested");
  const days: Record<string, any[]> = {};
  pending.forEach(b => { (days[b.date] ??= []).push(b); });

  return (
    <>
      <PageHead title="Meetings" sub="Slots come from the school timetable: 10 min on PTM day, 15 min for teacher meetings.">
        <div className="seg" role="tablist" aria-label="Slot type">
          <button role="tab" aria-selected={tab === "teacher"} className={clsx(tab === "teacher" && "on")} onClick={() => setTab("teacher")}>Teacher meetings</button>
          <button role="tab" aria-selected={tab === "ptm"} className={clsx(tab === "ptm" && "on")} onClick={() => setTab("ptm")}>PTM day</button>
        </div>
      </PageHead>
      <ErrorBox msg={err} />
      <SlotCalendar slots={slots} bookings={rows} ptm={tab === "ptm"} />
      <h2>Requests waiting for you {rows && `(${pending.length})`}</h2>
      {rows === null ? <SkeletonList n={2} /> : pending.length === 0 ? (
        <Empty icon={<CalendarCheck size={20} strokeWidth={1.5} />} title="No requests waiting" text="New meeting requests from parents will appear here." />
      ) : Object.entries(days).map(([d, list]) => (
        <section key={d}>
          <div className="muted" style={{ fontWeight: 600, margin: "12px 0 6px" }}>{niceDate(d, { weekday: "long", day: "numeric", month: "long" })}</div>
          {list.map(b => (
            <div className="card tight" key={b.booking_id}>
              <div className="card-head">
                <h3>{b.student_name}</h3>
                <span className="tag">{b.type}</span>
                <span className="row muted mono"><Clock size={13} /> {hhmm(b.start)}{b.end ? `–${hhmm(b.end)}` : ""}</span>
              </div>
              {b.reason && <UText className="readable" text={b.reason} />}
              {isClass ? <>
              <label className="field" style={{ marginTop: 10 }}><span>Message to parent (optional)</span>
                <input dir="auto" value={reply[b.booking_id] ?? ""} onChange={e => setReply({ ...reply, [b.booking_id]: e.target.value })} />
              </label>
              <div className="row">
                <button className="btn primary sm" disabled={!!busy} onClick={() => decide(b.booking_id, true)}><Check size={14} /> {busy === b.booking_id ? "Saving…" : "Confirm"}</button>
                <button className="btn danger sm" disabled={!!busy} onClick={() => decide(b.booking_id, false)}><X size={14} /> Decline</button>
              </div></> : <p className="muted" style={{ marginTop: 8 }}>View only: the class teacher confirms or declines meetings.</p>}
            </div>
          ))}
        </section>
      ))}

      <h2>History</h2>
      {rows === null ? <SkeletonList n={1} lines={4} /> : rest.length === 0 ? <p className="muted">No past meetings yet.</p> : (
        <div className="tablewrap">
          <table className="stacked">
            <thead><tr><th>When</th><th>Child</th><th>Type</th><th>Status</th><th>Your message</th></tr></thead>
            <tbody>
              {rest.map(b => (
                <tr key={b.booking_id}>
                  <td data-l="When" className="mono" style={{ whiteSpace: "nowrap" }}>{niceDate(b.date)} {hhmm(b.start)}</td>
                  <td data-l="Child">{b.student_name}</td>
                  <td data-l="Type">{b.type}</td>
                  <td data-l="Status"><StatusPill status={b.status} /></td>
                  <td data-l="Message" className="muted"><UText as="span" text={b.teacher_reply} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function SlotCalendar({ slots, bookings, ptm }: { slots: any[] | null; bookings: any[] | null; ptm: boolean }) {
  if (slots === null) return <div className="sk" style={{ height: 220, marginBottom: 16 }} />;
  const isPtm = (s: any) => /ptm/i.test(String(s.type ?? ""));
  const list = slots.filter(s => isPtm(s) === ptm);
  const days: Record<string, any[]> = {};
  list.forEach(s => (days[s.date] ??= []).push(s));
  const dates = Object.keys(days).sort().slice(0, ptm ? 1 : 5);
  const bySlot: Record<string, any> = {};
  (bookings ?? []).forEach(b => { if (b.slot_id && b.status !== "Declined") bySlot[b.slot_id] = b; });
  if (!dates.length) return <div className="card empty"><strong>No {ptm ? "PTM" : "teacher meeting"} slots</strong><span>Slots are set up by the school office.</span></div>;
  return (
    <>
      <div className="legend" style={{ margin: "0 0 8px" }}>
        <span><i style={{ border: "1px dashed var(--border-strong)" }} />Free</span>
        <span><i style={{ background: "var(--warn-bg)", border: "1px solid var(--warn-bd)" }} />Requested</span>
        <span><i style={{ background: "var(--teal)" }} />Confirmed</span>
      </div>
      <div className="cal" style={{ gridTemplateColumns: `repeat(${dates.length}, minmax(${ptm ? 220 : 150}px, 1fr))`, overflowX: "auto", marginBottom: 8 }}>
        {dates.map(d => (
          <div className="cal-col" key={d}>
            <div className="cal-h"><b>{niceDate(d, { weekday: "short", day: "numeric", month: "short" })}</b>{days[d].length} slots</div>
            <div style={{ padding: "4px 0", maxHeight: 340, overflow: "auto", display: ptm ? "grid" : "block", gridTemplateColumns: ptm ? "1fr 1fr" : undefined }}>
              {days[d].map(s => {
                const b = bySlot[s.slot_id];
                const st = b?.status === "Confirmed" || s.status === "Booked" ? "ok" : b?.status === "Requested" || s.status === "Held" ? "req" : "";
                return <div key={s.slot_id} className={clsx("slot", st)} title={b ? `${b.student_name} · ${b.status}` : s.status}>
                  {hhmm(s.start)}{b && <span className="who">{b.student_name}</span>}
                </div>;
              })}
            </div>
          </div>
        ))}
      </div>
      <p className="muted" style={{ marginBottom: 0 }}>&ldquo;Suggest another time&rdquo; needs a backend change and has been requested; for now, decline with a message.</p>
    </>
  );
}
