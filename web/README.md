# Enterprise Agentic RAG — Web Console

A Next.js 16 frontend for the Enterprise Agentic RAG backend. It has a scroll-driven 3D landing page, an agent console that shows every answer's route, reasoning steps and sources, and an eval runner that mirrors `evals/app.py`.

The Python backend (FastAPI, NeMo Guardrails, LangGraph, Qdrant + FlashRank, LiteLLM gateway, Logfire), the Streamlit UIs and the RAGAS suite run on their own; see the backend changes below.

> **Backend changes.** To run on free tiers, these backend files were changed: `app/gateway/client.py` (Portkey → LiteLLM), `app/config.py` (model and guardrail settings), `app/guardrails/` (three layers: embedding matching, keywords, LLM harm classifier), `app/main.py` (`/guardrails-check`), `evals/metrics.py` (judge model setting) and the requirements files. To improve answer quality: `app/ingestion/` (chunk size limit, overlap and document label), `app/agents/nodes/responder.py` (answers only from the documents) and `planner.py` (routing rules, output clean-up). Set `QDRANT_COLLECTION` to use a collection other than `enterprise_rag`.

```
Browser ──► Next.js (Vercel)                       FastAPI container (any Docker host)
            ├─ /            3D story                ┌─────────────────────────────────┐
            ├─ /console     chat + inspector        │ NeMo Guardrails → LangGraph      │
            ├─ /evals       eval runner             │ Planner → Retriever → Responder  │
            └─ /api/query ──── BACKEND_URL ───────► │ Qdrant + FlashRank · LiteLLM/Groq│
               /api/health      (server-side)       └─────────────────────────────────┘
               /api/graph
```

The browser only talks to the Next.js origin. Route handlers forward to `BACKEND_URL` on the server, so:

- the backend needs **no CORS change**
- **no API keys** reach the browser (all LLM and DB keys stay on the backend)
- the proxy adds metadata without touching the backend: round-trip latency, plus each returned chunk's origin document and whether it is **TRUE** or **NOISE**, found by matching the chunk against the local `processed_data/` snapshot

---

## Pages

| Route | What it does |
|---|---|
| `/` | Hero and a pinned scroll story through a WebGL "Signal Field": 6 true docs form the core, 58 noisy docs form the shell. Then an interactive request-lifecycle diagram, the architecture layers, key decisions, the eval framework and deployment topology. |
| `/console` | Chat with the agent. Each answer shows the route (technical, conversational or guardrail type), cache hit and latency. The inspector shows the 3D retrieval space with the used chunks lit up, a pipeline trace, the raw `thought_process`, and the 5 sources labelled TRUE/NOISE. Memory ID and *Clear history & memory* behave like the Streamlit UI (new `thread_id`). |
| `/evals` | Step 1: golden dataset (15 RAG samples + 6 guardrail tests). Step 2: runs them live through the backend, with spacing and stop. Step 3: tool correctness (Jaccard) and guardrail precision/recall/accuracy, computed exactly as the Python code does, plus a local own-document share. Exports `golden_dataset.enriched.json` for the Python RAGAS judge. |

## Stack

Next.js 16 (App Router, Turbopack, Cache Components) · React 19 · TypeScript · Tailwind CSS v4 · three.js + @react-three/fiber + drei · GSAP ScrollTrigger · Motion · Zustand · react-markdown

Each animated property has a single owner:

- ScrollTrigger owns the scroll measurement and writes progress into a ref.
- R3F's `useFrame` owns the camera and the scene uniforms.
- Motion owns DOM transitions only.
- Zustand holds app state (chat, evals).

The field is a single `THREE.Points` draw call with a custom additive shader. Canvases stop rendering off-screen. `prefers-reduced-motion` turns off autorotation, scrubbing and the typewriter. Without WebGL, a static fallback is shown.

---

## Run locally

```bash
# 1. backend (repo root, unchanged)
uvicorn app.main:app --reload --port 8000

# 2. frontend
cd web
cp .env.example .env.local        # BACKEND_URL=http://localhost:8000
npm install
npm run dev                       # http://localhost:3000
```

Checks: `npm run typecheck`, `npm run lint`, `npm run build`.

### Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `BACKEND_URL` | yes | Base URL of the FastAPI backend, e.g. `https://rag-api-xyz.a.run.app` |
| `BACKEND_HEADERS` | no | JSON of extra headers forwarded to the backend (e.g. an API-gateway key) |
| `RATE_LIMIT_PER_MINUTE` | no | Per-IP limit on `/api/query` (default 20, `0` disables). Protects the backend's Groq quota on a public URL. |
| `NEXT_PUBLIC_REPO_URL` | no | GitHub link in the nav |

Without `BACKEND_URL` the site still builds and serves. The landing page and the evals ground truth work, and the console shows a "connect backend" panel.

---

## Deploy the frontend to Vercel

**Dashboard (recommended)**

1. Push this repository to GitHub.
2. In Vercel: **Add New → Project → Import** the repo.
3. Set **Root Directory** to `web`. The framework is detected as Next.js and needs no build settings.
4. Add the environment variable `BACKEND_URL` (Production and Preview).
5. Click **Deploy**.

**CLI**

