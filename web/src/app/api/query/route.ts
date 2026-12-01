import { backendEndpoint, backendHeaders, clientKey, rateLimited } from "@/lib/server/backend";
import { matchSources } from "@/lib/server/match";
import type { BackendQueryResponse, ProxyError, ProxyQueryResponse } from "@/lib/types";

// Guardrails + LangGraph + Groq can take a while; the Streamlit UI waits 60 s.
export const maxDuration = 60;
const UPSTREAM_TIMEOUT_MS = 58_000;
const MAX_QUERY_CHARS = 4000;

function fail(error: ProxyError["error"], message: string, status: number, upstream?: number) {
  return Response.json({ error, message, status: upstream } satisfies ProxyError, { status });
}

/** Proxies to POST {BACKEND_URL}/query unchanged and adds source-origin metadata. */
export async function POST(req: Request) {
  const url = backendEndpoint("/query");
  if (!url) {
    return fail("backend_not_configured", "BACKEND_URL is not set on the web deployment.", 503);
  }
  if (rateLimited(clientKey(req))) {
    return fail("rate_limited", "Too many requests — wait a minute and try again.", 429);
  }

  let body: { q?: unknown; thread_id?: unknown };
  try {
    body = await req.json();
  } catch {
    return fail("bad_request", "Body must be JSON: { q, thread_id }.", 400);
  }
  const q = typeof body.q === "string" ? body.q.trim() : "";
  const threadId = typeof body.thread_id === "string" && body.thread_id.length <= 128 ? body.thread_id : "default_user";
  if (!q || q.length > MAX_QUERY_CHARS) {
    return fail("bad_request", `q must be 1–${MAX_QUERY_CHARS} characters.`, 400);
  }

  const started = performance.now();
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json", ...backendHeaders() },
      body: JSON.stringify({ q, thread_id: threadId }),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (err) {
    const timedOut = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    return timedOut
      ? fail("timeout", `Backend did not answer within ${UPSTREAM_TIMEOUT_MS / 1000}s (cold start?). Try again.`, 504)
      : fail("backend_unreachable", "Could not reach the backend at BACKEND_URL.", 502);
  }

  if (!res.ok) {
    return fail("backend_error", `Backend responded ${res.status} ${res.statusText}.`, 502, res.status);
  }

  let data: BackendQueryResponse;
  try {
    data = (await res.json()) as BackendQueryResponse;
  } catch {
    return fail("backend_error", "Backend returned a non-JSON response.", 502, res.status);
  }

  const sources = Array.isArray(data.sources) ? data.sources.filter((s): s is string => typeof s === "string") : [];
  const payload: ProxyQueryResponse = {
    ...data,
    sources,
    meta: {
      latencyMs: Math.round(performance.now() - started),
      sources: matchSources(sources),
    },
  };
  return Response.json(payload, { headers: { "cache-control": "no-store" } });
}
