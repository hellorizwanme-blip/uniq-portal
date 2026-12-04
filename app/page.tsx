import Link from "next/link";
import { MessageCircle, GraduationCap, ShieldCheck, ChevronRight } from "lucide-react";

export const metadata = { title: "UniQ · Unique School System" };

// One front door for both apps. Each side keeps its own login:
// parents use their registered WhatsApp number + PIN, teachers use school email + password.
export default function Welcome() {
  return (
    <main className="welcome">
      <div className="box">
        <div className="row" style={{ marginBottom: 24 }}><span className="mark lg" aria-hidden="true">Q</span>
          <div><div style={{ fontWeight: 600, fontSize: 16 }}>UniQ</div><div className="muted">Unique School System · Grade 4 · A pilot</div></div></div>
        <h1 style={{ fontSize: 24, marginBottom: 6 }}>Who's signing in?</h1>
        <p className="muted" style={{ fontSize: 14, marginBottom: 20 }}>Accounts are created by the school office. There is no public sign-up.</p>
        <div style={{ display: "grid", gap: 8 }}>
          <Link href="/parent" className="door">
            <span className="ic"><MessageCircle size={18} strokeWidth={1.5} aria-hidden="true" /></span>
            <span><strong style={{ display: "block", fontWeight: 500 }}>I'm a parent</strong>
              <span className="muted">Homework, lessons, reports and meetings. WhatsApp number + PIN.</span></span>
            <ChevronRight size={16} className="arr" aria-hidden="true" />
          </Link>
          <Link href="/teacher/login" className="door">
            <span className="ic"><GraduationCap size={18} strokeWidth={1.5} aria-hidden="true" /></span>
            <span><strong style={{ display: "block", fontWeight: 500 }}>I'm a teacher</strong>
              <span className="muted">Messages, reports, meetings, marks and homework. School email.</span></span>
            <ChevronRight size={16} className="arr" aria-hidden="true" />
          </Link>
        </div>
        <p className="muted" style={{ marginTop: 24, display: "flex", gap: 8, alignItems: "center" }}>
          <ShieldCheck size={14} aria-hidden="true" /> Private · Teacher-approved · Sources shown
        </p>
      </div>
    </main>
  );
}
