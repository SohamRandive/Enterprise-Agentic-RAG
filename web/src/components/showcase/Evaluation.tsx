"use client";

import { useState } from "react";
import { Axis, Bars, Card, Head, Legend, Mine, Table } from "./bits";
import { GOLDEN, NOISY, RAGAS, RAGAS_PREVIOUS, SETUP, TOTAL_CHUNKS, TRUE, dateText, pct, short, type SetKey } from "./data";

const SETS: [SetKey, string][] = [["top15_vector", "Top 15 · vector search"], ["top5_vector", "Top 5 · vector only"], ["top5_rerank", "Top 5 · after FlashRank"]];
const METRICS = [
  ["faithfulness", "Faithfulness", "Are the answer's claims supported by the retrieved chunks?"],
  ["answer_relevancy", "Answer relevancy", "Does the answer address the question that was asked?"],
  ["context_precision", "Context precision", "Are the useful chunks ranked above the irrelevant ones?"],
  ["context_recall", "Context recall", "Does the retrieved context contain what the answer needs?"],
] as const;

const avg = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
const scoresOf = (r: typeof RAGAS, k: string) => r.metrics[k]?.scores ?? {};
/** Current and previous mean per metric, plus the previous mean over only the questions scored so far. */
const COMPARED = METRICS.map(([key, label, about]) => {
  const now = scoresOf(RAGAS, key);
  const before = scoresOf(RAGAS_PREVIOUS, key);
  const n = Object.keys(now).length;
  return { key, label, about, n, partial: n < (RAGAS.total ?? 0), judge: RAGAS.metrics[key]?.judge, mean: avg(Object.values(now)), before: avg(Object.values(before)), beforeSame: avg(Object.keys(now).map((q) => before[q])) };
});
const PARTIAL = COMPARED.filter((c) => c.partial && c.n);

