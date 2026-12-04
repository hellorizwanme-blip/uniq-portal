// Same-origin relay for the parent chat: forwards the browser's message to the
// existing n8n chat endpoint unchanged. No secrets are involved; it only avoids
// cross-site (CORS) blocking now that the parent page lives on this domain.
const CHAT_URL = "https://madaniyalai.app.n8n.cloud/webhook/022785d2-8189-4f14-9cc3-64749466ccb1/chat";

export const maxDuration = 60;

export async function POST(req: Request) {
  let body: any;
  try { body = await req.json(); } catch { return Response.json({ output: "" }, { status: 400 }); }
  // Only pass the three fields the chat endpoint expects.
  const payload = {
    action: "sendMessage",
    sessionId: String(body?.sessionId ?? "").slice(0, 100),
    chatInput: String(body?.chatInput ?? "").slice(0, 4000),
  };
  if (!payload.sessionId || !payload.chatInput) return Response.json({ output: "" }, { status: 400 });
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
