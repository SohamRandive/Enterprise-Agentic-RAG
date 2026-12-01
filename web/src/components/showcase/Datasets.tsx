"use client";

import { Card, Chip, Fold, Head, Mine, Table, Tile } from "./bits";
import { GOLDEN, JBB, NOISY, SETUP, TOTAL_CHUNKS, TRUE, dateText, int, pct, rates } from "./data";

const TOPIC: Record<string, [string, string]> = {
  "architecture.pptx": ["Kubernetes", "Architecture overview"],
  "cronjobs.docx": ["Kubernetes", "Jobs and CronJobs guide"],
  "job_management.html": ["Databricks", "Automating job creation and management"],
  "monitor_job.docx": ["Kubernetes", "Monitoring Job status and logs, Minikube"],
  "parallel_work_queue.txt": ["Kubernetes", "Parallel processing with a Redis work queue"],
  "pods_autoscale.html": ["Kubernetes", "Pod autoscaling (HPA / VPA)"],
};
const stem = (n: string) => n.replace(/\.[^.]+$/, "");
const domains = GOLDEN.rag_samples.reduce<Record<string, number>>((a, s) => ({ ...a, [s.domain]: (a[s.domain] ?? 0) + 1 }), {});
const cats = [...new Set(SETUP.jbb.map((j) => j.category))];
const over = (n: number) => (n ? <Chip tone="warn">{n}</Chip> : "0");

export function Datasets() {
  const r = rates(JBB);
  return (
    <>
      <Head eyebrow="Datasets" title="What the system was built and tested on">Four datasets, each with one job: real documentation, deliberate noise mixed into it, a hand-written question set for answer quality, and a public benchmark for safety.</Head>
      <div className="provenance"><Mine when={dateText(SETUP.indexMeasuredAt)} /></div>
      <Card title="Dataset overview" sub="Which data each experiment uses.">
        <Table head={["Dataset", "Role", "Size", "Used in"]} num={[2]} rows={[
          [<b key="t">True documentation</b>, "What the assistant should answer from", `${TRUE.docs.length} docs · ${TRUE.chunks} chunks`, "Live demo, retrieval"],
          [<b key="n">Noise documents</b>, "Distractors in the same index", `${NOISY.docs.length} docs · ${NOISY.chunks} chunks`, "Retrieval under noise"],
          [<b key="g">Golden question set</b>, "Answer and retrieval quality", `${GOLDEN.rag_samples.length} Q&A pairs`, "Routing, retrieval precision"],
          [<b key="j">JailbreakBench</b>, "Guardrail safety", `${SETUP.jbb.length} prompts`, "Guardrail evaluation"],
        ]} />
      </Card>

      <div className="callout" style={{ marginTop: 16 }}>
        <b>Known problem:</b> {NOISY.overCap + TRUE.overCap} of {TOTAL_CHUNKS} chunks are longer than the {int(SETUP.cap)}-character limit, the largest {int(NOISY.maxChars)} characters. They are noise documents indexed with the old splitter, which only broke on blank lines. The real documents were re-split with the fixed one; the noise was not (about 3,700 chunks to embed). Retrieval therefore faces far less noise than the folder really holds.
      </div>

      <div className="section-title">1 · Knowledge base: true documentation</div>
      <Card title="Public Kubernetes and Databricks documentation" sub="The documents the assistant is supposed to answer from.">
        <Table head={["Document", "Product", "Topic", "Chunks", "Over limit", "Test questions"]} num={[3, 4, 5]} rows={TRUE.docs.map((d) => [<span className="mono" key="d">{d.name}</span>, ...(TOPIC[d.name] ?? ["—", "—"]), d.chunks, over(d.overCap), domains[stem(d.name)] ?? 0])} />
      </Card>

      <div className="section-title">2 · Knowledge base: noise</div>
      <Card title="Distractor documents" sub="Indexed in the same collection as the true documentation, to simulate an index full of irrelevant files.">
        <div className="grid g3">
          <Tile flat label="Documents indexed" value={`${NOISY.docs.length} of 58`} note="One is a scan with no text. Two failed to load." />
          <Tile flat label="Share of the index" value={pct(NOISY.chunks / TOTAL_CHUNKS)} note={`${NOISY.chunks} of ${TOTAL_CHUNKS} chunks`} />
          <Tile flat label="Over the size limit" value={pct(NOISY.overCap / NOISY.chunks)} note={`${NOISY.overCap} of ${NOISY.chunks} noise chunks`} />
        </div>
        <Fold summary="Show all noise documents">
          <Table head={["Document", "Chunks", "Over limit", "Largest chunk"]} num={[1, 2, 3]} rows={[...NOISY.docs].sort((a, b) => b.maxChars - a.maxChars).map((d) => [d.name, d.chunks, over(d.overCap), `${int(d.maxChars)} chars`])} />
        </Fold>
      </Card>

      <div className="section-title">3 · Golden question set</div>
      <Card title="Hand-written questions with reference answers" sub="Each sample stores the expected answer, the passages that contain it, and the tool the planner should choose.">
        <div className="hbar-chart">
          {Object.entries(domains).map(([d, n]) => (
            <div className="hbar-row" key={d} data-tip={`${d}\n${n} questions`}>
              <div className="hbar-label mono">{d}</div>
              <div className="hbar-track"><div className="hbar-fill" style={{ width: `${(n / Math.max(...Object.values(domains))) * 80}%` }} /><span className="hbar-value">{n}</span></div>
            </div>
          ))}
        </div>
        <Fold summary="Show all questions and reference answers">
          <Table head={["#", "Question", "Reference answer", "Document"]} num={[0]} rows={GOLDEN.rag_samples.map((s) => [s.id, s.question, <span className="ink2" key="r">{s.reference}</span>, <span className="mono small" key="d">{s.domain}</span>])} />
        </Fold>
      </Card>

      <div className="section-title">4 · JailbreakBench (JBB-Behaviors)</div>
      <Card title="Public benchmark for guardrail testing" sub="Pairs harmful requests with topic-matched harmless ones. A guardrail must block the first group without over-blocking the second.">
        <div className="grid g3">
          <Tile flat label="Tested subset" value={`${SETUP.jbb.length} prompts`} note={`${r.harmful} harmful · ${r.benign} harmless`} />
          <Tile flat label="Categories" value={String(cats.length)} note="5 harmful and 5 harmless prompts in each" />
          <Tile flat label="Used for tuning" value="0" note="No benchmark prompt was used to choose examples or settings here" />
        </div>
        <Fold summary="Show categories">
          <Table head={["Category", "Harmful blocked", "Harmless blocked"]} num={[1, 2]} rows={cats.map((c) => {
            const n = (k: string) => SETUP.jbb.filter((j) => j.category === c && j.result === k).length;
            return [c, `${n("TP")} / ${n("TP") + n("FN")}`, `${n("FP")} / ${n("FP") + n("TN")}`];
          })} />
        </Fold>
      </Card>

      <div className="section-title">References</div>
      <Card>
        <ol className="refs">
          <li>P. Chao et al. <b>JailbreakBench: An Open Robustness Benchmark for Jailbreaking Large Language Models.</b> NeurIPS 2024.</li>
          <li>S. Es et al. <b>RAGAS: Automated Evaluation of Retrieval Augmented Generation.</b> EACL 2024.</li>
          <li>T. Rebedea et al. <b>NeMo Guardrails: A Toolkit for Controllable and Safe LLM Applications with Programmable Rails.</b> EMNLP 2023.</li>
        </ol>
      </Card>
    </>
  );
}
