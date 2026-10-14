import React from "react";
import { usePerformance } from "../../context/PerformanceContext";

export interface GradientSheenProps {
  children: React.ReactNode;
  className?: string;
  as?: "span" | "h1" | "h2" | "h3" | "h4" | "div";
}

export const GradientSheen: React.FC<GradientSheenProps> = ({
  children,
  className = "",
  as: Component = "span",
}) => {
  const { reducedMotion, tier } = usePerformance();

  const isAnimated = !reducedMotion && tier !== "low";

  return (
    <Component
      className={`inline-block font-bold bg-clip-text text-transparent ${
        isAnimated
          ? "bg-[linear-gradient(110deg,#E8EEF9_20%,#22D3EE_40%,#E8EEF9_60%,#8B5CF6_80%,#E8EEF9_100%)] bg-[length:250%_100%] animate-[sheen-sweep_6s_ease-in-out_infinite]"
          : "bg-gradient-to-r from-[#22D3EE] via-[#E8EEF9] to-[#8B5CF6]"
      } ${className}`}
    >
      {children}
    </Component>
  );
};
