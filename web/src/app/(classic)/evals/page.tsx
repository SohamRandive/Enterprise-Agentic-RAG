import type { Metadata } from "next";
import { EvalSuite } from "@/components/evals/EvalSuite";

export const metadata: Metadata = {
  title: "Eval suite",
  description: "Golden dataset, live pipeline run, tool correctness and guardrail metrics for the Enterprise Agentic RAG backend.",
};

export default function EvalsPage() {
  return <EvalSuite />;
}
