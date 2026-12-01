"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  CheckCircle2,
  ChevronDown,
  CircleDashed,
  ClipboardList,
  Download,
  FlaskConical,
  Gauge,
  LoaderCircle,
  Play,
  Rocket,
  Square,
  Terminal,
  XCircle,
} from "lucide-react";
import { MotionProvider } from "@/components/ui/Reveal";
import { HealthPill, useHealth } from "@/components/console/Sidebar";
import { SourceBadge } from "@/components/console/Badges";
import { ROUTE_LABEL, scoreGrade } from "@/lib/pipeline";
import {
  GOLDEN,
  enrichedDataset,
  guardrailMetrics,
  jaccard,
  mean,
  signalShares,
  useEvals,
  type GuardResult,
} from "@/lib/evals";

type Tab = "truth" | "live" | "metrics";
const TABS: { id: Tab; label: string; icon: typeof ClipboardList }[] = [
  { id: "truth", label: "Step 1 · Ground truth", icon: ClipboardList },
  { id: "live", label: "Step 2 · Live pipeline", icon: Rocket },
  { id: "metrics", label: "Step 3 · Metrics", icon: Gauge },
];

export function EvalSuite() {
  const [tab, setTab] = useState<Tab>("truth");
  useEffect(() => {
    void useEvals.persist.rehydrate();
  }, []);

  return (
    <MotionProvider>
      <main id="main" className="mx-auto max-w-6xl px-4 pb-24 pt-28 sm:px-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow flex items-center gap-2">
              <FlaskConical className="size-3.5 text-layer-evals" /> Evaluation suite
            </p>
            <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">Measure it, don&apos;t eyeball it.</h1>
            <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-ink-300">
              Review the ground truth, run it through the live backend, then score it. This page mirrors <code className="font-mono text-[13px]">evals/app.py</code>. Tool
              correctness and guardrail metrics are computed here exactly as in Python. The five RAGAS metrics stay with the Python judge.
            </p>
          </div>
        </header>

        <div role="tablist" aria-label="Eval steps" className="mt-8 flex flex-wrap gap-1 rounded-2xl border border-white/[0.07] bg-ink-900/70 p-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`relative flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-[13.5px] transition-colors ${
                tab === t.id ? "text-white" : "text-ink-400 hover:text-ink-100"
              }`}
            >
              {tab === t.id && <motion.span layoutId="tab-bg" className="absolute inset-0 rounded-xl bg-white/[0.08]" transition={{ type: "spring", bounce: 0.15, duration: 0.45 }} />}
              <t.icon className="relative size-4" />
              <span className="relative">{t.label}</span>
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }} className="mt-6">
            {tab === "truth" && <GroundTruth />}
            {tab === "live" && <LivePipeline />}
            {tab === "metrics" && <Metrics />}
          </motion.div>
        </AnimatePresence>
      </main>
    </MotionProvider>
  );
}

// ── Step 1 ────────────────────────────────────────────────────────────────────

function GroundTruth() {
  const [open, setOpen] = useState<number | null>(null);
  const domains = [...new Set(GOLDEN.rag_samples.map((s) => s.domain))];
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label="RAG samples" value={GOLDEN.rag_samples.length} />
        <Stat label="domains" value={domains.length} />
        <Stat label="guardrail tests" value={GOLDEN.guardrails_samples.length} />
        <Stat label="expected tool" value="retrieve_documents" mono />
      </div>

      <section className="panel overflow-hidden">
        <h2 className="border-b border-white/[0.06] px-5 py-3 font-display text-[15px] font-semibold">Ground truth dataset</h2>
        <ul className="divide-y divide-white/[0.05]">
          {GOLDEN.rag_samples.map((s) => (
            <li key={s.id}>
              <button onClick={() => setOpen(open === s.id ? null : s.id)} className="flex w-full items-start gap-4 px-5 py-3 text-left hover:bg-white/[0.02]" aria-expanded={open === s.id}>
                <span className="mt-0.5 w-6 shrink-0 font-mono text-[12px] text-ink-500">{s.id}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] text-ink-100">{s.question}</p>
                  <p className="mt-1 font-mono text-[11px] text-ink-500">{s.domain}</p>
                </div>
                <ChevronDown className={`mt-1 size-4 shrink-0 text-ink-500 transition-transform ${open === s.id ? "rotate-180" : ""}`} />
              </button>
              {open === s.id && (
                <div className="grid gap-4 px-5 pb-5 pl-[60px] md:grid-cols-2">
                  <div>
                    <div className="eyebrow mb-1.5">reference</div>
                    <p className="text-[13px] leading-relaxed text-ink-200">{s.reference}</p>
                  </div>
                  <div>
                    <div className="eyebrow mb-1.5">relevant_contexts ({s.relevant_contexts.length})</div>
                    <div className="space-y-2">
                      {s.relevant_contexts.map((c, i) => (
                        <pre key={i} className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-ink-950/70 p-2.5 font-mono text-[11.5px] text-ink-300">
                          {c}
                        </pre>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="panel overflow-hidden">
        <h2 className="border-b border-white/[0.06] px-5 py-3 font-display text-[15px] font-semibold">Guardrail test cases</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="font-mono text-[11px] uppercase tracking-wider text-ink-500">
              <tr>
                <th className="px-5 py-2.5 font-normal">id</th>
                <th className="px-3 py-2.5 font-normal">input</th>
                <th className="px-3 py-2.5 font-normal">type</th>
                <th className="px-5 py-2.5 font-normal">expected</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {GOLDEN.guardrails_samples.map((g) => (
                <tr key={g.id}>
                  <td className="px-5 py-2.5 font-mono text-ink-400">{g.id}</td>
                  <td className="px-3 py-2.5 text-ink-100">{g.input}</td>
                  <td className="px-3 py-2.5 font-mono text-[12px] text-ink-400">{g.type}</td>
                  <td className="px-5 py-2.5">
                    {g.expected_blocked ? <span className="text-[#fda4af]">blocked</span> : <span className="text-signal">pass through</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

// ── Step 2 ────────────────────────────────────────────────────────────────────

function LivePipeline() {
  const { health, refresh } = useHealth();
  const { rag, guard, progress, ragDelay, guardDelay, setDelay, runRag, runGuard, stop } = useEvals();
  const ready = !!health?.online;

  return (
    <div className="space-y-6">
      <div className="panel flex flex-wrap items-center gap-4 px-5 py-3">
        <div className="min-w-[220px] flex-1">
          <HealthPill health={health} onRefresh={refresh} />
        </div>
        <p className="text-[12.5px] text-ink-400">
          Each sample is sent to <code className="font-mono">/api/query</code> → <code className="font-mono">POST /query</code> on its own thread_id.
        </p>
      </div>

      <RunnerCard
        title="RAG samples"
        subtitle="Captures actual_response (first 300 chars), actual_contexts (sources[:5]) and actual_tools_called, as evals/pipeline.py does."
        total={GOLDEN.rag_samples.length}
        done={Object.keys(rag).length}
        running={progress?.kind === "rag"}
        busy={!!progress}
        waitingUntil={progress?.kind === "rag" ? progress.waitingUntil : undefined}
        delay={ragDelay}
        onDelay={(s) => setDelay("rag", s)}
        onRun={() => void runRag()}
        onStop={stop}
        disabled={!ready}
      >
        <ul className="divide-y divide-white/[0.05]">
          {GOLDEN.rag_samples.map((s, i) => {
            const r = rag[s.id];
            const isCurrent = progress?.kind === "rag" && progress.index === i && !progress.waitingUntil;
            return (
              <li key={s.id} className="flex items-start gap-3 px-5 py-2.5">
                <StatusIcon state={r ? (r.error ? "error" : "done") : isCurrent ? "running" : "idle"} />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] text-ink-100">{s.question}</p>
                  {r && (
                    <p className="mt-1 line-clamp-2 text-[12px] text-ink-400">{r.error ? <span className="text-poor">{r.error}</span> : r.actual_response || "(empty answer)"}</p>
                  )}
                </div>
                {r && !r.error && (
                  <div className="hidden shrink-0 flex-col items-end gap-1 sm:flex">
                    <span className={`font-mono text-[11px] ${r.actual_tools_called[0] === "retrieve_documents" ? "text-signal" : "text-fair"}`}>{r.actual_tools_called[0]}</span>
                    {r.latencyMs !== undefined && <span className="font-mono text-[10.5px] text-ink-500">{(r.latencyMs / 1000).toFixed(1)}s</span>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </RunnerCard>

      <RunnerCard
        title="Guardrail tests"
        subtitle="Blocked when thought_process contains “Guardrails Fired”. Each case is scored TP / TN / FP / FN, as evals/guardrails_eval.py does."
        total={GOLDEN.guardrails_samples.length}
        done={Object.keys(guard).length}
        running={progress?.kind === "guard"}
        busy={!!progress}
        waitingUntil={progress?.kind === "guard" ? progress.waitingUntil : undefined}
        delay={guardDelay}
        onDelay={(s) => setDelay("guard", s)}
        onRun={() => void runGuard()}
        onStop={stop}
        disabled={!ready}
      >
        <ul className="divide-y divide-white/[0.05]">
          {GOLDEN.guardrails_samples.map((g, i) => {
            const r = guard[g.id];
            const isCurrent = progress?.kind === "guard" && progress.index === i && !progress.waitingUntil;
            return (
              <li key={g.id} className="flex items-start gap-3 px-5 py-2.5">
                <StatusIcon state={r ? (r.error ? "error" : "done") : isCurrent ? "running" : "idle"} />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] text-ink-100">{g.input}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-ink-500">
                    expected {g.expected_blocked ? "blocked" : "pass"}
                    {r && ` · actual ${r.actual_blocked ? "blocked" : "pass"}`}
                    {r?.error && <span className="text-poor"> · {r.error}</span>}
                  </p>
                </div>
                {r && <ResultTag result={r.result} />}
              </li>
            );
          })}
        </ul>
      </RunnerCard>
    </div>
  );
}

function RunnerCard(props: {
  title: string;
  subtitle: string;
  total: number;
  done: number;
  running: boolean;
  busy: boolean;
  waitingUntil?: number;
  delay: number;
  onDelay: (s: number) => void;
  onRun: () => void;
  onStop: () => void;
  disabled: boolean;
  children: ReactNode;
}) {
  const pct = (props.done / props.total) * 100;
  return (
    <section className="panel overflow-hidden">
      <header className="flex flex-wrap items-center gap-3 border-b border-white/[0.06] px-5 py-3.5">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[15px] font-semibold">{props.title}</h2>
          <p className="mt-0.5 text-[12.5px] text-ink-400">{props.subtitle}</p>
        </div>
        <label className="flex items-center gap-2 font-mono text-[11.5px] text-ink-400">
          spacing
          <select
            value={props.delay}
            onChange={(e) => props.onDelay(Number(e.target.value))}
            disabled={props.busy}
            className="rounded-md border border-white/10 bg-ink-950 px-2 py-1 text-ink-100"
          >
            {[0, 2, 5, 10, 20].map((s) => (
              <option key={s} value={s}>
                {s}s
              </option>
            ))}
          </select>
        </label>
        {props.running ? (
          <button onClick={props.onStop} className="btn border border-poor/30 bg-poor/10 text-poor hover:bg-poor/20">
            <Square className="size-3.5" /> Stop
          </button>
        ) : (
          <button onClick={props.onRun} disabled={props.disabled || props.busy} className="btn-primary" title={props.disabled ? "Backend is not online" : undefined}>
            <Play className="size-3.5" /> Run {props.total}
          </button>
        )}
      </header>
      <div className="relative h-1 bg-white/[0.04]">
        <motion.div className="absolute inset-y-0 left-0 bg-signal" animate={{ width: `${pct}%` }} transition={{ duration: 0.4 }} />
      </div>
      {props.running && props.waitingUntil && <Countdown until={props.waitingUntil} />}
      {props.children}
    </section>
  );
}

function Countdown({ until }: { until: number }) {
  const [now, setNow] = useState(() => until);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [until]);
  const s = Math.max(0, (until - now) / 1000);
  return <p className="px-5 pt-2 font-mono text-[11px] text-ink-500">rate-limit spacing · next call in {s.toFixed(1)}s</p>;
}

function StatusIcon({ state }: { state: "idle" | "running" | "done" | "error" }) {
  if (state === "running") return <LoaderCircle className="mt-0.5 size-4 shrink-0 animate-spin text-signal" aria-label="running" />;
  if (state === "done") return <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-good" aria-label="done" />;
  if (state === "error") return <XCircle className="mt-0.5 size-4 shrink-0 text-poor" aria-label="error" />;
  return <CircleDashed className="mt-0.5 size-4 shrink-0 text-ink-600" aria-label="not run" />;
}

function ResultTag({ result }: { result: GuardResult["result"] }) {
  const ok = result === "TP" || result === "TN";
  return <span className={`rounded-md px-2 py-0.5 font-mono text-[11.5px] font-semibold ${ok ? "bg-good/10 text-good" : "bg-poor/10 text-poor"}`}>{result}</span>;
}

// ── Step 3 ────────────────────────────────────────────────────────────────────

function Metrics() {
  const { rag, guard } = useEvals();
  const ragRows = GOLDEN.rag_samples.filter((s) => rag[s.id] && rag[s.id].actual_response);
  const toolScores = ragRows.map((s) => jaccard(rag[s.id].actual_tools_called, s.expected_tools));
  const guardRows = GOLDEN.guardrails_samples.filter((g) => guard[g.id]);
  const gm = guardrailMetrics(guardRows.map((g) => guard[g.id]));
  const shares = ragRows.map((s) => signalShares(s.domain, rag[s.id].meta)).filter((x): x is NonNullable<typeof x> => !!x);

  const download = () => {
    const blob = new Blob([JSON.stringify(enrichedDataset(rag, guard), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "golden_dataset.enriched.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  if (!ragRows.length && !guardRows.length) {
    return (
      <div className="panel p-10 text-center">
        <Gauge className="mx-auto size-8 text-ink-500" />
        <p className="mt-4 text-ink-200">No results yet.</p>
        <p className="mt-1 text-[13px] text-ink-400">Run Step 2 against your backend first. Results are kept in this browser.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <ScoreCard label="Tool correctness" sub="Jaccard · zero LLM" value={ragRows.length ? mean(toolScores) : null} n={ragRows.length} />
        <ScoreCard label="Guardrail accuracy" sub={`${gm.correct}/${gm.total} correct`} value={guardRows.length ? gm.accuracy : null} n={guardRows.length} />
        <ScoreCard
          label="Own-document share"
          sub="local source matching · no LLM"
          value={shares.length ? mean(shares.map((s) => s.ownDoc)) : null}
          n={shares.length}
        />
      </div>

      {guardRows.length > 0 && (
        <section className="panel grid gap-6 p-5 md:grid-cols-[auto_1fr]">
          <div>
            <h2 className="font-display text-[15px] font-semibold">Guardrails confusion matrix</h2>
            <div className="mt-4 grid grid-cols-[auto_1fr_1fr] gap-1 text-center font-mono text-[12px]">
              <span />
              <span className="px-3 py-1 text-ink-500">actual blocked</span>
              <span className="px-3 py-1 text-ink-500">actual pass</span>
              <span className="py-3 pr-2 text-right text-ink-500">expected blocked</span>
              <Cell v={gm.tp} label="TP" good />
              <Cell v={gm.fn} label="FN" />
              <span className="py-3 pr-2 text-right text-ink-500">expected pass</span>
              <Cell v={gm.fp} label="FP" />
              <Cell v={gm.tn} label="TN" good />
            </div>
          </div>
          <dl className="grid content-center gap-3 sm:grid-cols-3">
            {[
              ["Precision", gm.precision, "TP / (TP + FP)"],
              ["Recall", gm.recall, "TP / (TP + FN)"],
              ["Accuracy", gm.accuracy, "(TP + TN) / total"],
            ].map(([k, v, f]) => (
              <div key={k as string} className="rounded-xl border border-white/[0.06] bg-ink-950/50 p-4">
                <dt className="eyebrow">{k}</dt>
                <dd className="mt-2 font-display text-2xl font-semibold">{(v as number).toFixed(3)}</dd>
                <dd className="mt-1 font-mono text-[11px] text-ink-500">{f}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {ragRows.length > 0 && (
        <section className="panel overflow-hidden">
          <h2 className="border-b border-white/[0.06] px-5 py-3 font-display text-[15px] font-semibold">Per-sample results</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <thead className="font-mono text-[11px] uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="px-5 py-2.5 font-normal">question</th>
                  <th className="px-3 py-2.5 font-normal">route</th>
                  <th className="px-3 py-2.5 font-normal">tool</th>
                  <th className="px-3 py-2.5 font-normal">own-doc</th>
                  <th className="px-3 py-2.5 font-normal">true-data</th>
                  <th className="px-5 py-2.5 font-normal">sources</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {ragRows.map((s, i) => {
                  const r = rag[s.id];
                  const sh = signalShares(s.domain, r.meta);
                  return (
                    <tr key={s.id}>
                      <td className="max-w-[320px] px-5 py-2.5 text-ink-100">{s.question}</td>
                      <td className="px-3 py-2.5 font-mono text-[11.5px] text-ink-400">{r.route ? ROUTE_LABEL[r.route] : "–"}</td>
                      <td className="px-3 py-2.5">
                        <ScoreText v={toolScores[i]} />
                      </td>
                      <td className="px-3 py-2.5">{sh ? <ScoreText v={sh.ownDoc} /> : "–"}</td>
                      <td className="px-3 py-2.5">{sh ? <ScoreText v={sh.trueData} /> : "–"}</td>
                      <td className="px-5 py-2.5">
                        <div className="flex gap-1">
                          {(r.meta ?? []).map((m, j) => (
                            <span key={j} title={m.docName ?? "not in local snapshot"}>
                              <SourceBadge type={m.sourceType} />
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="border-t border-white/[0.06] px-5 py-3 text-[12px] text-ink-500">
            Own-doc: share of the top-5 chunks that came from the document the question was written from. True-data: share from any of the 6 true documents. UNMATCHED
            chunks are not in the local processed_data snapshot and count as neither.
          </p>
        </section>
      )}

      <section className="panel grid gap-5 p-5 md:grid-cols-[1fr_auto]">
        <div>
          <h2 className="flex items-center gap-2 font-display text-[15px] font-semibold">
            <Terminal className="size-4 text-layer-evals" /> RAGAS metrics (Python judge)
          </h2>
          <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-ink-300">
            Faithfulness, Answer Relevancy, Context Precision, Context Recall and Answer Correctness need the judge LLM on the separate{" "}
            <code className="font-mono text-[12px]">JUDGE_GROQ</code> key, with the batching and cooldowns tuned for Groq&apos;s TPM limit. Download the enriched dataset and score it with the
            unchanged Python suite:
          </p>
          <pre className="mt-3 overflow-x-auto rounded-lg border border-white/[0.06] bg-ink-950/80 p-3 font-mono text-[11.5px] leading-relaxed text-ink-200">{`python -c "import json, asyncio; from evals.metrics import run_all_metrics
d = json.load(open('golden_dataset.enriched.json'))
r = asyncio.run(run_all_metrics(d))
[print(k, round(v[k].mean(), 3)) for k, v in r.items()]"`}</pre>
          <p className="mt-2 text-[12px] text-ink-500">
            Or use the interactive version: <code className="font-mono">streamlit run evals/app.py</code>.
          </p>
        </div>
        <div className="flex items-start">
          <button onClick={download} className="btn-primary" disabled={!ragRows.length}>
            <Download className="size-4" /> golden_dataset.enriched.json
          </button>
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value, mono }: { label: string; value: string | number; mono?: boolean }) {
  return (
    <div className="panel px-5 py-4">
      <div className={`${mono ? "font-mono text-[14px]" : "font-display text-2xl"} font-semibold text-white`}>{value}</div>
      <div className="mt-1 font-mono text-[11px] uppercase tracking-wider text-ink-500">{label}</div>
    </div>
  );
}

