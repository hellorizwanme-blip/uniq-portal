"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function Home() {
  const [c, setC] = useState({ msgs: 0, reports: 0, meetings: 0 });
  useEffect(() => {
    (async () => {
      const n = async (q: any) => (await q).count ?? 0;
      setC({
        msgs: await n(supabase.from("teacher_messages").select("*", { count: "exact", head: true }).eq("status", "open")),
        reports: await n(supabase.from("report_requests").select("*", { count: "exact", head: true }).eq("status", "Pending")),
        meetings: await n(supabase.from("bookings").select("*", { count: "exact", head: true }).eq("status", "Requested")),
      });
    })();
  }, []);
  return (
    <>
      <h1>Today</h1>
      <div className="card"><Link href="/messages">{c.msgs} open parent messages</Link></div>
      <div className="card"><Link href="/reports">{c.reports} reports waiting for approval</Link></div>
      <div className="card"><Link href="/meetings">{c.meetings} meeting requests</Link></div>
    </>
  );
}
