"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { motion } from "motion/react";
import { ChevronDown, FileText, ListTree, Orbit, Workflow } from "lucide-react";
import { useWebGLSupport, usePrefersReducedMotion } from "@/lib/hooks";
import type { AssistantTurn } from "@/lib/console-store";
import { NODES, RAIL_LABEL, chunkText, parseRoute, pathFor, type NodeId, type RouteInfo } from "@/lib/pipeline";
import type { ProxyQueryResponse } from "@/lib/types";
import { SourceBadge } from "./Badges";

const ConsoleCanvas = dynamic(() => import("@/components/three/ConsoleCanvas"), {
  ssr: false,
  loading: () => <div className="shimmer absolute inset-0 bg-white/[0.02]" />,
});

const LAYER_DOT: Record<string, string> = {
  ui: "bg-layer-ui",
  safety: "bg-layer-safety",
  agent: "bg-layer-agent",
  retrieval: "bg-layer-retrieval",
  gateway: "bg-layer-gateway",
  memory: "bg-layer-memory",
};

export function Inspector({ turn }: { turn: AssistantTurn | null }) {
  const reduced = usePrefersReducedMotion();
  const webgl = useWebGLSupport();
  const r = turn?.response;
  const info = r ? parseRoute(r.thought_process, r.status, r.answer) : null;
  const matched = r?.meta.sources.filter((s) => s.matched).length ?? 0;

  return (
    <aside className="flex min-h-0 flex-col gap-3 overflow-y-auto pb-4" aria-label="Answer inspector">
      <section className="panel relative shrink-0 overflow-hidden">
        <header className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-2.5">
          <Orbit className="size-4 text-signal" />
          <h2 className="font-display text-[14px] font-semibold">Retrieval space</h2>
          <span className="ml-auto font-mono text-[10.5px] text-ink-500">drag to orbit</span>
        </header>
        <div className="relative h-[300px] bg-[radial-gradient(ellipse_at_center,#0e1a2b_0%,#05070d_75%)]">
          {webgl === false ? (
            <p className="grid h-full place-items-center px-6 text-center text-[12.5px] text-ink-400">WebGL is unavailable in this browser, so the 3D view is off. Sources are listed below.</p>
          ) : (
            <ConsoleCanvas sources={r?.meta.sources ?? null} route={info?.route ?? null} pending={!!turn?.pending} reduced={reduced} />
          )}
        </div>
        <footer className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-white/[0.06] px-4 py-2 text-[11px] text-ink-400">
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-signal" /> true docs
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-noise" /> noisy docs
          </span>
          <span className="ml-auto font-mono">
            {r?.sources?.length
              ? `${matched}/${r.sources.length} sources located in snapshot`
              : info?.route === "guardrails"
                ? "gate fired, nothing retrieved"
                : info?.route === "conversational"
                  ? "answered from memory"
                  : "no answer selected"}
          </span>
        </footer>
      </section>

      {!turn ? (
        <div className="panel shrink-0 p-5 text-[13px] text-ink-400">Send a question. Its pipeline trace, reasoning steps and sources will appear here.</div>
      ) : turn.pending ? (
        <div className="panel shrink-0 p-5">
          <div className="eyebrow">Pipeline</div>
          <p className="mt-2 text-[13px] text-ink-300">Request in flight. The backend runs guardrails and the LangGraph agent in one call, so the trace appears when the answer does.</p>
        </div>
      ) : r && info ? (
        <>
          <Trace key={turn.id + turn.at} r={r} info={info} replay={!reduced && turn.fresh} />
          <Steps steps={r.thought_process ?? []} />
          <Sources r={r} />
        </>
      ) : turn.error ? (
        <div className="panel shrink-0 p-5 text-[13px] text-ink-300">
          <div className="eyebrow">Error</div>
          <p className="mt-2">{turn.error.message}</p>
        </div>
      ) : null}
    </aside>
  );
}

function detailFor(id: NodeId, r: ProxyQueryResponse, info: RouteInfo): string {
  switch (id) {
    case "input":
      return `“${r.question.length > 60 ? r.question.slice(0, 60) + "…" : r.question}”`;
    case "guardrails":
      return info.route === "guardrails" ? `${RAIL_LABEL[info.rail ?? "unknown"]} fired · retrieval skipped` : "passed";
    case "planner":
      return info.route === "technical" ? (info.searchTerm ? `search term: ${info.searchTerm}` : "technical") : "CONVERSATIONAL";
    case "retriever":
      return "Qdrant top-15 candidates";
    case "reranker":
      return `kept ${r.sources?.length ?? 0} chunks`;
    case "memory":
      return "history from MemorySaver, no search";
    case "responder":
      return r.status ?? "";
    case "gateway":
      return info.cacheHit ? "Cache: Hit ⚡ served from the LiteLLM cache" : "LiteLLM → Groq";
    case "output":
      return `${(r.answer ?? "").length.toLocaleString()} chars · ${r.meta.latencyMs.toLocaleString()} ms round-trip`;
  }
}

