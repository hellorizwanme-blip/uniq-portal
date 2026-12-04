"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

const NAV = [
  ["/homework", "Homework & notices"],
  ["/marks", "Marks"],
  ["/meetings", "Meetings"],
  ["/messages", "Parent messages"],
  ["/reports", "Reports"],
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [teacher, setTeacher] = useState<{ teacher_id: string; name: string } | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (path === "/login") { setReady(true); return; }
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { router.replace("/login"); return; }
      const { data } = await supabase.from("teachers").select("teacher_id,name")
        .eq("auth_user_id", session.user.id).maybeSingle();
      if (!data) { await supabase.auth.signOut(); router.replace("/login?e=notteacher"); return; }
      setTeacher(data); setReady(true);
    })();
  }, [path, router]);

  if (path === "/login") return <main className="center">{children}</main>;
  if (!ready) return <main className="center">Loading…</main>;

  return (
    <div className="app">
      <nav>
        <strong>UniQ · Teacher</strong>
        {NAV.map(([href, label]) => (
          <Link key={href} href={href} className={path === href ? "on" : ""}>{label}</Link>
        ))}
        <span className="grow" />
        <span className="muted">{teacher?.name}</span>
        <button onClick={async () => { await supabase.auth.signOut(); router.replace("/login"); }}>Log out</button>
      </nav>
      <main>{children}</main>
    </div>
  );
}
