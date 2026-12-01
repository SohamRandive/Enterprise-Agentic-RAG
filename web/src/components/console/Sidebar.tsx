"use client";

import { useEffect, useState } from "react";
import { BrainCircuit, Network, RefreshCw, Trash2, X } from "lucide-react";
import { getHealth } from "@/lib/api";
import { useConsole } from "@/lib/console-store";
import type { HealthResponse } from "@/lib/types";
import { SUGGESTIONS } from "./suggestions";

export function useHealth() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = () => getHealth().then((h) => alive && setHealth(h));
    load();
    const id = setInterval(() => document.visibilityState === "visible" && load(), 30_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [tick]);
  return { health, refresh: () => setTick((t) => t + 1) };
}

export function HealthPill({ health, onRefresh }: { health: HealthResponse | null; onRefresh?: () => void }) {
  const state = !health ? "checking" : !health.configured ? "unset" : health.online ? "online" : "offline";
  const label = { checking: "Checking backend…", unset: "Backend not configured", online: "Backend online", offline: "Backend offline" }[state];
  const dot = { checking: "bg-ink-500 animate-pulse", unset: "bg-fair", online: "bg-good", offline: "bg-poor" }[state];
  return (
    <div className="flex items-center gap-2 text-[12.5px]">
      <span className={`size-2 shrink-0 rounded-full ${dot}`} />
      <span className="text-ink-100">{label}</span>
      {health?.latencyMs !== undefined && health.online && <span className="font-mono text-[11px] text-ink-500">{health.latencyMs}ms</span>}
      {onRefresh && (
        <button onClick={onRefresh} className="ml-auto rounded p-1 text-ink-400 hover:text-white" aria-label="Re-check backend">
          <RefreshCw className="size-3.5" />
        </button>
      )}
    </div>
  );
}

export function Sidebar({ health, onRefresh }: { health: HealthResponse | null; onRefresh: () => void }) {
  const threadId = useConsole((s) => s.threadId);
  const clear = useConsole((s) => s.clear);
  const send = useConsole((s) => s.send);
  const busy = useConsole((s) => s.turns.some((t) => t.role === "assistant" && t.pending));
  const [graphOpen, setGraphOpen] = useState(false);

  return (
    <aside className="flex min-h-0 flex-col gap-3 overflow-y-auto pb-4" aria-label="Agent OS">
      <div className="panel shrink-0 p-4">
        <div className="flex items-center gap-2">
          <BrainCircuit className="size-4 text-agent" />
          <h2 className="font-display text-[15px] font-semibold">Agent OS</h2>
        </div>
        <div className="mt-4 space-y-3">
          <HealthPill health={health} onRefresh={onRefresh} />
          {health?.backendHost && <p className="truncate font-mono text-[11px] text-ink-500">{health.backendHost}</p>}
          {health?.message && <p className="text-[12px] text-ink-400">&ldquo;{health.message}&rdquo;</p>}
          <div className="rounded-lg border border-white/[0.06] bg-ink-950/50 px-3 py-2">
            <div className="eyebrow text-[10px]">Memory ID · thread_id</div>
            <div className="mt-1 font-mono text-[13px] text-ink-100">{threadId ? threadId.slice(0, 8) : "…"}</div>
          </div>
          <button onClick={clear} disabled={busy} className="btn w-full border border-guard/30 bg-guard/10 text-[13px] text-[#fda4af] hover:bg-guard/20">
            <Trash2 className="size-3.5" /> Clear history &amp; memory
          </button>
          <button onClick={() => setGraphOpen(true)} disabled={!health?.online} className="btn-ghost w-full text-[13px]">
            <Network className="size-3.5" /> View LangGraph
          </button>
        </div>
      </div>

      <div className="panel shrink-0 p-4">
        <h2 className="eyebrow">Try</h2>
        <div className="mt-3 space-y-4">
          {SUGGESTIONS.map((g) => (
            <div key={g.group}>
              <div className="flex items-baseline justify-between">
                <h3 className="text-[12px] font-medium text-ink-200">{g.group}</h3>
                <span className="font-mono text-[10px] text-ink-500">{g.hint}</span>
              </div>
              <ul className="mt-1.5 space-y-1">
                {g.items.map((q) => (
                  <li key={q}>
                    <button
                      onClick={() => send(q)}
                      disabled={busy}
                      className="w-full rounded-md px-2 py-1.5 text-left text-[12.5px] leading-snug text-ink-300 transition-colors hover:bg-white/[0.05] hover:text-white disabled:opacity-50"
                    >
                      {q}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {graphOpen && <GraphModal onClose={() => setGraphOpen(false)} />}
    </aside>
  );
}

function GraphModal({ onClose }: { onClose: () => void }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label="Compiled LangGraph" className="fixed inset-0 z-50 grid place-items-center bg-ink-950/80 p-4 backdrop-blur" onClick={onClose}>
      <div className="panel shrink-0 relative max-h-[90vh] w-full max-w-lg overflow-auto p-5" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="absolute right-3 top-3 rounded p-1 text-ink-400 hover:text-white" aria-label="Close" autoFocus>
          <X className="size-4" />
        </button>
        <h2 className="font-display text-[15px] font-semibold">Compiled LangGraph</h2>
        <p className="mt-1 text-[12px] text-ink-400">
          Rendered by the backend&apos;s <code className="font-mono">GET /graph</code> (<code className="font-mono">draw_mermaid_png</code>).
        </p>
        <div className="mt-4 rounded-lg bg-white p-3">
          {failed ? (
            <p className="p-6 text-center text-[13px] text-ink-700">The backend could not render the graph (mermaid rendering needs network access on the server).</p>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- dynamic PNG from the backend proxy
            <img src="/api/graph" alt="LangGraph: start → planner → retriever or responder → end" className="mx-auto" onError={() => setFailed(true)} />
          )}
        </div>
      </div>
    </div>
  );
}
