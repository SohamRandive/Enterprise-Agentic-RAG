"use client";

import { parseRoute, ROUTE_LABEL } from "@/lib/pipeline";
import { Card, Chip, Head, Row, Table } from "./bits";
import { SETUP, short } from "./data";
import { useShow } from "./store";

const { main, fast, embedding, reranker } = SETUP.models;

export function Gateway() {
  const { msgs, check, checking, runCheck, health } = useShow();
  const rows = msgs.filter((m) => !m.pending).map((m) => ({ m, info: m.res ? parseRoute(m.res.thought_process, m.res.status, m.res.answer) : null })).reverse();
  return (
    <>
      <Head eyebrow="LLM gateway" title="Resilient model access through LiteLLM">Planner and responder calls go through an in-process LiteLLM router with retries, a fallback model and a cache. No separate service or account is needed.</Head>
      <Card title="Fallback chain" sub="Two retries, then the next model.">
        <div className="chain">
          <div className="chain-node"><div className="k">App</div><div className="v">Planner &amp; responder</div><div className="d">LangGraph nodes</div></div>
          <div className="chain-arrow">→</div>
          <div className="chain-node primary"><div className="k">Primary · via LiteLLM</div><div className="v mono">{main}</div><div className="d">Groq</div></div>
          <div className="chain-arrow">on failure →</div>
          <div className="chain-node"><div className="k">Fallback · via LiteLLM</div><div className="v mono">{fast}</div><div className="d">Groq, same account</div></div>
        </div>
        <p className="small ink2" style={{ marginTop: 12 }}>Both models use the same Groq key here, so an account-wide outage or a revoked key would stop both.</p>
      </Card>
      <div className="grid g2" style={{ marginTop: 16 }}>
        <Card title="Live gateway check" sub="Sends one short message through the whole agent." action={<button className="btn small primary" disabled={checking || !health?.online} onClick={() => void runCheck()}>{checking ? "Checking…" : "Run check"}</button>}>
          <div className="status-list">
            {!check && !checking && <p className="small ink2">{health?.online ? "Not checked yet." : "The backend is offline."}</p>}
            {checking && <div className="status-row" role="status"><span className="spinner" /><span className="label">Calling the agent…</span></div>}
            {check && !checking && (
              <>
                <Row dot={check.ok ? "ok" : "bad"} label={check.ok ? "Answered" : "Failed"}>{check.secs.toFixed(1)} s</Row>
                <Row dot={check.ok ? "ok" : "bad"} label="Reply">{check.detail}</Row>
              </>
            )}
          </div>
        </Card>
        <Card title="Models in use" sub="Names are set in .env; no code change is needed to swap one.">
          <Table head={["Role", "Model"]} rows={[["Planner, responder", main], ["Gateway fallback", fast], ["Embeddings", embedding], ["Reranker", reranker], ["Guardrail matching", "all-MiniLM-L6-v2 (FastEmbed, local)"]].map(([a, b]) => [a, <span className="mono" key="m">{short(b)}</span>])} />
        </Card>
      </div>
      <Card title="Routes taken in this session" sub="Every live-demo answer records its path. The backend does not report which model answered." style={{ marginTop: 16 }}>
        {rows.length === 0 ? <p className="small ink2">No questions asked yet. Run the live demo and each answer will appear here.</p> : (
          <Table head={["Question", "Route", "Cache", "Time taken"]} num={[3]} rows={rows.map(({ m, info }) => [m.q, info ? ROUTE_LABEL[info.route] : "Error", info?.cacheHit ? <Chip key="c" tone="good" icon="bolt">hit</Chip> : "—", `${(m.secs ?? 0).toFixed(1)} s`])} />
        )}
      </Card>
    </>
  );
}
