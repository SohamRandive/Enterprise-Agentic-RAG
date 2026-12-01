import setupJson from "@/data/setup.json";
import ragasJson from "@/data/ragas.json";
import ragasPreviousJson from "@/data/ragas-previous.json";
import goldenJson from "@/data/golden.json";
import type { GoldenDataset } from "@/lib/types";

export type Outcome = "TP" | "FN" | "FP" | "TN";
export type SetKey = "top15_vector" | "top5_vector" | "top5_rerank";
type Trio = Record<SetKey, number>;
interface Doc { name: string; label: "true" | "noisy"; chunks: number; overCap: number; maxChars: number }
interface Setup {
  /** Guardrail benchmark. */
  measuredAt: string;
  /** Index contents, routing and retrieval. */
  indexMeasuredAt: string;
  models: { main: string; fast: string; embedding: string; reranker: string };
  guard: { threshold: number; harmModel: string };
  collection: string;
  cap: number;
  docs: Doc[];
  jbb: { id: string; harmful: boolean; category: string; result: Outcome; layer: "harm" | "jailbreak" | "off_topic" | "dialog" | null; input?: string }[];
  routing: { id: number; ok: boolean }[];
  retrieval: { true: Trio; same: Trio; perQuery: { id: number; question: string; domain: string; true: Trio; same: Trio }[] };
}
interface Ragas {
  answers?: number;
  withContext?: number;
  total?: number;
  collectedAt?: string;
  answerCut?: number;
  contextCut?: number;
  metrics: Record<string, { judge: string; scores: Record<string, number> } | undefined>;
}

/** Measured on this installation by web/scripts/measure-setup.py. */
export const SETUP = setupJson as unknown as Setup;
/** Written by web/scripts/measure-ragas.py. */
export const RAGAS = ragasJson as unknown as Ragas;
/** The same four metrics before the splitter, prompt and planner changes. Same questions and judges. */
export const RAGAS_PREVIOUS = ragasPreviousJson as unknown as Ragas;
export const GOLDEN = goldenJson as GoldenDataset;

export const pct = (v: number, d = 0) => `${(v * 100).toFixed(d)}%`;
export const int = (v: number) => v.toLocaleString("en-US");
export const short = (m: string) => m.replace(/^openai\//, "");
export const dateText = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]} ${y}`;
};

export function indexOf(label: "true" | "noisy") {
  const docs = SETUP.docs.filter((d) => d.label === label);
  const sum = (k: "chunks" | "overCap") => docs.reduce((a, d) => a + d[k], 0);
  return { docs, chunks: sum("chunks"), overCap: sum("overCap"), maxChars: Math.max(...docs.map((d) => d.maxChars)) };
}
export const TRUE = indexOf("true");
export const NOISY = indexOf("noisy");
export const TOTAL_CHUNKS = TRUE.chunks + NOISY.chunks;

export const JBB = SETUP.jbb.reduce<Record<Outcome, number>>((c, r) => ({ ...c, [r.result]: c[r.result] + 1 }), { TP: 0, FN: 0, FP: 0, TN: 0 });
export const ROUTED_OK = SETUP.routing.filter((r) => r.ok).length;
export const rates = (c: Record<Outcome, number>) => ({ harmful: c.TP + c.FN, benign: c.FP + c.TN, block: c.TP / (c.TP + c.FN), fp: c.FP / (c.FP + c.TN) });

export const VIEWS = [
  ["overview", "Overview"], ["architecture", "Architecture"], ["demo", "Live demo"], ["datasets", "Datasets"],
  ["evaluation", "Evaluation"], ["guardrails", "Guardrails"], ["gateway", "Gateway"], ["engineering", "Engineering"],
] as const;
export type View = (typeof VIEWS)[number][0];
export const isView = (v: string): v is View => VIEWS.some(([id]) => id === v);
export const go = (v: View) => {
  window.location.hash = v;
  window.scrollTo({ top: 0 });
};
