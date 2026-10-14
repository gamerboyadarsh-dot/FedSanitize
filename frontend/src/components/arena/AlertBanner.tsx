import React, { useEffect } from "react";
import { ShieldAlert, X, AlertTriangle, Info, ShieldCheck } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import type { ArenaSecurityEvent } from "../../types/telemetry";

interface AlertBannerProps {
  event: ArenaSecurityEvent;
  onDismiss?: () => void;
  autoDismissMs?: number;
}

export const AlertBanner: React.FC<AlertBannerProps> = ({ 
  event, 
  onDismiss,
  autoDismissMs = 4500
}) => {
  useEffect(() => {
    if (!autoDismissMs || !onDismiss) return;
    const timer = setTimeout(() => {
      onDismiss();
    }, autoDismissMs);
    return () => clearTimeout(timer);
  }, [event, autoDismissMs, onDismiss]);

  const isCritical = event.severity === "CRITICAL" || event.severity === "HIGH";
  const isWarning = event.severity === "WARNING";
  const isQuarantine = event.event_type === "MARS_CLIENT_QUARANTINED" || event.event_type === "LAYER1_CLIENT_FLAGGED";

  const borderColor = isCritical ? "var(--red)" : isWarning ? "var(--amber)" : "var(--cyan)";
  const bgTint = isCritical ? "rgba(255, 77, 109, 0.14)" : isWarning ? "rgba(245, 165, 36, 0.14)" : "rgba(34, 211, 238, 0.12)";
  const textColor = isCritical ? "var(--red)" : isWarning ? "var(--amber)" : "var(--cyan)";

  return (
    <motion.div
      initial={{ opacity: 0, y: -10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.98 }}
      transition={{ duration: 0.2 }}
      className="w-full mb-4 space-y-2 relative"
    >
      {/* Alert Banner Glass Toast */}
      <div 
        className="flex items-center justify-between px-4 py-3 rounded-xl border backdrop-blur-md transition-all shadow-[0_8px_24px_rgba(0,0,0,0.35)] relative overflow-hidden"
        style={{
          background: bgTint,
          borderColor: borderColor,
        }}
      >
        {/* Subtle Auto-dismiss Progress Bar */}
        {autoDismissMs > 0 && (
          <motion.div
            initial={{ width: "100%" }}
            animate={{ width: "0%" }}
            transition={{ duration: autoDismissMs / 1000, ease: "linear" }}
            className="absolute bottom-0 left-0 h-[2px] opacity-70"
            style={{ background: borderColor }}
          />
        )}

        <div className="flex items-center gap-2.5 flex-wrap">
          {isCritical ? (
            <ShieldAlert className="w-4 h-4 shrink-0" style={{ color: textColor }} />
          ) : isWarning ? (
            <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: textColor }} />
          ) : (
            <Info className="w-4 h-4 shrink-0" style={{ color: textColor }} />
          )}

          {event.layer && (
            <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--cyan)]">
              {event.layer}
            </span>
          )}

          {event.client_id && (
            <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-white">
              Client {event.client_id}
            </span>
          )}

          <span className="text-[12px] font-medium text-[var(--text-primary)]">
            {event.message}
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className={`ds-chip ${isCritical ? "ds-chip-danger" : isWarning ? "ds-chip-warning" : "ds-chip-info"} ds-chip-no-dot text-[10px] font-mono`}>
            {event.severity}
          </span>
          {onDismiss && (
            <button
              onClick={onDismiss}
              className="text-[var(--text-muted)] hover:text-white transition-colors p-1 rounded-md"
              title="Dismiss Alert"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Quarantine Details Card */}
      {isQuarantine && event.client_id && (
        <div className="p-3.5 rounded-xl border border-[var(--red-border)] bg-[rgba(255,77,109,0.12)] backdrop-blur-md shadow-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="text-base">🚫</span>
              <div>
                <div className="font-mono font-bold text-xs text-[var(--red)]">
                  CLIENT {event.client_id} ISOLATED &amp; QUARANTINED
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Mitigating Layer: <strong className="text-[var(--text-primary)]">{event.layer ?? "FIREWALL"}</strong>
                </div>
              </div>
            </div>
            <span className="ds-chip ds-chip-danger font-mono text-[10px] font-bold">
              LINK SEVERED
            </span>
          </div>
          <div className="mt-2 p-2 rounded-lg bg-[var(--bg-base)] border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-primary)]">
            <strong className="text-[var(--text-secondary)]">Forensic Rationale: </strong>
            {(event.payload?.reason as string) ?? event.message}
          </div>
        </div>
      )}
    </motion.div>
  );
};
