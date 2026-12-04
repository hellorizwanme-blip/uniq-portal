// Parent "My updates": meetings, teacher replies and approved reports for the family
// that is logged in on this chat session. The database checks the session is verified
// and not expired, so a session id alone never reveals another family's data.
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

async function rpc(fn: string, sid: string) {
  return fetch(`${URL_}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_session_id: sid }),
    cache: "no-store",
  });
}

export async function POST(req: Request) {
  let body: any;
  try { body = await req.json(); } catch { return Response.json({ ok: false }, { status: 400 }); }
  const sid = String(body?.sid ?? "").slice(0, 100);
  if (!sid) return Response.json({ ok: false }, { status: 400 });
  try {
    if (body?.action === "seen") { await rpc("parent_mark_seen", sid); return Response.json({ ok: true }); }
    const r = await rpc("parent_overview", sid);
    if (!r.ok) return Response.json({ ok: false }, { status: 502 });
    return Response.json(await r.json(), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ok: false }, { status: 502 });
  }
}
