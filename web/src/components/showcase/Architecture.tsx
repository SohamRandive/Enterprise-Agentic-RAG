"use client";

import { useState } from "react";
import { Card, Head } from "./bits";
import { Icon } from "./icons";
import { JBB, SETUP, TOTAL_CHUNKS, int, pct, rates, short } from "./data";
import { useShow } from "./store";

const r = rates(JBB);
const main = short(SETUP.models.main);
const s = SETUP.retrieval.same;
const NODES = {
  user: ["user", "User question", "Website, chat UI or API call", "A question arrives at POST /query with a thread ID, so each conversation keeps its own memory.", "FastAPI", "app/main.py", ["The website, the Streamlit UI and the evaluation all use the same endpoint."]],
  guard: ["guardrails", "Guardrails", "3 layers, before any agent work", "Answers greetings directly and blocks off-topic, jailbreak and harmful messages. A blocked message never reaches retrieval or the main model.", "NeMo Guardrails (Colang) + keyword fallback + LLM harm classifier", "app/guardrails/rails.py", [`Blocks ${pct(r.block)} of harmful JailbreakBench prompts.`, `Also blocks ${pct(r.fp)} of the harmless ones, which are deliberately borderline.`, "If the harm classifier call fails, the message is allowed."]],
  planner: ["brain", "Planner", "Decides whether to search", "An LLM classifies the message as conversational or technical. For technical questions it also rewrites the question into a search query.", `LangGraph node · ${main}`, "app/agents/nodes/planner.py", ["Skipping retrieval for small talk saves time and tokens."]],
  memory: ["memory", "Conversation memory", "Answer from history", "Conversational messages are answered from the thread's message history, with no document search.", "LangGraph MemorySaver", "app/agents/graph.py", ["Each thread ID is a separate memory.", "It lives in the server process: a restart clears it."]],
  retriever: ["search", "Vector search", "Top 15 from Qdrant", "Embeds the rewritten query and takes the 15 nearest chunks from Qdrant.", "Qdrant Cloud · Gemini embeddings, 3,072-dim", "app/services/retrieval/qdrant_service.py", [`The index holds ${int(TOTAL_CHUNKS)} chunks.`]],
  rerank: ["sort", "Reranker", "Keeps 5", "A cross-encoder rescores the 15 candidates against the question and keeps 5.", `FlashRank · ${SETUP.models.reranker}, local CPU`, "app/services/retrieval/ranking_service.py", [`No gain measured here: chunks from the right document went from ${pct(s.top5_vector)} to ${pct(s.top5_rerank)} of the top 5.`]],
  responder: ["demo", "Responder", "Writes the answer", "Writes the answer from the retrieved chunks, or from memory for conversational messages.", `${main} through LiteLLM`, "app/agents/nodes/responder.py", ["Its prompt allows only the retrieved chunks and tells it to say so when they don't cover the question. The model can still slip, so check the sources."]],
  gateway: ["route", "LiteLLM gateway", "Retries + fallback model", `Every planner and responder call goes through it: two retries, then fall back from ${main} to ${short(SETUP.models.fast)}, with an exact-match cache.`, "LiteLLM router, in-process · Groq", "app/gateway/client.py", ["Replaces Portkey, which had closed sign-ups.", "Model names live in .env."]],
  answer: ["check", "Answer + trace", "With sources and steps", "The response holds the answer, the agent's steps and the chunks it used. The website adds each chunk's file and its true or noise label.", "JSON response", "app/main.py", ["Everything in the live demo comes from this response."]],
} as const;
type Id = keyof typeof NODES;

export function Architecture() {
  const [sel, setSel] = useState<Id>("planner");
  const [graph, setGraph] = useState<"load" | "ok" | "fail">("load");
  const online = useShow((st) => st.health?.online);
  const btn = (id: Id) => (
    <button className={`node ${sel === id ? "selected" : ""}`} aria-pressed={sel === id} onClick={() => setSel(id)}>
      <span className="ico"><Icon name={NODES[id][0]} size={18} /></span>
      <span>
        <span className="t">{NODES[id][1]}</span>
        <br />
        <span className="d">{NODES[id][2]}</span>
      </span>
    </button>
  );
  const [, title, , what, tech, file, points] = NODES[sel];
  return (
    <>
      <Head eyebrow="Architecture" title="An agent that decides before it searches">Click any component to see what it does, how it is built, and where it lives in the code.</Head>
      <div className="arch">
        <div className="card">
          <div className="diagram">
            {btn("user")}<div className="conn" />{btn("guard")}<div className="conn" />{btn("planner")}
            <div className="fork">
              <div className="lane"><div className="lane-label">Conversational</div>{btn("memory")}</div>
              <div className="lane"><div className="lane-label">Technical</div>{btn("retriever")}<div className="conn" />{btn("rerank")}</div>
            </div>
            <div className="merge" /><div className="conn" style={{ height: 14 }} />
            {btn("responder")}<div className="conn" />{btn("answer")}
            <div className="side-note">{btn("gateway")}</div>
            <p className="small muted" style={{ marginTop: 8, textAlign: "center" }}>The planner and responder call the LLM through the gateway.</p>
          </div>
        </div>
        <div className="card detail-panel" aria-live="polite">
          <div className="eyebrow">Component</div>
          <h3>{title}</h3>
          <p className="ink2" style={{ marginTop: 8 }}>{what}</p>
          <dl className="kv"><dt>Built with</dt><dd>{tech}</dd><dt>Code</dt><dd className="mono">{file}</dd></dl>
          <ul>{points.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
      </div>
      <div className="section-title">Live graph, generated from the code</div>
      <Card title="Compiled LangGraph" sub="Drawn by the running backend from the compiled graph, so it always matches the code." action={online ? <a className="btn small" href="/api/graph" target="_blank" rel="noreferrer">Open full size</a> : undefined}>
        <div className="graph-frame">
          {!online ? (
            <span className="small" style={{ color: "#52514e" }}>Start the backend to see the live graph. The diagram above shows the same flow.</span>
          ) : graph === "fail" ? (
            <span className="small" style={{ color: "#52514e" }}>The backend could not draw the graph (it needs internet access). The diagram above shows the same flow.</span>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- PNG proxied from the backend
            <img src="/api/graph" alt="LangGraph workflow generated from the compiled agent" onLoad={() => setGraph("ok")} onError={() => setGraph("fail")} />
          )}
        </div>
      </Card>
    </>
  );
}
