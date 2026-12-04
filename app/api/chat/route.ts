// Same-origin relay for the parent chat: forwards the browser's message to the
// existing n8n chat endpoint unchanged. No secrets are involved; it only avoids
// cross-site (CORS) blocking now that the parent page lives on this domain.
const CHAT_URL = "https://madaniyalai.app.n8n.cloud/webhook/022785d2-8189-4f14-9cc3-64749466ccb1/chat";

export const maxDuration = 60;
const SB = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const MAX_CHARS = 1000;

// Friendly replies when a guardrail stops a message before it reaches the AI (English + Roman Urdu).
const LIMIT_MSG: Record<string, string> = {
  burst: "You're sending messages very quickly. Please wait about 5 minutes and try again. 🙏\n\nAap bohat tezi se messages bhej rahe hain. Barah-e-karam 5 minute baad dobara koshish karein.",
  hour: "You've reached this hour's message limit. Please try again in an hour, or contact the class teacher directly if it's urgent.\n\nIs ghante ki had poori ho gayi hai. Ek ghante baad dobara koshish karein, ya zaroori baat ho to class teacher se rabta karein.",
  day: "You've reached today's message limit for UniQ. Please continue tomorrow. For anything urgent, please contact the school office.\n\nAaj ki had poori ho gayi hai. Kal dobara baat karein. Zaroori baat ke liye school office se rabta karein.",
  long: `That message is too long for UniQ. Please keep it under ${MAX_CHARS} characters, or split it into a short question.\n\nYeh message bohat lamba hai. Barah-e-karam chhota sawal likhein.`,
};
const reply = (k: string) => Response.json({ output: LIMIT_MSG[k], guard: k });

// Returns null when allowed, or the guard reason. Fails open if the check itself is unreachable.
async function limitReason(sessionId: string): Promise<string | null> {
  try {
    const r = await fetch(`${SB}/rest/v1/rpc/chat_allow`, {
      method: "POST", cache: "no-store",
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_session_id: sessionId }),
    });
    if (!r.ok) return null;
    const j = await r.json();
    return j?.ok === false && j.reason !== "no_session" ? String(j.reason) : null;
  } catch { return null; }
}

export async function POST(req: Request) {
  let body: any;
  try { body = await req.json(); } catch { return Response.json({ output: "" }, { status: 400 }); }
  // Only pass the three fields the chat endpoint expects.
  const payload = {
    action: "sendMessage",
    sessionId: String(body?.sessionId ?? "").slice(0, 100),
    chatInput: String(body?.chatInput ?? ""),
  };
  if (!payload.sessionId || !payload.chatInput) return Response.json({ output: "" }, { status: 400 });
  if (payload.chatInput.length > MAX_CHARS) return reply("long");
  const blocked = await limitReason(payload.sessionId);
  if (blocked) return reply(blocked);
  try {
    const r = await fetch(CHAT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const text = await r.text();
    return new Response(text, { status: r.status, headers: { "Content-Type": r.headers.get("content-type") ?? "application/json" } });
  } catch {
    return Response.json({ output: "" }, { status: 502 });
  }
}
