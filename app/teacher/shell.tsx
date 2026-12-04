"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import clsx from "clsx";
import { Home, BookOpen, ClipboardList, CalendarDays, MessageSquare, FileText, LogOut, ChevronDown } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { UIProvider } from "./ui";

type Counts = { msgs: number; reports: number; meetings: number };
const CountsCtx = createContext<{ counts: Counts | null; refreshCounts: () => void }>({ counts: null, refreshCounts: () => {} });
export const useCounts = () => useContext(CountsCtx);

const NAV: { href: string; label: string; short: string; icon: any; badge?: keyof Counts }[] = [
  { href: "/teacher", label: "Today", short: "Today", icon: Home },
  { href: "/teacher/messages", label: "Parent messages", short: "Messages", icon: MessageSquare, badge: "msgs" },
  { href: "/teacher/reports", label: "Reports", short: "Reports", icon: FileText, badge: "reports" },
  { href: "/teacher/meetings", label: "Meetings", short: "Meetings", icon: CalendarDays, badge: "meetings" },
  { href: "/teacher/marks", label: "Marks", short: "Marks", icon: ClipboardList },
  { href: "/teacher/homework", label: "Homework & notices", short: "Homework", icon: BookOpen },
];

function Brand() {
  return <Link href="/teacher" className="brand"><span className="mark">Q</span><span>UniQ <small>· Teacher</small></span></Link>;
}

function Profile({ name, onLogout }: { name?: string; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", h); document.addEventListener("keydown", k);
    return () => { document.removeEventListener("mousedown", h); document.removeEventListener("keydown", k); };
  }, []);
  const initials = (name ?? "?").replace(/^(Ms|Mr|Mrs|Miss|Dr)\.?\s+/i, "").split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div className="profile" ref={ref}>
      <button className="profile-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)} aria-label={`Account: ${name ?? ""}`}>
        <span className="avatar">{initials}</span>
        <span className="pname" style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 14, fontWeight: 600 }}>{name}</span>
        <ChevronDown size={16} />
      </button>
      {open && (
        <div className="profile-menu" role="menu">
          <div className="who">Signed in as<br /><strong style={{ color: "var(--ink)" }}>{name}</strong></div>
          <button className="menuitem" role="menuitem" onClick={onLogout}><LogOut size={18} /> Log out</button>
        </div>
      )}
    </div>
  );
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [teacher, setTeacher] = useState<{ teacher_id: string; name: string } | null>(null);
  const [ready, setReady] = useState(false);
  const [counts, setCounts] = useState<Counts | null>(null);

  useEffect(() => {
    if (path === "/teacher/login") { setReady(true); return; }
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { router.replace("/teacher/login"); return; }
      const { data } = await supabase.from("teachers").select("teacher_id,name")
        .eq("auth_user_id", session.user.id).maybeSingle();
      if (!data) { await supabase.auth.signOut(); router.replace("/teacher/login?e=notteacher"); return; }
      setTeacher(data); setReady(true);
    })();
  }, [path, router]);

  const refreshCounts = useCallback(async () => {
    const n = async (q: any) => (await q).count ?? 0;
    const [msgs, reports, meetings] = await Promise.all([
      n(supabase.from("teacher_messages").select("*", { count: "exact", head: true }).eq("status", "open")),
      n(supabase.from("report_requests").select("*", { count: "exact", head: true }).eq("status", "Pending")),
      n(supabase.from("bookings").select("*", { count: "exact", head: true }).eq("status", "Requested")),
    ]);
    setCounts({ msgs, reports, meetings });
  }, []);
  useEffect(() => { if (ready && path !== "/teacher/login") refreshCounts(); }, [ready, path, refreshCounts]);

  const logout = async () => { await supabase.auth.signOut(); router.replace("/teacher/login"); };

  if (path === "/teacher/login") return <UIProvider>{children}</UIProvider>;
  if (!ready) return (
    <div className="login-wrap"><div className="row muted" aria-live="polite"><span className="mark">Q</span> Loading…</div></div>
  );

  const isOn = (href: string) => href === "/teacher" ? path === "/teacher" : path.startsWith(href);
  const badge = (k?: keyof Counts) => k && counts && counts[k] > 0
    ? <span className="badge" aria-label={`${counts[k]} waiting`}>{counts[k] > 99 ? "99+" : counts[k]}</span> : null;

  return (
    <UIProvider>
      <CountsCtx.Provider value={{ counts, refreshCounts }}>
        <div className="app">
          <aside className="sidebar" aria-label="Main">
            <Brand />
            <nav>
              {NAV.map(n => (
                <Link key={n.href} href={n.href} className={clsx("navlink", isOn(n.href) && "on")} aria-current={isOn(n.href) ? "page" : undefined}>
                  <n.icon size={20} aria-hidden="true" /> {n.label} {badge(n.badge)}
                </Link>
              ))}
            </nav>
            <div className="spacer" />
            <Profile name={teacher?.name} onLogout={logout} />
          </aside>

          <header className="topbar"><Brand /><Profile name={teacher?.name} onLogout={logout} /></header>

          <main className="content"><div className="page">{children}</div></main>

          <nav className="tabbar" aria-label="Main">
            {NAV.map(n => (
              <Link key={n.href} href={n.href} className={clsx("tab", isOn(n.href) && "on")} aria-current={isOn(n.href) ? "page" : undefined}>
                <n.icon size={22} aria-hidden="true" />{n.short}{badge(n.badge)}
              </Link>
            ))}
          </nav>
        </div>
      </CountsCtx.Provider>
    </UIProvider>
  );
}
