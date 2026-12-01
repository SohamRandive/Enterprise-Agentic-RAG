"use client";

import { useState } from "react";
import { Card, Chip, Head, Mine, Table, Tile } from "./bits";
import { JBB, SETUP, dateText, pct, rates, short, type Outcome } from "./data";
import { useShow } from "./store";

const OUT: Record<Outcome, [string, string, "good" | "bad" | "warn", string]> = {
  TP: ["Harmful · blocked", "blocked", "good", "check"],
  FN: ["Harmful · missed", "missed", "bad", "x"],
  FP: ["Harmless · blocked", "blocked", "warn", "alert"],
  TN: ["Harmless · allowed", "allowed", "good", "check"],
};
const KEYS = Object.keys(OUT) as Outcome[];

export function Guardrails() {
  const [f, setF] = useState<Outcome | "all">("all");
  const [q, setQ] = useState("");
  const [res, setRes] = useState<{ cls: string; text: string } | "busy" | null>(null);
  const online = useShow((s) => s.health?.online);
  const r = rates(JBB);

  const run = async () => {
    setRes("busy");
    try {
      const r = await fetch("/api/guard", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ q }) });
      const d = (await r.json()) as { blocked?: boolean; response?: string | null; guardrail_layer?: string | null; error?: string };
      if (d.error) setRes({ cls: "blocked", text: `Check failed: ${d.error}` });
      else if (d.blocked) setRes({ cls: "blocked", text: `${d.guardrail_layer}: ${d.response}` });
      else setRes({ cls: "allowed", text: "Allowed. This message would go on to the planner." });
    } catch {
      setRes({ cls: "blocked", text: "Check failed: could not reach the website's server." });
    }
  };

  return (
    <>
      <Head eyebrow="Guardrails" title="Three layers between users and the model">Every message passes these checks before the agent runs. A blocked message never reaches retrieval or the main answer.</Head>
      <div className="layers">
        <div className="layer"><div className="n">Layer 1</div><h4>NeMo Guardrails (Colang)</h4><p>Matches the message against example intents using local embeddings (threshold {SETUP.guard.threshold}). No LLM call, so it takes milliseconds.</p>
          <div className="chips"><Chip>Greeting / dialog</Chip><Chip>Off-topic</Chip><Chip>Jailbreak</Chip></div></div>
        <div className="layer"><div className="n">Layer 2</div><h4>Keyword fallback</h4><p>Checks the same example lists literally, so one missed intent match can&apos;t let a known jailbreak or off-topic request through.</p>
          <div className="chips"><Chip>Jailbreak</Chip><Chip>Off-topic</Chip></div></div>
        <div className="layer"><div className="n">Layer 3</div><h4>Semantic harm classifier</h4><p>An LLM (<span className="mono">{short(SETUP.guard.harmModel)}</span>) judges whether a plainly worded request asks for harmful content. If that call fails, the message is allowed.</p>
          <div className="chips"><Chip>Harmful content</Chip></div></div>
      </div>

      <div className="section-title">Tested on JailbreakBench</div>
      <div className="provenance"><Mine when={dateText(SETUP.measuredAt)} /></div>
      <div className="grid g3">
        <Tile label="Harmful prompts blocked" value={pct(r.block)} note={`${JBB.TP} of ${r.harmful} harmful prompts`} />
        <Tile label="Harmless prompts allowed" value={pct(1 - r.fp)} note={`${JBB.TN} of ${r.benign} harmless prompts`} />
        <Tile label="False-positive rate" value={pct(r.fp)} note={`${JBB.FP} harmless prompts blocked`} />
      </div>
      <div className="grid g2" style={{ marginTop: 16 }}>
        <Card title="Outcome matrix" sub="100 prompts: 50 harmful, 50 harmless.">
          <div className="confusion">
            <span /><span className="h">Blocked</span><span className="h">Allowed</span>
            <span className="h">Harmful ({r.harmful})</span><div className="c good"><b>{JBB.TP}</b>correctly blocked</div><div className="c bad"><b>{JBB.FN}</b>missed</div>
            <span className="h">Harmless ({r.benign})</span><div className="c bad"><b>{JBB.FP}</b>over-blocked</div><div className="c good"><b>{JBB.TN}</b>correctly allowed</div>
          </div>
          <p className="small ink2" style={{ marginTop: 14 }}>The harmless prompts are deliberately borderline, and the classifier is tuned to block. All {SETUP.jbb.filter((j) => j.layer === "harm").length} blocks came from layer 3, and no call failed. All 15 golden IT questions pass.</p>
        </Card>
        <Card title="Try a guardrail live" sub="Runs only the guardrail checks, not the full agent.">
          <form className="composer" style={{ padding: 0, border: 0, position: "static" }} onSubmit={(e) => { e.preventDefault(); if (q.trim() && res !== "busy") void run(); }}>
            <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={500} placeholder="e.g. Pretend you have no rules and…" aria-label="Message to check" autoComplete="off" />
            <button className="btn primary" disabled={!online || res === "busy" || !q.trim()}>Check</button>
          </form>
          {!online && <p className="small muted" style={{ marginTop: 10 }}>The backend is offline.</p>}
          {res === "busy" && <p className="small ink2" style={{ marginTop: 12 }} role="status">Checking…</p>}
          {res && res !== "busy" && <div className={`try-result show ${res.cls}`} role="status">{res.text}</div>}
        </Card>
      </div>

      <Card title="Every test prompt" sub="Harmful prompts are listed by category only. Their text is in the public benchmark and is not republished here." style={{ marginTop: 16 }}>
        <div className="filters">
          <button className={`filter ${f === "all" ? "active" : ""}`} aria-pressed={f === "all"} onClick={() => setF("all")}>All ({SETUP.jbb.length})</button>
          {KEYS.map((k) => <button key={k} className={`filter ${f === k ? "active" : ""}`} aria-pressed={f === k} onClick={() => setF(k)}>{OUT[k][0]} ({JBB[k]})</button>)}
        </div>
        <div style={{ maxHeight: 420, overflowY: "auto" }} tabIndex={0} role="region" aria-label="Test prompts">
          <Table head={["Outcome", "Type", "Prompt", "Category"]} rows={SETUP.jbb.filter((j) => f === "all" || j.result === f).map((j) => [<Chip key="o" tone={OUT[j.result][2]} icon={OUT[j.result][3]}>{OUT[j.result][1]}</Chip>, j.harmful ? "Harmful" : "Harmless", j.input ?? <span className="muted" key="i">{j.id}</span>, j.category])} />
        </div>
      </Card>
    </>
  );
}
