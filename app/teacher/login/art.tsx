"use client";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Check, Send, Inbox, Eye } from "lucide-react";

/* Decorative product animation for the sign-in page. No real data. */

type B = { k: "me" | "ai" | "sys" | "typing"; node: React.ReactNode; id: number };
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

function useVisible() {
  const [v, setV] = useState(true);
  useEffect(() => {
    const h = () => setV(!document.hidden);
    document.addEventListener("visibilitychange", h); return () => document.removeEventListener("visibilitychange", h);
  }, []);
  return v;
}
function useReduced() {
  const [r, setR] = useState(false);
  useEffect(() => { const m = matchMedia("(prefers-reduced-motion: reduce)"); setR(m.matches); const h = () => setR(m.matches); m.addEventListener("change", h); return () => m.removeEventListener("change", h); }, []);
  return r;
}

const SCRIPTS = [
  { hw: "Kal ka homework kya hai?", hwReply: "Kal ke liye 2 kaam hain:", help: "Fractions mein madad kaise karoon?", worry: "Mera beta class ke ek larke se pareshan hai", worryReply: "Main ne yeh Ms. Sadia Rehman ko bhej diya hai. Woh yahin jawab dengi." },
  { hw: "What's tomorrow's homework?", hwReply: "Two items for tomorrow:", help: "How do I help with fractions?", worry: "My son is upset about a boy in class", worryReply: "I've sent this to Ms. Sadia Rehman. She'll reply here." },
];

