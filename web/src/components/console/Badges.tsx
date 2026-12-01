import { CircleAlert, MessagesSquare, Search, ShieldAlert, Zap, Timer, HelpCircle } from "lucide-react";
import { RAIL_LABEL, ROUTE_LABEL, type RouteInfo } from "@/lib/pipeline";
import type { SourceType } from "@/lib/types";

const ROUTE_STYLE = {
  technical: { cls: "border-signal/30 bg-signal/10 text-[#99f6e4]", Icon: Search },
  conversational: { cls: "border-agent/30 bg-agent/10 text-[#c4b5fd]", Icon: MessagesSquare },
  guardrails: { cls: "border-guard/30 bg-guard/10 text-[#fda4af]", Icon: ShieldAlert },
  error: { cls: "border-poor/30 bg-poor/10 text-poor", Icon: CircleAlert },
  unknown: { cls: "border-white/10 bg-white/5 text-ink-300", Icon: HelpCircle },
} as const;

export function RouteBadge({ info }: { info: RouteInfo }) {
  const { cls, Icon } = ROUTE_STYLE[info.route];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11.5px] font-medium ${cls}`}>
      <Icon className="size-3" />
      {info.route === "guardrails" && info.rail ? RAIL_LABEL[info.rail] : ROUTE_LABEL[info.route]}
    </span>
  );
}

export function CacheBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-gateway/30 bg-gateway/10 px-2 py-0.5 text-[11.5px] font-medium text-gateway">
      <Zap className="size-3" /> Cache hit
    </span>
  );
}

export function LatencyBadge({ ms }: { ms: number }) {
  return (
    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-ink-400">
      <Timer className="size-3" />
      {ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${ms}ms`}
    </span>
  );
}

export function SourceBadge({ type }: { type?: SourceType }) {
  if (type === "true")
    return <span className="rounded border border-signal/40 bg-signal/10 px-1.5 py-px font-mono text-[10px] font-semibold tracking-wider text-signal">TRUE</span>;
  if (type === "noisy")
    return <span className="rounded border border-noise/40 bg-noise/10 px-1.5 py-px font-mono text-[10px] font-semibold tracking-wider text-noise">NOISE</span>;
  return (
    <span
      className="rounded border border-white/15 bg-white/5 px-1.5 py-px font-mono text-[10px] font-semibold tracking-wider text-ink-400"
      title="This chunk is not in the local processed_data snapshot, so its origin is unknown"
    >
      UNMATCHED
    </span>
  );
}
