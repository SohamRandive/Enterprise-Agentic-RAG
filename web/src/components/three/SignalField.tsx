"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import { buildField, type Highlight } from "@/lib/field";

/**
 * Visual targets for the scene. Owned by the parent (scroll story or console) as a mutable ref;
 * the scene only lerps toward it inside useFrame, so writes never trigger React renders.
 */
export interface Director {
  signal: number; // emphasis of true-document points
  noise: number; // emphasis of noisy-document points
  ambient: number; // emphasis of space dust
  focus: number; // 0..1 dims everything not highlighted
  prune: number; // 0..1 fades reranker-dropped candidates
  beams: number; // 0..1 beam visibility
  shield: number; // 0..1 guardrail shield
  orbits: number; // 0..1 trace orbits (observability)
  spin: number; // radians/sec idle rotation of the whole field
}

export const defaultDirector = (): Director => ({
  signal: 1,
  noise: 0.7,
  ambient: 0.6,
  focus: 0,
  prune: 0,
  beams: 0,
  shield: 0,
  orbits: 0,
  spin: 0.03,
});

const vertex = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uScale;
  uniform float uSignal;
  uniform float uNoise;
  uniform float uAmbient;
  uniform float uFocus;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aGroup;
  attribute float aSeed;
  attribute float aGlow;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    float t = uTime * 0.35 + aSeed * 6.2831;
    p += 0.035 * vec3(sin(t), cos(t * 1.3), sin(t * 0.7));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float emph = aGroup < 0.5 ? uSignal : (aGroup < 1.5 ? uNoise : uAmbient);
    float twinkle = 0.82 + 0.18 * sin(uTime * 1.6 + aSeed * 40.0);
    float dim = mix(1.0, 0.3, uFocus * (1.0 - clamp(aGlow, 0.0, 1.0)));
    gl_PointSize = aSize * uScale * (0.7 + 0.45 * emph + aGlow * 1.5) * uPixelRatio / max(-mv.z, 0.1);
    gl_Position = projectionMatrix * mv;
    vColor = mix(aColor, vec3(1.0), clamp(aGlow, 0.0, 1.0) * 0.35);
    vAlpha = (emph * twinkle) * dim + aGlow * 0.9;
  }
`;

const fragment = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float core = pow(smoothstep(0.5, 0.0, d), 1.7);
    float a = core * vAlpha;
    gl_FragColor = vec4(vColor * a, a);
  }
`;

const damp = (current: number, target: number, rate: number, dt: number) =>
  current + (target - current) * (1 - Math.exp(-rate * dt));

interface FieldProps {
  directorRef: RefObject<Director>;
  highlights?: Highlight[];
  probe?: [number, number, number] | null;
  onHover?: (pointIndex: number | null, clientX: number, clientY: number) => void;
}

