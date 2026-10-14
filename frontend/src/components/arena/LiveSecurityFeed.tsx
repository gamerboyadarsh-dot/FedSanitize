import React, { useRef, useEffect } from "react";
import type { ArenaSecurityEvent } from "../../types/telemetry";
import { Activity, Radio, AlertTriangle, ShieldCheck, ShieldAlert, Info } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface Props {
  events: ArenaSecurityEvent[];
  maxItems?: number;
}

const TYPE_ICONS: Record<string, string> = {
  ROUND_STARTED: "🌐",
  CLIENT_TRAINING_STARTED: "⚡",
  ATTACK_ACTIVATED: "⚠️",
  CLIENT_UPDATE_SENT: "📤",
  LAYER1_CLIENT_FLAGGED: "🚨",
  MARS_CLIENT_QUARANTINED: "🚫",
  AGGREGATION_FINISHED: "🛡️",
  ROUND_COMPLETED: "🏁",
  MARS_WARNING: "⚠️",
  LAYER1_SCAN_STARTED: "🔍",
  MARS_SCAN_STARTED: "🧬",
};

export const LiveSecurityFeed: React.FC<Props> = ({ events, maxItems = 12 }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => { 
    if (ref.current) ref.current.scrollTop = 0; 
  }, [events.length]);

  const recent = [...events].reverse().slice(0, maxItems);

  const getSeverityStyle = (sev: string) => {
    switch (sev) {
      case "CRITICAL":
      case "HIGH":
        return {
          chip: "ds-chip ds-chip-danger ds-chip-no-dot text-[10px] py-0.5 px-2 font-mono",
          rail: "border-l-2 border-l-[var(--red)] bg-[rgba(255,77,109,0.06)]"
        };
      case "WARNING":
        return {
          chip: "ds-chip ds-chip-warning ds-chip-no-dot text-[10px] py-0.5 px-2 font-mono",
          rail: "border-l-2 border-l-[var(--amber)] bg-[rgba(245,165,36,0.06)]"
        };
      case "INFO":
      default:
        return {
          chip: "ds-chip ds-chip-info ds-chip-no-dot text-[10px] py-0.5 px-2 font-mono",
          rail: "border-l-2 border-l-[var(--cyan)] bg-[rgba(34,211,238,0.04)]"
        };
    }
  };

  return (
    <div className="flex flex-col h-[520px] bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl overflow-hidden shadow-sm">
      {/* Feed Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] shrink-0">
        <div className="flex items-center gap-2">
          <Radio className="w-4 h-4 text-[var(--cyan)] animate-pulse" />
          <span className="text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wider">
            Live Security Feed
          </span>
        </div>
        <span className="flex items-center gap-1.5 text-[11px] font-sans text-[var(--green)]">
          <span className="w-2 h-2 rounded-full bg-[var(--green)] animate-ping" />
          <span>Active Feed</span>
        </span>
      </div>

      {/* Feed Timeline Items with Highlight Flashes */}
      <div ref={ref} className="overflow-y-auto flex-1 p-3 space-y-2 scroll-fade-y custom-scrollbar" data-lenis-prevent>
        {recent.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full py-16 gap-3 text-[var(--text-muted)] text-center px-4">
            <div className="w-12 h-12 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--cyan)]">
              <Activity className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[var(--text-primary)]">Awaiting Security Telemetry</p>
              <p className="text-[11px] text-[var(--text-muted)] mt-1 max-w-[220px] leading-relaxed">
                Click "Run Animated Simulation" or drag the timeline scrubber to stream live events.
              </p>
            </div>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {recent.map((evt, i) => {
              const icon = TYPE_ICONS[evt.event_type] ?? "📌";
              const { chip, rail } = getSeverityStyle(evt.severity);

              return (
                <motion.div
                  key={`${evt.timestamp}-${evt.event_type}-${i}`}
                  initial={{ opacity: 0, y: -8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.25 }}
                  className={`p-2.5 rounded-lg border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-all ${rail}`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs shrink-0">{icon}</span>
                      <span className={chip}>
                        {evt.severity}
                      </span>
                      <span className="text-[11px] font-mono text-[var(--text-secondary)] truncate">
                        {evt.event_type}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                      +{evt.timestamp.toFixed(1)}s
                    </span>
                  </div>
                  <div className="text-[12px] text-[var(--text-primary)] leading-snug pl-4">
                    {evt.client_id && (
                      <span className="font-mono font-bold text-[var(--cyan)] mr-1">
                        [{evt.client_id}]
                      </span>
                    )}
                    <span>{evt.message}</span>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>

      {/* Feed Footer with Monospace Counters */}
      <div className="px-4 py-2 bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)] flex items-center justify-between shrink-0 font-mono">
        <span>Logged Events: {events.length}</span>
        <span>Display Buffer: {Math.min(events.length, maxItems)}</span>
      </div>
    </div>
  );
};
