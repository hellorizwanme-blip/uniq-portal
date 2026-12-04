"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { ErrorBox } from "../ui";

function friendly(m: string) {
  if (/invalid login credentials/i.test(m)) return "That email and password don't match. Please check and try again.";
  if (/email not confirmed/i.test(m)) return "This account hasn't been confirmed yet. Please ask the school office.";
  if (/fetch|network/i.test(m)) return "Can't reach the server. Check your internet connection and try again.";
  return m;
}

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(location.search).get("e") === "notteacher")
      setErr("This account is not linked to a teacher. Please ask the school office to link your email to your teacher record.");
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setErr(friendly(error.message)); else router.replace("/teacher");
  }

  return (
    <div className="login-wrap">
      <form onSubmit={submit} className="card login">
        <span className="mark lg" aria-hidden="true">Q</span>
        <h1>UniQ · Teacher</h1>
        <p className="muted" style={{ fontSize: 14, marginBottom: 20 }}>Sign in with your school email.</p>
        <ErrorBox msg={err} />
        <label className="field"><span>School email</span>
          <input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required />
        </label>
        <label className="field"><span>Password</span>
          <input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required />
        </label>
        <button className="btn primary" style={{ width: "100%", marginTop: 6 }} disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        <p className="muted" style={{ fontSize: 14, marginTop: 16, textAlign: "center" }}>
          Are you a parent? <a href="/parent">Open the parent chat</a>
        </p>
      </form>
    </div>
  );
}
