import { useRef, useEffect, useState } from "react";
import { usePerformance } from "../context/PerformanceContext";

export interface UseMagneticOptions {
  threshold?: number; // distance in px to start pulling (default 60)
  maxOffset?: number; // maximum displacement in px (default 8)
}

export function useMagneticButton<T extends HTMLElement = HTMLButtonElement>(
  options: UseMagneticOptions = {}
) {
  const { threshold = 60, maxOffset = 8 } = options;
  const { tier, reducedMotion } = usePerformance();
  const ref = useRef<T | null>(null);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    if (reducedMotion || tier === "low" || typeof window === "undefined") {
      setOffset({ x: 0, y: 0 });
      return;
    }

    const element = ref.current;
    if (!element) return;

    const handleMouseMove = (e: MouseEvent) => {
      const rect = element.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const distX = e.clientX - centerX;
      const distY = e.clientY - centerY;
      const distance = Math.hypot(distX, distY);

      if (distance < threshold) {
        const pull = (1 - distance / threshold);
        const pullX = (distX / distance) * maxOffset * pull;
        const pullY = (distY / distance) * maxOffset * pull;
        setOffset({ x: pullX, y: pullY });
      } else {
        setOffset({ x: 0, y: 0 });
      }
    };

    const handleMouseLeave = () => {
      setOffset({ x: 0, y: 0 });
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      handleMouseLeave();
    };
  }, [tier, reducedMotion, threshold, maxOffset]);

  const style: React.CSSProperties =
    offset.x === 0 && offset.y === 0
      ? { transition: "transform 0.3s cubic-bezier(0.22, 1, 0.36, 1)" }
      : {
          transform: `translate3d(${offset.x.toFixed(2)}px, ${offset.y.toFixed(2)}px, 0)`,
          transition: "transform 0.1s ease-out",
          willChange: "transform",
        };

  return { ref, style, offset };
}
