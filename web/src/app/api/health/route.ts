import { connection } from "next/server";
import { backendBase, backendEndpoint, backendHeaders } from "@/lib/server/backend";
import type { HealthResponse } from "@/lib/types";

/** GET {BACKEND_URL}/ → { message: "Enterprise LangGraph RAG API is live." } */
export async function GET() {
  await connection(); // always evaluate at request time
  const url = backendEndpoint("/");
  if (!url) {
    return Response.json({ configured: false, online: false } satisfies HealthResponse);
  }
  const backendHost = backendBase()?.host;
  const started = performance.now();
  try {
    const res = await fetch(url, {
      headers: { accept: "application/json", ...backendHeaders() },
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    const latencyMs = Math.round(performance.now() - started);
    const body = (await res.json().catch(() => ({}))) as { message?: string };
    return Response.json(
      { configured: true, online: res.ok, latencyMs, message: body.message, backendHost } satisfies HealthResponse,
      { headers: { "cache-control": "no-store" } },
    );
  } catch {
    return Response.json({ configured: true, online: false, backendHost } satisfies HealthResponse, {
      headers: { "cache-control": "no-store" },
    });
  }
}
