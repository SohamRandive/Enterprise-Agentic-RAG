"""
RAGAS on THIS installation. Writes web/src/data/ragas.json after every metric, so a quota stop loses nothing.

    <eval-venv>/bin/python web/scripts/measure-ragas.py collect <answers.json>                  # asks the running backend
    <eval-venv>/bin/python web/scripts/measure-ragas.py judge <answers.json> <model> <metric>...

Only retrieved contexts are judged (never the answer key's). Nothing in evals/ is used or changed.
"""
import asyncio, datetime, json, os, sys, time, types, uuid
try:
    import langchain_community.chat_models.vertexai  # noqa: F401  (ragas 0.4.3 imports this removed module)
except ModuleNotFoundError:
    m = types.ModuleType("langchain_community.chat_models.vertexai"); m.ChatVertexAI = type("ChatVertexAI", (), {}); sys.modules[m.__name__] = m
import requests
from dotenv import dotenv_values

OUT, ANSWER_CHARS, CONTEXT_CHARS = "web/src/data/ragas.json", 2000, 16000
golden = json.load(open("evals/golden_dataset.json"))["rag_samples"]
load = lambda p, d: json.load(open(p)) if os.path.exists(p) else d

def collect(path):
    done = load(path, {}); run = uuid.uuid4().hex[:6]
    for s in golden:
        k = str(s["id"])
        if k in done: continue
        r = requests.post("http://localhost:8000/query", json={"q": s["question"], "thread_id": f"ragas-{run}-{k}"}, timeout=300).json()
        if r.get("status") == "error" or not r.get("answer"): print("FAILED", k, flush=True); time.sleep(60); continue
        # what the responder really saw: chunks in order, skipping any that would pass its 25,000-char limit
        seen, n = [], 0
        for c in r.get("sources") or []:
            if n + len(c) >= 25000: continue
            seen.append(c.removeprefix("CONTENT: ")); n += len(c) + 2
        done[k] = {"question": s["question"], "reference": s["reference"], "answer": r["answer"], "contexts": seen, "plan": r["thought_process"]}
        json.dump(done, open(path, "w"), ensure_ascii=False); print("OK", k, len(r["answer"]), "chars,", len(seen), "chunks", flush=True); time.sleep(62)

def save(meta, key, entry):
    """Re-read before writing, so two judges running at once keep each other's metrics."""
    r = load(OUT, {"metrics": {}}); r.update(meta); r["metrics"][key] = entry
    tmp = f"{OUT}.{os.getpid()}"
    with open(tmp, "w") as f: json.dump(r, f, indent=1)
    os.replace(tmp, OUT)

def cut(contexts):
    out, left = [], CONTEXT_CHARS
    for c in contexts:
        if left <= 0: break
        out.append(c[:left]); left -= len(c)
    return out or ["(no context was retrieved)"]

async def judge(path, model, metrics):
    from openai import AsyncOpenAI
    from ragas.llms import llm_factory
    from ragas.embeddings.base import BaseRagasEmbedding
    from ragas.metrics.collections import AnswerCorrectness, AnswerRelevancy, ContextPrecision, ContextRecall, Faithfulness
    from fastembed import TextEmbedding

    class Local(BaseRagasEmbedding):
        def __init__(self): super().__init__(); self.m = TextEmbedding("sentence-transformers/all-MiniLM-L6-v2")
        def embed_text(self, text, **kw): return next(iter(self.m.embed([text]))).tolist()
        async def aembed_text(self, text, **kw): return self.embed_text(text)

    env = dotenv_values(".env")
    client = AsyncOpenAI(api_key=env.get("JUDGE_GROQ") or env["GROQ_API_KEY"], base_url="https://api.groq.com/openai/v1", max_retries=8, timeout=180)
    qwen = model.startswith("qwen")
    llm = llm_factory(model, provider="openai", client=client, max_tokens=1000 if qwen else 4096, reasoning_effort="none" if qwen else "low")
    emb = Local()
    make = {
        "faithfulness": (lambda: Faithfulness(llm=llm), lambda s: dict(user_input=s["question"], response=s["a"], retrieved_contexts=s["c"])),
        "answer_relevancy": (lambda: AnswerRelevancy(llm=llm, embeddings=emb), lambda s: dict(user_input=s["question"], response=s["a"])),
        "context_precision": (lambda: ContextPrecision(llm=llm), lambda s: dict(user_input=s["question"], reference=s["reference"], retrieved_contexts=s["c"])),
        "context_recall": (lambda: ContextRecall(llm=llm), lambda s: dict(user_input=s["question"], reference=s["reference"], retrieved_contexts=s["c"])),
        "answer_correctness": (lambda: AnswerCorrectness(llm=llm, embeddings=emb), lambda s: dict(user_input=s["question"], response=s["a"], reference=s["reference"])),
    }
    data = load(path, {}); report = load(OUT, {"metrics": {}})
    meta = dict(answers=len(data), withContext=sum(bool(d["contexts"]) for d in data.values()), total=len(golden), collectedAt=datetime.date.fromtimestamp(os.path.getmtime(path)).isoformat(),
                  answerCut=sum(len(d["answer"]) > ANSWER_CHARS for d in data.values()), contextCut=sum(sum(map(len, d["contexts"])) > CONTEXT_CHARS for d in data.values()))
    for key in metrics:
        entry = report["metrics"].get(key)
        if not entry or entry["judge"] != model: entry = {"judge": model, "scores": {}}
        metric, fails = make[key][0](), 0
        for k, d in data.items():
            if k in entry["scores"]: continue
            s = {**d, "a": d["answer"][:ANSWER_CHARS], "c": cut(d["contexts"])}
            for attempt in range(4):
                try:
                    v = float((await metric.ascore(**make[key][1](s))).value)
                    if v != v: raise ValueError("nan")
                    entry["scores"][k] = round(v, 3); fails = 0; break
                except Exception as e:
                    msg = str(e)
                    print("RETRY", key, k, type(e).__name__, msg[:150].replace("\n", " "), flush=True)
                    if "per day" in msg or "TPD" in msg: fails = 99; break
                    await asyncio.sleep(45 * (attempt + 1))
            else: fails += 1
            save(meta, key, entry)
            if fails >= 3: print("STOP", key, flush=True); break
            await asyncio.sleep(20)
        vals = list(entry["scores"].values())
        print("RESULT", key, model, len(vals), "/", len(data), "mean", round(sum(vals) / len(vals), 3) if vals else None, flush=True)

if __name__ == "__main__":
    collect(sys.argv[2]) if sys.argv[1] == "collect" else asyncio.run(judge(sys.argv[2], sys.argv[3], sys.argv[4:]))
