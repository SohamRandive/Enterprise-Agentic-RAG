"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { SignalField, defaultDirector, type Director } from "./SignalField";
import { buildField, docOf, type Highlight } from "@/lib/field";
import type { Route } from "@/lib/pipeline";
import type { SourceMeta } from "@/lib/types";

interface Props {
  sources: SourceMeta[] | null;
  route: Route | null;
  pending: boolean;
  reduced: boolean;
}

/** Interactive knowledge-base view: lights up the chunks a backend answer actually used. */
export default function ConsoleCanvas({ sources, route, pending, reduced }: Props) {
  const director = useRef<Director>({ ...defaultDirector(), spin: 0, orbits: 0.25 });
  const [hover, setHover] = useState<{ index: number; x: number; y: number } | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const geo = useMemo(() => buildField(), []);

  const highlights = useMemo<Highlight[]>(() => {
    if (!sources) return [];
    return sources.flatMap((s) => {
      if (!s.matched || s.docId === undefined || s.chunkIndex === undefined) return [];
      const index = geo.chunkPoint.get(`${s.docId}:${s.chunkIndex}`);
      return index === undefined ? [] : [{ index, kept: true }];
    });
  }, [sources, geo]);

  useEffect(() => {
    const d = director.current;
    d.focus = highlights.length ? 0.6 : 0;
    d.beams = highlights.length ? 1 : 0;
    d.prune = 1;
    d.shield = route === "guardrails" ? 1 : 0;
    d.signal = route === "conversational" ? 0.7 : 1;
    d.noise = route === "technical" ? 0.45 : 0.7;
    d.orbits = pending ? 1 : 0.25;
  }, [highlights, route, pending]);

  const hovered = hover ? hoverInfo(hover.index) : null;

  const onHover = (index: number | null, clientX: number, clientY: number) => {
    const rect = wrap.current?.getBoundingClientRect();
    if (index === null || !rect) return setHover(null);
    const x = Math.min(clientX - rect.left + 12, rect.width - 270);
    const y = clientY - rect.top + 12;
    setHover((prev) => (prev?.index === index ? prev : { index, x, y }));
  };

  return (
    <div ref={wrap} className="relative h-full w-full">
      <Canvas
        dpr={[1, 1.75]}
        camera={{ position: [0, 2.4, 11], fov: 50, near: 0.1, far: 80 }}
        gl={{ antialias: false, alpha: true, powerPreference: "high-performance" }}
        raycaster={{ params: { Points: { threshold: 0.09 } } } as never}
        aria-label="3D map of the knowledge base: true documents in the core, noisy documents in the outer shell"
      >
        <SignalField
          directorRef={director}
          highlights={highlights}
          onHover={onHover}
        />
        <OrbitControls
          enablePan={false}
          enableDamping
          minDistance={4}
          maxDistance={18}
          autoRotate={!reduced}
          autoRotateSpeed={0.35}
        />
      </Canvas>
      {hovered && hover && (
        <div
          className="pointer-events-none absolute z-10 max-w-[260px] rounded-md border border-white/10 bg-ink-950/90 px-2.5 py-1.5 text-[11px] leading-snug text-ink-100 shadow-xl backdrop-blur"
          style={{ left: Math.max(4, hover.x), top: hover.y }}
        >
          <div className="font-medium">{hovered.title}</div>
          <div className="mt-0.5 font-mono text-[10px] text-ink-400">
            <span className={hovered.type === "true" ? "text-signal" : "text-noise"}>{hovered.type === "true" ? "TRUE DATA" : "NOISE"}</span>
            {" · "}
            {hovered.detail}
          </div>
        </div>
      )}
    </div>
  );

  function hoverInfo(index: number) {
    const doc = docOf(geo.pointDoc[index]);
    if (!doc) return null;
    const isChunk = geo.kinds[index] === 0;
    let chunk = -1;
    if (isChunk) {
      for (const [key, i] of geo.chunkPoint) {
        if (i === index) chunk = Number(key.split(":")[1]);
      }
    }
    return {
      title: doc.name,
      type: doc.type,
      detail: isChunk ? `snapshot chunk #${chunk + 1}` : "document mass",
    };
  }
}