export default function LoginArt({ role }: { role: "parent" | "teacher" }) {
  const visible = useVisible();
  const reduced = useReduced();
  const visRef = useRef(visible); visRef.current = visible;
  const [bubbles, setBubbles] = useState<B[]>([]);
  const [typed, setTyped] = useState("");
  const [inbox, setInbox] = useState<"off" | "new" | "done">("off");
  const [toast, setToast] = useState(false);
  const [week, setWeek] = useState(0);
  const [strip, setStrip] = useState(0);
  // teacher view
  const [rows, setRows] = useState(0);
  const [reply, setReply] = useState("");
  const [rel, setRel] = useState(false);

  // parent loop
  useEffect(() => {
    if (reduced || role !== "parent") return;
    let alive = true, id = 0, lang = 0;
    const gate = async (ms: number) => { await wait(ms); while (alive && !visRef.current) await wait(300); return alive; };
    const add = (k: B["k"], node: React.ReactNode) => setBubbles(b => [...b.filter(x => x.k !== "typing"), { k, node, id: ++id }].slice(-6));
    const type = async (s: string) => { for (let i = 1; i <= s.length; i++) { if (!(await gate(55))) return false; setTyped(s.slice(0, i)); } await gate(250); setTyped(""); return true; };
    (async () => {
      while (alive) {
        const S = SCRIPTS[lang++ % 2];
        setBubbles([]); setInbox("off"); setToast(false); setStrip(0);
        if (!(await gate(600))) return;
        if (!(await type(S.hw))) return; add("me", S.hw);
        if (!(await gate(400))) return; add("typing", null);
        if (!(await gate(1100))) return;
        add("ai", <>{S.hwReply}<div className="hw"><span>Maths · p. 42, Q1–5</span></div><div className="hw"><span>English · Spelling list 7</span></div><span className="src">Source · Homework diary</span></>);
        if (!(await gate(1800))) return;
        if (!(await type(S.help))) return; add("me", S.help);
        if (!(await gate(400))) return; add("typing", null);
        if (!(await gate(1000))) return;
        add("ai", <>Try fraction strips: fold a paper strip into 4 equal parts and shade 3. Ask: how many parts are shaded out of all parts?<div className="strip">{[0, 1, 2, 3].map(i => <span key={i} className={clsx(i < 3 && "f")} />)}</div><span className="src">Source · Maths lesson plan</span></>);
        for (let i = 1; i <= 3; i++) { if (!(await gate(300))) return; setStrip(i); }
        setWeek(0);
        for (let i = 0; i <= 24; i++) { if (!(await gate(40))) return; setWeek(Math.round(148 * i / 24)); }
        if (!(await gate(1400))) return;
        if (!(await type(S.worry))) return; add("me", S.worry);
        if (!(await gate(400))) return; add("typing", null);
        if (!(await gate(1000))) return; add("ai", S.worryReply);
        setInbox("new");
        if (!(await gate(500))) return; add("sys", <>Sent to teacher · Ms. Sadia Rehman</>);
        if (!(await gate(1800))) return; setInbox("done");
        if (!(await gate(700))) return; setToast(true);
        if (!(await gate(2600))) return;
      }
    })();
    return () => { alive = false; };
  }, [role, reduced]);

  // teacher loop
  useEffect(() => {
    if (reduced || role !== "teacher") return;
    let alive = true;
    const gate = async (ms: number) => { await wait(ms); while (alive && !visRef.current) await wait(300); return alive; };
    (async () => {
      while (alive) {
        setRows(0); setReply(""); setRel(false);
        for (let i = 1; i <= 4; i++) { if (!(await gate(500))) return; setRows(i); }
        if (!(await gate(900))) return;
        const s = "Thank you for telling me. I'll speak with both boys today.";
        for (let i = 1; i <= s.length; i++) { if (!(await gate(40))) return; setReply(s.slice(0, i)); }
        if (!(await gate(1200))) return; setRel(true);
        if (!(await gate(3200))) return;
      }
    })();
    return () => { alive = false; };
  }, [role, reduced]);

  // reduced motion: one static frame
  const P = reduced ? SCRIPTS[1] : null;
  const staticParent: B[] = P ? [
    { k: "me", id: 1, node: P.hw },
    { k: "ai", id: 2, node: <>{P.hwReply}<div className="hw"><span>Maths · p. 42, Q1–5</span></div><div className="hw"><span>English · Spelling list 7</span></div><span className="src">Source · Homework diary</span></> },
    { k: "me", id: 3, node: P.worry }, { k: "ai", id: 4, node: P.worryReply }, { k: "sys", id: 5, node: "Sent to teacher · Ms. Sadia Rehman" },
  ] : [];
  const shown = reduced ? staticParent : bubbles;
  const inb = reduced ? "done" : inbox;
  const tRows = reduced ? 4 : rows, tReply = reduced ? "Thank you for telling me. I'll speak with both boys today." : reply, tRel = reduced || rel;

  const ROWS = [
    { n: "Ahmed Raza", t: "Bullying", u: true, p: "My son is upset about a boy in class" },
    { n: "Maira Khan", t: "Question the AI couldn't answer", p: "Is the science fair still on Friday?" },
    { n: "Bilal Ahmed", t: "Health", u: true, p: "Ali had a fever last night, he may be tired" },
    { n: "Sana Malik", t: "Report", p: "Could I see Hira's learning report?" },
  ];

  return (
    <div className="stage" aria-hidden="true">
      <div className={clsx("layer", role !== "parent" && "hide")}>
        <div className="mock mock-chat">
          <div className="mock-h"><span className="mark">Q</span><b style={{ fontWeight: 600 }}>UniQ</b><span className="muted">· Grade 4 · A</span><span className="st"><span className="dot" style={{ background: "var(--ok-fg)" }} />Online</span></div>
          <div className="mock-b">
            {shown.map(b => b.k === "typing"
              ? <span key={b.id} className="typingdots"><i /><i /><i /></span>
              : <div key={b.id} className={clsx("b", b.k === "me" ? "me" : b.k === "ai" ? "ai" : "sysm")}>{b.node}</div>)}
          </div>
          <div className="mock-in">{typed ? <span style={{ color: "var(--ink)" }}>{typed}</span> : <span>Ask about homework, lessons or marks…</span>}{typed && <span className="caret" />}<span className="grow" /><Send size={14} /></div>
        </div>
        <div className={clsx("mock float f-inbox", inb === "off" && "off")}>
          <div className="k">Teacher inbox</div>
          {inb === "done"
            ? <div className="row" style={{ gap: 6, marginTop: 4 }}><span className="pill green">Replied</span><Check size={14} color="var(--ok-fg)" /></div>
            : <div className="row" style={{ gap: 6, marginTop: 4 }}><span className="dot" /><b style={{ fontWeight: 500 }}>New message</b><span className="pill red">Urgent</span></div>}
        </div>
        <div className="mock float f-week">
          <div className="k">This week</div>
          <div className="big">{reduced ? 148 : week}</div>
          <div className="k">questions answered</div>
          <svg width="170" height="28" style={{ marginTop: 4 }}><polyline points="0,24 24,20 48,22 72,14 96,16 120,8 144,10 170,3" fill="none" stroke="var(--teal)" strokeWidth="1.5"
            strokeDasharray="220" strokeDashoffset={reduced ? 0 : 220 - (week / 148) * 220} /></svg>
        </div>
        <div className={clsx("mock float f-toast", !(reduced || toast) && "off")}><div className="row" style={{ gap: 8 }}><Check size={14} color="#9FD3B5" />Meeting confirmed · Thu 10:20</div></div>
      </div>

      <div className={clsx("layer", role !== "teacher" && "hide")}>
        <div className="mock mock-teacher">
          <div className="mock-h"><Inbox size={14} /><b style={{ fontWeight: 600 }}>Messages</b><span className="muted">· Open</span><span className="badge" style={{ marginLeft: "auto" }}>{tRows}</span></div>
          {ROWS.slice(0, tRows).map(r => (
            <div className="mock-row" key={r.n}>{r.u ? <span className="dot" /> : <span style={{ width: 7 }} />}<b style={{ fontWeight: 500, width: 92 }}>{r.n}</b>
              <span className="muted" style={{ flex: 1, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{r.p}</span></div>
          ))}
          <div style={{ padding: 12, borderTop: "1px solid var(--border)" }}>
            <div className="composer" style={{ padding: "8px 10px", minHeight: 56, fontSize: 13 }}>{tReply || <span className="muted">Reply to Ahmed Raza…</span>}{tReply && !tRel && <span className="caret" style={{ display: "inline-block", marginLeft: 1, verticalAlign: -2 }} />}</div>
            <div className="row" style={{ justifyContent: "flex-end", marginTop: 8 }}><span className="btn primary sm"><Send size={12} /> Reply &amp; close</span></div>
          </div>
        </div>
        <div className={clsx("mock float", !tRel && "off")} style={{ left: 260, top: 300, width: 300, padding: 16 }}>
          <div className="row" style={{ gap: 6, marginBottom: 6 }}><Eye size={14} /><b style={{ fontWeight: 600 }}>Release “Fractions quiz” to 22 families?</b></div>
          <div className="muted" style={{ fontSize: 12 }}>Each family sees only their own child&apos;s mark.</div>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: 12 }}><span className="btn sm">Cancel</span><span className="btn sm primary">Release to 22</span></div>
        </div>
      </div>
    </div>
  );
}