export function Evaluation() {
  const [tab, setTab] = useState<"retrieval" | "ragas">("retrieval");
  const { true: t, same } = SETUP.retrieval;
  const share = TRUE.chunks / TOTAL_CHUNKS;
  return (
    <>
      <Head eyebrow="Evaluation" title="Measured, not just demonstrated">Every number on this page comes from runs of this system and can be reproduced (see Engineering).</Head>

      <div className="section-title" style={{ marginTop: 0 }}>Retrieval under noise</div>
      <div className="provenance"><Mine when={dateText(SETUP.indexMeasuredAt)} /></div>
      <div className="grid g2">
        <Card title="What the knowledge base contains" sub="Real documentation was deliberately mixed with unrelated documents.">
          <Legend items={[["var(--series-1)", "True documentation"], ["var(--noise)", "Noise documents"]]} />
          <div className="composition">
            <div style={{ width: `${share * 100}%`, background: "var(--series-1)" }} data-tip={`True documentation\n${TRUE.chunks} chunks (${pct(share)})`} />
            <div style={{ flex: 1, background: "var(--noise)" }} data-tip={`Noise documents\n${NOISY.chunks} chunks (${pct(1 - share)})`} />
          </div>
          <div className="grid g2" style={{ marginTop: 16 }}>
            <div><div className="tile-label">True documentation</div><div className="tile-value" style={{ fontSize: 26 }}>{TRUE.chunks}</div><div className="tile-note">chunks · {TRUE.docs.length} documents</div></div>
            <div><div className="tile-label">Noise</div><div className="tile-value" style={{ fontSize: 26 }}>{NOISY.chunks}</div><div className="tile-note">chunks · {NOISY.docs.length} documents, {NOISY.overCap} chunks over the size limit</div></div>
          </div>
        </Card>
        <Card title="Precision before and after reranking" sub="Averaged over the 15 test questions.">
          <Legend items={[["var(--series-1)", "From true documentation"], ["var(--series-2)", "From the exact source document"]]} />
          {SETS.map(([k, l]) => (
            <Bars key={k} label={l} values={[t[k], same[k]]} tips={[`${l}\nFrom true documentation: ${t[k].toFixed(3)}`, `${l}\nFrom the document that answers the question: ${same[k].toFixed(3)}`]} />
          ))}
          <Axis />
        </Card>
      </div>
      <div className="callout" style={{ marginTop: 16 }}>
        <b>Finding:</b> the reranker did not help here. Vector search alone already puts {pct(t.top5_vector)} true documentation in its top 5, and reranking leaves that unchanged while chunks from the exact source document drop from {pct(same.top5_vector)} to {pct(same.top5_rerank)}. With 15 questions and one run, read the drop as &ldquo;no gain&rdquo;.
      </div>

      <div className="section-title">Answer quality (RAGAS)</div>
      <div className="provenance">{RAGAS.collectedAt && <Mine when={dateText(RAGAS.collectedAt)} />}</div>
      <Card title="Answer and retrieval quality" sub={`${RAGAS.withContext}/${RAGAS.total} test questions retrieved context · bar = mean score (0–1)`}>
        <Legend items={[["var(--series-1)", "Current version"], ["var(--series-2)", `Previous version (${dateText(RAGAS_PREVIOUS.collectedAt!)}, all ${RAGAS_PREVIOUS.total} questions)`]]} />
        {COMPARED.map((c) => (
          <Bars
            key={c.key}
            label={c.label}
            note={c.judge ? `Judge: ${short(c.judge)}${c.partial ? ` · current: ${c.n} of ${RAGAS.total} questions` : ""}` : "not scored"}
            values={[c.mean, c.before]}
            pending="Not scored yet"
            tips={[`${c.label} · current version\n${c.about}\n${c.mean === null ? "Not scored yet" : `Mean ${c.mean.toFixed(3)} over ${c.n} of ${RAGAS.total} questions`}`, `${c.label} · previous version\n${c.about}\nMean ${c.before?.toFixed(3)} over ${RAGAS_PREVIOUS.total} questions`]}
          />
        ))}
        <Axis />
        {PARTIAL.length > 0 && (
          <p className="small ink2" style={{ marginTop: 14 }}>
            {PARTIAL.map((c) => `${c.label} is scored on ${c.n} of ${RAGAS.total} questions so far (${c.mean!.toFixed(2)}); on those same questions the previous version scored ${c.beforeSame!.toFixed(2)}.`).join(" ")}
          </p>
        )}
        <p className="small ink2" style={{ marginTop: 14 }}>Judged by free-tier LLMs on one run, so treat scores as approximate. To fit the judges&rsquo; limits, long answers were cut to 2,000 characters and long contexts to 16,000: {RAGAS.answerCut} answers and {RAGAS.contextCut} contexts for the current version, {RAGAS_PREVIOUS.answerCut} and {RAGAS_PREVIOUS.contextCut} for the previous one.</p>
      </Card>

      <div className="section-title">Per-question detail</div>
      <Card>
        <div className="filters">
          <button className={`filter ${tab === "retrieval" ? "active" : ""}`} aria-pressed={tab === "retrieval"} onClick={() => setTab("retrieval")}>Retrieval precision</button>
          <button className={`filter ${tab === "ragas" ? "active" : ""}`} aria-pressed={tab === "ragas"} onClick={() => setTab("ragas")}>RAGAS scores</button>
        </div>
        {tab === "retrieval" ? (
          <Table head={["#", "Question", "True · top 5 reranked", "Same source · top 15", "Same source · top 5", "Same source · reranked"]} num={[0, 2, 3, 4, 5]} rows={SETUP.retrieval.perQuery.map((q) => [q.id, q.question, q.true.top5_rerank.toFixed(2), q.same.top15_vector.toFixed(2), q.same.top5_vector.toFixed(2), q.same.top5_rerank.toFixed(2)])} />
        ) : (
          <Table head={["#", "Question", ...METRICS.map((m) => m[1])]} num={[0, 2, 3, 4, 5]} rows={GOLDEN.rag_samples.map((g) => [g.id, g.question, ...METRICS.map(([k]) => RAGAS.metrics[k]?.scores[g.id]?.toFixed(2) ?? "—")])} />
        )}
      </Card>
    </>
  );
}
