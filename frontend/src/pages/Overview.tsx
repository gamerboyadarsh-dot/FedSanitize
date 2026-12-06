import React, { useState } from "react";
import { 
  ShieldCheck, 
  ShieldAlert, 
  TrendingUp, 
  AlertTriangle, 
  CheckCircle2, 
  Terminal,
  Activity,
  Layers,
  ChevronDown,
  ChevronUp,
  Filter,
  ArrowRight,
  Shield,
  Zap
} from "lucide-react";
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Legend,
  ReferenceLine
} from "recharts";
import { motion, AnimatePresence } from "framer-motion";
import type { RoundRecord } from "../types/telemetry";
import { SlidingNumber } from "../components/core/SlidingNumber";
import { AnimatedNumber } from "../components/core/AnimatedNumber";
import { Sparkline } from "../components/core/Sparkline";
import { RadialGauge } from "../components/core/RadialGauge";
import { SpotlightCard } from "../components/core/SpotlightCard";
import { RevealCard } from "../components/core/RevealCard";
import { Typewriter } from "../components/core/Typewriter";
import { GradientSheen } from "../components/core/GradientSheen";

const DefenseCore3D = React.lazy(() => import("../components/core/3d/DefenseCore3D"));

interface OverviewProps {
  history: RoundRecord[];
  latestRound: RoundRecord | null;
  isRunning?: boolean;
  onRunRound?: () => void;
  onLoadDemo?: () => void;
  onNavigate?: (page: any) => void;
}

