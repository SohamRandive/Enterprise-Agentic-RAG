"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUp, Bot, CornerDownLeft, PanelRightOpen, RotateCcw, Settings2, User } from "lucide-react";
import { useConsole, type AssistantTurn, type Turn } from "@/lib/console-store";
import { parseRoute } from "@/lib/pipeline";
import type { HealthResponse } from "@/lib/types";
import { CacheBadge, LatencyBadge, RouteBadge } from "./Badges";
import { Markdown } from "./Markdown";
import { SUGGESTIONS } from "./suggestions";

const MAX = 4000;

export function Chat({ health, onInspect }: { health: HealthResponse | null; onInspect?: () => void }) {
  const turns = useConsole((s) => s.turns);
  const send = useConsole((s) => s.send);
  const busy = turns.some((t) => t.role === "assistant" && t.pending);
  const [draft, setDraft] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  // Stick to the bottom while new turns arrive or an answer is being revealed — unless the reader scrolled up.
  const content = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  useEffect(() => {
    const el = scroller.current;
    const inner = content.current;
    if (!el || !inner) return;
    const onScroll = () => {
      pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    };
    const ro = new ResizeObserver(() => {
      if (pinned.current) el.scrollTop = el.scrollHeight;
    });
    el.addEventListener("scroll", onScroll, { passive: true });
    ro.observe(inner);
    return () => {
      el.removeEventListener("scroll", onScroll);
      ro.disconnect();
    };
  }, []);
  useEffect(() => {
    pinned.current = true;
  }, [turns.length]);

  const submit = () => {
    if (!draft.trim() || busy || draft.length > MAX) return;
    void send(draft);
    setDraft("");
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <section className="panel flex h-[78svh] flex-col overflow-hidden lg:h-auto lg:min-h-0" aria-label="Conversation">
      <div ref={scroller} className="flex-1 overflow-y-auto px-4 py-5 sm:px-6" aria-live="polite">
        <div ref={content} className="space-y-5">
          {turns.length === 0 ? (
            <EmptyState health={health} onPick={(q) => void send(q)} />
          ) : (
            turns.map((t) => <TurnView key={t.id} turn={t} onInspect={onInspect} />)
          )}
        </div>
      </div>

      <form
        className="border-t border-white/[0.06] bg-ink-950/40 p-3 sm:p-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="flex items-end gap-2 rounded-xl border border-white/10 bg-ink-900 px-3 py-2 focus-within:border-signal/50">
          <label htmlFor="q" className="sr-only">
            Ask about your documentation
          </label>
          <textarea
            id="q"
            ref={input}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKey}
            rows={1}
            placeholder="Ask about your documentation…"
            className="max-h-40 min-h-[28px] flex-1 resize-none bg-transparent py-1 text-[14.5px] text-ink-100 placeholder:text-ink-500 focus:outline-none focus-visible:outline-none"
            style={{ fieldSizing: "content" } as CSSProperties}
          />
          <button type="submit" disabled={!draft.trim() || busy || draft.length > MAX} className="btn-primary size-9 shrink-0 p-0" aria-label="Send">
            <ArrowUp className="size-4" />
          </button>
        </div>
        <div className="mt-2 flex items-center justify-between px-1 font-mono text-[10.5px] text-ink-500">
          <span className="flex items-center gap-1">
            <CornerDownLeft className="size-3" /> send · shift+enter newline
          </span>
          <span className={draft.length > MAX ? "text-poor" : ""}>
            {draft.length}/{MAX}
          </span>
        </div>
      </form>
    </section>
  );
}

function EmptyState({ health, onPick }: { health: HealthResponse | null; onPick: (q: string) => void }) {
  const unset = health && !health.configured;
  const offline = health && health.configured && !health.online;
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center py-10 text-center">
      <div className="grid size-12 place-items-center rounded-2xl border border-white/10 bg-ink-800">
        <Bot className="size-6 text-signal" />
      </div>
      <h1 className="mt-5 font-display text-2xl font-semibold tracking-tight">Enterprise Agentic Assistant</h1>
      <p className="mt-2 text-[14px] leading-relaxed text-ink-400">
        Ask about Kubernetes Jobs, CronJobs, autoscaling, work queues or Databricks job management. Each answer shows its route, reasoning steps
        and the exact chunks it used.
      </p>
      {(unset || offline) && (
        <div className="mt-6 w-full rounded-xl border border-fair/25 bg-fair/[0.06] p-4 text-left text-[13px] text-ink-200">
          <div className="flex items-center gap-2 font-medium text-fair">
            <Settings2 className="size-4" /> {unset ? "Connect the FastAPI backend" : "Backend unreachable"}
          </div>
          {unset ? (
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-ink-300">
              <li>
                Deploy the backend from the repo&apos;s <code className="font-mono text-[12px]">Dockerfile</code> (Cloud Run, Render, Railway, Fly…).
              </li>
              <li>
                Set <code className="font-mono text-[12px]">BACKEND_URL</code> on this web deployment, e.g.{" "}
                <code className="font-mono text-[12px]">https://rag-api.example.run.app</code>.
              </li>
              <li>Redeploy. Locally: put it in <code className="font-mono text-[12px]">web/.env.local</code>.</li>
            </ol>
          ) : (
            <p className="mt-2 text-ink-300">
              BACKEND_URL is set but <code className="font-mono text-[12px]">GET /</code> did not answer. The container may be cold-starting. Give it a few seconds, then
              re-check from the sidebar.
            </p>
          )}
        </div>
      )}
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {SUGGESTIONS[0].items.slice(0, 3).map((q) => (
          <button key={q} onClick={() => onPick(q)} className="chip px-3 py-1.5 text-left font-sans text-[12.5px] text-ink-200 hover:border-signal/40 hover:text-white">
            {q}
          </button>
        ))}
      </div>
    </div>
  );
}

