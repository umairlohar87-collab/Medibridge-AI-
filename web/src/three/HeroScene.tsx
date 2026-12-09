import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { Float, OrbitControls, MeshDistortMaterial, Environment, Lightformer, Sparkles } from "@react-three/drei";
import * as THREE from "three";

/** Half-capsule profile revolved around Y: a hemisphere cap plus a straight wall. */
function useHalfCapsuleGeometry(radius = 0.22, length = 0.42) {
  return useMemo(() => {
    const pts: THREE.Vector2[] = [];
    const steps = 14;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * (Math.PI / 2);
      pts.push(new THREE.Vector2(Math.sin(a) * radius, length + Math.cos(a) * radius));
    }
    pts.push(new THREE.Vector2(radius, 0));
    pts.reverse();
    return new THREE.LatheGeometry(pts, 40);
  }, [radius, length]);
}

interface CapsuleProps {
  position: [number, number, number];
  rotation: [number, number, number];
  colorA: string;
  colorB: string;
  speed: number;
  reduced: boolean;
}

/** Two-tone medicine capsule. Hover to highlight, click to spin it open. */
function Capsule({ position, rotation, colorA, colorB, speed, reduced }: CapsuleProps) {
  const geo = useHalfCapsuleGeometry();
  const group = useRef<THREE.Group>(null);
  const top = useRef<THREE.Mesh>(null);
  const bottom = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const spin = useRef(0);
  const open = useRef(0);

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    if (!reduced) g.rotation.y += dt * speed;
    if (spin.current > 0) {
      const step = Math.min(spin.current, dt * 9);
      g.rotation.z += step;
      spin.current -= step;
    }
    const targetOpen = spin.current > 0 ? 0.18 : 0;
    open.current = THREE.MathUtils.damp(open.current, targetOpen, 6, dt);
    if (top.current) top.current.position.y = open.current;
    if (bottom.current) bottom.current.position.y = -open.current;
    const s = THREE.MathUtils.damp(g.scale.x, hovered ? 1.22 : 1, 8, dt);
    g.scale.setScalar(s);
  });

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    spin.current += Math.PI * 2;
  };

  return (
    <Float speed={reduced ? 0 : 1.6} rotationIntensity={reduced ? 0 : 0.6} floatIntensity={reduced ? 0 : 1.2}>
      <group
        ref={group}
        position={position}
        rotation={rotation}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = "";
        }}
        onClick={onClick}
      >
        <mesh ref={top} geometry={geo} castShadow>
          <meshPhysicalMaterial color={colorA} roughness={0.18} metalness={0.05} clearcoat={1} clearcoatRoughness={0.1} emissive={colorA} emissiveIntensity={hovered ? 0.45 : 0.08} />
        </mesh>
        <mesh ref={bottom} geometry={geo} rotation={[Math.PI, 0, 0]}>
          <meshPhysicalMaterial color={colorB} roughness={0.25} metalness={0.02} clearcoat={1} clearcoatRoughness={0.15} emissive={colorB} emissiveIntensity={hovered ? 0.35 : 0.04} transmission={0.35} thickness={0.4} />
        </mesh>
      </group>
    </Float>
  );
}

/** Central AI core: a distorting glass-like orb inside a rotating wireframe shell. */
function AICore({ reduced }: { reduced: boolean }) {
  const shell = useRef<THREE.Mesh>(null);
  const ringA = useRef<THREE.Mesh>(null);
  const ringB = useRef<THREE.Mesh>(null);
  const [pulse, setPulse] = useState(false);

  useFrame((state, dt) => {
    if (reduced) return;
    if (shell.current) {
      shell.current.rotation.y += dt * 0.25;
      shell.current.rotation.x += dt * 0.12;
    }
    if (ringA.current) ringA.current.rotation.z += dt * 0.5;
    if (ringB.current) ringB.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.6) * 0.6 + 1.2;
  });

  return (
    <group onClick={() => setPulse((p) => !p)}>
      <mesh>
        <icosahedronGeometry args={[0.85, 12]} />
        <MeshDistortMaterial
          color={pulse ? "#a78bfa" : "#22d3ee"}
          emissive={pulse ? "#7c3aed" : "#0e7490"}
          emissiveIntensity={0.55}
          roughness={0.12}
          metalness={0.35}
          distort={reduced ? 0 : 0.38}
          speed={reduced ? 0 : 2.2}
        />
      </mesh>
      <mesh ref={shell} scale={1.32}>
        <icosahedronGeometry args={[1, 1]} />
        <meshBasicMaterial color="#67e8f9" wireframe transparent opacity={0.22} />
      </mesh>
      <mesh ref={ringA} rotation={[Math.PI / 2.4, 0, 0]}>
        <torusGeometry args={[1.62, 0.012, 16, 160]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.65} />
      </mesh>
      <mesh ref={ringB} rotation={[1.2, 0.4, 0]}>
        <torusGeometry args={[1.86, 0.008, 16, 160]} />
        <meshBasicMaterial color="#a78bfa" transparent opacity={0.5} />
      </mesh>
      {/* medical cross hologram */}
      <group position={[0, 0, 0.92]}>
        <mesh>
          <boxGeometry args={[0.46, 0.13, 0.02]} />
          <meshBasicMaterial color="#ecfeff" transparent opacity={0.85} />
        </mesh>
        <mesh>
          <boxGeometry args={[0.13, 0.46, 0.02]} />
          <meshBasicMaterial color="#ecfeff" transparent opacity={0.85} />
        </mesh>
      </group>
    </group>
  );
}

