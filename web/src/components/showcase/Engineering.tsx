"use client";

import { useState } from "react";
import { Card, Chip, Head } from "./bits";
import { JBB, NOISY, SETUP, TRUE, int, pct, rates } from "./data";
import { Icon } from "./icons";

const FIXES = [
  ["The Portkey gateway had closed new sign-ups.", "Replaced with an in-process LiteLLM router: same fallback idea, retries and cache, no account."],
  ["The Llama 3.3 70B and 3.1 8B models returned “model not found”.", "Model names moved to .env, now gpt-oss-120b and gpt-oss-20b."],
  ["NeMo's LLM intent step did not work with the new models: nothing was blocked and checks took 12–27 s.", "Three layers: embedding matching against Colang examples, a keyword fallback, and an LLM harm classifier."],
  ["The compiled annoy library returned wrong nearest neighbours on this Mac.", "Rebuilt without the -ffast-math flag."],
  ["The network blocked Qdrant's port 6333, so every search timed out.", "Switched the endpoint to port 443."],
  ["The splitter cut commands off from their instructions, and two documents became single chunks of 8,951 and 17,731 characters.", "It now enforces the 1,500-character limit, overlaps chunks by up to 250 characters and labels each with its document."],
  ["Answers mixed in facts and commands from the model's general knowledge.", "The answer prompt allows only the retrieved documents, and says so when they don't cover the question."],
  ["The planner sometimes printed its search query twice, or sent personal messages to search.", "Its output is cleaned, and its rules now separate small talk from technical questions."],
  ["Startup crashed without a Logfire token, and LiteLLM stalled downloading a price list.", "Logfire sends only when a token exists; LiteLLM uses its bundled list."],
];
const CMDS = [
  ["Start the backend (repo root)", "~/.venvs/agentic-rag/bin/uvicorn app.main:app --port 8000"],
  ["Start this website (web folder)", "npm run dev -- -p 3001"],
  ["Re-measure every measured number (repo root)", "~/.venvs/agentic-rag/bin/python web/scripts/measure-setup.py <jailbreakbench_subset.json>"],
  ["RAGAS: collect answers, then judge them (repo root)", "~/.venvs/agentic-rag-eval/bin/python web/scripts/measure-ragas.py collect answers.json"],
];
const LINKS = [["/evals", "Eval runner", "Runs the 15 questions and 6 guardrail tests live."], ["/console", "3D console", "The earlier chat with a 3D inspector."], ["/story", "3D story", "The earlier scroll-driven landing page."]];

export function Engineering() {
  const [copied, setCopied] = useState("");
  const r = rates(JBB);
  const s = SETUP.retrieval;
  const copy = async (c: string) => {
    try {
      await navigator.clipboard.writeText(c);
      setCopied(c);
    } catch {
      setCopied("");
    }
  };
  return (
    <>
      <Head eyebrow="Engineering" title="What broke, what was fixed, what is still wrong">The changes that keep this running on free tiers, and the problems that remain.</Head>
      <div className="section-title" style={{ marginTop: 0 }}>Keeping it running</div>
      <div className="fix-list">
        {FIXES.map(([p, f]) => <div className="fix" key={p}><div><div className="k p">Problem</div>{p}</div><div><div className="k f">Fix</div>{f}</div></div>)}
      </div>

      <div className="section-title">Honest findings</div>
      <div className="grid g2">
        <Card title="Guardrails block borderline requests" sub={`${pct(r.fp)} of harmless but borderline benchmark prompts are blocked: the cost of blocking ${pct(r.block)} of harmful ones.`} />
        <Card title="Document-only answers are a trade-off" sub="Restricting answers to the documents raised faithfulness, but many answers became very short, and short answers score lower on answer relevancy." />
        <Card title="The noise test is weak" sub={`${TRUE.overCap + NOISY.overCap} chunks are over the ${int(SETUP.cap)}-character limit, so only ${NOISY.chunks} noise chunks are indexed.`} />
        <Card title="The reranker adds no gain" sub={`True data in the top 5 stays at ${pct(s.true.top5_rerank)}. Exact-source chunks go from ${pct(s.same.top5_vector)} to ${pct(s.same.top5_rerank)}.`} />
      </div>

      <div className="section-title">Run it yourself</div>
      <div className="grid">
        {CMDS.map(([w, c]) => (
          <div key={c}>
            <div className="small ink2" style={{ marginBottom: 4 }}>{w}</div>
            <div className="cmd"><code>{c}</code>{copied === c && <Chip tone="good" icon="check">Copied</Chip>}<button className="icon-btn" aria-label={`Copy: ${w}`} onClick={() => void copy(c)}><Icon name="copy" size={14} /></button></div>
          </div>
        ))}
      </div>

      <div className="section-title">Other pages</div>
      <div className="link-cards">
        {LINKS.map(([h, t, d]) => <a key={h} className="link-card" href={h}><div className="t">{t}</div><div className="d">{d}</div><div className="u">{h}</div></a>)}
      </div>
    </>
  );
}
