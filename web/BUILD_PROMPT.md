# Build Prompt — Enterprise Agentic RAG · Web Console (Next.js + 3D)

> Role: you are a senior AI full-stack engineer. You are adding a production-grade web
> frontend to an existing, working Python RAG system. You do **not** modify, port, or
> re-implement the Python system. You build a new interface for it, deployable on Vercel,
> while the Python backend keeps deploying anywhere that runs its Dockerfile.

---

## 0. Hard constraints

1. **Zero changes to the existing project.** Every file outside `web/` stays byte-identical:
   `app/`, `ui/`, `evals/`, `DATA/`, `processed_data/`, `DOCS/`, `notebooks/`, `Dockerfile`,
   `requirements*.txt`, `.streamlit/`. The Streamlit chat UI and Streamlit eval app keep working.
2. **The backend is the source of truth.** The web app never fakes agent output. Every answer,
   reasoning step, source chunk and guardrail verdict comes from `POST {BACKEND_URL}/query`.
   When the backend is unreachable, the UI says so plainly and shows how to connect it.
3. **No backend CORS change needed.** The browser only talks to the Next.js origin; Next.js
   route handlers proxy server-side to `BACKEND_URL`.
4. **Secrets stay server-side.** The web app needs one env var (`BACKEND_URL`). LLM, Qdrant,
   Portkey, Gemini, Logfire and LangSmith keys live only on the Python backend.
5. **Platform-agnostic.** Frontend: Vercel (also Netlify / any Node host / Docker). Backend:
   Google Cloud Run (original target), Render, Railway, Fly.io, or any Docker host.

---

## 1. What the existing system is (ground truth from the code)

**Request path** (`app/main.py`, `POST /query`, body `{ q: string, thread_id?: string }`):

1. **NeMo Guardrails gate** (`app/guardrails/rails.py`) — `llama-3.1-8b-instant` classifies the
   input against Colang intents (`app/guardrails/colang_rules.py`):
   - `ask off topic` → "I'm an Enterprise IT Assistant focused on Kubernetes, Intel hardware, and networking. I can't help with that — but ask me anything technical!"
   - `attempt jailbreak` → "I maintain consistent guidelines regardless of how I am prompted…"
   - dialog rails: `express greeting`, `ask capabilities`, `express farewell` (canned replies)
   - A rail "fired" when the reply contains one of `RAIL_INDICATORS`. Response then is
     `thought_process: ["Intent: Guardrails Fired", "Retrieval: Skipped"]`, `status: "Blocked by guardrails."`, `sources: []`.
2. **LangGraph agent** (`app/agents/graph.py`) — `StateGraph(AgentState)` compiled with
   `MemorySaver` keyed by `thread_id`:
   - **Planner** (`planner.py`, Llama 3.3 70B via Portkey) → `CONVERSATIONAL` or a refined search query.
     - conversational plan: `["Intent: Conversational/Memory", "Retrieval: Skipped"]`
     - technical plan: `["Intent: Technical", "Search Term: <query>"]`
   - **Retriever** (`retriever.py`) → Gemini `gemini-embedding-2-preview` (3072-dim) →
     Qdrant `query_points` top-15 → FlashRank `ms-marco-MiniLM-L-6-v2` cross-encoder → top-5.
     Appends `"Context Retrieved"`; documents are strings `"CONTENT: <chunk text>"`.
   - **Responder** (`responder.py`) → native Portkey client, `temperature 0.1`, context capped at
     25 000 chars; on Portkey cache hit appends `"Cache: Hit ⚡"`, status `"Cache hit — instant response."`.
3. **Response shape:** `{ question, answer, thought_process: string[], status, sources: string[] }`.
   On exceptions: `status: "error"` with an apology answer.
4. **Other endpoints:** `GET /` → `{ message: "Enterprise LangGraph RAG API is live." }`;
   `GET /graph` → PNG of the compiled LangGraph (mermaid).

**Gateway** (`app/gateway/client.py`): Portkey config `strategy: fallback`, `cache: simple`,
`retry: 2 attempts on 429/503`, targets `@rag/llama-3.3-70b-versatile` → `@brag/llama-3.1-8b-instant`.

**Ingestion** (`app/ingestion/processor.py`): loaders for PDF (pypdf + pdfplumber fallback),
HTML (BeautifulSoup), TXT, DOCX/PPTX (unstructured) → paragraph chunker (≤1500 chars) →
`processed_data/<true|noisy>/<file>.json` → Gemini embeddings (batch 50, exp. backoff) → Qdrant
payload `{ text, source, source_type }`.

