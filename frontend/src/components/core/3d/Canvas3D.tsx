import React, { Component, ErrorInfo, useState, useEffect, useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { usePerformance } from "../../../context/PerformanceContext";
import { disposeThreeScene } from "./threeUtils";

/* ──────────────────────────────────────────────────────────────────────────
   ErrorBoundary for WebGL and 3D scene crashes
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
    console.warn("Three.js Canvas3D caught an error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

/* ──────────────────────────────────────────────────────────────────────────
   Canvas3D — Governed, Viewport-Aware, Low-Tier-Bypassing R3F Canvas
────────────────────────────────────────────────────────────────────────── */
export interface Canvas3DProps {
  children: React.ReactNode;
  fallback2D: React.ReactNode;
  className?: string;
  ariaLabel?: string;
  camera?: any;
  frameloop?: "always" | "demand" | "never";
  style?: React.CSSProperties;
}

export const Canvas3D: React.FC<Canvas3DProps> = ({
  children,
  fallback2D,
  className = "w-full h-full",
  ariaLabel,
  camera = { position: [0, 0, 5], fov: 45 },
  frameloop = "always",
  style,
}) => {
  const { tier, isWebGLAvailable, prefersReducedMotion } = usePerformance();
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<any>(null);
  const [isVisible, setIsVisible] = useState(true);

  // If performance tier is low, or WebGL is missing, or reduced motion preferred:
  // Render the lightweight 2D fallback immediately without mounting WebGL.
  if (tier === "low" || !isWebGLAvailable) {
    return <div className={`relative ${className}`} style={style}>{fallback2D}</div>;
  }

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

  // Guarantee clean GPU memory disposal on unmount
  useEffect(() => {
    return () => {
      if (sceneRef.current) {
        disposeThreeScene(sceneRef.current);
      }
    };
  }, []);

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
    >
      <ThreeErrorBoundary fallback={fallback2D}>
        <Canvas
          dpr={dpr}
          camera={camera}
          frameloop={effectiveFrameloop}
          gl={{
            antialias: tier === "high",
            powerPreference: "high-performance",
            alpha: true,
          }}
          onCreated={({ scene }) => {
            sceneRef.current = scene;
          }}
        >
          {children}
        </Canvas>
      </ThreeErrorBoundary>
    </div>
  );
};
