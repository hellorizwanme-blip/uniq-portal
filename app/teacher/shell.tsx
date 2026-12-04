"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import clsx from "clsx";
import {
  Home, BookOpen, ClipboardList, CalendarDays, MessageSquare, FileText, LogOut, ChevronsUpDown, Search,
  BarChart3, Settings, PanelLeftClose, PanelLeftOpen, Moon, Sun, Menu, CornerDownLeft, Plus, Eye, User,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { UIProvider } from "./ui";

type Counts = { msgs: number; reports: number; meetings: number };
type Teacher = { teacher_id: string; name: string; role?: string | null; subjects?: string | null };
const CountsCtx = createContext<{ counts: Counts | null; refreshCounts: () => void; openPalette: () => void }>({
  counts: null, refreshCounts: () => {}, openPalette: () => {},
});
export const useCounts = () => useContext(CountsCtx);
/** Signed-in teacher's role. Class teacher: everything. Subject teacher: own subjects only (the DB enforces this too). */
const TeacherCtx = createContext<{ isClass: boolean; subjects: string[]; role: string; canEdit: (subject?: string | null) => boolean }>({
  isClass: true, subjects: [], role: "", canEdit: () => true,
});
export const useTeacher = () => useContext(TeacherCtx);
const CLASS_ONLY = ["/teacher/reports"];  // messages: subject teachers see only those sent to them (DB rule)

type NavItem = { href: string; label: string; short: string; icon: any; badge?: keyof Counts; key: string; group: string };
const NAV: NavItem[] = [
  { href: "/teacher", label: "Today", short: "Today", icon: Home, key: "H", group: "Workspace" },
  { href: "/teacher/messages", label: "Messages", short: "Messages", icon: MessageSquare, badge: "msgs", key: "M", group: "Workspace" },
  { href: "/teacher/meetings", label: "Meetings", short: "Meetings", icon: CalendarDays, badge: "meetings", key: "T", group: "Workspace" },
  { href: "/teacher/reports", label: "Reports", short: "Reports", icon: FileText, badge: "reports", key: "R", group: "Workspace" },
  { href: "/teacher/homework", label: "Homework & notices", short: "Homework", icon: BookOpen, key: "W", group: "Class" },
  { href: "/teacher/marks", label: "Marks", short: "Marks", icon: ClipboardList, key: "K", group: "Class" },
  { href: "/teacher/insights", label: "Insights", short: "Insights", icon: BarChart3, key: "I", group: "Class" },
  { href: "/teacher/settings", label: "Settings", short: "Settings", icon: Settings, key: "S", group: "Account" },
];
const TABS = ["/teacher", "/teacher/messages", "/teacher/meetings", "/teacher/marks", "/teacher/homework"];

const initialsOf = (name?: string) =>
  (name ?? "?").replace(/^(Ms|Mr|Mrs|Miss|Dr)\.?\s+/i, "").split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase();

function useTheme() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  useEffect(() => {
    let t: any = null; try { t = localStorage.getItem("uniq_theme"); } catch {}
    if (t === "dark") { setTheme("dark"); document.documentElement.dataset.theme = "dark"; }
  }, []);
  const toggle = () => setTheme(t => {
    const n = t === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = n === "dark" ? "dark" : "";
    try { localStorage.setItem("uniq_theme", n); } catch {}
    return n;
  });
  return { theme, toggle };
}

function Profile({ name, role, onLogout, theme, toggleTheme }: { name?: string; role?: string; onLogout: () => void; theme: string; toggleTheme: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", h); document.addEventListener("keydown", k);
    return () => { document.removeEventListener("mousedown", h); document.removeEventListener("keydown", k); };
  }, []);
  return (
    <div className="profile" ref={ref}>
      <button className="profile-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)} aria-label={`Account: ${name ?? ""}`} data-tip={name}>
        <span className="avatar">{initialsOf(name)}</span>
        <span className="pname"><b>{name}</b><span>{role || "Teacher"}</span></span>
        <ChevronsUpDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <div className="profile-menu" role="menu">
          <div className="who">Signed in as <strong style={{ color: "var(--ink)", fontWeight: 500 }}>{name}</strong></div>
          <button className="menuitem" role="menuitem" onClick={() => { toggleTheme(); setOpen(false); }}>
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />} {theme === "dark" ? "Light theme" : "Dark theme"}
          </button>
          <Link className="menuitem" role="menuitem" href="/teacher/settings" onClick={() => setOpen(false)} style={{ textDecoration: "none" }}><User size={16} /> Profile & settings <kbd>G</kbd><kbd>S</kbd></Link>
          <button className="menuitem" role="menuitem" onClick={onLogout}><LogOut size={16} /> Log out</button>
        </div>
      )}
    </div>
  );
}