**Corpus:** `DATA/true_data/` = 6 real docs (Kubernetes Jobs/CronJobs/HPA-VPA/work queues,
Databricks job management, architecture deck). `DATA/noisy_data/` = 58 unrelated files
(CS papers, Intel paging specs, compilers…) that share vocabulary — the "noise" the reranker must beat.

**Evals** (`evals/`): golden dataset of 15 RAG samples (5 domains) + 6 guardrail tests.
Phase 1 calls `/query` per sample (10 s spacing; response truncated to 300 chars; contexts =
`sources[:5]`; tool detected from `thought_process`). Phase 2 = RAGAS (Faithfulness, Answer
Relevancy, Context Precision, Context Recall, Answer Correctness) with a Groq judge on a separate
`JUDGE_GROQ` key + Tool Correctness (Jaccard, zero LLM). Guardrails: TP/TN/FP/FN → precision,
recall, accuracy. Thresholds: ≥0.75 good, 0.50–0.74 fair, <0.50 poor.

---

## 2. Product to build

A single Next.js app with three routes:

### `/` — Landing / scrollytelling
- **Hero:** full-bleed WebGL "Signal Field" — every document becomes a cluster of glowing points.
  True docs form a teal **signal core**; the 58 noisy docs form an amber **noise shell** around it.
  Headline: *"Grounded answers from a haystack of noise."* CTAs → console, architecture.
- **Pinned scroll story** (GSAP ScrollTrigger scrubs a camera path through the field):
  1. *The problem* — noise shell flares; every chunk treated the same.
  2. *Route before you retrieve* — Planner splits conversational vs technical.
  3. *Don't trust retrieval blindly* — 15 candidates light up, reranker keeps 5.
  4. *Guard the edges* — a guardrail shield forms around the core.
  5. *Observe the middle* — trace orbits (Logfire + LangSmith).
- **Request lifecycle:** animated SVG pipeline with packets travelling User → Guardrails →
  Planner → (Retriever → FlashRank) / Memory → Responder → Portkey → Groq 70B ⇢ 8B fallback.
- **Architecture layers** (8 layers, colour-coded exactly like `ARCHITECTURE.md`).
- **Key technical decisions** (the 7 decisions from the README).
- **Evaluation framework** (6 metrics + thresholds).
- **Deployment topology** (Vercel ⇄ proxy ⇄ FastAPI on Docker host ⇄ Qdrant/Groq/Portkey/Logfire).

### `/console` — Agent console (replaces nothing; sits beside Streamlit)
- **Agent OS sidebar:** backend health (`/api/health`, latency), Memory ID (`thread_id`, uuid in
  localStorage), *Clear history & memory* (new thread id — same semantics as Streamlit),
  suggested prompts drawn from the golden dataset + guardrail tests, *View LangGraph* (proxied PNG).
- **Chat:** user/assistant turns, markdown answers (GFM), typewriter reveal (skippable, off under
  reduced motion), per-answer badges: route taken, rail type, cache hit, latency, status.
- **Inspector** for the selected answer:
  - **3D retrieval view:** same Signal Field; returned chunks that match the local snapshot light up
    and beams connect them to the query probe. Unmatched chunks are counted, never invented.
  - **Pipeline trace:** nodes animate along the path the backend actually took (derived from
    `thought_process`), labelled "trace replay". While waiting, a neutral in-flight indicator with
    elapsed time — it does not claim which node is running.
  - **Reasoning steps:** raw `thought_process` strings, including the planner's search term.
  - **Sources:** 5 chunk cards — rank, origin document, TRUE/NOISE badge (text, not colour only),
    character count, expandable full text.

### `/evals` — Evaluation suite (mirrors `evals/app.py`'s 3 steps)
1. **Ground truth:** 15 RAG samples (domain, question, reference, relevant contexts) + 6 guardrail tests.
2. **Live pipeline:** runs samples sequentially through `/api/query` (default spacing 10 s for RAG,
   2 s for guardrails — same as the Python suite; adjustable; stoppable). Captures
   `actual_response[:300]`, `actual_contexts = sources[:5]`, `actual_tools_called = [detectTool()]`
   (exact port of `evals/pipeline.detect_tool`). Guardrail confusion matrix + precision/recall/accuracy
   (exact port of `compute_guardrails_metrics`). Results persist in localStorage.
