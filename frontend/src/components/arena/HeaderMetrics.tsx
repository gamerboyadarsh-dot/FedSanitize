import React from "react";
import type { ArenaSummary } from "../../types/telemetry";
import { AnimatedNumber } from "../core/AnimatedNumber";
import { SpotlightCard } from "../core/SpotlightCard";

interface Props {
  summary: ArenaSummary;
}

export const HeaderMetrics: React.FC<Props> = ({ summary }) => {
  const accVal = summary.clean_accuracy > 1 ? summary.clean_accuracy : summary.clean_accuracy * 100;
  const asrVal = summary.backdoor_asr > 1 ? summary.backdoor_asr : summary.backdoor_asr * 100;
  const asrColor = asrVal < 2 ? "var(--green)" : asrVal < 10 ? "var(--amber)" : "var(--red)";

  const getThreatTierColor = (tier: string) => {
    switch (tier) {
      case "CRITICAL":
      case "HIGH":
        return "var(--red)";
      case "MEDIUM":
        return "var(--amber)";
      case "LOW":
      default:
        return "var(--green)";
    }
  };

  const threatColor = getThreatTierColor(summary.threat_tier);

  return (
    <SpotlightCard className="p-5 mb-5 bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)]">
        {/* Round */}
        <div className="pt-2 sm:pt-0 sm:px-3 first:pl-0">
          <span className="eyebrow block mb-1 text-[10px]">Replay Round</span>
          <div className="kpi-value text-2xl text-[var(--cyan)] font-mono">
            #{summary.round_id}
          </div>
          <span className="text-[11px] text-[var(--text-muted)] font-mono">Forensic Replay</span>
        </div>

        {/* Attack Vector */}
        <div className="pt-2 sm:pt-0 sm:px-3">
          <span className="eyebrow block mb-1 text-[10px]">Attack Scenario</span>
          <div className="font-mono text-[11px] font-semibold text-[var(--text-primary)] line-clamp-2 break-words mt-1" title={summary.attack_type}>
            {summary.attack_type}
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">Active Threat Vector</span>
        </div>

        {/* Threat Tier Meter */}
        <div className="pt-2 sm:pt-0 sm:px-3">
          <span className="eyebrow block mb-1 text-[10px]">Threat Tier Meter</span>
          <div className="flex flex-wrap items-center gap-1.5 mt-1">
            <span 
              className="px-2 py-0.5 rounded text-[11px] font-mono font-bold"
              style={{
                background: `${threatColor}18`,
                color: threatColor,
                border: `1px solid ${threatColor}40`
              }}
            >
              {summary.threat_tier}
            </span>
            <span className="font-mono text-xs text-[var(--text-secondary)]">({summary.threat_score}%)</span>
          </div>
          {/* Mini Colored Meter */}
          <div className="w-full h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden mt-1.5">
            <div 
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${summary.threat_score}%`, background: threatColor }}
            />
          </div>
        </div>

        {/* Clean Acc */}
        <div className="pt-2 sm:pt-0 sm:px-3">
          <span className="eyebrow block mb-1 text-[10px]">Clean Accuracy</span>
          <div className="kpi-value text-2xl text-[var(--green)] font-mono">
            <AnimatedNumber value={accVal} decimalPlaces={1} suffix="%" />
          </div>
          <span className="text-[11px] text-[var(--green)] font-medium">Preserved Global</span>
        </div>

        {/* Backdoor ASR */}
        <div className="pt-2 sm:pt-0 sm:px-3">
          <span className="eyebrow block mb-1 text-[10px]">Backdoor ASR</span>
          <div className="kpi-value text-2xl font-mono" style={{ color: asrColor }}>
            <AnimatedNumber value={asrVal} decimalPlaces={2} suffix="%" />
          </div>
          <span className="text-[11px] font-medium" style={{ color: asrColor }}>
            {asrVal < 2 ? "Suppressed" : "Active Attack"}
          </span>
        </div>

        {/* Sanitization */}
        <div className="pt-2 sm:pt-0 sm:px-3">
          <span className="eyebrow block mb-1 text-[10px]">Defense Status</span>
          <div className="flex flex-wrap items-center gap-1.5 mt-1">
            <span className="ds-chip ds-chip-pass ds-chip-no-dot text-[11px] py-0.5">
              {summary.trusted_count} Trusted
            </span>
            <span className="ds-chip ds-chip-danger ds-chip-no-dot text-[10px] py-0.5 px-2 whitespace-nowrap">
              {summary.quarantined_count} Quarantined
            </span>
          </div>
          <span className="text-[11px] text-[var(--text-muted)] mt-1 block">Cohort Distribution</span>
        </div>
      </div>
    </SpotlightCard>
  );
};
