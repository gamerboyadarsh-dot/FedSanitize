import React from "react";
import type { ArenaTimelineStep } from "../../types/telemetry";
import { Clock } from "lucide-react";
import { SpotlightCard } from "../core/SpotlightCard";
import { Typewriter } from "../core/Typewriter";

interface Props {
  steps: ArenaTimelineStep[];
  currentStepIdx: number;
  onSelectStep?: (idx: number) => void;
}

const SCENES = [
  { id: "INTRO", label: "INIT" },
  { id: "TRAINING", label: "TRAIN" },
  { id: "ATTACK", label: "ATTACK" },
  { id: "UPDATE_FLOW", label: "UPDATES" },
  { id: "LAYER1", label: "LAYER 1" },
  { id: "MARS", label: "MARS" },
  { id: "AGGREGATION", label: "AGGREGATE" },
  { id: "RESULT", label: "RESULT" },
];

export const TimelineScrubber: React.FC<Props> = ({ steps, currentStepIdx, onSelectStep }) => {
  if (!steps.length) return null;
  const total = steps.length;
  const idx = Math.min(currentStepIdx, total - 1);
  const current = steps[idx];
  const pct = total > 1 ? (idx / (total - 1)) * 100 : 0;
  const activeScene = current.scene;

  // Find approximate step index for each phase
  const getPhaseStepIndex = (phaseId: string) => {
    const foundIdx = steps.findIndex((s) => s.scene === phaseId || s.scene.includes(phaseId) || phaseId.includes(s.scene));
    return foundIdx !== -1 ? foundIdx : 0;
  };

  return (
    <SpotlightCard className="p-5 space-y-4 bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
      {/* Header Info */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2 border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-[var(--cyan)]" />
          <span className="text-xs font-semibold text-[var(--text-primary)]">
            Timeline Step <strong className="font-mono text-[var(--cyan)]">{idx + 1}</strong> / <span className="font-mono text-[var(--text-muted)]">{total}</span>
          </span>
          <span className="text-[var(--border-strong)]">·</span>
          <span className="ds-chip ds-chip-info text-[10px] font-mono py-0.5 px-2">
            Phase: {activeScene}
          </span>
        </div>

        <span className="text-[11px] text-[var(--text-muted)] font-mono">
          Scrub slider or click phase milestones
        </span>
      </div>

      {/* Integrated Scrubber with Phase Milestones as Ticks that Light Up */}
      <div className="pt-2 pb-1 relative">
        {/* Track container */}
        <div className="relative w-full h-2.5 bg-[var(--bg-elevated)] rounded-full overflow-visible mb-6">
          {/* Active progress fill */}
          <div
            className="h-full bg-gradient-to-r from-[var(--cyan)] to-[var(--green)] rounded-full transition-all duration-300 relative shadow-[0_0_12px_rgba(34,211,238,0.4)]"
            style={{ width: `${pct}%` }}
          >
            {/* Glowing thumb at current position */}
            <div 
              className="absolute right-0 top-1/2 transform translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-white border-2 border-[var(--cyan)] shadow-[0_0_12px_var(--cyan-glow)] pointer-events-none"
            />
          </div>

          {/* 8 Phase Milestone Ticks across the track */}
          <div className="absolute inset-0 flex justify-between items-center px-1 pointer-events-none">
            {SCENES.map((scn, scnIdx) => {
              const stepTarget = getPhaseStepIndex(scn.id);
              const isPastOrCurrent = idx >= stepTarget || (scnIdx / (SCENES.length - 1)) * 100 <= pct;
              
              return (
                <div
                  key={scn.id}
                  className="flex flex-col items-center pointer-events-auto cursor-pointer"
                  onClick={() => onSelectStep?.(stepTarget)}
                  title={`Jump to ${scn.label} phase`}
                >
                  {/* Tick Dot */}
                  <div
                    className={`w-2 h-2 rounded-full border transition-all duration-300 ${
                      isPastOrCurrent
                        ? "bg-[var(--cyan)] border-white shadow-[0_0_6px_var(--cyan-glow)] scale-125"
                        : "bg-[var(--bg-elevated)] border-[var(--border-strong)]"
                    }`}
                  />
                  {/* Phase Label below tick */}
                  <span
                    className={`text-[9px] font-mono mt-2 transition-colors whitespace-nowrap ${
                      isPastOrCurrent
                        ? "text-[var(--cyan)] font-bold shadow-sm"
                        : "text-[var(--text-muted)]"
                    }`}
                  >
                    {scn.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Range input slider */}
        <input
          type="range"
          min={0}
          max={total - 1}
          value={idx}
          onChange={(e) => onSelectStep?.(Number(e.target.value))}
          className="w-full opacity-0 absolute inset-0 cursor-pointer h-8 -top-1"
          aria-label="Timeline Scrubber"
          data-lenis-prevent
        />
      </div>

      {/* Current Event Description Box */}
      <div className="p-3 rounded-xl bg-[var(--cyan-tint)] border border-[var(--cyan-border)] text-xs text-[var(--text-primary)] leading-relaxed">
        <strong className="font-mono text-[var(--cyan)] mr-1.5">{current.event.event_type}:</strong>
        <Typewriter key={current.description} text={current.description} speed={14} />
      </div>
    </SpotlightCard>
  );
};
