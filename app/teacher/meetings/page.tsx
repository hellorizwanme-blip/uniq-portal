"use client";
import { useEffect, useState } from "react";
import { Check, X, CalendarCheck, Clock } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useCounts } from "../shell";
import { UText, niceDate, useUI, SkeletonList, Empty, ErrorBox, PageHead, StatusPill } from "../ui";

const hhmm = (t: any) => String(t ?? "").slice(0, 5);

export default function Meetings() {
  const { toast } = useUI();
  const { refreshCounts } = useCounts();
  const [rows, setRows] = useState<any[] | null>(null);
  const [reply, setReply] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");

  async function load() {
    const { data: tid } = await supabase.rpc("current_teacher_id");
    const { data, error } = await supabase.from("bookings").select("*").eq("teacher_id", tid)
      .order("date", { ascending: false }).limit(50);
    if (error) setErr(error.message);
    setRows(data ?? []);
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
      <PageHead title="Meetings" sub="Parent meeting and PTM requests." />
      <ErrorBox msg={err} />
      <h2 style={{ marginTop: 0 }}>Waiting for you {rows && `(${pending.length})`}</h2>
      {rows === null ? <SkeletonList n={2} /> : pending.length === 0 ? (
        <Empty icon={<CalendarCheck size={26} />} title="No requests waiting" text="New meeting requests from parents will appear here." />
      ) : Object.entries(days).map(([d, list]) => (
        <section key={d}>
          <div className="muted" style={{ fontWeight: 700, textTransform: "uppercase", letterSpacing: ".05em", margin: "14px 0 8px" }}>{niceDate(d, { weekday: "long", day: "numeric", month: "long" })}</div>
          {list.map(b => (
            <div className="card" key={b.booking_id}>
              <div className="card-head">
                <h3 style={{ fontSize: 17 }}>{b.student_name}</h3>
                <span className="pill teal">{b.type}</span>
                <span className="row muted"><Clock size={15} /> {hhmm(b.start)}{b.end ? `–${hhmm(b.end)}` : ""}</span>
              </div>
              {b.reason && <UText className="readable" text={b.reason} />}
              <label className="field" style={{ marginTop: 12 }}><span>Message to parent (optional)</span>
                <input dir="auto" value={reply[b.booking_id] ?? ""} onChange={e => setReply({ ...reply, [b.booking_id]: e.target.value })} />
              </label>
              <div className="row">
                <button className="btn primary" disabled={!!busy} onClick={() => decide(b.booking_id, true)}><Check size={18} /> {busy === b.booking_id ? "Saving…" : "Confirm"}</button>
                <button className="btn danger" disabled={!!busy} onClick={() => decide(b.booking_id, false)}><X size={18} /> Decline</button>
              </div>
            </div>
          ))}
        </section>
      ))}

      <h2>History</h2>
      {rows === null ? <SkeletonList n={1} lines={4} /> : rest.length === 0 ? <p className="muted">No past meetings yet.</p> : (
        <div className="tablewrap">
          <table>
            <thead><tr><th>When</th><th>Child</th><th>Type</th><th>Status</th><th>Your message</th></tr></thead>
            <tbody>
              {rest.map(b => (
                <tr key={b.booking_id}>
                  <td style={{ whiteSpace: "nowrap" }}>{niceDate(b.date)} {hhmm(b.start)}</td>
                  <td>{b.student_name}</td>
                  <td>{b.type}</td>
                  <td><StatusPill status={b.status} /></td>
                  <td className="muted"><UText as="span" text={b.teacher_reply} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
