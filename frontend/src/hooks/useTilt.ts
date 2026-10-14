import { useState, useRef, useEffect } from "react";
import { usePerformance } from "../context/PerformanceContext";

export interface UseTiltOptions {
  maxTilt?: number; // max tilt degrees (default 4)
  perspective?: number; // default 1000px
  glare?: boolean;
}

export function useTilt<T extends HTMLElement = HTMLDivElement>(options: UseTiltOptions = {}) {
  const { maxTilt = 4, perspective = 1000, glare = true } = options;
  const { tier, reducedMotion } = usePerformance();
  const ref = useRef<T | null>(null);

  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [glarePos, setGlarePos] = useState({ x: 50, y: 50, opacity: 0 });
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    const isTouch = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
    if (reducedMotion || tier === "low" || isTouch) {
      setTilt({ rx: 0, ry: 0 });
      setGlarePos({ x: 50, y: 50, opacity: 0 });
      return;
    }

    const node = ref.current;
    if (!node) return;

    const handleMouseMove = (e: MouseEvent) => {
      const rect = node.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const px = (x / rect.width) * 2 - 1; // -1 to 1
      const py = (y / rect.height) * 2 - 1; // -1 to 1

      // Tilt angles (in degrees, capped at maxTilt)
      const ry = px * maxTilt;
      const rx = -py * maxTilt;

      setTilt({ rx, ry });

      if (glare) {
        setGlarePos({
          x: (x / rect.width) * 100,
          y: (y / rect.height) * 100,
          opacity: 0.15,
        });
      }
    };

    const handleMouseEnter = () => setIsHovered(true);
    const handleMouseLeave = () => {
      setIsHovered(false);
      setTilt({ rx: 0, ry: 0 });
      setGlarePos((prev) => ({ ...prev, opacity: 0 }));
    };

    node.addEventListener("mousemove", handleMouseMove, { passive: true });
    node.addEventListener("mouseenter", handleMouseEnter);
    node.addEventListener("mouseleave", handleMouseLeave);

    return () => {
      node.removeEventListener("mousemove", handleMouseMove);
      node.removeEventListener("mouseenter", handleMouseEnter);
      node.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, [tier, reducedMotion, maxTilt, glare]);

  const tiltStyle: React.CSSProperties =
    reducedMotion || tier === "low"
      ? {}
      : {
          transform: isHovered
            ? `perspective(${perspective}px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) translateZ(0)`
            : `perspective(${perspective}px) rotateX(0deg) rotateY(0deg) translateZ(0)`,
          transition: isHovered ? "transform 0.1s ease-out" : "transform 0.4s cubic-bezier(0.22, 1, 0.36, 1)",
          transformStyle: "preserve-3d",
          willChange: "transform",
        };

  const glareStyle: React.CSSProperties =
    reducedMotion || tier === "low" || !glare
      ? { display: "none" }
      : {
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background: `radial-gradient(circle at ${glarePos.x}% ${glarePos.y}%, rgba(255, 255, 255, ${glarePos.opacity}) 0%, transparent 65%)`,
          borderRadius: "inherit",
          transition: "opacity 0.25s ease",
          zIndex: 10,
        };

  return { ref, tiltStyle, glareStyle, isHovered };
}
