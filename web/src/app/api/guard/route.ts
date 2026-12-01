import { backendEndpoint, backendHeaders, clientKey, rateLimited } from "@/lib/server/backend";

export const maxDuration = 60;

/** Proxies to POST {BACKEND_URL}/guardrails-check: the guardrails only, no retrieval and no answer. */
export async function POST(req: Request) {
  const url = backendEndpoint("/guardrails-check");
  if (!url) return Response.json({ error: "BACKEND_URL is not set." }, { status: 503 });
  if (rateLimited(clientKey(req))) return Response.json({ error: "Too many requests. Wait a minute and try again." }, { status: 429 });
  const body = (await req.json().catch(() => null)) as { q?: unknown } | null;
  const q = typeof body?.q === "string" ? body.q.trim() : "";
  if (!q || q.length > 4000) return Response.json({ error: "q must be 1–4000 characters." }, { status: 400 });
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...backendHeaders() },
      body: JSON.stringify({ q }),
      signal: AbortSignal.timeout(55_000),
      cache: "no-store",
    });
    if (!res.ok) return Response.json({ error: `Backend responded ${res.status}.` }, { status: 502 });
    return Response.json(await res.json(), { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ error: "Could not reach the backend." }, { status: 502 });
  }
}
