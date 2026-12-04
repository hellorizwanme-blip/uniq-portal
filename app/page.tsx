import Link from "next/link";
import { MessageCircle, GraduationCap, ShieldCheck } from "lucide-react";

export const metadata = { title: "UniQ · Unique School System" };

// One front door for both apps. Each side keeps its own login:
// parents use their registered WhatsApp number + PIN, teachers use school email + password.
export default function Welcome() {
  return (
    <div className="login-wrap">
      <div className="card login" style={{ maxWidth: 460 }}>
        <span className="mark lg" aria-hidden="true">Q</span>
        <h1>UniQ</h1>
        <p className="muted" style={{ fontSize: 14, marginBottom: 20 }}>
          by Unique School System · Grade 4A pilot
        </p>

        <div style={{ display: "grid", gap: 12 }}>
          <Link href="/parent" className="card" style={{ display: "flex", gap: 14, alignItems: "center", textDecoration: "none", color: "inherit" }}>
            <MessageCircle size={28} aria-hidden="true" />
            <span>
              <strong style={{ display: "block" }}>I'm a parent</strong>
              <span className="muted" style={{ fontSize: 14 }}>Homework, lessons, reports and meetings. Sign in with your WhatsApp number and PIN.</span>
            </span>
          </Link>
          <Link href="/teacher/login" className="card" style={{ display: "flex", gap: 14, alignItems: "center", textDecoration: "none", color: "inherit" }}>
            <GraduationCap size={28} aria-hidden="true" />
            <span>
              <strong style={{ display: "block" }}>I'm a teacher</strong>
              <span className="muted" style={{ fontSize: 14 }}>Messages, reports, meetings, marks and homework. Sign in with your school email.</span>
            </span>
          </Link>
        </div>

        <p className="muted" style={{ fontSize: 13, marginTop: 20, display: "flex", gap: 8, alignItems: "center", justifyContent: "center" }}>
          <ShieldCheck size={16} aria-hidden="true" /> Private · Teacher-approved · Sources shown
        </p>
        <p className="muted" style={{ fontSize: 13, marginTop: 4, textAlign: "center" }}>
          No account? Accounts are created by the school office.
        </p>
      </div>
    </div>
  );
}
