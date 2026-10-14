import React from "react";
import { usePerformance } from "../../../context/PerformanceContext";

interface ViewModeToggleProps {
  mode: "2d" | "3d";
  onChange: (mode: "2d" | "3d") => void;
  className?: string;
}

export const ViewModeToggle: React.FC<ViewModeToggleProps> = ({
  mode,
  onChange,
  className = "",
}) => {
  const { tier } = usePerformance();

  // On low tier, 3D is disabled
  const is3dDisabled = tier === "low";

  return (
    <div
      className={`inline-flex items-center p-0.5 rounded-lg bg-[var(--bg-base)] border border-[var(--border-subtle)] text-xs font-mono ${className}`}
      role="group"
      aria-label="View Dimension Mode"
    >
      <button
        type="button"
        onClick={() => onChange("2d")}
        aria-pressed={mode === "2d"}
        aria-label="Switch to 2D View"
        className={`px-2.5 py-1 rounded-md transition-all font-semibold select-none focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--cyan)] ${
          mode === "2d"
            ? "bg-[var(--bg-elevated)] text-[var(--cyan)] shadow-sm border border-[var(--cyan-border)]"
            : "text-[var(--text-muted)] hover:text-white"
        }`}
      >
        2D
      </button>

      <button
        type="button"
        disabled={is3dDisabled}
        onClick={() => !is3dDisabled && onChange("3d")}
        aria-pressed={mode === "3d"}
        aria-label="Switch to 3D View"
        title={is3dDisabled ? "3D disabled on Low performance tier" : "Switch to 3D Visualization"}
        className={`px-2.5 py-1 rounded-md transition-all font-semibold select-none flex items-center gap-1 focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--cyan)] ${
          mode === "3d"
            ? "bg-[var(--bg-elevated)] text-[var(--cyan)] shadow-sm border border-[var(--cyan-border)]"
            : is3dDisabled
            ? "text-[var(--text-muted)] opacity-40 cursor-not-allowed"
            : "text-[var(--text-muted)] hover:text-white"
        }`}
      >
        3D
        {tier === "high" && mode !== "3d" && (
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--cyan)] animate-pulse" />
        )}
      </button>
    </div>
  );
};

export default ViewModeToggle;