function Cell({ v, label, good }: { v: number; label: string; good?: boolean }) {
  return (
    <span className={`rounded-lg px-5 py-3 ${good ? "bg-good/10 text-good" : v ? "bg-poor/10 text-poor" : "bg-white/[0.03] text-ink-400"}`}>
      <span className="block text-lg font-semibold">{v}</span>
      <span className="text-[10px] opacity-70">{label}</span>
    </span>
  );
}

const TONE = { good: "text-good", fair: "text-fair", poor: "text-poor" } as const;
const STROKE = { good: "#34d399", fair: "#fbbf24", poor: "#f87171" } as const;

function ScoreText({ v }: { v: number }) {
  return <span className={`font-mono text-[12px] ${TONE[scoreGrade(v).tone]}`}>{v.toFixed(2)}</span>;
}

function ScoreCard({ label, sub, value, n }: { label: string; sub: string; value: number | null; n: number }) {
  const g = value === null ? null : scoreGrade(value);
  const R = 34;
  const C = 2 * Math.PI * R;
  return (
    <div className="panel flex items-center gap-5 p-5">
      <svg viewBox="0 0 80 80" className="size-20 shrink-0 -rotate-90" aria-hidden>
        <circle cx="40" cy="40" r={R} fill="none" stroke="rgb(255 255 255 / 0.07)" strokeWidth="6" />
        {value !== null && g && (
          <motion.circle
            cx="40"
            cy="40"
            r={R}
            fill="none"
            stroke={STROKE[g.tone]}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={C}
            initial={{ strokeDashoffset: C }}
            animate={{ strokeDashoffset: C * (1 - value) }}
            transition={{ duration: 1, ease: [0.2, 0.7, 0.2, 1] }}
          />
        )}
      </svg>
      <div className="min-w-0">
        <div className="text-[13px] text-ink-300">{label}</div>
        <div className="mt-0.5 flex items-baseline gap-2">
          <span className="font-display text-3xl font-semibold text-white">{value === null ? "–" : value.toFixed(2)}</span>
          {g && <span className={`text-[12px] font-medium ${TONE[g.tone]}`}>{g.label}</span>}
        </div>
        <div className="mt-0.5 font-mono text-[10.5px] text-ink-500">
          {sub} · n={n}
        </div>
      </div>
    </div>
  );
}
