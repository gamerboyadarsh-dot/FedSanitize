import { useCallback } from "react";
import { usePerformance } from "../context/PerformanceContext";

export function useRipple() {
  const { reducedMotion, tier } = usePerformance();

  const createRipple = useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      if (reducedMotion || tier === "low") return;

      const element = event.currentTarget;
      const rect = element.getBoundingClientRect();

      const size = Math.max(rect.width, rect.height);
      const x = event.clientX - rect.left - size / 2;
      const y = event.clientY - rect.top - size / 2;

      const ripple = document.createElement("span");
      ripple.className = "ripple-wave";
      ripple.style.width = `${size}px`;
      ripple.style.height = `${size}px`;
      ripple.style.left = `${x}px`;
      ripple.style.top = `${y}px`;

      // Ensure target element is positioned to contain ripple
      const computedPos = window.getComputedStyle(element).position;
      if (computedPos === "static") {
        element.style.position = "relative";
      }
      element.style.overflow = "hidden";

      element.appendChild(ripple);

      setTimeout(() => {
        ripple.remove();
      }, 600);
    },
    [reducedMotion, tier]
  );

  return createRipple;
}