/* ---------- command palette ---------- */
type Cmd = { id: string; label: string; group: string; icon: any; hint?: string[]; run: () => void };
function Palette({ onClose, go, nav }: { onClose: () => void; go: (href: string) => void; nav: NavItem[] }) {
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const [people, setPeople] = useState<Cmd[]>([]);
  const inRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => { inRef.current?.focus(); }, []);
  useEffect(() => {
    (async () => {
      // Names and family IDs only (no phone numbers).
      const [s, f] = await Promise.all([
        supabase.from("students").select("student_id,name,family_id,class_section").order("name").limit(300),
        supabase.from("families").select("family_id,father_name,mother_name").order("family_id").limit(300),
      ]);
      const list: Cmd[] = [];
      (s.data ?? []).forEach((x: any) => list.push({ id: "s" + x.student_id, label: `${x.name} · ${x.family_id}${x.class_section ? " · " + x.class_section : ""}`, group: "Students", icon: User, run: () => go(`/teacher/marks`) }));
      (f.data ?? []).forEach((x: any) => list.push({ id: "f" + x.family_id, label: `${x.family_id} · ${[x.father_name, x.mother_name].filter(Boolean).join(" / ")}`, group: "Families", icon: User, run: () => go(`/teacher/messages?family=${x.family_id}`) }));
      setPeople(list);
    })();
  }, [go]);
  const base: Cmd[] = useMemo(() => [
    ...nav.map(n => ({ id: n.href, label: `Go to ${n.label}`, group: "Pages", icon: n.icon, hint: ["G", n.key], run: () => go(n.href) })),
    { id: "a1", label: "Add homework", group: "Actions", icon: Plus, hint: ["C"], run: () => go("/teacher/homework?new=1") },
    { id: "a2", label: "Release marks", group: "Actions", icon: Eye, run: () => go("/teacher/marks") },
    { id: "a3", label: "Open messages", group: "Actions", icon: MessageSquare, run: () => go("/teacher/messages") },
    { id: "a4", label: "Post a notice", group: "Actions", icon: Plus, run: () => go("/teacher/homework?notice=1") },
  ], [go, nav]);
  const items = useMemo(() => {
    const t = q.trim().toLowerCase();
    const all = t ? [...base, ...people] : base;
    return all.filter(c => !t || c.label.toLowerCase().includes(t)).slice(0, 40);
  }, [q, base, people]);
  useEffect(() => { setI(0); }, [q]);
  useEffect(() => { listRef.current?.querySelector(".cmdk-i.on")?.scrollIntoView({ block: "nearest" }); }, [i]);
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setI(v => Math.min(v + 1, items.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setI(v => Math.max(v - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); const c = items[i]; if (c) { c.run(); onClose(); } }
    else if (e.key === "Escape") { e.preventDefault(); onClose(); }
  };
  let lastGroup = "";
  return (
    <div className="cmdk-wrap" onMouseDown={onClose}>
      <div className="cmdk" role="dialog" aria-modal="true" aria-label="Command menu" onMouseDown={e => e.stopPropagation()}>
        <div className="cmdk-in"><Search size={16} aria-hidden="true" />
          <input ref={inRef} value={q} onChange={e => setQ(e.target.value)} onKeyDown={key} placeholder="Search pages, students, families or actions…"
            role="combobox" aria-expanded="true" aria-controls="cmdk-list" aria-activedescendant={items[i] ? "cmd-" + items[i].id : undefined} />
          <kbd>Esc</kbd>
        </div>
        <div className="cmdk-list" id="cmdk-list" role="listbox" ref={listRef}>
          {items.length === 0 && <div className="muted" style={{ padding: 16 }}>No results for “{q}”.</div>}
          {items.map((c, k) => {
            const head = c.group !== lastGroup ? <div className="cmdk-g" key={"g" + c.group}>{c.group}</div> : null;
            lastGroup = c.group;
            return [head,
              <button key={c.id} id={"cmd-" + c.id} role="option" aria-selected={k === i} className={clsx("cmdk-i", k === i && "on")}
                onMouseMove={() => setI(k)} onClick={() => { c.run(); onClose(); }}>
                <c.icon size={16} aria-hidden="true" /> {c.label}
                {c.hint && <span className="hint">{c.hint.map(h => <kbd key={h}>{h}</kbd>)}</span>}
              </button>];
          })}
        </div>
        <div className="cmdk-foot"><span><kbd>↑</kbd> <kbd>↓</kbd> move</span><span><kbd><CornerDownLeft size={10} /></kbd> open</span><span><kbd>G</kbd> then a letter to jump</span></div>
      </div>
    </div>
  );
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [ready, setReady] = useState(false);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [mini, setMini] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [palette, setPalette] = useState(false);
  const [loading, setLoading] = useState(0);
  const { theme, toggle } = useTheme();

  useEffect(() => { try { setMini(localStorage.getItem("uniq_mini") === "1"); } catch {} }, []);
  const toggleMini = () => setMini(m => { try { localStorage.setItem("uniq_mini", m ? "0" : "1"); } catch {} return !m; });

  useEffect(() => {
    if (path === "/teacher/login") { setReady(true); return; }
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { router.replace("/teacher/login"); return; }
      const { data } = await supabase.from("teachers").select("teacher_id,name,role,subjects")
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
      n(supabase.from("bookings").select("*", { count: "exact", head: true }).eq("status", "Requested").eq("teacher_id", teacher?.teacher_id ?? "")),
    ]);
    setCounts({ msgs, reports, meetings });
  }, [teacher]);
  useEffect(() => { if (ready && path !== "/teacher/login") refreshCounts(); }, [ready, path, refreshCounts]);

  // thin top progress bar on route change
  useEffect(() => { setDrawer(false); setLoading(30); const t1 = setTimeout(() => setLoading(100), 180); const t2 = setTimeout(() => setLoading(0), 520); return () => { clearTimeout(t1); clearTimeout(t2); }; }, [path]);

  const go = useCallback((href: string) => router.push(href), [router]);

  // keyboard: ⌘K / Ctrl+K / "/" palette, G-then-letter navigation, C create
  useEffect(() => {
    if (path === "/teacher/login") return;
    let gAt = 0;
    const typing = (t: EventTarget | null) => {
      const el = t as HTMLElement | null;
      return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
    };
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette(p => !p); return; }
      if (typing(e.target) || e.metaKey || e.ctrlKey || e.altKey || palette) return;
      if (e.key === "/") { e.preventDefault(); setPalette(true); return; }
      const k = e.key.toUpperCase();
      if (Date.now() - gAt < 1200) {
        const n = NAV.find(x => x.key === k);
        gAt = 0;
        if (n) { e.preventDefault(); router.push(n.href); }
        return;
      }
      if (k === "G") { gAt = Date.now(); return; }
      if (k === "C" && !path.startsWith("/teacher/messages")) { e.preventDefault(); router.push("/teacher/homework?new=1"); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [path, router, palette]);

  const logout = async () => { await supabase.auth.signOut(); router.replace("/"); };

  if (path === "/teacher/login") return <UIProvider>{children}</UIProvider>;
  if (!ready) return (
    <div className="app">
      <aside className="sidebar" aria-hidden="true"><div className="brand"><span className="mark">Q</span></div>
        {Array.from({ length: 7 }).map((_, i) => <div key={i} className="sk" style={{ height: 22, margin: "6px 8px" }} />)}</aside>
      <main className="content"><div className="page" aria-busy="true"><span className="sr">Loading…</span>
        <div className="sk" style={{ height: 22, width: 180, marginBottom: 20 }} /><div className="sk" style={{ height: 96, marginBottom: 16 }} /><div className="sk" style={{ height: 240 }} /></div></main>
    </div>
  );

  const isClass = !teacher?.role || /^class teacher/i.test(teacher.role);
  const subjects = String(teacher?.subjects ?? "").split(/[,\s]+/).map(s => s.trim().toUpperCase()).filter(Boolean);
  const tctx = { isClass, subjects, role: teacher?.role ?? "", canEdit: (s?: string | null) => isClass || subjects.includes(String(s ?? "").toUpperCase()) };
  const nav = NAV.filter(n => isClass || !CLASS_ONLY.includes(n.href));
  const isOn = (href: string) => href === "/teacher" ? path === "/teacher" : path.startsWith(href);
  const current = NAV.find(n => isOn(n.href));
  const badge = (k?: keyof Counts) => k && counts && counts[k] > 0
    ? <span className="badge" aria-label={`${counts[k]} waiting`}>{counts[k] > 99 ? "99+" : counts[k]}</span> : null;
  const full = path.startsWith("/teacher/messages");
  let lastGroup = "";

  return (
    <UIProvider>
      <TeacherCtx.Provider value={tctx}>
      <CountsCtx.Provider value={{ counts, refreshCounts, openPalette: () => setPalette(true) }}>
        <div className={clsx("app", mini && "mini", drawer && "drawer")}>
          {loading > 0 && <div className="progress" style={{ width: loading + "%", opacity: loading === 100 ? 0 : 1 }} aria-hidden="true" />}
          {drawer && <div className="scrim" onClick={() => setDrawer(false)} />}
          <aside className="sidebar" aria-label="Main">
            <div className="ws" data-tip="Unique School System · Grade 4 · A">
              <span className="mark">Q</span>
              <span className="ws-t"><b>Unique School System</b><span>Grade 4 · A{!isClass && subjects.length ? ` · ${subjects.join(", ")}` : ""}</span></span>
            </div>
            <button className="side-search" onClick={() => setPalette(true)} aria-label="Search (Ctrl+K)" data-tip="Search  ⌘K">
              <Search size={14} aria-hidden="true" /><span>Search</span><kbd>⌘K</kbd>
            </button>
            <nav>
              {nav.map(n => {
                const head = n.group !== lastGroup ? <div className="navgroup" key={"g" + n.group}>{n.group}</div> : null;
                lastGroup = n.group;
                return [head,
                  <Link key={n.href} href={n.href} className={clsx("navlink", isOn(n.href) && "on")} aria-current={isOn(n.href) ? "page" : undefined}
                    data-tip={`${n.label}  G ${n.key}`} aria-label={mini ? n.label : undefined}>
                    <n.icon size={16} strokeWidth={1.5} aria-hidden="true" /> <span className="lbl">{n.label}</span> {badge(n.badge)}
                  </Link>];
              })}
            </nav>
            <div className="spacer" />
            <Profile name={teacher?.name} role={teacher?.role ?? ""} onLogout={logout} theme={theme} toggleTheme={toggle} />
            <button className="navlink collapse-btn" style={{ border: 0, background: "none", font: "inherit", cursor: "pointer" }} onClick={toggleMini}
              aria-label={mini ? "Expand sidebar" : "Collapse sidebar"} data-tip={mini ? "Expand" : "Collapse"}>
              {mini ? <PanelLeftOpen size={16} strokeWidth={1.5} /> : <PanelLeftClose size={16} strokeWidth={1.5} />}<span className="lbl">Collapse</span>
            </button>
          </aside>

          <main className="content">
            <header className="topbar">
              <button className="btn ghost sm icon menu-btn" onClick={() => setDrawer(true)} aria-label="Open menu"><Menu size={16} /></button>
              <nav className="crumbs" aria-label="Breadcrumb">
                <Link href="/teacher" className="hide-sm">Teacher</Link><span className="sep hide-sm">/</span>
                <span className="cur">{current?.label ?? "Today"}</span>
                <span id="crumb-extra" />
              </nav>
              <span className="grow" />
              <button className="btn sm ghost" onClick={() => setPalette(true)} aria-label="Search (Ctrl+K)" data-tip="Search  ⌘K">
                <Search size={14} /> <span className="hide-sm">Search</span> <kbd className="hide-sm">/</kbd>
              </button>
            </header>
            <div className={clsx("page", full && isClass && "full")}>
              {!isClass && CLASS_ONLY.some(h => path.startsWith(h))
                ? <div className="card empty"><strong>Only the class teacher can open this page</strong><span>Progress reports are written and approved by the class teacher of Grade 4 · A.</span><Link href="/teacher" className="btn sm">Back to Today</Link></div>
                : children}
            </div>
          </main>

          <nav className="tabbar" aria-label="Main">
            {nav.filter(n => TABS.includes(n.href)).map(n => (
              <Link key={n.href} href={n.href} className={clsx("tab", isOn(n.href) && "on")} aria-current={isOn(n.href) ? "page" : undefined}>
                <n.icon size={20} strokeWidth={1.5} aria-hidden="true" />{n.short}{badge(n.badge)}
              </Link>
            ))}
          </nav>
          {palette && <Palette onClose={() => setPalette(false)} go={go} nav={nav} />}
        </div>
      </CountsCtx.Provider>
      </TeacherCtx.Provider>
    </UIProvider>
  );
}