export function SignalField({ directorRef, highlights = [], probe, onHover }: FieldProps) {
  const geo = useMemo(() => buildField(), []);
  const groupRef = useRef<THREE.Group>(null);
  const glowAttr = useRef<THREE.BufferAttribute>(null);
  const glowInit = useMemo(() => new Float32Array(geo.count), [geo.count]);
  const active = useRef(new Set<number>());
  const material = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uScale: { value: 150 },
      uSignal: { value: 1 },
      uNoise: { value: 0.7 },
      uAmbient: { value: 0.6 },
      uFocus: { value: 0 },
    }),
    [],
  );

  // Highlighted indices join the active set; they decay out once no longer highlighted.
  const highlightMap = useMemo(() => new Map(highlights.map((h) => [h.index, h.kept])), [highlights]);
  useEffect(() => {
    highlightMap.forEach((_, i) => active.current.add(i));
  }, [highlightMap]);

  useFrame((state, dt) => {
    const d = directorRef.current;
    const u = material.current?.uniforms;
    if (!d || !u) return;
    const step = Math.min(dt, 0.05);
    u.uTime.value = state.clock.elapsedTime;
    u.uPixelRatio.value = state.gl.getPixelRatio();
    u.uSignal.value = damp(u.uSignal.value, d.signal, 3, step);
    u.uNoise.value = damp(u.uNoise.value, d.noise, 3, step);
    u.uAmbient.value = damp(u.uAmbient.value, d.ambient, 3, step);
    u.uFocus.value = damp(u.uFocus.value, highlightMap.size ? d.focus : 0, 3, step);

    if (groupRef.current) groupRef.current.rotation.y += d.spin * step;

    const attr = glowAttr.current;
    if (active.current.size && attr) {
      const glow = attr.array as Float32Array;
      let dirty = false;
      active.current.forEach((i) => {
        const kept = highlightMap.get(i);
        const target = kept === undefined ? 0 : kept ? 1 : 0.75 * (1 - d.prune);
        const next = damp(glow[i], target, 4, step);
        if (Math.abs(next - glow[i]) > 1e-4) {
          glow[i] = next;
          dirty = true;
        } else if (kept === undefined) {
          glow[i] = 0;
          active.current.delete(i);
          dirty = true;
        }
      });
      if (dirty) attr.needsUpdate = true;
    }
  });

  const handleMove = onHover
    ? (e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        const idx = e.index ?? null;
        onHover(idx !== null && geo.pointDoc[idx] >= 0 ? idx : null, e.nativeEvent.clientX, e.nativeEvent.clientY);
      }
    : undefined;

  const resolvedProbe = useMemo<[number, number, number] | null>(() => {
    if (probe) return probe;
    if (!highlights.length) return null;
    const kept = highlights.filter((h) => h.kept);
    const src = kept.length ? kept : highlights;
    const c = [0, 0, 0];
    src.forEach((h) => {
      c[0] += geo.positions[h.index * 3];
      c[1] += geo.positions[h.index * 3 + 1];
      c[2] += geo.positions[h.index * 3 + 2];
    });
    return [(c[0] / src.length) * 0.45, (c[1] / src.length) * 0.45 + 0.9, (c[2] / src.length) * 0.45];
  }, [probe, highlights, geo]);

  return (
    <group ref={groupRef}>
      <points onPointerMove={handleMove} onPointerOut={onHover ? () => onHover(null, 0, 0) : undefined}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[geo.positions, 3]} />
          <bufferAttribute attach="attributes-aColor" args={[geo.colors, 3]} />
          <bufferAttribute attach="attributes-aSize" args={[geo.sizes, 1]} />
          <bufferAttribute attach="attributes-aGroup" args={[geo.groups, 1]} />
          <bufferAttribute attach="attributes-aSeed" args={[geo.seeds, 1]} />
          <bufferAttribute ref={glowAttr} attach="attributes-aGlow" args={[glowInit, 1]} usage={THREE.DynamicDrawUsage} />
        </bufferGeometry>
        <shaderMaterial
          ref={material}
          vertexShader={vertex}
          fragmentShader={fragment}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      <Core directorRef={directorRef} />
      <Shield directorRef={directorRef} />
      <Orbits directorRef={directorRef} />
      {resolvedProbe && <Beams directorRef={directorRef} highlights={highlights} probe={resolvedProbe} positions={geo.positions} />}
    </group>
  );
}

function Core({ directorRef }: { directorRef: RefObject<Director> }) {
  const halo = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!halo.current || !directorRef.current) return;
    const s = 1 + Math.sin(state.clock.elapsedTime * 1.4) * 0.08;
    halo.current.scale.setScalar(s);
  });
  return (
    <group>
      <mesh>
        <sphereGeometry args={[0.12, 24, 24]} />
        <meshBasicMaterial color="#ddd6fe" />
      </mesh>
      <mesh ref={halo}>
        <sphereGeometry args={[0.34, 24, 24]} />
        <meshBasicMaterial color="#8b5cf6" transparent opacity={0.1} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
    </group>
  );
}

