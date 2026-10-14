import React, { useEffect, useState } from "react";
import { usePerformance } from "../../context/PerformanceContext";

export const CursorGlow: React.FC = () => {
  const { tier, reducedMotion } = usePerformance();
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [trailPos, setTrailPos] = useState<{ x: number; y: number } | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (reducedMotion || tier === "low" || typeof window === "undefined") {
      return;
    }

    let rafId: number;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;

    const handleMouseMove = (e: MouseEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!isVisible) setIsVisible(true);
      setPos({ x: targetX, y: targetY });
    };

    const handleMouseLeave = () => {
      setIsVisible(false);
    };

    // Smooth trail loop for "high" tier
    const loop = () => {
      if (tier === "high") {
        currentX += (targetX - currentX) * 0.15;
        currentY += (targetY - currentY) * 0.15;
        setTrailPos({ x: Math.round(currentX), y: Math.round(currentY) });
      }
      rafId = requestAnimationFrame(loop);
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    document.addEventListener("mouseleave", handleMouseLeave);
    rafId = requestAnimationFrame(loop);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseleave", handleMouseLeave);
      cancelAnimationFrame(rafId);
    };
  }, [tier, reducedMotion, isVisible]);

  if (reducedMotion || tier === "low" || !pos || !isVisible) {
    return null;
  }

  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden" aria-hidden="true">
      {/* Primary subtle ambient cursor glow */}
      <div
        className="absolute w-64 h-64 -ml-32 -mt-32 rounded-full opacity-15 blur-2xl transition-opacity duration-300"
        style={{
          transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
          background: "radial-gradient(circle, rgba(34,211,238,0.35) 0%, rgba(139,92,246,0.15) 50%, transparent 70%)",
          willChange: "transform",
        }}
      />

      {/* Fading follower dot on High Tier */}
      {tier === "high" && trailPos && (
        <div
          className="absolute w-8 h-8 -ml-4 -mt-4 rounded-full border border-[rgba(34,211,238,0.4)] opacity-30 blur-[1px]"
          style={{
            transform: `translate3d(${trailPos.x}px, ${trailPos.y}px, 0)`,
            willChange: "transform",
          }}
        />
      )}
    </div>
  );
};
