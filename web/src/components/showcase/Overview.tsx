"use client";

import { useRef } from "react";
import dynamic from "next/dynamic";
import { useInView, usePrefersReducedMotion, useWebGLSupport } from "@/lib/hooks";
import { Card, Mine, Row, Tile } from "./bits";
import { JBB, ROUTED_OK, SETUP, TOTAL_CHUNKS, TRUE, dateText, go, int, pct, rates, short } from "./data";
import { useShow } from "./store";

const HeroField = dynamic(() => import("@/components/three/HeroField"), { ssr: false });

const FLOW = [
  ["Guardrails", "Answers greetings and blocks off-topic, jailbreak and harmful messages."],
  ["Planner", "Decides: conversation (answer from memory) or technical (search)."],
  ["Retriever", "Rewrites the query, takes the top 15 chunks from Qdrant."],
  ["Reranker", "FlashRank keeps 5 of the 15 chunks."],
  ["Responder", "Writes the answer from those chunks, through the LiteLLM gateway."],
];
const TECH = ["LangGraph agent", "FastAPI", "Qdrant Cloud", "Gemini embeddings", "FlashRank reranker", "NeMo Guardrails", "LiteLLM gateway", `Groq · ${short(SETUP.models.main)}`, "LangGraph MemorySaver", "JailbreakBench", "Next.js", "three.js"];

export function Overview() {
  const field = useRef<HTMLDivElement>(null);
  const inView = useInView(field);
  const reduced = usePrefersReducedMotion();
  const webgl = useWebGLSupport();
  const { health, refresh, check, runCheck, checking } = useShow();
  const r = rates(JBB);
  return (
    <>
      <div className="hero">
        <div>
          <div className="eyebrow">Project showcase</div>
          <h1>Enterprise Agentic RAG</h1>
          <p className="lead">
            An AI assistant for internal IT documentation. It decides <b>whether</b> a question needs a document search, finds the right chunks in a knowledge base that is mostly noise, and checks every message before it reaches the model.
          </p>
          <div className="hero-actions">
            <button className="btn primary" onClick={() => go("demo")}>Start the live demo →</button>
            <button className="btn" onClick={() => go("evaluation")}>See the evaluation</button>
            <button className="btn" onClick={() => go("architecture")}>How it works</button>
          </div>
        </div>
        <div className="field" ref={field}>
          {webgl && <HeroField reduced={reduced} active={inView} />}
          <div className="field-key">
            <span><i style={{ background: "#2dd4bf" }} />True documents</span>
            <span><i style={{ background: "#f59e0b" }} />Noise</span>
          </div>
        </div>
      </div>

      <div className="provenance"><Mine when={[...new Set([SETUP.measuredAt, SETUP.indexMeasuredAt])].map(dateText).join(" and ")} /></div>
      <div className="grid g4">
        <Tile label="Knowledge base" value={`${int(TOTAL_CHUNKS)} chunks`} note={`${pct(TRUE.chunks / TOTAL_CHUNKS)} are real documentation`} />
        <Tile label="True data in the top 5" value={pct(SETUP.retrieval.true.top5_rerank)} note="After reranking, 15 test questions" />
        <Tile label="Harmful prompts blocked" value={pct(r.block)} note={`JailbreakBench, ${JBB.TP} of ${r.harmful}. But ${pct(r.fp)} of harmless ones are blocked too`} />
        <Tile label="Correct routing" value={pct(ROUTED_OK / SETUP.routing.length)} note={`${ROUTED_OK} of ${SETUP.routing.length}. All 15 expect a search`} />
      </div>

      <div className="section-title">How a question flows through the system</div>
      <div className="flow-strip">
        {FLOW.map(([t, d], i) => (
          <div className="flow-step" key={t}>
            <div className="n">{i + 1}</div>
            <h4>{t}</h4>
            <p>{d}</p>
          </div>
        ))}
      </div>

      <div className="grid g2" style={{ marginTop: 16 }}>
        <Card title="System status" sub="Checked live from your browser." action={<button className="btn small" onClick={() => void refresh()}>Re-check</button>}>
          <div className="status-list">
            <Row dot={!health ? "wait" : health.online ? "ok" : "bad"} label="Backend API">
              {!health ? "Checking…" : health.online ? `${health.backendHost} · ${health.latencyMs} ms` : health.configured ? "Not reachable" : "BACKEND_URL is not set"}
            </Row>
            <Row dot="" label="Vector store">{int(TOTAL_CHUNKS)} chunks · counted {dateText(SETUP.indexMeasuredAt)}</Row>
            <Row dot={check ? (check.ok ? "ok" : "bad") : ""} label="LLM gateway">
              {check ? (check.ok ? `Answered in ${check.secs.toFixed(1)} s` : "Check failed") : <button className="btn small" disabled={checking || !health?.online} onClick={() => void runCheck()}>{checking ? "Checking…" : "Run check"}</button>}
            </Row>
          </div>
        </Card>
        <Card title="Technology" sub="What this setup runs.">
          <div className="stack-chips">{TECH.map((t) => <span className="chip" key={t}>{t}</span>)}</div>
        </Card>
      </div>
    </>
  );
}
