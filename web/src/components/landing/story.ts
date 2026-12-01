/** Copy for the scroll story. Stage 0 is the hero; stages 1–5 are panels. Keep in step with StoryCanvas presets. */
export const STORY_STAGE_COUNT = 6;

export interface StoryPanel {
  n: string;
  kicker: string;
  title: string;
  body: string[];
  code?: string;
  caption: string;
  accent: string;
}

export const STORY: StoryPanel[] = [
  {
    n: "01",
    kicker: "The problem",
    title: "Every query and every chunk, treated the same.",
    body: [
      "“Hi” and “How do I configure Intel SRIOV on Kubernetes?” get pushed through the same retrieval and generation path, so small talk pays for a vector search on every turn.",
      "A vector index of thousands of documents will happily return chunks that are close in meaning but irrelevant, right alongside the one chunk that actually answers. Nothing stops the generator from citing that noise.",
    ],
    caption: "Amber: 58 noisy documents that share vocabulary with the 6 real ones.",
    accent: "#f59e0b",
  },
  {
    n: "02",
    kicker: "Route before you retrieve",
    title: "A Planner decides whether a search is even needed.",
    body: [
      "The main model reads the whole conversation and returns either CONVERSATIONAL or a refined search query.",
      "Greetings and questions the history already answers go straight to the Responder through LangGraph’s MemorySaver, keyed by thread_id. Only technical questions pay for retrieval.",
    ],
    code: 'route_planner(state) → "retriever" | "responder"',
    caption: "Violet core: the LangGraph agent. Teal: the 6 true documents.",
    accent: "#8b5cf6",
  },
  {
    n: "03",
    kicker: "Don’t trust retrieval blindly",
    title: "Wide recall first, then strict precision.",
    body: [
      "The query is embedded with Gemini (3072-d). Qdrant cosine search returns the top 15 candidates in milliseconds, but it compares vectors, not meaning.",
      "FlashRank’s ms-marco-TinyBERT-L-2-v2 cross-encoder reads the query and each chunk together, locally on CPU, and keeps 5. If it fails, the node falls back to Qdrant’s order rather than going down.",
    ],
    code: "search(limit=15) → rerank(top_n=5)",
    caption: "Illustration, scroll-driven: 15 candidates → 5 kept, dropped ones fade.",
    accent: "#10b981",
  },
  {
    n: "04",
    kicker: "Guard the edges",
    title: "Adversarial input never reaches the agent.",
    body: [
      "NeMo Guardrails runs before the Planner. Each message is matched to Colang examples by local embedding similarity, so off-topic requests and jailbreaks are caught by meaning. It also over-blocks: see Guardrails in the showcase.",
      "Dialog rails answer greetings, capability questions and farewells with fixed replies. When a rail fires, retrieval is skipped entirely.",
    ],
    code: 'thought_process: ["Intent: Guardrails Fired", "Retrieval: Skipped"]',
    caption: "Rose shield: the guardrail gate in front of the agent core.",
    accent: "#f43f5e",
  },
  {
    n: "05",
    kicker: "Observe the middle",
    title: "Every node leaves a trace.",
    body: [
      "Logfire is configured before any other import, because a span emitted earlier silently disables tracing for the whole process. Every node emits nested spans, and LangSmith records every agent step.",
      "A LiteLLM router sits in front of every LLM call: fallback from the main model to the fast one, two retries on rate limits and server errors, and an exact-match cache that shows up in the plan as “Cache: Hit ⚡”.",
    ],
    code: "logfire.configure() → import app.*",
    caption: "Cyan orbits: traces circling the agent core.",
    accent: "#22d3ee",
  },
];
