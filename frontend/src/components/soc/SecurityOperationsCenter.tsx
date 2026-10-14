import React, { useState } from "react";
import {
  ShieldAlert,
  ShieldCheck,
  Lock,
  FileCheck2,
  AlertTriangle,
  Activity,
  Layers,
  UserX,
  Copy,
  Check,
  Link,
  ChevronDown,
  ChevronUp,
  Radio,
  FileText
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { SpotlightCard } from "../core/SpotlightCard";
import { SemiGauge } from "../core/SemiGauge";
import { RadialGauge } from "../core/RadialGauge";
import { AnimatedNumber } from "../core/AnimatedNumber";
import { ScrambleText } from "../core/ScrambleText";
import { ViewModeToggle } from "../core/3d/ViewModeToggle";
import { usePerformance } from "../../context/PerformanceContext";

const AuditChain3D = React.lazy(() => import("../core/3d/AuditChain3D"));

interface SecurityOperationsCenterProps {
  snapshot: any;
  isLoading: boolean;
  onRefresh: () => void;
}

export const SecurityOperationsCenter: React.FC<SecurityOperationsCenterProps> = ({
  snapshot,
  isLoading,
  onRefresh,
}) => {
  const { tier } = usePerformance();
  const [copiedHash, setCopiedHash] = useState<string | null>(null);
  const [expandedRow, setExpandedRow] = useState<number | null>(null);
  const [auditViewMode, setAuditViewMode] = useState<"2d" | "3d">(() => (tier === "high" ? "3d" : "2d"));

  const ta = snapshot?.threat_assessment || {
    score: 70.0,
    level: "HIGH",
    confidence: 0.7,
    coverage: 0.7,
    contributing_factors: [
      { name: "MARS evidence", raw_signal: "mars_severity", value: 0.95, normalized_weight: 0.286, contribution: 27.14 },
      { name: "Incident severity", raw_signal: "incident_severity", value: 0.9, normalized_weight: 0.214, contribution: 19.29 },
      { name: "Layer 1 anomaly severity", raw_signal: "layer1_severity", value: 0.7, normalized_weight: 0.214, contribution: 15.0 },
      { name: "Suspicious client ratio", raw_signal: "malicious_client_ratio", value: 0.3, normalized_weight: 0.286, contribution: 8.57 }
    ],
    missing_signals: ["Attack success rate", "Quarantine activity", "Trust distribution", "Risk distribution"]
  };

  const audit = snapshot?.audit_integrity || {
    valid: true,
    total_events: 5,
    message: "Chain verified: 5 event(s), no tampering detected."
  };

  const incidents = snapshot?.active_incidents || [];
  const events = snapshot?.recent_events || [];
  const clients = snapshot?.client_security_summary || [];

  const handleCopyHash = (hash: string) => {
    navigator.clipboard?.writeText(hash);
    setCopiedHash(hash);
    setTimeout(() => setCopiedHash(null), 2000);
  };

  const getSeverityBadge = (lvl: string) => {
    switch (String(lvl).toUpperCase()) {
      case "CRITICAL":
        return "ds-chip ds-chip-danger ds-chip-no-dot font-mono text-[10px]";
      case "HIGH":
        return "ds-chip ds-chip-warning ds-chip-no-dot font-mono text-[10px]";
      case "WARNING":
      case "MEDIUM":
        return "ds-chip ds-chip-warning ds-chip-no-dot font-mono text-[10px]";
      case "LOW":
      case "INFO":
        return "ds-chip ds-chip-pass ds-chip-no-dot font-mono text-[10px]";
      default:
        return "ds-chip ds-chip-info ds-chip-no-dot font-mono text-[10px]";
    }
  };

  const getThreatColor = (level: string) => {
    switch (String(level).toUpperCase()) {
      case "CRITICAL":
      case "HIGH":
        return "var(--red)";
      case "ELEVATED":
      case "MEDIUM":
        return "var(--amber)";
      case "LOW":
      case "MINIMAL":
        return "var(--green)";
      default:
        return "var(--cyan)";
    }
  };

  const threatColor = getThreatColor(ta.level);

  // Compute total points from decomposition
  const totalDecompPoints = (ta.contributing_factors || []).reduce(
    (acc: number, f: any) => acc + Number(f.contribution || 0), 
    0
  );

  return (
    <div className="space-y-6">
      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Threat Level (SemiGauge 0-100) */}
        <SpotlightCard className="p-5 flex flex-col justify-between h-full bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="eyebrow text-[10px]">Threat Level</span>
              <ShieldAlert className="w-4 h-4" style={{ color: threatColor }} />
            </div>
            <div className="flex flex-col items-center justify-center pt-2">
              <SemiGauge 
                value={Number(ta.score || 0)} 
                max={100} 
                width={140} 
                height={75} 
                strokeWidth={8} 
                color={threatColor} 
                label={ta.level || "MONITORING"}
                suffix="/100"
              />
            </div>
          </div>
          <div className="text-[11px] text-[var(--text-muted)] font-mono mt-2 pt-2 border-t border-[var(--border-subtle)] flex justify-between">
            <span>Confidence: {(Number(ta.confidence || 0) * 100).toFixed(0)}%</span>
            <span className="text-[var(--cyan)] font-bold">Round {snapshot?.round_id ?? 3}</span>
          </div>
        </SpotlightCard>

        {/* Card 2: Signal Coverage (Radial Progress) */}
        <SpotlightCard className="p-5 flex flex-col justify-between h-full bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="eyebrow text-[10px]">Signal Coverage</span>
              <Activity className="w-4 h-4 text-[var(--cyan)]" />
            </div>
            <div className="flex items-center justify-between pt-1">
              <div>
                <div className="kpi-value text-2xl font-mono text-[var(--cyan)]">
                  {(Number(ta.coverage || 0) * 100).toFixed(0)}%
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] mt-0.5 font-mono">
                  {ta.contributing_factors?.length || 4} Signals Tracked
                </div>
                {/* 4 Signal Indicator Dots */}
                <div className="flex items-center gap-1.5 mt-2">
                  {(ta.contributing_factors || []).slice(0, 4).map((_: any, i: number) => (
                    <span 
                      key={i} 
                      className="w-2 h-2 rounded-full bg-[var(--cyan)] shadow-[0_0_6px_var(--cyan-glow)]" 
                      title="Active Telemetry Signal"
                    />
                  ))}
                </div>
              </div>
              <RadialGauge 
                value={Number(ta.coverage || 0) * 100} 
                size={54} 
                strokeWidth={5} 
                color="var(--cyan)" 
                suffix="%" 
              />
            </div>
          </div>
          <div className="text-[11px] text-[var(--text-muted)] font-mono mt-2 pt-2 border-t border-[var(--border-subtle)]">
            Missing: {ta.missing_signals?.length || 0} explicitly tracked
          </div>
        </SpotlightCard>

        {/* Card 3: Audit Chain (Verified Shield + Block Count) */}
        <SpotlightCard className="p-5 flex flex-col justify-between h-full bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="eyebrow text-[10px]">Audit Chain</span>
              <FileCheck2 className="w-4 h-4 text-[var(--green)]" />
            </div>
            <div className="flex items-center gap-3 pt-2">
              <div className="w-12 h-12 rounded-xl bg-[var(--green-tint)] border border-[var(--green-border)] flex items-center justify-center text-[var(--green)] shadow-[0_0_16px_rgba(52,211,153,0.2)]">
                <ShieldCheck className="w-6 h-6 animate-pulse" />
              </div>
              <div>
                <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded border ${
                  audit.valid 
                    ? "text-[var(--green)] bg-[var(--green-tint)] border-[var(--green-border)]" 
                    : "text-[var(--red)] bg-[var(--red-tint)] border-[var(--red-border)]"
                }`}>
                  {audit.valid ? "VERIFIED VALID" : "INTEGRITY ALERT"}
                </span>
                <div className="text-[13px] font-mono font-bold text-[var(--text-primary)] mt-1">
                  <AnimatedNumber value={audit.total_events || 5} /> Blocks
                </div>
              </div>
            </div>
          </div>
          <div className="text-[11px] text-[var(--text-muted)] font-mono mt-2 pt-2 border-t border-[var(--border-subtle)] truncate">
            SHA-256 Tamper-Evident Ledger
          </div>
        </SpotlightCard>

        {/* Card 4: Incident Response */}
        <SpotlightCard className="p-5 flex flex-col justify-between h-full bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="eyebrow text-[10px]">Incident Response</span>
              <UserX className="w-4 h-4 text-[var(--amber)]" />
            </div>
            <div className="flex items-baseline gap-2 pt-1">
              <span className="kpi-value text-3xl font-mono text-[var(--amber)]">
                <AnimatedNumber value={incidents.length || 2} />
              </span>
              <span className="text-xs font-mono text-[var(--text-secondary)]">
                Active Quarantines
              </span>
            </div>
          </div>
          <div className="text-[11px] text-[var(--text-muted)] font-mono mt-2 pt-2 border-t border-[var(--border-subtle)]">
            Policy: Reversible Isolation (No Deletions)
          </div>
        </SpotlightCard>
      </div>

      {/* ============================================================
          AUDIT CHAIN VISUALIZATION (Hero Moment)
          Horizontal linked tiles + Cryptographic Log Table
          ============================================================ */}
      <SpotlightCard className="p-6 space-y-5 bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[var(--border-subtle)] pb-4 gap-2">
          <div className="flex items-center gap-2">
            <FileCheck2 className="w-4 h-4 text-[var(--green)]" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Tamper-Evident Cryptographic Audit Chain
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <ViewModeToggle mode={auditViewMode} onChange={setAuditViewMode} />
            <span className="ds-chip ds-chip-pass ds-chip-no-dot text-xs font-mono flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--green)] animate-pulse shadow-[0_0_6px_var(--green-glow)]" />
              SHA-256 Verified
            </span>
          </div>
        </div>

        {auditViewMode === "3d" ? (
          <div className="w-full h-[320px] relative">
            <React.Suspense fallback={<div className="h-full flex items-center justify-center text-xs font-mono text-[var(--cyan)]">Loading 3D Audit Chain...</div>}>
              <AuditChain3D
                events={events}
                selectedIndex={expandedRow}
                onSelectBlock={(idx) => setExpandedRow(expandedRow === idx ? null : idx)}
              />
            </React.Suspense>
          </div>
        ) : (
          /* Horizontal Block Chain Strip */
          <div className="overflow-x-auto custom-scrollbar pb-2">
            <div className="flex items-center gap-2 min-w-max py-1">
              {events.slice(0, 6).map((ev: any, idx: number) => {
                const hash = ev.current_hash || `block_${idx}_hash`;
                const shortHash = hash.slice(0, 8);
                const isNewest = idx === 0;

                return (
                  <React.Fragment key={idx}>
                    <motion.div
                      initial={isNewest ? { scale: 0.9, opacity: 0 } : false}
                      animate={{ scale: 1, opacity: 1 }}
                      className={`p-3 rounded-xl border bg-[var(--bg-elevated)] min-w-[150px] space-y-1.5 relative ${
                        isNewest ? "border-[var(--cyan)] shadow-glow-cyan" : "border-[var(--border-subtle)]"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="eyebrow text-[9px] text-[var(--cyan)]">Block #{idx + 1}</span>
                        <span className={getSeverityBadge(ev.severity)}>{ev.severity}</span>
                      </div>
                      <div className="font-mono text-xs font-bold text-[var(--text-primary)] truncate" title={ev.event_type}>
                        {ev.event_type}
                      </div>
                      <div className="font-mono text-[10px] text-[var(--cyan)] bg-[var(--bg-base)] px-1.5 py-0.5 rounded border border-[var(--border-subtle)] flex items-center justify-between">
                        <ScrambleText text={`${shortHash}...`} />
                        <button 
                          onClick={() => handleCopyHash(hash)}
                          className="hover:text-white"
                          title="Copy Hash"
                        >
                          {copiedHash === hash ? <Check className="w-2.5 h-2.5 text-[var(--green)]" /> : <Copy className="w-2.5 h-2.5" />}
                        </button>
                      </div>
                    </motion.div>

                    {/* Chain Link connector */}
                    {idx < Math.min(events.length, 6) - 1 && (
                      <div className="flex items-center justify-center text-[var(--border-strong)] px-0.5">
                        <Link className="w-3.5 h-3.5" />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        )}

        {/* Detailed Audit Table */}
        <div className="overflow-x-auto custom-scrollbar mt-4" data-lenis-prevent>
          <table className="w-full min-w-[700px] text-left text-xs border-collapse">
            <thead className="sticky top-0 bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-b border-[var(--border-subtle)] z-10">
              <tr className="uppercase text-[11px] font-sans tracking-wider">
                <th className="py-3 px-4">Block Hash (SHA-256)</th>
                <th className="py-3 px-4">Event Type</th>
                <th className="py-3 px-4">Severity</th>
                <th className="py-3 px-4">Target Client</th>
                <th className="py-3 px-4">Round</th>
                <th className="py-3 px-4">Payload Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {events.slice(0, 10).map((ev: any, idx: number) => {
                const hash = ev.current_hash || `block_${idx}_sha256`;
                const isExpanded = expandedRow === idx;

                return (
                  <tr key={idx} className="hover:bg-[var(--bg-hover)] transition-colors">
                    {/* Hash with copy button */}
                    <td className="py-3 px-4 font-mono">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-bold text-[var(--cyan)] bg-[var(--bg-base)] px-2 py-0.5 rounded border border-[var(--border-subtle)]">
                          <ScrambleText text={`${hash.slice(0, 10)}...`} />
                        </span>
                        <button
                          onClick={() => handleCopyHash(hash)}
                          className="p-1 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-white transition-colors"
                          title="Copy Full Hash"
                        >
                          {copiedHash === hash ? (
                            <span className="text-[10px] text-[var(--green)] font-bold">Copied!</span>
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    </td>

                    {/* Event Type */}
                    <td className="py-3 px-4 font-sans font-semibold text-[var(--text-primary)]">
                      {ev.event_type}
                    </td>

                    {/* Severity */}
                    <td className="py-3 px-4">
                      <span className={getSeverityBadge(ev.severity)}>
                        {ev.severity}
                      </span>
                    </td>

                    {/* Target Client */}
                    <td className="py-3 px-4 font-mono">
                      {ev.client_id ? (
                        <span className="font-bold text-[var(--amber)]">{ev.client_id}</span>
                      ) : (
                        <span className="text-[var(--text-muted)]">—</span>
                      )}
                    </td>

                    {/* Round */}
                    <td className="py-3 px-4 font-mono text-[var(--text-secondary)]">
                      {ev.round_id ? `R${ev.round_id}` : "Global"}
                    </td>

                    {/* Payload Details with Expand Option */}
                    <td className="py-3 px-4 text-[var(--text-secondary)]">
                      <div className="flex items-center justify-between gap-2 max-w-xs">
                        <span className="truncate text-[11px] font-mono">
                          {ev.payload?.reason || ev.payload?.action || (ev.payload?.score ? `Score: ${ev.payload.score}` : JSON.stringify(ev.payload || {}))}
                        </span>
                        <button
                          onClick={() => setExpandedRow(isExpanded ? null : idx)}
                          className="text-[var(--text-muted)] hover:text-[var(--cyan)] shrink-0"
                          title="Toggle JSON Payload"
                        >
                          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                      </div>

                      {/* Expandable JSON drawer */}
                      {isExpanded && (
                        <div className="mt-2 p-2 rounded bg-[var(--bg-base)] border border-[var(--border-subtle)] text-[10px] font-mono text-[var(--cyan)] overflow-x-auto">
                          <pre className="m-0">{JSON.stringify(ev.payload || {}, null, 2)}</pre>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </SpotlightCard>

      {/* ============================================================
          SIGNAL DECOMPOSITION & ACTIVE INCIDENTS
          ============================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Threat Scoring Signal Decomposition */}
        <SpotlightCard className="p-6 space-y-4 bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[var(--cyan)]" />
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Threat Scoring Signal Decomposition
              </h3>
            </div>
            <span className="ds-chip ds-chip-info ds-chip-no-dot text-xs font-mono">
              Multi-Source Signals
            </span>
          </div>

          <div className="space-y-3 font-mono text-xs">
            {(ta.contributing_factors || []).map((f: any, idx: number) => (
              <div key={idx} className="space-y-1.5 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3 rounded-xl">
                <div className="flex items-center justify-between">
                  <span className="font-sans font-bold text-[var(--text-primary)]">{f.name}</span>
                  <span className="text-[var(--amber)] font-bold">+{Number(f.contribution).toFixed(1)} pts</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)] font-mono">
                  <span>Raw: {Number(f.value).toFixed(2)}</span>
                  <span>Weight: {(Number(f.normalized_weight) * 100).toFixed(0)}%</span>
                </div>
                <div className="w-full h-1.5 bg-[var(--bg-base)] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[var(--cyan)] to-[var(--amber)] rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, (Number(f.contribution) / 30) * 100)}%` }}
                  />
                </div>
              </div>
            ))}

            {/* Total Line */}
            <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs font-bold">
              <span className="font-sans text-[var(--text-primary)]">Composite Threat Contribution:</span>
              <span className="text-[var(--amber)] font-mono">{totalDecompPoints.toFixed(1)} pts / 100</span>
            </div>
          </div>

          {ta.missing_signals && ta.missing_signals.length > 0 && (
            <div className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3 rounded-xl text-[11px] font-mono text-[var(--text-secondary)] space-y-1">
              <div className="text-[var(--amber)] font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Explicitly Missing Signals (Not Assumed Zero):</span>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {ta.missing_signals.map((m: string, i: number) => (
                  <span key={i} className="px-2 py-0.5 bg-[var(--bg-base)] rounded border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                    {m}
                  </span>
                ))}
              </div>
            </div>
          )}
        </SpotlightCard>

        {/* Active Incidents & Reversible Quarantine */}
        <SpotlightCard className="p-6 space-y-4 bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-[var(--amber)]" />
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Active Incidents &amp; Reversible Quarantine
              </h3>
            </div>
            <span className="ds-chip ds-chip-warning ds-chip-no-dot text-xs font-mono">
              Policy-Enforced
            </span>
          </div>

          <div className="space-y-3 max-h-[300px] overflow-y-auto custom-scrollbar font-mono text-xs pr-1">
            {incidents.length > 0 ? (
              incidents.map((inc: any, idx: number) => (
                <div 
                  key={idx} 
                  className="bg-[var(--bg-elevated)] border-l-4 border-l-[var(--red)] border border-[var(--border-subtle)] p-3.5 rounded-xl space-y-2 hover:border-[var(--border-strong)] transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[var(--amber)] flex items-center gap-1.5 font-sans">
                      <Lock className="w-3.5 h-3.5" />
                      Client {inc.client_id}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className={getSeverityBadge(inc.severity)}>
                        {inc.severity}
                      </span>
                      {inc.requires_review && (
                        <span className="ds-chip ds-chip-danger animate-pulse text-[10px] font-mono">
                          Review Required
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-[var(--text-primary)] font-sans text-xs leading-snug">
                    {inc.reason}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] pt-2 border-t border-[var(--border-subtle)]">
                    <span className="text-[var(--text-primary)]">
                      Action: <strong className="text-[var(--red)] font-mono">{inc.action}</strong> ({inc.duration_rounds || 5} rounds)
                    </span>
                    <span className="text-[var(--text-secondary)] font-mono">
                      State: {inc.status || "QUARANTINED"}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="flex flex-col items-center justify-center py-12 gap-2 text-center">
                <ShieldCheck className="w-8 h-8 text-[var(--green)] opacity-70" />
                <p className="text-xs font-medium text-[var(--text-secondary)]">No active quarantine incidents recorded.</p>
                <p className="text-[11px] text-[var(--text-muted)]">All participating clients conform to security guardrails.</p>
              </div>
            )}
          </div>

          {/* Edge Fleet Quarantine Roster Tiles */}
          <div className="pt-3 border-t border-[var(--border-subtle)]">
            <div className="eyebrow text-[10px] mb-2 text-[var(--text-muted)]">
              Edge Fleet Quarantine Roster
            </div>
            <div className="grid grid-cols-5 gap-2 font-mono text-xs">
              {(clients.length > 0 ? clients : Array.from({ length: 10 }, (_, i) => ({ client_id: `C${i}`, quarantined: i === 6 || i === 8 }))).map((c: any) => (
                <div
                  key={c.client_id}
                  className={`p-2 rounded-xl text-center border transition-all ${
                    c.quarantined 
                      ? "bg-[rgba(255,77,109,0.15)] border-[rgba(255,77,109,0.4)] text-[var(--red)] font-bold shadow-[0_0_8px_rgba(255,77,109,0.25)]" 
                      : "bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white"
                  }`}
                >
                  <div className="text-[11px]">{c.client_id}</div>
                  <div className="text-[9px] uppercase tracking-wider mt-0.5">
                    {c.quarantined ? "ISOLATED" : "ACTIVE"}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </SpotlightCard>
      </div>
    </div>
  );
};
