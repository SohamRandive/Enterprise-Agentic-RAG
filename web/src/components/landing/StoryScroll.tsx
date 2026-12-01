"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight, ArrowDown } from "lucide-react";
import { useInView, usePageVisible, useWebGLSupport, usePrefersReducedMotion } from "@/lib/hooks";
import { FIELD } from "@/lib/field";
import { STORY, STORY_STAGE_COUNT } from "./story";

const StoryCanvas = dynamic(() => import("@/components/three/StoryCanvas"), { ssr: false });

const trueDocs = FIELD.docs.filter((d) => d.type === "true").length;
const noisyDocs = FIELD.docs.filter((d) => d.type === "noisy").length;

/**
 * Hero + pinned scroll story. ScrollTrigger owns the scroll measurement and writes progress into a ref;
 * the R3F rig reads that ref every frame (camera + scene presets). Only the discrete stage index is React state.
 */
export function StoryScroll() {
  const wrap = useRef<HTMLDivElement>(null);
  const progress = useRef(0);
  const [stage, setStage] = useState(0);
  const reduced = usePrefersReducedMotion();
  const webgl = useWebGLSupport();
  const inView = useInView(wrap);
  const pageVisible = usePageVisible();

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: wrap.current,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          progress.current = self.progress;
          const s = Math.round(self.progress * (STORY_STAGE_COUNT - 1));
          setStage((prev) => (prev === s ? prev : s));
        },
      });
    }, wrap);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={wrap} className="relative" id="story">
      {/* Sticky stage: canvas + vignette + stage rail. Negative margin lets content scroll over it. */}
      <div className="sticky top-0 -mb-[100svh] h-[100svh] w-full overflow-hidden" aria-hidden>
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_40%,#0e1a2b_0%,#05070d_62%)]" />
        {webgl === false ? (
          <StaticField />
        ) : (
          <div className="absolute inset-0">
            <StoryCanvas progressRef={progress} active={inView && pageVisible} reduced={reduced} />
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,#05070d_100%)]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ink-950 to-transparent" />
        <StageRail stage={stage} />
      </div>

      <Hero />

      {STORY.map((p, i) => (
        <section
          key={p.n}
          className={`relative flex min-h-[115svh] items-center px-5 sm:px-10 ${i % 2 ? "justify-end" : "justify-start"}`}
          aria-labelledby={`story-${p.n}`}
        >
          <div
            className={`panel w-full max-w-[440px] p-6 shadow-[0_30px_120px_-40px_rgba(0,0,0,0.9)] transition-all duration-700 sm:p-7 lg:mx-[6vw] ${
              stage === i + 1 ? "opacity-100" : "opacity-40"
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs" style={{ color: p.accent }}>
                {p.n}
              </span>
              <span className="h-px flex-1" style={{ background: `linear-gradient(90deg, ${p.accent}66, transparent)` }} />
              <span className="eyebrow">{p.kicker}</span>
            </div>
            <h2 id={`story-${p.n}`} className="mt-4 font-display text-2xl font-semibold leading-tight tracking-tight text-white sm:text-[28px]">
              {p.title}
            </h2>
            <div className="mt-4 space-y-3 text-[14.5px] leading-relaxed text-ink-300">
              {p.body.map((b) => (
                <p key={b.slice(0, 24)}>{b}</p>
              ))}
            </div>
            {p.code && (
              <pre className="mt-5 whitespace-pre-wrap break-words rounded-lg border border-white/[0.07] bg-ink-950/80 px-3 py-2 font-mono text-[12px] text-ink-200">
                {p.code}
              </pre>
            )}
            <p className="mt-4 flex items-start gap-2 text-[12px] text-ink-400">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full" style={{ background: p.accent }} />
              {p.caption}
            </p>
          </div>
        </section>
      ))}
    </div>
  );
}

function Hero() {
  return (
    <section id="main" className="relative flex min-h-[100svh] flex-col items-center justify-center px-5 pt-24 text-center [text-shadow:0_2px_24px_rgba(5,7,13,0.9)]">
      <div className="flex flex-wrap justify-center gap-2">
        {["LangGraph", "NeMo Guardrails", "Qdrant + FlashRank", "LiteLLM", "RAGAS"].map((t) => (
          <span key={t} className="chip bg-ink-950/50 backdrop-blur">
            {t}
          </span>
        ))}
      </div>
      <h1 className="mt-7 max-w-4xl font-display text-[40px] font-semibold leading-[1.02] tracking-[-0.03em] text-white sm:text-6xl md:text-7xl">
        Grounded answers from a{" "}
        <span className="bg-gradient-to-r from-[#5eead4] via-signal to-[#22d3ee] bg-clip-text text-transparent">haystack of noise</span>.
      </h1>
      <p className="mt-6 max-w-2xl text-base leading-relaxed text-ink-300 sm:text-lg">
        A guardrailed, observable RAG agent that tells real technical documentation apart from noise, instead of trusting whatever the
        vector search hands it.
      </p>
      <div className="mt-9 flex flex-wrap justify-center gap-3">
        <Link href="/console" className="btn-primary px-5 py-2.5">
          Open the agent console <ArrowRight className="size-4" />
        </Link>
        <a href="#architecture" className="btn-ghost px-5 py-2.5">
          How it works
        </a>
      </div>
      <dl className="mt-14 grid grid-cols-2 gap-x-10 gap-y-5 sm:grid-cols-4">
        {[
          [String(trueDocs), "true documents", "text-signal"],
          [String(noisyDocs), "noisy documents", "text-noise"],
          ["15 → 5", "retrieve → rerank", "text-white"],
          ["6", "eval metrics", "text-white"],
        ].map(([v, l, c]) => (
          <div key={l} className="text-center">
            <dt className="sr-only">{l}</dt>
            <dd className={`font-display text-3xl font-semibold tracking-tight ${c}`}>{v}</dd>
            <dd className="mt-1 font-mono text-[11px] uppercase tracking-wider text-ink-400">{l}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-14 flex flex-col items-center gap-2 text-ink-400">
        <Legend />
        <span className="mt-4 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider">
          Scroll the story <ArrowDown className="size-3.5" />
        </span>
      </div>
    </section>
  );
}

function Legend() {
  return (
    <ul className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-[12px]">
      <li className="flex items-center gap-2">
        <span className="size-2 rounded-full bg-signal shadow-[0_0_10px] shadow-signal" /> True data (signal core)
      </li>
      <li className="flex items-center gap-2">
        <span className="size-2 rounded-full bg-noise shadow-[0_0_10px] shadow-noise" /> Noisy data (outer shell)
      </li>
      <li className="flex items-center gap-2">
        <span className="size-2 rounded-full bg-agent shadow-[0_0_10px] shadow-agent" /> Agent core
      </li>
    </ul>
  );
}

const RAIL = ["Overview", ...STORY.map((s) => s.kicker)];

/** Compact numeric rail — full labels would collide with right-aligned panels. */

function StageRail({ stage }: { stage: number }) {
  return (
    <ol className="absolute right-4 top-1/2 hidden -translate-y-1/2 flex-col gap-3 lg:flex" aria-label="Story progress">
      {RAIL.map((label, i) => (
        <li key={label} className="flex items-center justify-end gap-2.5" aria-current={stage === i ? "step" : undefined}>
          <span className="sr-only">{label}</span>
          <span
            aria-hidden
            className={`font-mono text-[10px] tabular-nums transition-colors duration-500 ${stage === i ? "text-ink-100" : "text-ink-600"}`}
          >
            {String(i).padStart(2, "0")}
          </span>
          <span
            className={`block h-px transition-all duration-500 ${stage === i ? "w-8 bg-signal" : stage > i ? "w-4 bg-ink-400" : "w-4 bg-ink-600"}`}
          />
        </li>
      ))}
    </ol>
  );
}

/** Non-WebGL fallback: a static constellation so the story still reads. */
function StaticField() {
  const dots = Array.from({ length: 140 }, (_, i) => {
    const a = i * 2.399963;
    const ring = i < 40 ? 9 + (i % 7) * 1.6 : 24 + (i % 11) * 2.6;
    return { x: 50 + Math.cos(a) * ring, y: 50 + Math.sin(a) * ring * 0.75, t: i < 40 };
  });
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full opacity-70">
      {dots.map((d, i) => (
        <circle key={i} cx={d.x} cy={d.y} r={d.t ? 0.45 : 0.3} fill={d.t ? "#2dd4bf" : "#f59e0b"} fillOpacity={d.t ? 0.9 : 0.5} />
      ))}
      <circle cx="50" cy="50" r="1.2" fill="#a78bfa" />
    </svg>
  );
}
