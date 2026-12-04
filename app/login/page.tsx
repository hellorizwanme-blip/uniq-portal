"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState(
    typeof window !== "undefined" && location.search.includes("notteacher")
      ? "This account is not linked to a teacher." : ""
  );
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setErr(error.message); else router.replace("/");
  }

  return (
    <form onSubmit={submit} className="card">
      <h1>UniQ Teacher Portal</h1>
      <p><input type="email" placeholder="School email" value={email} onChange={e => setEmail(e.target.value)} required /></p>
      <p><input type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} required /></p>
      {err && <p className="err">{err}</p>}
      <button className="primary" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}