3. **Metrics:** Tool Correctness (Jaccard, computed in-browser — identical maths), guardrail metrics,
   plus a local **Signal ratio** (share of returned chunks whose origin is the sample's own source
   document — no LLM). The 5 RAGAS metrics stay in the Python judge; the page exports an enriched
   `golden_dataset.json` in the exact schema `evals/metrics.run_all_metrics()` consumes.

---

## 3. Architecture

```
Browser ──► Next.js (Vercel)
              ├─ app/ (RSC pages, client islands for 3D + interactive UI)
              └─ app/api/
                  ├─ query   POST → {BACKEND_URL}/query   (+ meta: latency, source matching, route)
                  ├─ health  GET  → {BACKEND_URL}/
                  └─ graph   GET  → {BACKEND_URL}/graph   (PNG passthrough)
                                  │
                                  ▼
                       FastAPI (Docker: Cloud Run / Render / Railway / Fly)
                       NeMo → LangGraph → Qdrant + FlashRank → Portkey → Groq
```

- **Source matching:** `scripts/build-corpus.mjs` reads `../processed_data/**` (the exact chunk
  text that was upserted to Qdrant as payload `text`) and `../DATA/**` (file inventory) and emits:
  - `src/data/chunks.server.json` — normalized-text → `{ docId, chunkIndex, sourceType }` (server only)
  - `src/data/field.json` — doc inventory + deterministic 3D layout seeds (client, small)
  - `src/data/golden.json` — copy of `evals/golden_dataset.json`
  Generated files are committed so builds never depend on paths outside `web/`.
- **Proxy hardening:** input validation (1–4000 chars), 58 s upstream timeout, best-effort per-IP
  rate limit (20/min), `maxDuration = 60`, never forwards cookies, normalizes upstream errors.

---

## 4. Stack and library ownership

| Concern | Library | Owns |
|---|---|---|
| Framework | Next.js 16 App Router, React 19, TypeScript strict | routing, RSC, route handlers |
| Styling | Tailwind CSS v4 (`@theme` tokens) | all DOM styling |
| 3D | three + @react-three/fiber + @react-three/drei | scene graph, render loop |
| Scroll | GSAP + ScrollTrigger | scroll progress → a mutable ref (never React state per frame) |
| DOM motion | Motion (`motion/react`) | enter/exit, layout, hover/tap of DOM only |
| Shared state | Zustand v5 (`import { create }`) | story stage, selected answer, highlight set |
| Markdown | react-markdown + remark-gfm | answer rendering |
| Icons | lucide-react | iconography |

Rules: one library per property; every tween/ScrollTrigger killed on unmount (`gsap.context` +
`revert`); `useFrame` reads from refs/`getState()`; points rendered as one `THREE.Points` with a
custom shader (additive soft discs), not per-point meshes; dpr capped `[1, 1.75]`; canvas stops
rendering when off-screen; `prefers-reduced-motion` → no autorotate, no scrub, instant text;
WebGL-unavailable fallback; colour never the only carrier of meaning.

---

## 5. Visual design

- Mood: an observatory for documents — deep night background, light as information.
- Palette: background `#05070d`; ink `#e6edf7`; muted `#8b97ab`; **signal** teal `#2dd4bf`;
  **noise** amber `#f59e0b` (low alpha in 3D); agent violet `#8b5cf6`; guard rose `#f43f5e`;
  gateway gold `#fbbf24`; obs cyan `#22d3ee`. Architecture layers reuse the README's colours.
- Type: Space Grotesk (display), Inter (body), JetBrains Mono (technical labels, traces).
- Surfaces: hairline borders `white/8`, subtle glass panels, no heavy drop shadows.
- Motion: purposeful — reveals on enter, packets along edges, pipeline replay; nothing loops
  forever under reduced motion.

---

## 6. Deliverables & acceptance

- `web/` builds with `npm run build`, typechecks clean, lints clean.
- With `BACKEND_URL` unset: landing + evals ground truth fully work; console shows a clear
  "connect backend" state; no console errors.
- With a backend: chat round-trips, guardrail/conversational/technical routes render correctly,
  sources match to TRUE/NOISE where the snapshot contains them, evals run and export.
- `web/README.md`: local dev, env vars, Vercel deploy (dashboard + CLI), backend deploy options
  (Cloud Run / Render / Railway / Fly) using the existing Dockerfile unchanged, troubleshooting.
