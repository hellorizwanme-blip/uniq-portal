"use client";
import { useEffect, useState } from "react";
import { HelpCircle } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { UText, ago, todayPK, niceDate, ErrorBox, PageHead, Empty } from "../ui";

const shift = (ymd: string, n: number) => { const d = new Date(ymd + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const pkDay = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" });
const ROUTE: Record<string, string> = {
  answer: "Lessons & homework", homework_help: "Homework help", report: "Learning reports", booking: "Meetings",
  digest: "Daily digest", safety: "Safety handoff", auth: "Login", auth_logout: "Logout", offtopic: "Off-topic", privacy: "Privacy",
};

export default function Insights() {
  const [days, setDays] = useState<{ d: string; n: number }[] | null>(null);
  const [topics, setTopics] = useState<[string, number][] | null>(null);
  const [kpi, setKpi] = useState<{ total: number; prev: number; cna: number; pass: number; cases: number; rating: number | null; ratings: number } | null>(null);
  const [unanswered, setUn] = useState<any[] | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      const t = todayPK();
      const from = shift(t, -27);
      const [rl, tc, rt, un] = await Promise.all([
        supabase.from("run_log").select("created_at,route,could_not_answer,is_test").gte("created_at", from + "T00:00:00+05:00").limit(5000),
        supabase.from("test_cases").select("result"),
        supabase.from("ratings").select("score,created_at").gte("created_at", from + "T00:00:00+05:00"),
        supabase.from("teacher_messages").select("id,created_at,message,status,students(name)").eq("topic", "not_in_material").order("created_at", { ascending: false }).limit(25),
      ]);
      const e = rl.error ?? tc.error ?? rt.error ?? un.error; if (e) setErr(e.message);
      const live = (rl.data ?? []).filter((r: any) => !r.is_test && !/^auth/.test(String(r.route ?? "")));
      const per: Record<string, number> = {};
      live.forEach((r: any) => { const d = pkDay(r.created_at); per[d] = (per[d] ?? 0) + 1; });
      const series = Array.from({ length: 28 }, (_, i) => { const d = shift(from, i); return { d, n: per[d] ?? 0 }; });
      setDays(series);
      const tp: Record<string, number> = {};
      live.forEach((r: any) => { const k = String(r.route ?? "other"); tp[k] = (tp[k] ?? 0) + 1; });
      setTopics(Object.entries(tp).sort((a, b) => b[1] - a[1]).slice(0, 8));
      const last14 = series.slice(14).reduce((s, x) => s + x.n, 0), prev14 = series.slice(0, 14).reduce((s, x) => s + x.n, 0);
      const cases = tc.data ?? [];
      const sc = (rt.data ?? []).map((x: any) => x.score).filter((x: any) => typeof x === "number");
      setKpi({
        total: last14, prev: prev14, cna: live.filter((r: any) => r.could_not_answer).length,
        pass: cases.filter((c: any) => c.result === "pass").length, cases: cases.length,
        rating: sc.length ? sc.reduce((a: number, b: number) => a + b, 0) / sc.length : null, ratings: sc.length,
      });
      setUn(un.data ?? []);
    })();
  }, []);

  const delta = kpi ? kpi.total - kpi.prev : 0;
  return (
    <>
      <PageHead title="Insights" sub="Parent questions to UniQ over the last 4 weeks. Test-runner traffic and logins are excluded." />
      <ErrorBox msg={err} />
      <div className="stats">
        <K l="Questions, last 14 days" n={kpi?.total} d={kpi ? `${delta >= 0 ? "+" : ""}${delta} vs previous 14 days` : ""} spark={days?.slice(14).map(x => x.n)} />
        <K l="Couldn't answer" n={kpi?.cna} d="Passed to you instead of guessing" />
        <K l="Test pass rate" n={kpi ? (kpi.cases ? Math.round(kpi.pass / kpi.cases * 100) : 0) : undefined} suffix="%" d={kpi ? `${kpi.pass} of ${kpi.cases} automated cases` : ""} />
        <K l="Average parent rating" n={kpi?.rating === null ? undefined : kpi ? Math.round(kpi.rating! * 10) / 10 : undefined} d={kpi ? (kpi.ratings ? `${kpi.ratings} ratings, out of 5` : "No ratings yet") : ""} empty={kpi?.rating === null} />
      </div>

      <div className="grid2">
        <section className="card flush"><div className="section-h">Questions per day</div>
          <div className="chart-box">{days ? <Line data={days} /> : <div className="sk" style={{ height: 180 }} />}</div></section>
        <section className="card flush"><div className="section-h">Top topics</div>
          {topics === null ? <div className="chart-box"><div className="sk" style={{ height: 180 }} /></div> : topics.length === 0 ? <p className="muted" style={{ padding: 16 }}>No questions yet.</p> : (
            <ul className="bars">{topics.map(([k, n]) => (
              <li key={k}><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ROUTE[k] ?? k}</span>
                <span className="tr"><span className="fl" style={{ width: `${(n / topics[0][1]) * 100}%`, display: "block" }} /></span><span className="n">{n}</span></li>))}</ul>
          )}</section>
      </div>

      <h2>Questions the AI couldn't answer</h2>
      {unanswered === null ? <div className="sk" style={{ height: 120 }} /> : unanswered.length === 0 ? (
        <Empty icon={<HelpCircle size={20} strokeWidth={1.5} />} title="None so far" text="When UniQ can't find an answer in the school's material, the question shows up here." />
      ) : (
        <div className="tablewrap"><table className="stacked">
          <thead><tr><th style={{ width: 110 }}>When</th><th style={{ width: 140 }}>Child</th><th>Question</th><th style={{ width: 90 }}>Status</th></tr></thead>
          <tbody>{unanswered.map(u => (
            <tr key={u.id} style={{ cursor: "pointer" }} onClick={() => location.assign(`/teacher/messages?id=${u.id}`)}>
              <td data-l="When" className="muted tnum">{ago(u.created_at)}</td><td data-l="Child">{u.students?.name ?? "—"}</td>
              <td data-l="Question"><UText as="span" text={String(u.message ?? "").slice(0, 140)} /></td>
              <td data-l="Status"><span className={u.status === "open" ? "pill teal" : "pill grey"}>{u.status === "open" ? "Open" : "Closed"}</span></td>
            </tr>))}</tbody>
        </table></div>
      )}
    </>
  );
}