/** DNA-like helix of glowing beads orbiting the core. */
function Helix({ reduced, count = 44 }: { reduced: boolean; count?: number }) {
  const ref = useRef<THREE.Group>(null);
  const beads = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const t = i / count;
        const a = t * Math.PI * 6;
        const y = (t - 0.5) * 4.2;
        return [
          [Math.cos(a) * 0.45 + 2.6, y, Math.sin(a) * 0.45] as [number, number, number],
          [Math.cos(a + Math.PI) * 0.45 + 2.6, y, Math.sin(a + Math.PI) * 0.45] as [number, number, number],
        ];
      }),
    [count],
  );
  useFrame((_, dt) => {
    if (!reduced && ref.current) ref.current.rotation.y += dt * 0.35;
  });
  return (
    <group ref={ref} rotation={[0, 0, 0.35]}>
      {beads.map(([a, b], i) => (
        <group key={i}>
          <mesh position={a}>
            <sphereGeometry args={[0.045, 12, 12]} />
            <meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={1.2} />
          </mesh>
          <mesh position={b}>
            <sphereGeometry args={[0.045, 12, 12]} />
            <meshStandardMaterial color="#a78bfa" emissive="#a78bfa" emissiveIntensity={1.2} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Gentle parallax: tilts the whole scene toward the pointer (camera stays under OrbitControls). */
function Parallax({ reduced, children }: { reduced: boolean; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame((state, dt) => {
    if (reduced || !g.current) return;
    g.current.rotation.y = THREE.MathUtils.damp(g.current.rotation.y, state.pointer.x * 0.25, 3, dt);
    g.current.rotation.x = THREE.MathUtils.damp(g.current.rotation.x, -state.pointer.y * 0.15, 3, dt);
  });
  return <group ref={g}>{children}</group>;
}

const CAPSULES: Omit<CapsuleProps, "reduced">[] = [
  { position: [-2.5, 1.0, 0.4], rotation: [0.4, 0, 0.9], colorA: "#22d3ee", colorB: "#f8fafc", speed: 0.5 },
  { position: [-2.0, -1.3, 0.9], rotation: [-0.3, 0.2, -0.6], colorA: "#f472b6", colorB: "#fde68a", speed: -0.4 },
  { position: [1.7, 1.55, -0.4], rotation: [0.2, 0.3, -1.1], colorA: "#a78bfa", colorB: "#e0e7ff", speed: 0.6 },
  { position: [1.35, -1.55, 1.0], rotation: [0.5, -0.2, 0.5], colorA: "#34d399", colorB: "#ecfdf5", speed: -0.5 },
  { position: [-0.6, 2.0, -1.2], rotation: [0.1, 0.5, 1.4], colorA: "#fb923c", colorB: "#fff7ed", speed: 0.35 },
];

export default function HeroScene({ reduced, lowPower }: { reduced: boolean; lowPower: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);

  // Stop rendering when the hero scrolls out of view (battery/CPU friendly).
  useEffect(() => {
    const el = wrap.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={wrap} className="hero-canvas">
      <Canvas
        dpr={lowPower ? [1, 1.25] : [1, 2]}
        camera={{ position: [0, 0.2, 6.9], fov: 42 }}
        frameloop={reduced ? "demand" : visible ? "always" : "never"}
        gl={{ antialias: !lowPower, alpha: true, powerPreference: "high-performance" }}
      >
        <ambientLight intensity={0.35} />
        <pointLight position={[4, 4, 4]} intensity={40} color="#67e8f9" />
        <pointLight position={[-4, -2, 3]} intensity={28} color="#a78bfa" />
        <Environment resolution={64}>
          <Lightformer intensity={2} position={[0, 3, 4]} scale={[6, 2, 1]} color="#e0f2fe" />
          <Lightformer intensity={1.4} position={[-4, -1, 2]} scale={[2, 4, 1]} color="#c4b5fd" />
        </Environment>
        <Parallax reduced={reduced}>
          <AICore reduced={reduced} />
          <Helix reduced={reduced} count={lowPower ? 26 : 44} />
          {CAPSULES.map((c, i) => (
            <Capsule key={i} {...c} reduced={reduced} />
          ))}
          {!reduced && <Sparkles count={lowPower ? 40 : 110} scale={[9, 6, 4]} size={2.2} speed={0.35} color="#a5f3fc" opacity={0.7} />}
        </Parallax>
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          autoRotate={!reduced}
          autoRotateSpeed={0.5}
          rotateSpeed={0.5}
          minDistance={6.9}
          maxDistance={6.9}
          minPolarAngle={Math.PI / 3}
          maxPolarAngle={(2 * Math.PI) / 3}
        />
      </Canvas>
    </div>
  );
}
