"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { MessageSquare, FileText, CalendarDays, PartyPopper, ArrowRight } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useCounts } from "./shell";
import { ago, niceDate, TZ, TopicPill, URGENT, Skeleton, ErrorBox } from "./ui";

export default function Home() {
  const { counts } = useCounts();
  const [msgs, setMsgs] = useState<any[] | null>(null);
  const [reports, setReports] = useState<any[] | null>(null);
  const [meetings, setMeetings] = useState<any[] | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      const m = await supabase.from("teacher_messages")
        .select("id,created_at,topic,message,status,reply,replied_at,students(name),families(father_name,mother_name)")
        .eq("status", "open").order("created_at", { ascending: false }).limit(100);
      if (m.error) setErr(m.error.message);
      const ml = m.data ?? [];
      ml.sort((a: any, b: any) => Number(URGENT.includes(b.topic)) - Number(URGENT.includes(a.topic)));
      setMsgs(ml.slice(0, 3));

      const r = await supabase.from("report_requests").select("id,created_at,draft,family_id,status")
        .eq("status", "Pending").order("created_at", { ascending: false });
      if (r.error) setErr(r.error.message);
      const fams = [...new Set((r.data ?? []).map(x => x.family_id))];
      const { data: kids } = await supabase.from("students").select("family_id,name").in("family_id", fams.length ? fams : ["-"]);
      const names: Record<string, string> = {};
      (kids ?? []).forEach(k => { names[k.family_id] = names[k.family_id] ? names[k.family_id] + ", " + k.name : k.name; });
      setReports((r.data ?? []).slice(0, 3).map(x => ({ ...x, child: names[x.family_id] ?? "" })));

      const { data: tid } = await supabase.rpc("current_teacher_id");
      const b = await supabase.from("bookings").select("*").eq("teacher_id", tid).order("date", { ascending: false }).limit(50);
      if (b.error) setErr(b.error.message);
      setMeetings((b.data ?? []).filter(x => x.status === "Requested").sort((a, b) => String(a.date + a.start).localeCompare(String(b.date + b.start))).slice(0, 3));
    })();
  }, []);

  const today = new Date().toLocaleDateString("en-GB", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const allClear = counts && counts.msgs + counts.reports + counts.meetings === 0;

  return (
    <>
      <div className="pagehead"><div><h1>Today</h1><div className="sub">{today}</div></div></div>
      <ErrorBox msg={err} />
      {allClear && (
        <div className="card caught">
          <PartyPopper size={32} />
          <div><strong style={{ fontSize: 17 }}>All caught up</strong><div className="muted">No messages, reports or meeting requests need you right now.</div></div>
        </div>
      )}
      <div className="stats">
        <Stat href="/teacher/messages" n={counts?.msgs} label="open parent messages" icon={<MessageSquare size={22} />} tone="terra" items={msgs}
          render={(m: any) => <><TopicPill topic={m.topic} /><span className="t"><strong>{m.students?.name ?? "—"}</strong> · {String(m.message ?? "").slice(0, 60)}</span><span className="muted">{ago(m.created_at)}</span></>} />
        <Stat href="/teacher/reports" n={counts?.reports} label="reports to approve" icon={<FileText size={22} />} tone="teal" items={reports}
          render={(r: any) => <><span className="t"><strong>{r.child || "Unknown child"}</strong></span><span className="muted">{ago(r.created_at)}</span></>} />
        <Stat href="/teacher/meetings" n={counts?.meetings} label="meeting requests" icon={<CalendarDays size={22} />} tone="amber" items={meetings}
          render={(b: any) => <><span className="t"><strong>{b.student_name}</strong> · {b.type}</span><span className="muted">{niceDate(b.date)} {String(b.start ?? "").slice(0, 5)}</span></>} />
      </div>
    </>
  );
}

function Stat({ href, n, label, icon, tone, items, render }: {
  href: string; n?: number; label: string; icon: React.ReactNode; tone: "terra" | "teal" | "amber"; items: any[] | null; render: (x: any) => React.ReactNode;
}) {
  const bg = { terra: "var(--terra-soft)", teal: "var(--teal-soft)", amber: "var(--amber-soft)" }[tone];
  const fg = { terra: "var(--terra-ink)", teal: "var(--teal-2)", amber: "var(--amber-ink)" }[tone];
  return (
    <Link href={href} className="card stat">
      <div className="stat-top">
        <span className="stat-ico" style={{ background: bg, color: fg }}>{icon}</span>
        <div className="grow">
          {n === undefined ? <div className="sk" style={{ height: 30, width: 50 }} /> : <div className="stat-n">{n}</div>}
          <div className="stat-l">{label}</div>
        </div>
        <ArrowRight size={18} color="var(--muted)" />
      </div>
      {items === null ? <Skeleton lines={2} card={false} /> : items.length > 0 ? (
        <ul className="mini">{items.map((x, i) => <li key={i}>{render(x)}</li>)}</ul>
      ) : <div className="muted">Nothing waiting.</div>}
    </Link>
  );
}