function K({ l, n, d, suffix, spark, empty }: { l: string; n?: number; d: string; suffix?: string; spark?: number[]; empty?: boolean }) {
  return (
    <div className="stat">
      <span className="stat-l">{l}</span>
      {empty ? <span className="stat-n faint">—</span> : n === undefined ? <span className="sk" style={{ height: 26, width: 48 }} /> : <span className="stat-n">{n}{suffix}</span>}
      <span className="stat-d">{d || " "}</span>
      {spark && <Spark v={spark} />}
    </div>
  );
}
function Spark({ v }: { v: number[] }) {
  const w = 120, h = 24, max = Math.max(1, ...v);
  const pts = v.map((y, i) => `${(i / (v.length - 1)) * w},${h - (y / max) * (h - 2) - 1}`).join(" ");
  return <svg className="spark" width={w} height={h} aria-hidden="true"><polyline points={pts} fill="none" stroke="var(--teal)" strokeWidth="1.5" /></svg>;
}
function Line({ data }: { data: { d: string; n: number }[] }) {
  const W = 520, H = 180, P = { l: 28, r: 8, t: 8, b: 22 };
  const max = Math.max(4, ...data.map(x => x.n));
  const nice = Math.ceil(max / 4) * 4;
  const x = (i: number) => P.l + (i / (data.length - 1)) * (W - P.l - P.r);
  const y = (n: number) => P.t + (1 - n / nice) * (H - P.t - P.b);
  const path = data.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.n)}`).join("");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Questions per day, ${data[0].d} to ${data[data.length - 1].d}`}>
      {[0, .25, .5, .75, 1].map(f => <g key={f}><line x1={P.l} x2={W - P.r} y1={y(nice * f)} y2={y(nice * f)} stroke="var(--border)" />
        <text x={P.l - 6} y={y(nice * f) + 3} textAnchor="end">{Math.round(nice * f)}</text></g>)}
      <path d={`${path}L${x(data.length - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill="var(--teal)" opacity=".08" />
      <path d={path} fill="none" stroke="var(--teal)" strokeWidth="1.5" />
      {data.map((p, i) => i % 7 === 0 || i === data.length - 1 ? <text key={i} x={x(i)} y={H - 6} textAnchor="middle">{niceDate(p.d, { day: "numeric", month: "short" })}</text> : null)}
      {data.map((p, i) => <circle key={"c" + i} cx={x(i)} cy={y(p.n)} r="6" fill="transparent"><title>{niceDate(p.d)}: {p.n}</title></circle>)}
    </svg>
  );
}
