"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { PageHead, ErrorBox, Avatar } from "../ui";

export default function SettingsPage() {
  const [me, setMe] = useState<any>(null);
  const [email, setEmail] = useState("");
  const [fams, setFams] = useState<any[] | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setEmail(session?.user.email ?? "");
      if (session) { const t = await supabase.from("teachers").select("teacher_id,name").eq("auth_user_id", session.user.id).maybeSingle(); setMe(t.data); }
      const f = await supabase.from("families").select("family_id,father_name,mother_name,preferred_language,student_ids,code_status").order("family_id");
      if (f.error) setErr(f.error.message);
      setFams(f.data ?? []);
    })();
  }, []);
  const soon = "Coming soon: needs a school-office function on the server (requested)";
  return (
    <>
      <PageHead title="Settings" />
      <ErrorBox msg={err} />
      <div className="grid2">
        <section className="card"><h3 style={{ marginBottom: 12 }}>Profile</h3>
          <div className="row" style={{ marginBottom: 12 }}><Avatar name={me?.name} lg /><div><div style={{ fontWeight: 500 }}>{me?.name ?? "—"}</div><div className="muted">{email}</div></div></div>
          <dl className="kv"><dt>Teacher ID</dt><dd className="mono">{me?.teacher_id ?? "—"}</dd><dt>Password</dt><dd>Ask the school office to change it.</dd></dl>
        </section>
        <section className="card"><h3 style={{ marginBottom: 12 }}>Class</h3>
          <dl className="kv"><dt>School</dt><dd>Unique School System</dd><dt>Class</dt><dd>Grade 4 · A</dd><dt>Role</dt><dd>Class teacher</dd>
            <dt>Notifications</dt><dd className="muted">Email alerts start when real staff emails are set up.</dd></dl>
        </section>
      </div>
      <h2>Parent accounts</h2>
      <div className="toolbar">
        <span className="muted">{fams ? `${fams.length} families` : ""} · Phone numbers and PINs are never shown here.</span><span className="grow" />
        <button className="btn sm" disabled title={soon}>Create parent</button>
      </div>
      <div className="tablewrap"><table className="stacked">
        <thead><tr><th style={{ width: 90 }}>Family</th><th>Parents</th><th>Language</th><th>Login</th><th style={{ width: 210 }} className="num">Actions</th></tr></thead>
        <tbody>{(fams ?? []).map(f => (
          <tr key={f.family_id}>
            <td data-l="Family" className="mono">{f.family_id}</td>
            <td data-l="Parents">{[f.father_name, f.mother_name].filter(Boolean).join(" / ") || "—"}</td>
            <td data-l="Language">{f.preferred_language ?? "—"}</td>
            <td data-l="Login"><span className={String(f.code_status ?? "").toLowerCase() === "active" ? "pill green" : "pill grey"}>{f.code_status ?? "—"}</span></td>
            <td data-l="Actions" className="num"><span className="row" style={{ justifyContent: "flex-end" }}>
              <button className="btn sm" disabled title={soon}>Reset PIN</button><button className="btn sm" disabled title={soon}>Deactivate</button></span></td>
          </tr>))}</tbody>
      </table></div>
      <p className="muted" style={{ marginTop: 8 }}>Creating parents, resetting PINs and deactivating accounts need new server functions; these buttons switch on once the backend adds them.</p>
    </>
  );
}