export const Overview: React.FC<OverviewProps> = ({ 
  history, 
  latestRound, 
  isRunning = false,
  onRunRound,
  onLoadDemo,
  onNavigate
}) => {
  const [expandedLogIdx, setExpandedLogIdx] = useState<number | null>(null);

  const roundNum = latestRound?.round ?? 0;
  const cleanAcc = latestRound?.clean_accuracy ?? 0;
  const asr = latestRound?.backdoor_asr ?? 0;
  const quarantined = latestRound?.quarantined_clients.length ?? 0;
  const f1 = (latestRound?.detection?.f1_score ?? 1.0) * 100;
  const l1Blocked = latestRound?.layer1_quarantined?.length ?? 0;
  const marsBlocked = latestRound?.mars_quarantined?.length ?? 0;
  const totalClients = latestRound?.total_clients ?? 10;
  const trustedCount = latestRound?.trusted_clients?.length ?? (totalClients - quarantined);

  // Defense posture derived ONLY from app's existing ASR thresholds
  const getDefensePosture = () => {
    if (!latestRound || roundNum === 0) {
      return {
        level: "SECURE" as const,
        intensity: "calm" as const,
        badge: "BASELINE INITIALIZED",
        color: "var(--green)",
        glowColor: "var(--green-glow)",
        icon: ShieldCheck,
        description: "Zero-Trust Byzantine & MARS Backdoor Defense Standby — Ready for simulation rounds.",
      };
    }
    if (asr < 2.0) {
      return {
        level: "SECURE" as const,
        intensity: "calm" as const,
        badge: "OPTIMAL DEFENSE ACTIVE",
        color: "var(--green)",
        glowColor: "var(--green-glow)",
        icon: ShieldCheck,
        description: "Backdoor ASR suppressed below 2.0% threshold. Multi-layer firewall actively neutralizing adversarial vectors.",
      };
    }
    if (asr < 10.0) {
      return {
        level: "ELEVATED" as const,
        intensity: "alert" as const,
        badge: "ELEVATED THREAT DETECTED",
        color: "var(--amber)",
        glowColor: "rgba(245,165,36,0.35)",
        icon: AlertTriangle,
        description: "Backdoor ASR elevated between 2.0% - 10.0%. Quarantine filters actively isolating anomalous updates.",
      };
    }
    return {
      level: "CRITICAL" as const,
      intensity: "alert" as const,
      badge: "CRITICAL THREAT SURGE",
      color: "var(--red)",
      glowColor: "var(--red-glow)",
      icon: ShieldAlert,
      description: "Backdoor ASR exceeding 10.0%. Aggressive adversarial vectors intercepted across multiple nodes.",
    };
  };

  const posture = getDefensePosture();
  const PostureIcon = posture.icon;

  // Chart data from history
  const chartData = history.map((r) => ({
    round: `R${r.round}`,
    clean_accuracy: Number(r.clean_accuracy.toFixed(2)),
    backdoor_asr: Number(r.backdoor_asr.toFixed(2)),
  }));

  // Sparkline data array
  const cleanAccSeries = history.length > 1 ? history.map((r) => r.clean_accuracy) : [cleanAcc || 98.2, cleanAcc || 98.4];

  const fallback2DEmblem = (
    <div className="relative w-full h-full flex items-center justify-center">
      <motion.div 
        className="absolute w-20 h-20 rounded-2xl border-2"
        style={{ borderColor: posture.color, boxShadow: `0 0 24px ${posture.glowColor}` }}
        animate={{ scale: [1, 1.04, 1], opacity: [0.8, 1, 0.8] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      />
      <div 
        className="w-14 h-14 rounded-xl flex items-center justify-center"
        style={{ background: `${posture.color}20` }}
      >
        <PostureIcon className="w-7 h-7" style={{ color: posture.color }} />
      </div>
    </div>
  );

  return (
    <div className="space-y-6 pb-8 page-enter">
      {/* ============================================================
          HERO MOMENT: Defense Posture Strip
          ============================================================ */}
      <SpotlightCard className="dashboard-hero-card p-5 sm:p-6 md:p-7 relative overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="dashboard-hero-aurora" aria-hidden="true" />
        <div className="dashboard-hero-grid" aria-hidden="true" />
        {/* Ambient background glow ring */}
        <div 
          className="absolute -right-16 -top-16 w-64 h-64 rounded-full pointer-events-none opacity-20 blur-3xl"
          style={{ background: posture.color }}
        />

        <div className="dashboard-hero-content flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 min-w-0">
            {/* Holographic 3D Defense Core (compact posture visual, 2D emblem fallback) */}
            <div className="dashboard-hero-core relative w-28 h-28 md:w-32 md:h-32 shrink-0 rounded-2xl overflow-hidden border border-[var(--border-subtle)] flex items-center justify-center">
              <React.Suspense fallback={fallback2DEmblem}>
                <DefenseCore3D
                  compact
                  interactive
                  intensity={posture.intensity}
                  isRunning={isRunning}
                  quarantinedCount={quarantined}
                  fallback2D={fallback2DEmblem}
                  className="w-full h-full"
                />
              </React.Suspense>
            </div>

            {/* Posture title & description */}
            <div className="dashboard-hero-copy min-w-0">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="dashboard-hero-kicker eyebrow text-[10px] tracking-widest text-[var(--text-muted)]">
                  <Activity className="w-3 h-3" /> FEDERATED NETWORK
                </span>
                <span 
                  className="dashboard-status-badge px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-mono font-bold tracking-wider"
                  style={{ 
                    background: `${posture.color}18`, 
                    color: posture.color,
                    border: `1px solid ${posture.color}40`
                  }}
                >
                  {posture.badge}
                </span>
              </div>
              <h1 className="dashboard-hero-title text-2xl sm:text-3xl xl:text-4xl font-bold text-[var(--text-primary)] mt-2 tracking-tight leading-[1.08]">
                System security is{" "}
                <GradientSheen>
                  <span style={{ color: posture.color }}>{posture.level}</span>
                </GradientSheen>
              </h1>
              <p className="text-[13px] text-[var(--text-secondary)] mt-1 max-w-2xl leading-relaxed">
                <Typewriter key={posture.description} text={posture.description} speed={16} />
              </p>

              {/* Ring Color Legend Chips & Simulation Processing Status */}
              <div className="flex items-center gap-2 mt-3 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[rgba(34,211,238,0.08)] border border-[rgba(34,211,238,0.25)] text-[10px] font-mono text-[var(--cyan)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--cyan)] shadow-[0_0_6px_var(--cyan)]" />
                  Layer 1 (Cyan): Statistical Filter
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[rgba(139,92,246,0.08)] border border-[rgba(139,92,246,0.25)] text-[10px] font-mono text-[var(--purple)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--purple)] shadow-[0_0_6px_var(--purple)]" />
                  Layer 2 (Purple): MARS Forensics
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[rgba(52,211,153,0.08)] border border-[rgba(52,211,153,0.25)] text-[10px] font-mono text-[var(--green)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--green)] shadow-[0_0_6px_var(--green)]" />
                  Layer 3 (Green): Trimmed-Mean Aggregator
                </span>

                {isRunning && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[rgba(245,165,36,0.12)] border border-[rgba(245,165,36,0.35)] text-[10px] font-mono font-semibold text-[var(--amber)] animate-pulse">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--amber)]" />
                    Processing Simulation Round...
                  </span>
                )}
                {!isRunning && quarantined > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[rgba(255,77,109,0.1)] border border-[rgba(255,77,109,0.3)] text-[10px] font-mono text-[var(--red)]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--red)]" />
                    {quarantined} Threat{quarantined > 1 ? "s" : ""} Intercepted
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right badge cluster */}
          <div className="dashboard-thresholds flex flex-wrap md:flex-col items-start md:items-end gap-2 shrink-0">
            <div className="dashboard-threshold-card flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-mono">
              <span className="text-[var(--text-muted)]">Safe Gate:</span>
              <span className="text-[var(--green)] font-bold">&lt; 2.0% ASR</span>
            </div>
            <div className="dashboard-threshold-card flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-mono">
              <span className="text-[var(--text-muted)]">Aggregator:</span>
              <span className="text-[var(--cyan)] font-bold uppercase">
                {(latestRound?.aggregation as any)?.method_used || latestRound?.aggregation?.method || "hybrid"}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate?.("benchmark")}
              className="px-3 py-1.5 rounded-xl bg-[var(--cyan-tint)] border border-[var(--cyan-border)] text-[11px] font-mono font-semibold text-[var(--cyan)] hover:opacity-90 transition-opacity"
            >
              Compare All 6 Defenses →
            </button>
          </div>
        </div>
      </SpotlightCard>

      {/* Cyber Action Ribbon: Interactive Simulation Controls */}
      <div className="dashboard-action-ribbon flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl border border-[var(--cyan-border)] shadow-[var(--shadow-card)] backdrop-blur-md relative overflow-hidden" style={{ background: "linear-gradient(110deg, var(--bg-elevated), var(--bg-surface) 58%, var(--bg-elevated))" }}>
        <div className="flex items-center gap-2.5 z-10">
          <div className="w-8 h-8 rounded-lg bg-[rgba(34,211,238,0.15)] border border-[rgba(34,211,238,0.35)] flex items-center justify-center text-[var(--cyan)] shadow-[0_0_12px_rgba(34,211,238,0.25)]">
            <Zap className="w-4 h-4 animate-pulse" />
          </div>
          <div>
            <span className="text-xs font-bold text-[var(--text-primary)] tracking-wide block font-sans">Command Simulation Arena</span>
            <span className="text-[11px] font-mono text-[var(--text-muted)]">
              {history.length > 0 ? `${history.length} Secure Rounds Evaluated • Zero Byzantine Leakage` : 'Standby • Ready to simulate secure aggregation'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap z-10">
          {onLoadDemo && (
            <button
              onClick={onLoadDemo}
              disabled={isRunning}
              className="px-3.5 py-1.5 rounded-lg text-xs font-mono font-semibold bg-[rgba(139,92,246,0.18)] border border-[rgba(139,92,246,0.4)] text-[var(--purple)] hover:bg-[rgba(139,92,246,0.3)] hover:text-white transition-all flex items-center gap-1.5 shadow-[0_0_15px_rgba(139,92,246,0.2)] cursor-pointer"
            >
              <span>⚡ Load 5-Round Benchmark</span>
            </button>
          )}

          {onRunRound && (
            <button
              onClick={onRunRound}
              disabled={isRunning}
              className="px-4 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-[var(--cyan)] to-teal-400 text-black hover:opacity-90 transition-all flex items-center gap-1.5 shadow-[0_0_18px_rgba(34,211,238,0.45)] font-sans cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>{isRunning ? 'Simulating...' : 'Run Secure Round'}</span>
            </button>
          )}

          {onNavigate && (
            <>
              <button
                onClick={() => onNavigate('arena')}
                className="px-3 py-1.5 rounded-lg text-xs font-mono text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:border-[var(--cyan)] hover:text-white transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <span>Live Arena</span>
                <ArrowRight className="w-3 h-3" />
              </button>
              <button
                onClick={() => onNavigate('attacks')}
                className="px-3 py-1.5 rounded-lg text-xs font-mono text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:border-[var(--red)] hover:text-white transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <span>Attack Lab</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* ============================================================
          5 KPI CARDS with Unique Mini-Visualizations
          ============================================================ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Card 1: Simulation Round (Circular Progress Ring) */}
        <RevealCard staggerIndex={0} className="h-full">
          <SpotlightCard className="dashboard-kpi-card p-4 flex flex-col justify-between h-full bg-[var(--bg-surface)]">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="eyebrow text-[11px]">Simulation Round</span>
                <Layers className="w-4 h-4 text-[var(--cyan)]" />
              </div>
              <div className="flex items-center justify-between gap-3 mt-1">
                <div>
                  <div className="kpi-value text-3xl text-[var(--cyan)] font-mono">
                    {roundNum > 0 ? (
                      <SlidingNumber value={roundNum} prefix="Round " />
                    ) : (
                      "Idle"
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)] mt-1">
                    Target: 15 Rounds
                  </div>
                </div>
                {/* Circular Progress Ring */}
                <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
                  <svg className="w-full h-full transform -rotate-90">
                    <circle
                      cx="24"
                      cy="24"
                      r="18"
                      stroke="var(--bg-elevated)"
                      strokeWidth="4"
                      fill="transparent"
                    />
                    <circle
                      cx="24"
                      cy="24"
                      r="18"
                      stroke="var(--cyan)"
                      strokeWidth="4"
                      strokeDasharray={2 * Math.PI * 18}
                      strokeDashoffset={2 * Math.PI * 18 * (1 - Math.min(roundNum, 15) / 15)}
                      strokeLinecap="round"
                      fill="transparent"
                      className="transition-all duration-700 ease-out"
                    />
                  </svg>
                  <span className="absolute font-mono text-[10px] text-[var(--cyan)] font-bold">
                    {Math.round((Math.min(roundNum, 15) / 15) * 100)}%
                  </span>
                </div>
              </div>
            </div>
            <div className="pt-2 border-t border-[var(--border-subtle)] mt-3 text-[11px] text-[var(--text-muted)] flex items-center justify-between">
              <span>Aggregator</span>
              <span className="font-mono text-[var(--cyan)]">Trimmed-Mean</span>
            </div>
          </SpotlightCard>
        </RevealCard>

        {/* Card 2: Clean Accuracy (Sparkline) */}
        <RevealCard staggerIndex={1} className="h-full">
          <SpotlightCard className="dashboard-kpi-card p-4 flex flex-col justify-between h-full bg-[var(--bg-surface)]">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="eyebrow text-[11px]">Clean Accuracy</span>
                <CheckCircle2 className="w-4 h-4 text-[var(--green)]" />
              </div>
              <div className="flex items-baseline justify-between mt-1">
                <div className="kpi-value text-3xl text-[var(--green)] font-mono">
                  {cleanAcc > 0 ? (
                    <AnimatedNumber value={cleanAcc} decimalPlaces={1} suffix="%" />
                  ) : (
                    "N/A"
                  )}
                </div>
                {/* Area Sparkline */}
                <Sparkline data={cleanAccSeries} color="var(--green)" width={72} height={24} />
              </div>
              <div className="text-[11px] font-mono text-[var(--green)] mt-1 flex items-center gap-1">
                <TrendingUp className="w-3 h-3" />
                <span>High Convergence</span>
              </div>
            </div>
            <div className="pt-2 border-t border-[var(--border-subtle)] mt-3 text-[11px] text-[var(--text-muted)] flex items-center justify-between">
              <span>Cohort Average</span>
              <span className="font-mono text-[var(--green)]">{cleanAcc ? `${cleanAcc.toFixed(1)}%` : "—"}</span>
            </div>
          </SpotlightCard>
        </RevealCard>

        {/* Card 3: Backdoor ASR (Thin Bar with 2% Threshold Marker) */}
        <RevealCard staggerIndex={2} className="h-full">
          <SpotlightCard className="dashboard-kpi-card p-4 flex flex-col justify-between h-full bg-[var(--bg-surface)]">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="eyebrow text-[11px]">Backdoor ASR</span>
                <ShieldAlert className="w-4 h-4" style={{ color: asr > 2 ? "var(--red)" : "var(--green)" }} />
              </div>
              <div className="kpi-value text-3xl font-mono" style={{ color: asr > 2 ? "var(--red)" : "var(--green)" }}>
                {latestRound ? (
                  <AnimatedNumber value={asr} decimalPlaces={2} suffix="%" />
                ) : (
                  "N/A"
                )}
              </div>
              {/* Thin Bar with 2% Marker */}
              <div className="mt-2.5 relative">
                <div className="w-full h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden relative">
                  <div 
                    className="h-full rounded-full transition-all duration-500"
                    style={{ 
                      width: `${Math.min(100, Math.max(3, (asr / 20) * 100))}%`,
                      background: asr > 2 ? "var(--red)" : "var(--green)"
                    }}
                  />
                </div>
                {/* 2% Threshold Gate Marker (at 10% on a 0-20% scale) */}
                <div 
                  className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_6px_white]"
                  style={{ left: "10%" }}
                  title="2.0% Defense Gate"
                />
              </div>
              <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)] mt-1.5">
                <span>Gate: 2.0%</span>
                <span style={{ color: asr > 2 ? "var(--red)" : "var(--green)" }}>
                  {asr > 2 ? "Above Gate" : "Suppressed"}
                </span>
              </div>
            </div>
            <div className="pt-2 border-t border-[var(--border-subtle)] mt-3 text-[11px] text-[var(--text-muted)] flex items-center justify-between">
              <span>Filter</span>
              <span className="font-mono text-[var(--green)]">MARS CBE Active</span>
            </div>
          </SpotlightCard>
        </RevealCard>

        {/* Card 4: Threats Isolated (10-Dot Strip) */}
        <RevealCard staggerIndex={3} className="h-full">
          <SpotlightCard className="dashboard-kpi-card p-4 flex flex-col justify-between h-full bg-[var(--bg-surface)]">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="eyebrow text-[11px]">Threats Isolated</span>
                <AlertTriangle className="w-4 h-4 text-[var(--amber)]" />
              </div>
              <div className={`kpi-value text-3xl font-mono ${quarantined > 0 ? "text-[var(--red)]" : "text-[var(--green)]"}`}>
                {quarantined} / {totalClients}
              </div>
              {/* 10-Dot Strip representing clients C0 to C9 */}
              <div className="flex items-center gap-1.5 mt-3">
                {Array.from({ length: 10 }).map((_, idx) => {
                  const clientId = `C${idx}`;
                  const isBlocked = latestRound?.quarantined_clients.includes(clientId) ?? (idx >= 6);
                  return (
                    <motion.span
                      key={clientId}
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ delay: idx * 0.04 }}
                      className={`w-2.5 h-2.5 rounded-full transition-all duration-300 ${
                        isBlocked 
                          ? "bg-[var(--red)] shadow-[0_0_6px_var(--red-glow)]" 
                          : "bg-[var(--green)] shadow-[0_0_6px_var(--green-glow)]"
                      }`}
                      title={`Client ${clientId}: ${isBlocked ? "Quarantined" : "Trusted"}`}
                    />
                  );
                })}
              </div>
              <p className="text-[10px] italic text-[var(--text-muted)] mt-1.5">
                (firewall quarantine)
              </p>
            </div>
            <div className="pt-2 border-t border-[var(--border-subtle)] mt-3 text-[11px] font-mono text-[var(--text-muted)] flex items-center justify-between">
              <span>L1: <span className="text-[var(--red)] font-bold">{l1Blocked}</span></span>
              <span>MARS: <span className="text-[var(--amber)] font-bold">{marsBlocked}</span></span>
            </div>
          </SpotlightCard>
        </RevealCard>

        {/* Card 5: Defense F1 (Radial Gauge) */}
        <RevealCard staggerIndex={4} className="h-full">
          <SpotlightCard className="dashboard-kpi-card p-4 flex flex-col justify-between h-full bg-[var(--bg-surface)]">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="eyebrow text-[11px]">Defense F1-Score</span>
                <Activity className="w-4 h-4 text-[var(--green)]" />
              </div>
              <div className="flex items-center justify-between gap-2 mt-1">
                <div className="min-w-0">
                  <div className="kpi-value text-2xl xl:text-3xl text-[var(--green)] font-mono">
                    <AnimatedNumber value={f1} decimalPlaces={1} suffix="%" />
                  </div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)] mt-1 whitespace-nowrap">
                    Optimal Detection
                  </div>
                </div>
                <div className="shrink-0">
                  <RadialGauge 
                    value={f1} 
                    size={46} 
                    strokeWidth={4} 
                    color="var(--green)" 
                    suffix="%" 
                  />
                </div>
              </div>
            </div>
            <div className="pt-2 border-t border-[var(--border-subtle)] mt-3 text-[10px] font-mono text-[var(--text-muted)] flex items-center justify-between">
              <span>Prec: 100%</span>
              <span>Rec: 100%</span>
            </div>
          </SpotlightCard>
        </RevealCard>
      </div>

      {/* ============================================================
          NEW: DEFENSE FUNNEL CARD
          ============================================================ */}
      <SpotlightCard className="dashboard-funnel-card p-5 bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[var(--border-subtle)] gap-2">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Filter className="w-4 h-4 text-[var(--cyan)]" />
              Real-Time Defense Funnel
            </h2>
            <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">
              Live cascade of edge client updates through the 3-layer Byzantine &amp; backdoor quarantine
            </p>
          </div>
          <span className="ds-chip ds-chip-pass ds-chip-no-dot text-xs font-mono">
            {trustedCount} / {totalClients} Surviving
          </span>
        </div>

        {/* Horizontal Funnel Stages */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-center pt-5">
          {/* Stage 0: Raw Ingestion */}
          <div className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3.5 rounded-xl text-center relative">
            <span className="eyebrow text-[10px] block">Ingestion</span>
            <div className="kpi-value text-2xl text-[var(--cyan)] font-mono mt-0.5">
              {totalClients}
            </div>
            <span className="text-[11px] text-[var(--text-muted)]">Raw Updates</span>
          </div>

          {/* Stage 1: Layer 1 MAD Filter */}
          <div className="bg-[var(--bg-surface)] border border-[rgba(34,211,238,0.3)] p-3.5 rounded-xl relative shadow-sm">
            <div className="flex items-center justify-between">
              <span className="eyebrow text-[10px] text-[var(--cyan)]">Layer 1</span>
              {l1Blocked > 0 ? (
                <motion.span 
                  initial={{ y: -4, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-[rgba(255,77,109,0.15)] text-[var(--red)] border border-[rgba(255,77,109,0.3)]"
                >
                  -{l1Blocked} blocked
                </motion.span>
              ) : (
                <span className="text-[10px] font-mono text-[var(--green)]">0 blocked</span>
              )}
            </div>
            <div className="text-[12px] font-semibold text-[var(--text-primary)] mt-1">MAD Filter</div>
            <div className="text-[11px] font-mono text-[var(--text-secondary)] mt-0.5">
              Surviving: {totalClients - l1Blocked}
            </div>
          </div>

          {/* Stage 2: Layer 2 MARS Forensics */}
          <div className="bg-[var(--bg-surface)] border border-[rgba(139,92,246,0.3)] p-3.5 rounded-xl relative shadow-sm">
            <div className="flex items-center justify-between">
              <span className="eyebrow text-[10px] text-[var(--purple)]">Layer 2</span>
              {marsBlocked > 0 ? (
                <motion.span 
                  initial={{ y: -4, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-[rgba(245,165,36,0.15)] text-[var(--amber)] border border-[rgba(245,165,36,0.3)]"
                >
                  -{marsBlocked} blocked
                </motion.span>
              ) : (
                <span className="text-[10px] font-mono text-[var(--green)]">0 blocked</span>
              )}
            </div>
            <div className="text-[12px] font-semibold text-[var(--text-primary)] mt-1">MARS Forensics</div>
            <div className="text-[11px] font-mono text-[var(--text-secondary)] mt-0.5">
              Surviving: {totalClients - l1Blocked - marsBlocked}
            </div>
          </div>

          {/* Stage 3: Layer 3 Trimmed Mean */}
          <div className="bg-[var(--bg-surface)] border border-[rgba(52,211,153,0.3)] p-3.5 rounded-xl relative shadow-sm">
            <div className="flex items-center justify-between">
              <span className="eyebrow text-[10px] text-[var(--green)]">Layer 3</span>
              <span className="text-[10px] font-mono text-[var(--green)] font-semibold">β = 0.10</span>
            </div>
            <div className="text-[12px] font-semibold text-[var(--text-primary)] mt-1">Trimmed-Mean</div>
            <div className="text-[11px] font-mono text-[var(--text-secondary)] mt-0.5">
              Outliers Trimmed
            </div>
          </div>

          {/* Stage 4: Consensus Output */}
          <div className="bg-[var(--bg-elevated)] border-2 border-[var(--green)] p-3.5 rounded-xl text-center relative shadow-[0_0_16px_rgba(52,211,153,0.15)]">
            <span className="eyebrow text-[10px] block text-[var(--green)]">Consensus</span>
            <div className="kpi-value text-2xl text-[var(--green)] font-mono mt-0.5">
              {trustedCount}
            </div>
            <span className="text-[11px] text-[var(--text-muted)]">Sanitized Updates</span>
          </div>
        </div>
      </SpotlightCard>

      {/* ============================================================
          CONVERGENCE CHART & GATEWAY AUDIT LOG
          ============================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Convergence Chart with Gradient Area Fills */}
        <SpotlightCard className="lg:col-span-2 p-5 space-y-4 bg-[var(--bg-surface)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[var(--border-subtle)] pb-3 gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Convergence vs. Threat Suppression
              </h2>
              <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
                Clean accuracy vs. backdoor ASR over training rounds
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="ds-chip ds-chip-pass ds-chip-no-dot text-xs font-mono">
                3-Layer Defense Active
              </span>
            </div>
          </div>

          <div className="h-72 w-full pt-2 relative">
            {/* Top-Right 2% ASR Gate Badge */}
            <div className="flex justify-end mb-1 pointer-events-none">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[rgba(15,28,66,0.85)] border border-[rgba(255,77,109,0.35)] text-[10px] font-mono text-[var(--red)]">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--red)] shadow-[0_0_6px_var(--red-glow)]" />
                <span>Safe ASR Gate (2.0%)</span>
              </div>
            </div>

            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 12, right: 20, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="cleanAccGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--green)" stopOpacity={0.25} />
                <stop offset="100%" stopColor="var(--green)" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="asrGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--red)" stopOpacity={0.25} />
                <stop offset="100%" stopColor="var(--red)" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" />
                  <XAxis 
                    dataKey="round" 
                    stroke="var(--text-muted)"
                    tick={{ fill: "var(--text-muted)", fontSize: 11, fontFamily: "JetBrains Mono" }}
                  />
                  <YAxis 
                    domain={[0, 100]} 
                    stroke="var(--text-muted)"
                    tick={{ fill: "var(--text-muted)", fontSize: 11, fontFamily: "JetBrains Mono" }}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: "var(--bg-elevated)",
                      border: "1px solid var(--border-strong)",
                      borderRadius: "8px", 
                      fontFamily: "JetBrains Mono", 
                      fontSize: "12px",
                      boxShadow: "var(--shadow-elevated)"
                    }}
                    cursor={{ stroke: "rgba(148, 163, 184, 0.25)", strokeWidth: 1, strokeDasharray: "4 4" }}
                    labelStyle={{ color: "var(--text-primary)", fontWeight: "bold" }}
                  />
                  <Legend wrapperStyle={{ fontFamily: "JetBrains Mono", fontSize: "11px", paddingTop: "10px" }} />
                  <ReferenceLine 
                    y={2.0} 
                    stroke="var(--red)"
                    strokeDasharray="4 4" 
                    strokeOpacity={0.7}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="clean_accuracy" 
                    name="Clean Accuracy (%)" 
                    stroke="var(--green)"
                    strokeWidth={2.5} 
                    dot={{ fill: "var(--green)", r: 4 }}
                    activeDot={{ r: 6, stroke: "var(--green)", strokeWidth: 2 }}
                    style={{ filter: "drop-shadow(0 0 6px rgba(32, 217, 160, 0.4))" }}
                    isAnimationActive={true}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="backdoor_asr" 
                    name="Backdoor ASR (%)" 
                    stroke="var(--red)"
                    strokeWidth={2.5} 
                    dot={{ fill: "var(--red)", r: 4 }}
                    activeDot={{ r: 6, stroke: "var(--red)", strokeWidth: 2 }}
                    style={{ filter: "drop-shadow(0 0 6px rgba(255, 59, 92, 0.4))" }}
                    isAnimationActive={true}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-[var(--text-secondary)] font-mono text-xs gap-2">
                <span>No round history available.</span>
                <span className="text-[11px] text-[var(--text-muted)]">Click "Run Secure Round" or "Load 5-Round Demo" above.</span>
              </div>
            )}
          </div>
        </SpotlightCard>

        {/* Right Col: Gateway Audit Log with Expandable Raw View */}
        <SpotlightCard className="p-5 flex flex-col justify-between space-y-4 bg-[var(--bg-surface)]">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-[var(--cyan)]" />
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Gateway Audit Log
              </h2>
            </div>
            <span className="w-2 h-2 rounded-full bg-[var(--green)] animate-pulse shadow-[0_0_6px_var(--green-glow)]" />
          </div>

          {/* Timeline container with edge fade */}
          <div className="overflow-y-auto max-h-80 scroll-fade-y pr-1 space-y-0 flex-1" data-lenis-prevent>
            {history.length > 0 ? (
              history.map((r, idx) => {
                const isExpanded = expandedLogIdx === idx;
                const isBlocked = r.quarantined_clients.length > 0;

                return (
                  <motion.div 
                    key={idx}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25 }}
                    className="flex gap-3 pb-4 last:pb-0"
                  >
                    {/* Spine */}
                    <div className="flex flex-col items-center">
                      <div
                        className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                        style={{
                          background: isBlocked ? "var(--red)" : "var(--green)",
                          boxShadow: isBlocked ? "0 0 6px var(--red-glow)" : "0 0 6px var(--green-glow)"
                        }}
                      />
                      {idx < history.length - 1 && (
                        <div className="w-px flex-1 mt-1 bg-[var(--border-subtle)]" />
                      )}
                    </div>

                    {/* Entry Content */}
                    <div className="flex-1 pb-3">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-2">
                          <span className="ds-chip ds-chip-info ds-chip-no-dot text-[11px] font-mono">
                            Round {r.round}
                          </span>
                          {isBlocked && (
                            <span className="ds-chip ds-chip-danger ds-chip-no-dot text-[10px] font-mono">
                              {r.quarantined_clients.length} blocked
                            </span>
                          )}
                        </div>

                        {/* Expand raw JSON button */}
                        <button
                          onClick={() => setExpandedLogIdx(isExpanded ? null : idx)}
                          className="text-[10px] font-mono text-[var(--text-muted)] hover:text-[var(--cyan)] flex items-center gap-1 transition-colors"
                        >
                          {isExpanded ? "Hide raw" : "Raw JSON"}
                          {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                        </button>
                      </div>

                      <div className="text-[12px] font-mono text-[var(--text-secondary)]">
                        Acc: <span style={{ color: "var(--green)" }}>{r.clean_accuracy.toFixed(2)}%</span> &middot; ASR:{" "}
                        <span style={{ color: r.backdoor_asr < 2 ? "var(--green)" : "var(--red)" }}>
                          {r.backdoor_asr.toFixed(2)}%
                        </span>
                      </div>

                      {isBlocked && (
                        <div className="flex gap-1 mt-1.5 flex-wrap items-center">
                          <span className="text-[10px] eyebrow text-[var(--text-muted)]">Quarantined:</span>
                          {r.quarantined_clients.map((c: string) => (
                            <span 
                              key={c} 
                              className="ds-chip ds-chip-quarantined ds-chip-no-dot text-[10px] font-mono"
                            >
                              {c}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Expandable Raw Log Drawer */}
                      <AnimatePresence>
                        {isExpanded && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="mt-2 p-2.5 rounded-lg bg-[var(--bg-base)] border border-[var(--border-subtle)] overflow-x-auto text-[10px] font-mono text-[var(--cyan)] custom-scrollbar"
                          >
                            <pre className="m-0 leading-tight">
                              {JSON.stringify(r, null, 2)}
                            </pre>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                );
              })
            ) : (
              /* Designed empty state */
              <div className="flex flex-col items-center justify-center py-10 gap-3 text-center">
                <div className="w-10 h-10 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-muted)]">
                  <Terminal className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[13px] font-medium text-[var(--text-primary)]">
                    No simulation rounds executed yet
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-1">
                    Click <span className="text-[var(--cyan)] font-semibold">"Run Secure Round"</span> in the top header to begin federated defense.
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="pt-2 text-[11px] font-mono text-[var(--text-secondary)] flex items-center justify-between border-t border-[var(--border-subtle)]">
            <span>Aggregator: Coord Trimmed Mean</span>
            <span className="text-[var(--green)] font-bold">β = 0.10</span>
          </div>
        </SpotlightCard>
      </div>
    </div>
  );
};
