"use client";

import { useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { SignalField, defaultDirector, type Director } from "./SignalField";

/** Slowly turning knowledge base for the overview hero. Drag to orbit; still under reduced motion. */
export default function HeroField({ reduced, active }: { reduced: boolean; active: boolean }) {
  const director = useRef<Director>({ ...defaultDirector(), noise: 1, spin: 0, orbits: 0.35 });
  return (
    <Canvas
      frameloop={reduced ? "demand" : active ? "always" : "never"}
      dpr={[1, 1.75]}
      camera={{ position: [0, 2, 11], fov: 50, near: 0.1, far: 80 }}
      gl={{ antialias: false, alpha: true, powerPreference: "high-performance" }}
      aria-label="3D map of the knowledge base: true documents in the core, noisy documents around it"
    >
      <SignalField directorRef={director} />
      <OrbitControls enablePan={false} enableZoom={false} autoRotate={!reduced} autoRotateSpeed={0.7} />
    </Canvas>
  );
}