function Trace({ r, info, replay }: { r: ProxyQueryResponse; info: RouteInfo; replay: boolean }) {
  const path = pathFor(info.route);
  return (
    <section className="panel shrink-0 p-4">
      <header className="flex items-center gap-2">
        <Workflow className="size-4 text-agent" />
        <h2 className="font-display text-[14px] font-semibold">Pipeline trace</h2>
        <span className="ml-auto font-mono text-[10.5px] text-ink-500">{replay ? "trace replay" : "from thought_process"}</span>
      </header>
      <ol className="relative mt-4 space-y-0">
        {path.map((id, i) => {
          const n = NODES[id];
          return (
            <motion.li
              key={id}
              className="relative flex gap-3 pb-3.5 last:pb-0"
              initial={replay ? { opacity: 0, x: -6 } : false}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: replay ? i * 0.18 : 0, duration: 0.3 }}
            >
              {i < path.length - 1 && <span className="absolute left-[5px] top-4 h-full w-px bg-white/10" aria-hidden />}
              <span className={`relative mt-1.5 size-[11px] shrink-0 rounded-full ring-4 ring-ink-900 ${LAYER_DOT[n.layer]}`} />
              <div className="min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="text-[13px] font-medium text-ink-100">{n.label}</span>
                  <span className="truncate font-mono text-[10.5px] text-ink-500">{n.sub}</span>
                </div>
                <p className="mt-0.5 break-words font-mono text-[11.5px] text-ink-300">{detailFor(id, r, info)}</p>
              </div>
            </motion.li>
          );
        })}
      </ol>
    </section>
  );
}

function Steps({ steps }: { steps: string[] }) {
  return (
    <section className="panel shrink-0 p-4">
      <header className="flex items-center gap-2">
        <ListTree className="size-4 text-obs" />
        <h2 className="font-display text-[14px] font-semibold">Reasoning steps</h2>
        <span className="ml-auto font-mono text-[10.5px] text-ink-500">thought_process</span>
      </header>
      <ol className="mt-3 space-y-1.5">
        {steps.length === 0 && <li className="text-[12.5px] text-ink-500">No steps returned.</li>}
        {steps.map((s, i) => (
          <li key={`${i}-${s}`} className="flex gap-2 rounded-md bg-ink-950/50 px-2.5 py-1.5 font-mono text-[12px] text-ink-200">
            <span className="text-ink-500">⚙</span>
            <span className="break-words">{s}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Sources({ r }: { r: ProxyQueryResponse }) {
  const sources = useMemo(() => r.sources ?? [], [r.sources]);
  const [open, setOpen] = useState<number | null>(null);
  if (!sources.length) return null;
  return (
    <section className="panel shrink-0 p-4">
      <header className="flex items-center gap-2">
        <FileText className="size-4 text-signal" />
        <h2 className="font-display text-[14px] font-semibold">Retrieved context</h2>
        <span className="ml-auto font-mono text-[10.5px] text-ink-500">after FlashRank · top {sources.length}</span>
      </header>
      <ul className="mt-3 space-y-2">
        {sources.map((src, i) => {
          const m = r.meta.sources[i];
          const text = chunkText(src);
          const isOpen = open === i;
          return (
            <li key={i} className="overflow-hidden rounded-lg border border-white/[0.06] bg-ink-950/50">
              <button onClick={() => setOpen(isOpen ? null : i)} className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left" aria-expanded={isOpen}>
                <span className="mt-0.5 font-mono text-[11px] text-ink-500">#{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <SourceBadge type={m?.sourceType} />
                    <span className="truncate text-[12.5px] text-ink-100">{m?.docName ?? "origin not in local snapshot"}</span>
                  </div>
                  <p className="mt-1 font-mono text-[10.5px] text-ink-500">
                    {m?.matched ? `chunk ${(m.chunkIndex ?? 0) + 1} · ` : ""}
                    {text.length.toLocaleString()} chars
                    {m?.matchKind === "prefix" ? " · prefix match" : ""}
                  </p>
                  {!isOpen && <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-snug text-ink-300">{text.slice(0, 220)}</p>}
                </div>
                <ChevronDown className={`mt-0.5 size-4 shrink-0 text-ink-500 transition-transform ${isOpen ? "rotate-180" : ""}`} />
              </button>
              {isOpen && (
                <pre className="max-h-72 overflow-auto whitespace-pre-wrap border-t border-white/[0.06] px-3 py-2.5 font-mono text-[11.5px] leading-relaxed text-ink-200">
                  {text}
                </pre>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
