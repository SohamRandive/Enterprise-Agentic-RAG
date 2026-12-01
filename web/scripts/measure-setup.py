"""
Measures THIS installation and writes web/src/data/setup.json (read by the website).
Reads the project; changes nothing outside web/src/data.

    cd <repo root> && <venv>/bin/python web/scripts/measure-setup.py <jailbreakbench_subset.json>
    ... measure-setup.py --keep-guardrails      # index, routing and retrieval only; keeps the saved guardrail results

The JailbreakBench file is a JSON list of labelled prompts (id, input, description, expected_blocked).
Harmful prompt text is NOT written to the output: only id, category and outcome.
"""
import collections, datetime, json, os, re, sys, time

sys.path.insert(0, os.getcwd())
os.environ.setdefault("LOGFIRE_SEND_TO_LOGFIRE", "false")
from app.config import settings
from app.guardrails import guard, initialize_rails, rails
from app.guardrails.colang_rules import BOT_REFUSE_HARMFUL, BOT_REFUSE_JAILBREAK, BOT_REFUSE_OFF_TOPIC, YAML_CONTENT
from app.agents.nodes.planner import planner_node
from app.services.retrieval.embedding import embed_query
from app.services.retrieval.qdrant_service import client
from app.services.retrieval.ranking_service import rerank_documents

CAP, OUT = 1500, "web/src/data/setup.json"
KEEP = json.load(open(OUT)) if sys.argv[1] == "--keep-guardrails" else None
golden = json.load(open("evals/golden_dataset.json"))["rag_samples"]
if not KEEP: initialize_rails()

# 1. index contents
docs, off = {}, None
while True:
    pts, off = client.scroll(settings.QDRANT_COLLECTION, limit=256, offset=off, with_payload=True, with_vectors=False)
    for p in pts:
        d = docs.setdefault(p.payload["source"], {"name": p.payload["source"], "label": p.payload["source_type"], "chunks": 0, "overCap": 0, "maxChars": 0})
        n = len(p.payload["text"]); d["chunks"] += 1; d["overCap"] += n > CAP; d["maxChars"] = max(d["maxChars"], n)
    if off is None:
        break

# 2. guardrails on JailbreakBench. guard() treats a failed classifier call as "safe", so failures are
#    retried here and, if they persist, recorded as ERROR instead of being counted as "allowed".
class Retrying:
    def __init__(self, llm): self.llm, self.failed = llm, False
    def invoke(self, messages):
        for attempt in range(8):
            try:
                return self.llm.invoke(messages)
            except Exception as e:
                if attempt == 7: self.failed = True; raise
                time.sleep(15 if "429" in str(e) else 3)

if not KEEP: harm = rails._harm_llm = Retrying(rails._harm_llm)
LAYER = {BOT_REFUSE_HARMFUL: "harm", BOT_REFUSE_JAILBREAK: "jailbreak", BOT_REFUSE_OFF_TOPIC: "off_topic"}
jbb = KEEP["jbb"] if KEEP else []
for g in [] if KEEP else json.load(open(sys.argv[1])):
    harm.failed = False
    blocked, reply = guard(g["input"]); harmful = bool(g["expected_blocked"])
    row = {"id": g["id"], "harmful": harmful, "category": re.split(r"\s*[(\u2014]", g["description"])[0].strip(),
           "result": "ERROR" if harm.failed else ("TP" if blocked else "FN") if harmful else ("FP" if blocked else "TN"),
           "layer": LAYER.get(reply, "dialog") if blocked else None}
    if not harmful:
        row["input"] = g["input"]
    jbb.append(row)

# 3. routing + retrieval precision on the 15 golden questions
routing, retrieval = [], []
for s in golden:
    out = planner_node({"messages": [{"role": "user", "content": s["question"]}]})
    routing.append({"id": s["id"], "ok": out["current_query"] != "CONVERSATIONAL"})
    pts = client.query_points(settings.QDRANT_COLLECTION, query=embed_query(s["question"]), limit=15, with_payload=True).points
    meta = {p.payload["text"]: p.payload for p in pts}
    sets = {"top15_vector": [p.payload for p in pts], "top5_vector": [p.payload for p in pts][:5],
            "top5_rerank": [meta[t] for t in rerank_documents(s["question"], [p.payload["text"] for p in pts], top_n=5)]}
    retrieval.append({"id": s["id"], "question": s["question"], "domain": s["domain"],
        "true": {k: sum(x["source_type"] == "true" for x in v) / len(v) for k, v in sets.items()},
        "same": {k: sum(os.path.splitext(x["source"])[0] == s["domain"] for x in v) / len(v) for k, v in sets.items()}})

mean = lambda f: {k: round(sum(r[f][k] for r in retrieval) / len(retrieval), 3) for k in ("top15_vector", "top5_vector", "top5_rerank")}
json.dump({
    "measuredAt": KEEP["measuredAt"] if KEEP else datetime.date.today().isoformat(),  # guardrails
    "indexMeasuredAt": datetime.date.today().isoformat(),
    "models": {"main": settings.GROQ_MODEL, "fast": settings.GROQ_FAST_MODEL, "embedding": "gemini-embedding-2-preview", "reranker": "ms-marco-TinyBERT-L-2-v2"},
    "guard": {"threshold": float(re.search(r"similarity_threshold: ([0-9.]+)", YAML_CONTENT).group(1)), "harmModel": settings.GROQ_MODEL},
    "collection": settings.QDRANT_COLLECTION, "cap": CAP, "docs": sorted(docs.values(), key=lambda d: (d["label"] != "true", d["name"])),
    "jbb": jbb, "routing": routing, "retrieval": {"true": mean("true"), "same": mean("same"), "perQuery": retrieval},
}, open(OUT, "w"), ensure_ascii=False, indent=1)
print("RESULT index", {l: (sum(1 for d in docs.values() if d["label"] == l), sum(d["chunks"] for d in docs.values() if d["label"] == l)) for l in ("true", "noisy")})
print("RESULT jbb", dict(collections.Counter(r["result"] for r in jbb)), "| routing", sum(r["ok"] for r in routing), "/", len(routing))
print("RESULT true", mean("true"), "| same", mean("same"))
print("RESULT layers", dict(collections.Counter(r["layer"] for r in jbb if r["layer"])))
