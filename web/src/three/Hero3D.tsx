import { Component, lazy, Suspense, type ReactNode } from "react";
import { hasWebGL, isLowPower, usePrefersReducedMotion } from "../lib/app-context";
import type { InteractionFinding } from "../api/types";

const HeroScene = lazy(() => import("./HeroScene"));
const InteractionGraphScene = lazy(() => import("./InteractionGraph3D"));

/** Static, lightweight art used when WebGL is missing or the 3D scene fails. */
export function StaticHeroArt() {
  return (
    <svg className="hero-static" viewBox="0 0 400 320" role="img" aria-label="MediBridge AI">
      <defs>
        <radialGradient id="orb" cx="40%" cy="35%">
          <stop offset="0" stopColor="#a5f3fc" />
          <stop offset=".55" stopColor="#22d3ee" />
          <stop offset="1" stopColor="#0e7490" />
        </radialGradient>
        <linearGradient id="cap" x1="0" x2="1">
          <stop offset="0" stopColor="#a78bfa" />
          <stop offset="1" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <ellipse cx="200" cy="160" rx="150" ry="46" fill="none" stroke="#22d3ee" strokeOpacity=".5" />
      <ellipse cx="200" cy="160" rx="120" ry="120" fill="none" stroke="#a78bfa" strokeOpacity=".25" />
      <circle cx="200" cy="160" r="72" fill="url(#orb)" />
      <rect x="188" y="128" width="24" height="64" rx="6" fill="#ecfeff" opacity=".9" />
      <rect x="168" y="148" width="64" height="24" rx="6" fill="#ecfeff" opacity=".9" />
      <rect x="40" y="70" width="90" height="30" rx="15" fill="url(#cap)" transform="rotate(-25 85 85)" />
      <rect x="280" y="220" width="90" height="30" rx="15" fill="url(#cap)" transform="rotate(20 325 235)" />
    </svg>
  );
}

class GLBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Loading() {
  return (
    <div className="hero-loading" aria-hidden>
      <div className="orb-skeleton" />
    </div>
  );
}

export function Hero3D() {
  const reduced = usePrefersReducedMotion();
  if (!hasWebGL()) return <StaticHeroArt />;
  return (
    <GLBoundary fallback={<StaticHeroArt />}>
      <Suspense fallback={<Loading />}>
        <HeroScene reduced={reduced} lowPower={isLowPower()} />
      </Suspense>
    </GLBoundary>
  );
}

export function InteractionGraph({ names, findings }: { names: string[]; findings: InteractionFinding[] }) {
  const reduced = usePrefersReducedMotion();
  if (!hasWebGL()) return null;
  return (
    <GLBoundary fallback={null}>
      <Suspense fallback={<Loading />}>
        <InteractionGraphScene names={names} findings={findings} reduced={reduced} />
      </Suspense>
    </GLBoundary>
  );
}
