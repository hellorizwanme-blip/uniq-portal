"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { supabase } from "@/lib/supabase";
import { ErrorBox } from "../ui";
import LoginArt from "./art";

function friendly(m: string) {
  if (/invalid login credentials/i.test(m)) return "That email and password don't match. Please check and try again.";
  if (/email not confirmed/i.test(m)) return "This account hasn't been confirmed yet. Please ask the school office.";
  if (/fetch|network/i.test(m)) return "Can't reach the server. Check your internet connection and try again.";
  return m;
}

export default function Login() {
  const router = useRouter();
  const [role, setRole] = useState<"parent" | "teacher">("teacher");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState(["", "", "", ""]);
  const [err, setErr] = useState("");
  const [hint, setHint] = useState("");
  const [busy, setBusy] = useState(false);
  const pins = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    const p = new URLSearchParams(location.search);
    if (p.get("e") === "notteacher")
      setErr("This account is not linked to a teacher. Please ask the school office to link your email to your teacher record.");
    if (p.get("role") === "parent") { location.replace("/parent"); return; }
  }, []);
  useEffect(() => { setErr(""); setHint(""); if (role === "parent") location.assign("/parent"); }, [role]);  // one parent login: /parent

  async function submitTeacher(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setErr(friendly(error.message)); else router.replace("/teacher");
  }

  // Parents never use Supabase Auth: the number + PIN is sent INTO the chat as "0300-0000001 1409".
  // We hand it to /parent for one page load only (sessionStorage, deleted on read).
  function submitParent(e?: React.FormEvent) {
    e?.preventDefault(); setErr("");
    const d = phone.replace(/\D/g, "").replace(/^0/, "");
    const code = pin.join("");
    if (!/^3\d{9}$/.test(d)) { setErr("Enter the 10-digit mobile number after +92, e.g. 300 1234567."); return; }
    if (!/^\d{4}$/.test(code)) { setErr("Enter your 4-digit PIN."); pins.current[Math.min(code.length, 3)]?.focus(); return; }
    setBusy(true);
    try { sessionStorage.setItem("uniq_handoff", JSON.stringify({ d, pin: code })); } catch {}
    location.assign("/parent");
  }
  const setDigit = (i: number, v: string) => {
    v = v.replace(/\D/g, "");
    if (v.length > 1) { const all = v.slice(0, 4).split(""); setPin([0, 1, 2, 3].map(k => all[k] ?? "")); pins.current[Math.min(all.length, 3)]?.focus(); return; }
    setPin(p => { const n = [...p]; n[i] = v; return n; });
    if (v && i < 3) pins.current[i + 1]?.focus();
  };

  return (
    <div className="auth">
      <div className="auth-form">
        <div className="row"><span className="mark lg pulse">Q</span><span style={{ fontWeight: 600 }}>UniQ</span><span className="muted">· Unique School System</span></div>
        <div className="inner">
          <h1>Sign in to UniQ</h1>
          <p className="lead">Grade 4 · A pilot. Accounts are created by the school office.</p>
          <div className={clsx("seg role", role === "teacher" && "t")} role="tablist" aria-label="I am a">
            <span className="thumb" aria-hidden="true" />
            <button type="button" role="tab" aria-selected={role === "parent"} className={clsx(role === "parent" && "on")} onClick={() => setRole("parent")}>Parent</button>
            <button type="button" role="tab" aria-selected={role === "teacher"} className={clsx(role === "teacher" && "on")} onClick={() => setRole("teacher")}>Teacher</button>
          </div>
          <div style={{ height: 20 }} />
          <ErrorBox msg={err} />

          {role === "teacher" ? (
            <form onSubmit={submitTeacher} noValidate>
              <label className="field"><span>School email</span>
                <input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required placeholder="name@school.edu.pk" />
              </label>
              <label className="field"><span className="row">Password<span className="grow" />
                <button type="button" className="linkbtn" onClick={() => setHint("Ask the school office to reset your password.")}>Forgot password?</button></span>
                <input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required />
                {hint && <div className="help" role="status">{hint}</div>}
              </label>
              <button className="btn primary" disabled={busy || !email || !password}>{busy && <span className="spinner" />}{busy ? "Signing in…" : "Sign in"}</button>
            </form>
          ) : (
            <form onSubmit={submitParent} noValidate>
              <label className="field"><span>WhatsApp number</span>
                <div className="phone"><span className="cc">+92</span>
                  <input inputMode="numeric" autoComplete="tel-national" placeholder="300 1234567" value={phone} aria-label="WhatsApp number after +92"
                    onChange={e => { let d = e.target.value.replace(/\D/g, "").replace(/^0/, "").slice(0, 10); setPhone(d.length > 3 ? d.slice(0, 3) + " " + d.slice(3) : d); if (d.length === 10) pins.current[0]?.focus(); }} />
                </div>
              </label>
              <div className="field" role="group" aria-labelledby="pin-l" style={{ marginBottom: 16, fontSize: 13, fontWeight: 500, color: "var(--ink-2)" }}>
                <span className="row" id="pin-l">4-digit PIN<span className="grow" />
                  <button type="button" className="linkbtn" onClick={() => setHint("For your child's safety, PINs are only reset by the school office. Please call the office.")}>Forgot PIN? Call office</button></span>
                <div className="pinrow" style={{ marginTop: 6 }}>
                  {pin.map((v, i) => (
                    <input key={i} ref={el => { pins.current[i] = el; }} inputMode="numeric" autoComplete="off" maxLength={i === 0 ? 4 : 1} value={v} aria-label={`PIN digit ${i + 1}`}
                      onChange={e => setDigit(i, e.target.value)}
                      onKeyDown={e => { if (e.key === "Backspace" && !v && i > 0) { pins.current[i - 1]?.focus(); setDigit(i - 1, ""); } }} />
                  ))}
                </div>
                {hint && <div className="help" role="status">{hint}</div>}
              </div>
              <button className="btn primary" disabled={busy}>{busy && <span className="spinner" />}{busy ? "Opening chat…" : "Continue to chat"}</button>
              <p className="help" style={{ marginTop: 10 }}>Your number and PIN are checked inside the UniQ chat. Your PIN is never shown.</p>
            </form>
          )}
        </div>
        <div className="foot"><span>Unique School System</span><span>·</span><a href="/parent#privacy" onClick={e => { e.preventDefault(); setHint("UniQ hides names, numbers and PINs before the AI sees a message. Reports are teacher-approved and every answer shows its source."); }}>Privacy</a><span>·</span><a href="/">Home</a></div>
      </div>
      <div className="auth-art">
        <h2>Every parent question answered, and every concern reaches the teacher.</h2>
        <LoginArt role={role} />
      </div>
    </div>
  );
}
