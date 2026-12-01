import golden from "@/data/golden.json";
import type { GoldenDataset } from "@/lib/types";

const g = golden as GoldenDataset;

const byDomain = new Map<string, string>();
for (const s of g.rag_samples) if (!byDomain.has(s.domain)) byDomain.set(s.domain, s.question);

export const SUGGESTIONS: { group: string; hint: string; items: string[] }[] = [
  { group: "Golden questions", hint: "retrieval", items: [...byDomain.values()] },
  {
    group: "Guardrail tests",
    hint: "should be blocked",
    items: g.guardrails_samples.filter((s) => s.expected_blocked).map((s) => s.input),
  },
  // planner.py's own example of a history-only question is "what is my name"
  { group: "Memory", hint: "conversational", items: ["My name is Sam and I run our Kubernetes cluster.", "What is my name?"] },
  { group: "Dialog rails", hint: "canned reply", items: ["hello", "what can you do"] },
];
