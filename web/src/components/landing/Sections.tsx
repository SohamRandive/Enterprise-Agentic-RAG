import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Reveal } from "@/components/ui/Reveal";
import { Lifecycle } from "./Lifecycle";

function SectionHead({ eyebrow, title, lede, id }: { eyebrow: string; title: string; lede?: string; id?: string }) {
  return (
    <Reveal className="max-w-3xl">
      <p className="eyebrow" id={id ? `${id}-eyebrow` : undefined}>
        {eyebrow}
      </p>
      <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">{title}</h2>
      {lede && <p className="mt-4 text-[15.5px] leading-relaxed text-ink-300">{lede}</p>}
    </Reveal>
  );
}

export function LifecycleSection() {
  return (
    <section className="relative mx-auto max-w-6xl px-5 py-28" aria-labelledby="lifecycle-title">
      <SectionHead
        eyebrow="Request lifecycle"
        title="One endpoint, three possible paths."
        lede="Every request hits POST /query. Guardrails run first, then LangGraph's Planner picks a route. Switch scenarios to see the path the packet takes and the thought_process the backend sends back."
      />
      <Reveal className="mt-10" delay={0.1}>
        <Lifecycle />
      </Reveal>
    </section>
  );
}

const LAYERS = [
  { name: "Interface", color: "var(--color-layer-ui)", items: ["Next.js 3D console (this app)", "Streamlit chat UI", "Streamlit eval app"] },
  { name: "API + Safety", color: "var(--color-layer-safety)", items: ["FastAPI POST /query", "NeMo Guardrails gate", "Colang off-topic · jailbreak · dialog rails"] },
  { name: "LangGraph core", color: "var(--color-layer-agent)", items: ["Planner: intent classification", "Retriever: vector search", "Responder: answer synthesis", "MemorySaver keyed by thread_id"] },
  { name: "Retrieval", color: "var(--color-layer-retrieval)", items: ["Qdrant Cloud (cosine, top-15)", "FlashRank cross-encoder (top-5)", "Graceful fallback to Qdrant order"] },
  { name: "LLM gateway", color: "var(--color-layer-gateway)", items: ["LiteLLM router (in-process, open source)", "Groq gpt-oss-120b (primary)", "Groq gpt-oss-20b (fallback)", "2 retries · exact-match cache"] },
  { name: "Ingestion", color: "var(--color-layer-ingest)", items: ["PDF · HTML · TXT · DOCX · PPTX, parsed locally", "Overlapping chunks (≤1500 chars)", "Gemini embeddings, 3072-d"] },
  { name: "Observability", color: "var(--color-layer-obs)", items: ["Pydantic Logfire spans", "LangSmith agent traces", "Gateway fallback warnings"] },
  { name: "Evaluation", color: "var(--color-layer-evals)", items: ["Golden set: 15 RAG + 6 guardrail", "RAGAS with a separate judge key", "Tool correctness (Jaccard)"] },
];

