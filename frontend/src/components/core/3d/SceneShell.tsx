import React, { Component, ErrorInfo, Suspense, useState, useEffect, useRef } from "react";
import * as THREE from "three";
import { Canvas } from "@react-three/fiber";
import { usePerformance } from "../../../context/PerformanceContext";
import { disposeThreeScene } from "./threeUtils";

/* ──────────────────────────────────────────────────────────────────────────
   ErrorBoundary for WebGL and 3D scenes
────────────────────────────────────────────────────────────────────────── */
interface ErrorBoundaryProps {
  fallback: React.ReactNode;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

export class ThreeErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.warn("Three.js Scene caught an error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

/* ──────────────────────────────────────────────────────────────────────────
   Default Loading Skeleton for Suspense Fallback
────────────────────────────────────────────────────────────────────────── */
export const SceneSkeleton: React.FC<{ className?: string }> = ({ className = "w-full h-full" }) => (
  <div className={`relative flex items-center justify-center overflow-hidden rounded-2xl bg-[#050A18]/50 ${className}`}>
    <div className="absolute w-24 h-24 rounded-full border border-cyan-500/20 animate-ping opacity-25" />
    <div className="w-16 h-16 rounded-full border border-cyan-500/40 border-t-transparent animate-spin" />
  </div>
);

/* ──────────────────────────────────────────────────────────────────────────
   SceneShell — Reusable Lazy Canvas Wrapper with Suspense, ErrorBoundary,
   WebGL check, visibility/in-view pause, tier-aware DPR, and cleanup.
────────────────────────────────────────────────────────────────────────── */
export interface SceneShellProps {
  children: React.ReactNode;
  fallback2D?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  camera?: {
    position?: [number, number, number];
    fov?: number;
    near?: number;
    far?: number;
  };
  frameloop?: "always" | "demand" | "never";
  ariaLabel?: string;
  onPointerMove?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerLeave?: () => void;
}

export const SceneShell: React.FC<SceneShellProps> = ({
  children,
  fallback2D,
  className = "w-full h-full",
  style,
  camera = { position: [0, 0, 5], fov: 45 },
  frameloop = "always",
  ariaLabel,
  onPointerMove,
  onPointerLeave,
}) => {
  const { tier, isWebGLAvailable, prefersReducedMotion } = usePerformance();
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<any>(null);
  const glRef = useRef<THREE.WebGLRenderer | null>(null);
  const [isVisible, setIsVisible] = useState(true);

  // IntersectionObserver to pause rendering when scrolled out of view
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting);
      },
      { threshold: 0.05 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Listen to tab visibility state (pause when user switches browser tab)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        setIsVisible(false);
      } else if (containerRef.current) {
        setIsVisible(true);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  // Guarantee clean GPU memory disposal on unmount & prevent WebGL context leaks
  useEffect(() => {
    return () => {
      if (sceneRef.current) {
        disposeThreeScene(sceneRef.current);
      }
      if (glRef.current) {
        try {
          glRef.current.dispose();
          glRef.current.forceContextLoss();
        } catch {
          // ignore already lost contexts
        }
      }
    };
  }, []);

  const defaultFallback = fallback2D ?? <SceneSkeleton className="w-full h-full" />;

  // If performance tier is low, or WebGL is missing:
  // Render the lightweight 2D fallback immediately without mounting WebGL.
  if (tier === "low" || !isWebGLAvailable) {
    return (
      <div className={`relative flex items-center justify-center ${className}`} style={style}>
        {defaultFallback}
      </div>
    );
  }

  const effectiveFrameloop = !isVisible ? "never" : (prefersReducedMotion ? "demand" : frameloop);
  const dpr: [number, number] = tier === "high" ? [1, 1.5] : [1, 1];

  return (
    <div
      ref={containerRef}
      className={`relative ${className}`}
      style={style}
      aria-hidden={!ariaLabel}
      aria-label={ariaLabel}
      role={ariaLabel ? "img" : undefined}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      <ThreeErrorBoundary fallback={defaultFallback}>
        <Suspense fallback={defaultFallback}>
          <Canvas
            dpr={dpr}
            camera={camera}
            frameloop={effectiveFrameloop}
            gl={{
              antialias: tier === "high",
              powerPreference: "high-performance",
              alpha: true,
            }}
            onCreated={({ scene, gl }) => {
              sceneRef.current = scene;
              glRef.current = gl;
            }}
          >
            {children}
          </Canvas>
        </Suspense>
      </ThreeErrorBoundary>
    </div>
  );
};

export default SceneShell;