function Shield({ directorRef }: { directorRef: RefObject<Director> }) {
  const wire = useRef<THREE.Mesh>(null);
  const shell = useRef<THREE.Mesh>(null);
  const v = useRef(0);
  useFrame((_, dt) => {
    const d = directorRef.current;
    if (!d || !wire.current || !shell.current) return;
    v.current = damp(v.current, d.shield, 3, Math.min(dt, 0.05));
    (wire.current.material as THREE.MeshBasicMaterial).opacity = v.current * 0.22;
    (shell.current.material as THREE.MeshBasicMaterial).opacity = v.current * 0.06;
    wire.current.rotation.y += dt * 0.08;
    wire.current.rotation.x += dt * 0.03;
    const s = 0.9 + v.current * 0.1;
    wire.current.scale.setScalar(s);
    shell.current.scale.setScalar(s);
    wire.current.visible = shell.current.visible = v.current > 0.005;
  });
  return (
    <group>
      <mesh ref={wire}>
        <icosahedronGeometry args={[2.55, 2]} />
        <meshBasicMaterial color="#fb7185" wireframe transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh ref={shell}>
        <sphereGeometry args={[2.5, 48, 48]} />
        <meshBasicMaterial color="#f43f5e" transparent opacity={0} side={THREE.BackSide} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
    </group>
  );
}

const ORBITS: { r: number; rot: [number, number, number]; speed: number }[] = [
  { r: 3.1, rot: [1.2, 0.2, 0], speed: 0.5 },
  { r: 3.5, rot: [0.4, 0.9, 0.3], speed: -0.36 },
  { r: 3.9, rot: [1.7, -0.5, 0.6], speed: 0.27 },
];

function Orbits({ directorRef }: { directorRef: RefObject<Director> }) {
  const root = useRef<THREE.Group>(null);
  const v = useRef(0);
  useFrame((state, dt) => {
    const d = directorRef.current;
    if (!d || !root.current) return;
    v.current = damp(v.current, d.orbits, 3, Math.min(dt, 0.05));
    root.current.visible = v.current > 0.005;
    root.current.children.forEach((ring, i) => {
      const [torus, span] = (ring as THREE.Group).children as [THREE.Mesh, THREE.Mesh];
      (torus.material as THREE.MeshBasicMaterial).opacity = v.current * 0.38;
      (span.material as THREE.MeshBasicMaterial).opacity = v.current;
      const a = state.clock.elapsedTime * ORBITS[i].speed;
      span.position.set(Math.cos(a) * ORBITS[i].r, Math.sin(a) * ORBITS[i].r, 0);
    });
  });
  return (
    <group ref={root}>
      {ORBITS.map((o, i) => (
        <group key={i} rotation={o.rot}>
          <mesh>
            <torusGeometry args={[o.r, 0.006, 8, 160]} />
            <meshBasicMaterial color="#22d3ee" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.05, 12, 12]} />
            <meshBasicMaterial color="#a5f3fc" transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

interface BeamsProps {
  directorRef: RefObject<Director>;
  highlights: Highlight[];
  probe: [number, number, number];
  positions: Float32Array;
}

function Beams({ directorRef, highlights, probe, positions }: BeamsProps) {
  const lines = useRef<(THREE.Object3D | null)[]>([]);
  const probeMesh = useRef<THREE.Mesh>(null);
  const v = useRef(0);
  useFrame((state, dt) => {
    const d = directorRef.current;
    if (!d) return;
    v.current = damp(v.current, d.beams, 3, Math.min(dt, 0.05));
    highlights.forEach((h, i) => {
      const line = lines.current[i] as unknown as { material?: { opacity: number } } | null;
      if (line?.material) line.material.opacity = v.current * (h.kept ? 0.85 : 0.4 * (1 - d.prune));
    });
    if (probeMesh.current) {
      const m = probeMesh.current.material as THREE.MeshBasicMaterial;
      m.opacity = v.current;
      probeMesh.current.scale.setScalar(1 + Math.sin(state.clock.elapsedTime * 3) * 0.12);
    }
  });
  return (
    <group>
      <mesh ref={probeMesh} position={probe}>
        <sphereGeometry args={[0.07, 16, 16]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0} />
      </mesh>
      {highlights.map((h, i) => (
        <Line
          key={`${h.index}-${i}`}
          ref={(el) => {
            lines.current[i] = el as unknown as THREE.Object3D | null;
          }}
          points={[probe, [positions[h.index * 3], positions[h.index * 3 + 1], positions[h.index * 3 + 2]]]}
          color={h.kept ? "#5eead4" : "#fbbf24"}
          lineWidth={h.kept ? 1.4 : 0.8}
          dashed={!h.kept}
          dashSize={0.08}
          gapSize={0.06}
          transparent
          opacity={0}
          depthWrite={false}
        />
      ))}
    </group>
  );
}