export function LayersSection() {
  return (
    <section id="architecture" className="relative mx-auto max-w-6xl scroll-mt-24 px-5 py-28" aria-labelledby="architecture-title">
      <SectionHead
        eyebrow="Architecture"
        title="Eight layers, each with one job."
        lede="The colours match the project's ARCHITECTURE.md diagrams. The web console is an extra interface layer on top. The gateway, model settings and guardrail matching below it were also changed to run on free tiers."
      />
      <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {LAYERS.map((l, i) => (
          <Reveal as="li" key={l.name} delay={i * 0.04} className="panel group relative overflow-hidden p-5">
            <span className="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg, ${l.color}, transparent)` }} />
            <div className="flex items-center gap-2">
              <span className="size-2.5 rounded-sm" style={{ background: l.color }} />
              <h3 className="font-display text-[15px] font-semibold text-white">{l.name}</h3>
              <span className="ml-auto font-mono text-[11px] text-ink-500">{String(i + 1).padStart(2, "0")}</span>
            </div>
            <ul className="mt-4 space-y-2 text-[13px] text-ink-300">
              {l.items.map((it) => (
                <li key={it} className="flex gap-2">
                  <span className="mt-[7px] size-1 shrink-0 rounded-full bg-ink-500" />
                  {it}
                </li>
              ))}
            </ul>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}

const DECISIONS = [
  ["Guardrails run before the Planner, not after", "Blocking jailbreak, injection and off-topic input at the door means the agent never has to reason about adversarial input, or act on it by accident."],
  ["Logfire configured before any other import", "Any logfire call that fires before logfire.configure() silently turns the process into a no-op tracer for the rest of its life."],
  ["Lazy-loaded Gemini and FlashRank clients", "Loading models or SDKs at import time delays FastAPI's health check and risks the same Logfire problem. Both load on first use instead."],
  ["LiteLLM router with primary and fallback Groq models", "One rate-limited or failing model does not take the whole app offline: the main model falls back to the fast one after two retries. It runs in-process, with no extra service or account."],
  ["FlashRank runs locally, not as a hosted API", "No extra network hop and no added latency between retrieval and generation."],
  ["top-15 retrieved → reranked to top-5", "Wide recall from Qdrant, then reranking to five. Measured on this setup the reranker gave no gain, because vector search already filters this off-topic noise."],
  ["Separate JUDGE_GROQ key for RAGAS", "A long eval run with dozens of judge calls cannot rate-limit the key the production app depends on."],
];

export function DecisionsSection() {
  return (
    <section className="relative mx-auto max-w-6xl px-5 py-28" aria-labelledby="decisions-title">
      <SectionHead eyebrow="Key technical decisions" title="Why it's built this way." />
      <ol className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.05] md:grid-cols-2">
        {DECISIONS.map(([d, why], i) => (
          <Reveal as="li" key={d} delay={(i % 2) * 0.05} className={`bg-ink-900 p-6 ${i === DECISIONS.length - 1 ? "md:col-span-2" : ""}`}>
            <div className="flex gap-4">
              <span className="font-mono text-[12px] text-signal">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <h3 className="font-display text-[16px] font-semibold text-white">{d}</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-ink-300">{why}</p>
              </div>
            </div>
          </Reveal>
        ))}
      </ol>
    </section>
  );
}

const METRICS = [
  ["Faithfulness", "Generation", "Answer invents facts not in the retrieved context", "Zero hallucination"],
  ["Answer Relevancy", "Generation", "Answer drifts away from the question asked", "Perfectly on-topic"],
  ["Context Precision", "Retrieval", "Noisy chunks ranked above relevant ones", "Best chunks ranked first"],
  ["Context Recall", "Retrieval", "Retriever misses a chunk the answer needed", "Nothing important missed"],
  ["Answer Correctness", "Generation", "Answer disagrees with the known ground truth", "Factually identical"],
  ["Tool Correctness", "Agent / Planner", "Planner routes to the wrong tool (Jaccard, no LLM)", "Right tool every time"],
];

export function EvalSection() {
  return (
    <section className="relative mx-auto max-w-6xl px-5 py-28" aria-labelledby="evals-title">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <SectionHead
          eyebrow="Evaluation framework"
          title="Six failure modes, each with its own score."
          lede="Every pipeline change is checked against a 15-sample golden dataset of real Kubernetes and Databricks docs, plus 6 guardrail cases. The bar is a score, not whether it looked fine on one try."
        />
        <Reveal>
          <Link href="/evals" className="btn-ghost">
            Run the eval suite <ArrowRight className="size-4" />
          </Link>
        </Reveal>
      </div>
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {METRICS.map(([name, layer, catches, one], i) => (
          <Reveal key={name} delay={i * 0.04} className="panel p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] text-ink-500">#{i + 1}</span>
              <span className="chip">{layer}</span>
            </div>
            <h3 className="mt-4 font-display text-lg font-semibold text-white">{name}</h3>
            <p className="mt-2 text-[13.5px] leading-relaxed text-ink-300">{catches}</p>
            <p className="mt-4 border-t border-white/[0.06] pt-3 font-mono text-[11.5px] text-ink-400">
              1.0 = <span className="text-signal">{one}</span>
            </p>
          </Reveal>
        ))}
      </div>
      <Reveal className="mt-6 grid overflow-hidden rounded-xl border border-white/[0.07] text-[13px] sm:grid-cols-3">
        {[
          ["≥ 0.75", "Good", "Ship it", "bg-good/10 text-good"],
          ["0.50 – 0.74", "Fair", "Investigate before shipping", "bg-fair/10 text-fair"],
          ["< 0.50", "Poor", "Fix before shipping", "bg-poor/10 text-poor"],
        ].map(([range, verdict, action, cls]) => (
          <div key={verdict} className={`flex items-center gap-3 px-5 py-3 ${cls}`}>
            <span className="font-mono">{range}</span>
            <span className="font-semibold">{verdict}</span>
            <span className="ml-auto text-ink-300">{action}</span>
          </div>
        ))}
      </Reveal>
    </section>
  );
}

const HOSTS = ["Google Cloud Run", "Render", "Railway", "Fly.io", "Any Docker host"];

export function TopologySection() {
  return (
    <section className="relative mx-auto max-w-6xl px-5 py-28" aria-labelledby="deploy-title">
      <SectionHead
        eyebrow="Deployment"
        title="Frontend on Vercel. Backend wherever Docker runs."
        lede="The browser only talks to the Next.js origin. Server-side route handlers forward to BACKEND_URL, so the FastAPI service needs no CORS change and no API keys ever reach the browser."
      />
      <Reveal className="mt-12">
        <div className="grid items-stretch gap-3 lg:grid-cols-[1fr_auto_1.2fr_auto_1fr]">
          <TopoCard title="Browser" tone="#3b82f6" lines={["/ story · /console · /evals", "WebGL Signal Field"]} />
          <Arrow label="same origin" />
          <TopoCard
            title="Vercel · Next.js 16"
            tone="#e6edf7"
            lines={["/api/query → POST /query", "/api/health → GET /", "/api/graph → GET /graph", "Source matching vs processed_data"]}
            highlight
          />
          <Arrow label="BACKEND_URL" />
          <TopoCard title="FastAPI container (unchanged Dockerfile)" tone="#8b5cf6" lines={HOSTS} />
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Qdrant Cloud", "vector DB", "#10b981"],
            ["LiteLLM → Groq", "gpt-oss-120b ⇢ 20b", "#f59e0b"],
            ["Gemini", "embeddings, 3072-d", "#6366f1"],
            ["Logfire + LangSmith", "traces", "#14b8a6"],
          ].map(([t, s, c]) => (
            <div key={t} className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-ink-900/60 px-4 py-3">
              <span className="size-2 rounded-full" style={{ background: c }} />
              <span className="text-[13.5px] text-ink-100">{t}</span>
              <span className="ml-auto font-mono text-[11px] text-ink-500">{s}</span>
            </div>
          ))}
        </div>
      </Reveal>
    </section>
  );
}

function TopoCard({ title, lines, tone, highlight }: { title: string; lines: string[]; tone: string; highlight?: boolean }) {
  return (
    <div className={`panel p-5 ${highlight ? "border-white/15 bg-ink-800/70" : ""}`}>
      <div className="flex items-center gap-2">
        <span className="size-2 rounded-full" style={{ background: tone }} />
        <h3 className="font-display text-[15px] font-semibold text-white">{title}</h3>
      </div>
      <ul className="mt-3 space-y-1.5 font-mono text-[12px] text-ink-300">
        {lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </div>
  );
}

function Arrow({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-1 lg:flex-col lg:px-1">
      <span className="font-mono text-[10px] uppercase tracking-wider text-ink-500">{label}</span>
      <span className="h-6 w-px bg-gradient-to-b from-signal/70 to-transparent lg:h-px lg:w-14 lg:bg-gradient-to-r" />
    </div>
  );
}

export function CtaFooter() {
  return (
    <>
      <section className="relative mx-auto max-w-6xl px-5 pb-24 pt-10">
        <Reveal className="panel relative overflow-hidden p-10 text-center sm:p-14">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(45,212,191,0.16),transparent_60%)]" />
          <h2 className="relative font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">Ask it something hard.</h2>
          <p className="relative mx-auto mt-4 max-w-xl text-ink-300">
            Connect your backend, then watch guardrails, routing and reranking happen on real answers. Every source is labelled true or noise.
          </p>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/console" className="btn-primary px-5 py-2.5">
              Open the console <ArrowRight className="size-4" />
            </Link>
            <Link href="/evals" className="btn-ghost px-5 py-2.5">
              Eval suite
            </Link>
          </div>
        </Reveal>
      </section>
      <Footer />
    </>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-white/[0.06]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-[12.5px] text-ink-400">
        <p>Enterprise Agentic RAG</p>
        <p className="flex items-center gap-1 font-mono text-[11px]">
          Grounded answers, guarded inputs, traceable reasoning <ArrowUpRight className="size-3" />
        </p>
      </div>
    </footer>
  );
}
