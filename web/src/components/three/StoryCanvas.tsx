"use client";

import { useMemo, useRef, type RefObject } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { SignalField, defaultDirector, type Director } from "./SignalField";
import { storyHighlights } from "@/lib/field";

/** Scene presets for each story stage: hero, problem, route, retrieve, guard, observe. */
const PRESETS: Omit<Director, "spin">[] = [
  { signal: 1, noise: 0.62, ambient: 0.6, focus: 0, prune: 0, beams: 0, shield: 0, orbits: 0 },
  { signal: 0.4, noise: 1.3, ambient: 0.45, focus: 0, prune: 0, beams: 0, shield: 0, orbits: 0 },
  { signal: 1.25, noise: 0.3, ambient: 0.35, focus: 0, prune: 0, beams: 0, shield: 0, orbits: 0 },
  { signal: 1, noise: 0.5, ambient: 0.3, focus: 0.85, prune: 0, beams: 1, shield: 0, orbits: 0 },
  { signal: 1, noise: 0.42, ambient: 0.35, focus: 0, prune: 0, beams: 0, shield: 1, orbits: 0 },
  { signal: 1, noise: 0.55, ambient: 0.5, focus: 0, prune: 0, beams: 0, shield: 0.35, orbits: 1 },
];

const WAYPOINTS: { pos: [number, number, number]; look: [number, number, number] }[] = [
  { pos: [0, 0.4, 10.2], look: [0, 1.0, 0] },
  { pos: [8.6, 2.8, 7.4], look: [1.2, 0, 0] },
  { pos: [0.6, 0.7, 5.6], look: [0, 0, 0] },
  { pos: [-3.6, 2.2, 5.3], look: [0, 0.3, 0] },
  { pos: [0, 5.6, 8.2], look: [0, 0, 0] },
  { pos: [6.2, -1.6, 9.4], look: [0, 0, 0] },
];

export const STORY_STAGES = WAYPOINTS.length;

const smooth = (x: number) => x * x * (3 - 2 * x);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

function Rig({ progressRef, directorRef, reduced }: { progressRef: RefObject<number>; directorRef: RefObject<Director>; reduced: boolean }) {
  // scratch vectors live in a ref so per-frame mutation is explicit
  const v = useRef({ look: new THREE.Vector3(), target: new THREE.Vector3(), targetLook: new THREE.Vector3(), tmp: new THREE.Vector3() });

  useFrame((state, dt) => {
    const { look, target, targetLook, tmp } = v.current;
    const t = clamp01(progressRef.current ?? 0) * (STORY_STAGES - 1);
    const i = Math.min(STORY_STAGES - 2, Math.floor(t));
    const f = reduced ? Math.round(t - i) : smooth(t - i);
    const a = WAYPOINTS[i];
    const b = WAYPOINTS[i + 1];
    target.set(...a.pos).lerp(tmp.set(...b.pos), f);
    targetLook.set(...a.look).lerp(tmp.set(...b.look), f);

    // Blend scene presets with the same curve so the field and camera stay in step.
    const pa = PRESETS[i];
    const pb = PRESETS[i + 1];
    const d = directorRef.current;
    if (!d) return;
    (Object.keys(pa) as (keyof typeof pa)[]).forEach((k) => {
      d[k] = pa[k] + (pb[k] - pa[k]) * f;
    });
    // Reranking: dropped candidates fade as the reader scrolls through the "retrieve" stage.
    d.prune = clamp01((t - 2.85) / 0.4);
    d.spin = reduced ? 0 : 0.025;

    const k = reduced ? 1 : 1 - Math.exp(-2.4 * Math.min(dt, 0.05));
    state.camera.position.lerp(target, k);
    look.lerp(targetLook, k);
    state.camera.lookAt(look);
  });
  return null;
}

export default function StoryCanvas({
  progressRef,
  active,
  reduced,
}: {
  progressRef: RefObject<number>;
  active: boolean;
  reduced: boolean;
}) {
  const director = useRef<Director>(defaultDirector());
  const highlights = useMemo(() => storyHighlights(), []);
  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={[1, 1.75]}
      camera={{ position: [0, 0.4, 10.2], fov: 50, near: 0.1, far: 80 }}
      gl={{ antialias: false, alpha: true, powerPreference: "high-performance" }}
      aria-hidden
    >
      <Rig progressRef={progressRef} directorRef={director} reduced={reduced} />
      <SignalField directorRef={director} highlights={highlights} />
    </Canvas>
  );
}
