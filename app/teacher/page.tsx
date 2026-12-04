"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { MessageSquare, FileText, CalendarDays, BookOpen, ClipboardList, CheckCircle2, ArrowRight } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useCounts } from "./shell";
import { ago, niceDate, TZ, todayPK, URGENT, TOPIC, ErrorBox, Avatar } from "./ui";

const hhmm = (t: any) => String(t ?? "").slice(0, 5);
const addDays = (ymd: string, n: number) => { const d = new Date(ymd + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

type Att = { kind: "msg" | "meeting" | "report"; key: string; urgent?: boolean; who: string; what: string; when: string; href: string; action: string };

export default function Home() {
  const { counts } = useCounts();
  const [att, setAtt] = useState<Att[] | null>(null);
  const [hwTomorrow, setHw] = useState<number | null>(null);
  const [unreleased, setUnrel] = useState<number | null>(null);
  const [tt, setTt] = useState<any[] | null>(null);
  const [upcoming, setUp] = useState<any[] | null>(null);
  const [name, setName] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      const today = todayPK();
      const tomorrow = addDays(today, 1);
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const t = await supabase.from("teachers").select("name").eq("auth_user_id", session.user.id).maybeSingle();
        setName(t.data?.name ?? "");
      }

      const [m, r, tid] = await Promise.all([
        supabase.from("teacher_messages")
          .select("id,created_at,topic,message,status,students(name),families(father_name,mother_name)")
          .eq("status", "open").order("created_at", { ascending: false }).limit(100),
        supabase.from("report_requests").select("id,created_at,draft,family_id,student_id,status")
          .eq("status", "Pending").order("created_at", { ascending: false }),
        supabase.rpc("current_teacher_id"),
      ]);
      if (m.error || r.error) setErr((m.error ?? r.error)!.message);
      const b = await supabase.from("bookings").select("*").eq("teacher_id", tid.data).order("date", { ascending: true }).limit(200);
      if (b.error) setErr(b.error.message);

      const ids = [...new Set((r.data ?? []).map((x: any) => x.student_id).filter(Boolean))];
      const fams = [...new Set((r.data ?? []).map((x: any) => x.family_id))];
      const { data: kids } = await supabase.from("students").select("student_id,family_id,name")
        .or(`student_id.in.(${(ids.length ? ids : ["-"]).join(",")}),family_id.in.(${(fams.length ? fams : ["-"]).join(",")})`);
      const byId: Record<string, string> = {}, byFam: Record<string, string[]> = {};
      (kids ?? []).forEach((k: any) => { byId[k.student_id] = k.name; (byFam[k.family_id] ??= []).push(k.name); });

      const list: Att[] = [];
      (m.data ?? []).forEach((x: any) => list.push({
        kind: "msg", key: "m" + x.id, urgent: URGENT.includes(x.topic), who: x.students?.name ?? "—",
        what: `${TOPIC[x.topic] ?? x.topic} · ${String(x.message ?? "").slice(0, 80)}`, when: x.created_at, href: `/teacher/messages?id=${x.id}`, action: "Reply",
      }));
      (b.data ?? []).filter((x: any) => x.status === "Requested").forEach((x: any) => list.push({
        kind: "meeting", key: "b" + x.booking_id, who: x.student_name ?? "—", what: `${x.type} · ${niceDate(x.date)} ${hhmm(x.start)}`,
        when: x.requested_ts ?? x.requested_at ?? "", href: "/teacher/meetings", action: "Review",
      }));
      (r.data ?? []).forEach((x: any) => list.push({
        kind: "report", key: "r" + x.id, who: byId[x.student_id] ?? (byFam[x.family_id] ?? []).join(", ") ?? "—",
        what: "Learning report draft waiting for approval", when: x.created_at, href: `/teacher/reports`, action: "Open draft",
      }));
      list.sort((a, b) => Number(!!b.urgent) - Number(!!a.urgent) || String(b.when).localeCompare(String(a.when)));
      setAtt(list.slice(0, 12));

      setUp((b.data ?? []).filter((x: any) => x.status === "Confirmed" && String(x.date) >= today).slice(0, 5));

      const [hw, tm, tbl] = await Promise.all([
        supabase.from("daily_diary").select("diary_id,homework_given").eq("date", tomorrow),
        supabase.from("test_marks").select("assessment_id,released"),
        supabase.from("timetable").select("day,period,start,end,subject,subject_code,teacher"),
      ]);
      setHw((hw.data ?? []).filter((x: any) => String(x.homework_given ?? "").trim() && !/^(none|-|no homework)$/i.test(String(x.homework_given).trim())).length);
      const notRel = new Set<string>();
      (tm.data ?? []).forEach((x: any) => { if (!x.released) notRel.add(x.assessment_id); });
      setUnrel(notRel.size);
      const wd = new Date().toLocaleDateString("en-GB", { timeZone: TZ, weekday: "long" }).toLowerCase();
      setTt((tbl.data ?? []).filter((x: any) => { const d = String(x.day ?? "").toLowerCase(); return d && wd.startsWith(d.slice(0, 3)); })
        .sort((a: any, b: any) => String(a.start).localeCompare(String(b.start))));
    })();
  }, []);

  const now = new Date();
  const hour = Number(now.toLocaleString("en-GB", { timeZone: TZ, hour: "2-digit", hour12: false }));
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const today = now.toLocaleDateString("en-GB", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });
  const nowHM = now.toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false });

  return (
    <>
      <div className="pagehead">
        <div><h1>{greet}{name ? `, ${name}` : ""}</h1><div className="sub">{today} · Grade 4 · A</div></div>
      </div>
      <ErrorBox msg={err} />

      <div className="stats">
        <Stat href="/teacher/messages" icon={<MessageSquare size={14} />} label="Open parent messages" n={counts?.msgs}
          d={att ? `${att.filter(a => a.kind === "msg" && a.urgent).length} urgent` : undefined} />
        <Stat href="/teacher/meetings" icon={<CalendarDays size={14} />} label="Meeting requests waiting" n={counts?.meetings}
          d={upcoming ? `${upcoming.length} confirmed ahead` : undefined} />
        <Stat href="/teacher/homework" icon={<BookOpen size={14} />} label="Homework due tomorrow" n={hwTomorrow ?? undefined}
          d={niceDate(addDays(todayPK(), 1))} />
        <Stat href="/teacher/marks" icon={<ClipboardList size={14} />} label="Assessments not released" n={unreleased ?? undefined}
          d="Parents can't see these yet" />
      </div>

      <div className="grid-main">
        <section className="card flush" aria-labelledby="att-h">
          <div className="section-h"><span id="att-h">Needs your attention</span>{att && <span className="muted">{att.length}</span>}
            <span className="grow" /><span className="muted">Urgent first</span></div>
          {att === null ? <div style={{ padding: 16 }}>{[1, 2, 3, 4].map(i => <div key={i} className="sk" style={{ height: 14, marginBottom: 16 }} />)}</div>
            : att.length === 0 ? (
              <div className="empty"><CheckCircle2 size={20} strokeWidth={1.5} className="ico" /><strong>Nothing needs you right now</strong>
                <span>New messages, meeting requests and report drafts will appear here.</span></div>
            ) : (
              <ul className="mini">
                {att.map(a => (
                  <li key={a.key}>
                    {a.urgent ? <span className="dot" role="img" aria-label="Urgent" /> : <span style={{ width: 7 }} />}
                    <span className="faint" aria-hidden="true">{a.kind === "msg" ? <MessageSquare size={14} /> : a.kind === "meeting" ? <CalendarDays size={14} /> : <FileText size={14} />}</span>
                    <Avatar name={a.who} />
                    <span className="t"><b style={{ fontWeight: 500 }}>{a.who}</b> <span className="muted">· {a.what}</span></span>
                    <span className="muted tnum hide-sm" style={{ flex: "none" }}>{ago(a.when)}</span>
                    <Link href={a.href} className="btn sm">{a.action}</Link>
                  </li>
                ))}
              </ul>
            )}
        </section>

        <div>
          <section className="card flush" aria-labelledby="tt-h">
            <div className="section-h"><span id="tt-h">Today's timetable</span></div>
            {tt === null ? <div style={{ padding: 16 }}><div className="sk" style={{ height: 80 }} /></div>
              : tt.length === 0 ? <div className="muted" style={{ padding: 16 }}>No classes scheduled today.</div> : (
                <ul className="tt">
                  {tt.map((p, i) => {
                    const on = hhmm(p.start) <= nowHM && nowHM < hhmm(p.end);
                    return <li key={i} className={on ? "now" : undefined}><span className="tm">{hhmm(p.start)}</span>
                      <span>{p.subject ?? p.subject_code}{on && <span className="pill teal" style={{ marginLeft: 8 }}>Now</span>}<span className="muted" style={{ display: "block" }}>Period {p.period}{p.teacher ? ` · ${p.teacher}` : ""}</span></span></li>;
                  })}
                </ul>
              )}
          </section>
          <section className="card flush" aria-labelledby="up-h">
            <div className="section-h"><span id="up-h">Upcoming meetings</span><span className="grow" /><Link href="/teacher/meetings" className="muted" style={{ display: "flex", alignItems: "center", gap: 4 }}>All <ArrowRight size={12} /></Link></div>
            {upcoming === null ? <div style={{ padding: 16 }}><div className="sk" style={{ height: 40 }} /></div>
              : upcoming.length === 0 ? <div className="muted" style={{ padding: 16 }}>No confirmed meetings ahead.</div> : (
                <ul className="tt">{upcoming.map(b => <li key={b.booking_id}><span className="tm">{hhmm(b.start)}</span>
                  <span>{b.student_name}<span className="muted" style={{ display: "block" }}>{niceDate(b.date)} · {b.type}</span></span></li>)}</ul>
              )}
          </section>
        </div>
      </div>
    </>
  );
}

function Stat({ href, n, label, icon, d }: { href: string; n?: number; label: string; icon: React.ReactNode; d?: string }) {
  return (
    <Link href={href} className="stat">
      <span className="stat-l">{icon}{label}</span>
      {n === undefined ? <span className="sk" style={{ height: 26, width: 40 }} /> : <span className="stat-n">{n}</span>}
      <span className="stat-d">{d ?? " "}</span>
    </Link>
  );
}
