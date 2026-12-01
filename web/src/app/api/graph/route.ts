import { connection } from "next/server";
import { backendEndpoint, backendHeaders } from "@/lib/server/backend";

/** Passes through GET {BACKEND_URL}/graph — the compiled LangGraph rendered as a PNG. */
export async function GET() {
  await connection();
  const url = backendEndpoint("/graph");
  if (!url) return Response.json({ error: "BACKEND_URL is not set." }, { status: 503 });
  try {
    const res = await fetch(url, { headers: backendHeaders(), signal: AbortSignal.timeout(20_000), cache: "no-store" });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !type.startsWith("image/")) {
      // app/main.py returns {"error": "..."} as JSON when mermaid rendering fails
      const detail = await res.text().catch(() => "");
      return Response.json({ error: "Backend could not render the graph.", detail: detail.slice(0, 500) }, { status: 502 });
    }
    return new Response(res.body, {
      headers: { "content-type": type, "cache-control": "public, max-age=3600" },
    });
  } catch {
    return Response.json({ error: "Could not reach the backend." }, { status: 502 });
  }
}