function TurnView({ turn, onInspect }: { turn: Turn; onInspect?: () => void }) {
  if (turn.role === "user") {
    return (
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex justify-end gap-3">
        <div className="max-w-[85%] rounded-2xl rounded-tr-sm border border-white/[0.08] bg-ink-800 px-4 py-2.5 text-[14.5px] leading-relaxed text-ink-100">
          {turn.content}
        </div>
        <div className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-ink-700" aria-hidden>
          <User className="size-3.5 text-ink-300" />
        </div>
      </motion.div>
    );
  }
  return <AssistantView turn={turn} onInspect={onInspect} />;
}

function AssistantView({ turn, onInspect }: { turn: AssistantTurn; onInspect?: () => void }) {
  const selected = useConsole((s) => s.selectedId === turn.id);
  const select = useConsole((s) => s.select);
  const markSeen = useConsole((s) => s.markSeen);
  const retry = useConsole((s) => s.retry);
  const r = turn.response;
  const info = r ? parseRoute(r.thought_process, r.status, r.answer) : null;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3">
      <div className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border border-signal/30 bg-signal/10" aria-hidden>
        <Bot className="size-3.5 text-signal" />
      </div>
      <div
        className={`min-w-0 flex-1 rounded-2xl rounded-tl-sm border px-4 py-3 transition-colors ${
          selected ? "border-signal/25 bg-ink-850" : "border-white/[0.06] bg-ink-900/60"
        }`}
      >
        <AnimatePresence mode="wait">
          {turn.pending ? (
            <Pending key="pending" since={turn.at} />
          ) : turn.error ? (
            <motion.div key="err" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <p className="text-[13.5px] font-medium text-poor">
                {turn.error.error === "backend_not_configured" ? "Backend not configured" : "Request failed"}
              </p>
              <p className="mt-1 text-[13px] text-ink-300">{turn.error.message}</p>
              <button onClick={() => retry(turn.id)} className="btn-ghost mt-3 px-3 py-1 text-[12.5px]">
                <RotateCcw className="size-3.5" /> Retry
              </button>
            </motion.div>
          ) : r && info ? (
            <motion.div key="ok" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="mb-2.5 flex flex-wrap items-center gap-2">
                <RouteBadge info={info} />
                {info.cacheHit && <CacheBadge />}
                <LatencyBadge ms={r.meta.latencyMs} />
              </div>
              <Markdown text={r.answer ?? "No response."} animate={turn.fresh} onDone={() => markSeen(turn.id)} />
              <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-white/[0.05] pt-2.5">
                <span className="font-mono text-[11px] text-ink-500">{r.status}</span>
                <button
                  onClick={() => {
                    select(turn.id);
                    onInspect?.();
                  }}
                  className={`ml-auto inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] transition-colors ${
                    selected ? "bg-signal/15 text-signal" : "text-ink-300 hover:bg-white/[0.05] hover:text-white"
                  }`}
                >
                  <PanelRightOpen className="size-3.5" />
                  {r.sources?.length ? `${r.sources.length} sources` : "Inspect"}
                </button>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

function Pending({ since }: { since: number }) {
  const [now, setNow] = useState(since);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  const s = Math.max(0, (now - since) / 1000);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="status">
      <div className="flex items-center gap-2 text-[13.5px] text-ink-200">
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-signal/60" />
          <span className="relative inline-flex size-2 rounded-full bg-signal" />
        </span>
        Agent is thinking…
        <span className="ml-auto font-mono text-[11px] text-ink-500">{s.toFixed(1)}s</span>
      </div>
      <div className="mt-3 space-y-2">
        <div className="shimmer h-2.5 w-11/12 rounded bg-white/[0.04]" />
        <div className="shimmer h-2.5 w-3/4 rounded bg-white/[0.04]" />
        <div className="shimmer h-2.5 w-5/6 rounded bg-white/[0.04]" />
      </div>
      <p className="mt-3 font-mono text-[11px] text-ink-500">guardrails → planner → … running on the backend</p>
    </motion.div>
  );
}