```bash
cd web
npx vercel login
npx vercel link                              # create/link the project (root = web)
npx vercel env add BACKEND_URL production    # paste your backend URL
npx vercel --prod
```

`/api/query` sets `maxDuration = 60` and gives up on the backend after 58 s. That matches the 60 s timeout the Streamlit UI uses.

**Other frontend hosts:** any Node 20.9+ host runs `npm run build && npm start`. Netlify works through its Next.js runtime.

---

## Deploy the backend (unchanged Dockerfile)

The repo's `Dockerfile` installs `requirements-prod.txt`, copies `app/`, and serves on **port 8080**. Give it the variables from `.env.example` at the repo root: `GROQ_API_KEY`, `GROQ_FALLBACK_API_KEY`, `QDRANT_API_KEY`, `QDRANT_CLUSTER_ENDPOINT`, `GEMINI_API_KEY`, `LOGFIRE_TOKEN`, `LANGSMITH_*`. Plan for **≥ 2 GB RAM**, because NeMo Guardrails and FlashRank load models in-process.

> ⚠️ **Check before your first backend deploy.** `app/services/retrieval/embedding.py` imports `langchain_google_genai` when it loads, but `requirements-prod.txt` does not list `langchain-google-genai`, and none of its other packages install it. A container built from it will most likely fail at startup with `ModuleNotFoundError`. To fix it, add the line `langchain-google-genai` to `requirements-prod.txt`. That is a one-line backend change, so it was left for you to decide.

**Google Cloud Run** (the original target; `.gcloudignore` is already in the repo)

```bash
gcloud run deploy enterprise-rag-api --source . --region us-central1 \
  --allow-unauthenticated --memory 2Gi --cpu 2 --timeout 120 \
  --min-instances 1 --max-instances 1 \
  --set-env-vars GROQ_API_KEY=...,QDRANT_API_KEY=...,QDRANT_CLUSTER_ENDPOINT=...,GEMINI_API_KEY=...,LOGFIRE_TOKEN=...
```

`--max-instances 1` matters because LangGraph's `MemorySaver` lives in process memory. With several instances, a follow-up question can reach an instance that never saw the thread. `--min-instances 1` avoids cold starts longer than the proxy's 58 s limit. Prefer `--set-secrets` with Secret Manager for real keys.

**Render:** New → Web Service → connect the repo → runtime **Docker** (root of repo). Add the env vars plus `PORT=8080`. Choose an instance with at least 2 GB.

**Railway:** New Project → Deploy from GitHub repo. The Dockerfile is detected. Add the variables plus `PORT=8080`, then *Settings → Networking → Generate Domain*.

**Fly.io:** `fly launch --no-deploy` detects the Dockerfile. Set `internal_port = 8080` in `fly.toml`, run `fly secrets set GROQ_API_KEY=... ...`, then `fly deploy`. Use `fly scale memory 2048`.

Then set that public URL as `BACKEND_URL` in Vercel and redeploy.

---

## Data files

`src/data/*.json` is generated **read-only** from the Python project and committed, so builds never reach outside `web/`:

| File | From | Used by |
|---|---|---|
| `chunks.server.json` | `../processed_data/**` | server-only lookup: chunk text hash → document (TRUE/NOISE labelling) |
| `field.json` | `../DATA/**` + `processed_data` | 3D layout: document inventory, sizes, snapshot chunk counts |
| `golden.json` | `../evals/golden_dataset.json` | `/evals`, suggested prompts |

Run `npm run corpus` after re-running ingestion so the snapshot matches what is in Qdrant. A chunk the snapshot doesn't contain shows as **UNMATCHED**. The app never guesses its origin.

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| Console says *Backend not configured* | `BACKEND_URL` is unset on the deployment. Set it and redeploy. |
| *Backend unreachable* / 502 | The URL is wrong, or the service is private. Cloud Run needs `--allow-unauthenticated`. Otherwise put a gateway in front and pass its key via `BACKEND_HEADERS`. |
| 504 after ~58 s | Cold start or slow LLM. Keep a warm instance (`--min-instances 1`). |
| Many sources are UNMATCHED | `processed_data/` is out of sync with the Qdrant collection. Re-ingest, then `npm run corpus`. |
| *View LangGraph* is empty | `GET /graph` uses mermaid's web renderer, so the backend needs outbound internet. |
| 429 *Too many requests* | The proxy rate limit. Raise `RATE_LIMIT_PER_MINUTE` or increase the eval spacing. |

## Layout

```
web/
├─ BUILD_PROMPT.md          the build specification this app was built from
├─ scripts/build-corpus.mjs read-only data extraction from the Python project
└─ src/
   ├─ app/                  routes: /, /console, /evals, /api/{query,health,graph}
   ├─ components/
   │  ├─ three/             SignalField (points shader, beams, shield, orbits), Story/Console canvases
   │  ├─ landing/           scroll story, lifecycle diagram, sections
   │  ├─ console/           chat, inspector, sidebar, badges, markdown
   │  └─ evals/             eval suite
   ├─ lib/                  pipeline parsing (ports of detect_tool etc.), stores, field layout, server proxy helpers
   └─ data/                 generated JSON (see above)
```

Third-party licence notices: [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).
