import React, { type RefObject } from "react";
import { 
  ShieldCheck, 
  Layers, 
  Filter, 
  Activity,
  ArrowRight,
  TrendingDown,
  Info,
  Scissors,
  CheckCircle2,
  AlertTriangle
} from "lucide-react";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  ReferenceLine,
  Cell
} from "recharts";
import { useState } from "react";
import { motion } from "framer-motion";
import type { RoundRecord } from "../types/telemetry";
import { AnimatedNumber } from "../components/core/AnimatedNumber";
import { SpotlightCard } from "../components/core/SpotlightCard";
import { ScrambleText } from "../components/core/ScrambleText";
import { RevealCard } from "../components/core/RevealCard";
import { ViewModeToggle } from "../components/core/3d/ViewModeToggle";
import { usePerformance } from "../context/PerformanceContext";

const PipelineScrollytelling = React.lazy(() => import("../components/core/3d/PipelineScrollytelling"));
const WassersteinMatrix3D = React.lazy(() => import("../components/core/3d/WassersteinMatrix3D"));
const L1NormBars3D = React.lazy(() => import("../components/core/3d/L1NormBars3D"));

interface DefensePipelineProps {
  latestRound: RoundRecord | null;
  isRunning?: boolean;
  scrollContainerRef: RefObject<HTMLElement>;
}

export const DefensePipeline: React.FC<DefensePipelineProps> = ({ latestRound, isRunning = false, scrollContainerRef }) => {
  const { tier } = usePerformance();
  const [l1ViewMode, setL1ViewMode] = useState<"2d" | "3d">(() => (tier === "high" ? "3d" : "2d"));
  const [marsViewMode, setMarsViewMode] = useState<"2d" | "3d">(() => (tier === "high" ? "3d" : "2d"));

  const records = latestRound?.client_security_records ?? {};
  
  const normData = Object.entries(records).map(([cid, r]) => ({
    clientId: cid,
    update_norm: Number(r.update_norm.toFixed(2)),
    status: r.final_status,
    isMalicious: r.is_malicious,
  }));

  const displayNormData = normData.length > 0 ? normData : [
    { clientId: "C0", update_norm: 5.08, status: "TRUSTED", isMalicious: false },
    { clientId: "C1", update_norm: 5.20, status: "TRUSTED", isMalicious: false },
    { clientId: "C2", update_norm: 4.98, status: "TRUSTED", isMalicious: false },
    { clientId: "C3", update_norm: 4.99, status: "TRUSTED", isMalicious: false },
    { clientId: "C4", update_norm: 4.91, status: "TRUSTED", isMalicious: false },
    { clientId: "C5", update_norm: 5.13, status: "TRUSTED", isMalicious: false },
    { clientId: "C6", update_norm: 51.47, status: "QUARANTINED", isMalicious: true },
    { clientId: "C7", update_norm: 5.15, status: "QUARANTINED", isMalicious: true },
    { clientId: "C8", update_norm: 5.12, status: "QUARANTINED", isMalicious: true },
    { clientId: "C9", update_norm: 5.10, status: "QUARANTINED", isMalicious: true },
  ];

  const distMatrix = latestRound?.distance_matrix ?? [
    [0.0, 0.0012, 0.0015, 0.0450],
    [0.0012, 0.0, 0.0011, 0.0448],
    [0.0015, 0.0011, 0.0, 0.0461],
    [0.0450, 0.0448, 0.0461, 0.0],
  ];

  const totalClients = latestRound?.total_clients ?? 10;
  const l1Removed = latestRound?.layer1_quarantined?.length ?? 2;
  const l2Removed = latestRound?.mars_quarantined?.length ?? 0;
  const trustedCount = latestRound?.trusted_clients?.length ?? 8;
  const afterL1 = totalClients - l1Removed;
  const afterL2 = afterL1 - l2Removed;

  // Trimmed-mean sorted values illustration
  const sampleCoordinates = [
    { id: 1, val: -3.85, trimmed: true, label: "Trimmed (Lowest 10%)" },
    { id: 2, val: -1.20, trimmed: false, label: "Retained" },
    { id: 3, val: -0.45, trimmed: false, label: "Retained" },
    { id: 4, val: -0.12, trimmed: false, label: "Retained" },
    { id: 5, val: 0.02, trimmed: false, label: "Retained" },
    { id: 6, val: 0.18, trimmed: false, label: "Retained" },
    { id: 7, val: 0.44, trimmed: false, label: "Retained" },
    { id: 8, val: 0.89, trimmed: false, label: "Retained" },
    { id: 9, val: 1.15, trimmed: false, label: "Retained" },
    { id: 10, val: 4.92, trimmed: true, label: "Trimmed (Highest 10%)" },
  ];

  return (
    <div className="space-y-6 pb-8 page-enter">
      {/* ============================================================
          HERO SCROLLYTELLING: 300vh Scroll-Driven 3D Defense Sequence
          ============================================================ */}
      <React.Suspense fallback={<div className="h-64 flex items-center justify-center text-xs font-mono text-[var(--cyan)]">Loading Defense Pipeline Simulation...</div>}>
        <PipelineScrollytelling
          scrollContainerRef={scrollContainerRef}
          totalClients={totalClients}
          l1Removed={l1Removed}
          l2Removed={l2Removed}
          trustedCount={trustedCount}
          isRunning={isRunning}
        />
      </React.Suspense>

      {/* ============================================================
          HERO MOMENT: Sequential Pipeline Stepper with Light Particles
          ============================================================ */}
      <SpotlightCard className="p-6 bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-5 border-b border-[var(--border-subtle)] gap-3">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--cyan-tint)] text-[var(--cyan)]">
                <Layers className="w-4 h-4" />
              </div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                <ScrambleText text="3-Layer Defense Pipeline Architecture" />
              </h2>
            </div>
            <p className="text-[13px] text-[var(--text-secondary)] mt-1">
              Deterministic cascade defending against Byzantine gradient tampering, backdoor clustering, and boundary bias.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="ds-chip ds-chip-pass ds-chip-no-dot text-xs font-mono">
              3-Layer Defense Active
            </span>
            {isRunning && (
              <span className="ds-chip ds-chip-info text-xs font-mono animate-pulse">
                Filtering in Progress...
              </span>
            )}
          </div>
        </div>

        {/* Animated Connected Pipeline */}
        <div className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-center">
            {/* Node 0: Raw Ingestion */}
            <div className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4 rounded-xl text-center relative shadow-sm">
              <span className="eyebrow text-[10px] block">Client Ingestion</span>
              <div className="kpi-value text-2xl text-[var(--cyan)] font-mono mt-1">
                <AnimatedNumber value={totalClients} />
              </div>
              <span className="text-[11px] text-[var(--text-muted)]">Raw Model Updates</span>
            </div>

            {/* Node 1: Layer 1 MAD Filter */}
            <div className="bg-[var(--bg-surface)] border border-[rgba(34,211,238,0.35)] p-4 rounded-xl relative shadow-sm border-t-2 border-t-[var(--cyan)]">
              <div className="flex items-center justify-between mb-1">
                <span className="eyebrow text-[10px] text-[var(--cyan)]">Layer 1</span>
                {l1Removed > 0 ? (
                  <motion.span 
                    initial={{ y: -6, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[rgba(255,77,109,0.18)] text-[var(--red)] border border-[rgba(255,77,109,0.4)] shadow-[0_0_8px_rgba(255,77,109,0.25)]"
                  >
                    -{l1Removed} removed
                  </motion.span>
                ) : (
                  <span className="text-[10px] font-mono text-[var(--green)]">0 removed</span>
                )}
              </div>
              <div className="text-[13px] font-semibold text-[var(--text-primary)]">MAD Norm Filter</div>
              <div className="text-[11px] text-[var(--text-secondary)] mt-1 font-mono">
                Surviving: <span className="text-[var(--cyan)] font-bold">{afterL1}</span> updates
              </div>
            </div>

            {/* Node 2: Layer 2 MARS Forensics */}
            <div className="bg-[var(--bg-surface)] border border-[rgba(139,92,246,0.35)] p-4 rounded-xl relative shadow-sm border-t-2 border-t-[var(--purple)]">
              <div className="flex items-center justify-between mb-1">
                <span className="eyebrow text-[10px] text-[var(--purple)]">Layer 2</span>
                {l2Removed > 0 ? (
                  <motion.span 
                    initial={{ y: -6, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[rgba(245,165,36,0.18)] text-[var(--amber)] border border-[rgba(245,165,36,0.4)]"
                  >
                    -{l2Removed} removed
                  </motion.span>
                ) : (
                  <span className="text-[10px] font-mono text-[var(--green)]">0 removed</span>
                )}
              </div>
              <div className="text-[13px] font-semibold text-[var(--text-primary)]">MARS CBE Clustering</div>
              <div className="text-[11px] text-[var(--text-secondary)] mt-1 font-mono">
                Surviving: <span className="text-[var(--purple)] font-bold">{afterL2}</span> updates
              </div>
            </div>

            {/* Node 3: Layer 3 Trimmed Mean */}
            <div className="bg-[var(--bg-surface)] border border-[rgba(52,211,153,0.35)] p-4 rounded-xl relative shadow-sm border-t-2 border-t-[var(--green)]">
              <div className="flex items-center justify-between mb-1">
                <span className="eyebrow text-[10px] text-[var(--green)]">Layer 3</span>
                <span className="text-[10px] font-mono text-[var(--green)] font-semibold">β = 0.10</span>
              </div>
              <div className="text-[13px] font-semibold text-[var(--text-primary)]">Trimmed-Mean</div>
              <div className="text-[11px] text-[var(--text-secondary)] mt-1 font-mono">
                Outliers Trimmed
              </div>
            </div>

            {/* Node 4: Sanitized Consensus */}
            <div className="bg-[var(--bg-elevated)] border-2 border-[var(--green)] p-4 text-center rounded-xl relative shadow-[0_0_20px_rgba(52,211,153,0.2)]">
              <span className="eyebrow text-[10px] block text-[var(--green)]">Sanitized Consensus</span>
              <div className="kpi-value text-2xl text-[var(--green)] font-mono mt-1">
                <AnimatedNumber value={trustedCount} />
              </div>
              <span className="text-[11px] text-[var(--text-muted)]">Consensus Updates</span>
            </div>
          </div>

          {/* Pipeline Connector with Moving Light Particles */}
          <div className="hidden md:flex items-center justify-between px-6 pt-3">
            <div className="pipeline-particle-track flex-1 rounded-full">
              <div className="pipeline-particle" />
            </div>
          </div>
        </div>
      </SpotlightCard>

      {/* ============================================================
          THREE LAYER CARDS with Spotlights & Colored Top Accent Gradients
          ============================================================ */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Layer 1 Card */}
        <RevealCard staggerIndex={0} className="h-full">
          <SpotlightCard className="p-5 flex flex-col justify-between h-full relative overflow-hidden bg-[var(--bg-surface)] border border-[var(--border-subtle)] border-t-4 border-t-[var(--cyan)]">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[var(--cyan-tint)] text-[var(--cyan)] text-xs font-bold font-mono flex items-center justify-center border border-[var(--cyan-border)]">
                    1
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">Statistical Anomaly Filter</h3>
                    <p className="text-[11px] text-[var(--text-muted)]">MAD Norm &amp; Cosine Alignment</p>
                  </div>
                </div>
                <Filter className="w-4 h-4 text-[var(--cyan)]" />
              </div>
              <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed mt-3 font-sans">
                Filters extreme L2 norm updates (&gt;3.5x MAD multiplier) and orthogonal or negative cosine similarity to eradicate gradient explosion and sign-flipping tampering.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between">
              <span className="eyebrow text-[10px]">Filter Verdict</span>
              <span className="ds-chip ds-chip-danger ds-chip-no-dot text-xs font-mono">
                Quarantined: {l1Removed} Clients
              </span>
            </div>
          </SpotlightCard>
        </RevealCard>

        {/* Layer 2 Card */}
        <RevealCard staggerIndex={1} className="h-full">
          <SpotlightCard className="p-5 flex flex-col justify-between h-full relative overflow-hidden bg-[var(--bg-surface)] border border-[var(--border-subtle)] border-t-4 border-t-[var(--purple)]">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[var(--purple-tint)] text-[var(--purple)] text-xs font-bold font-mono flex items-center justify-center border border-[var(--purple-border)]">
                    2
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">MARS Forensics</h3>
                    <p className="text-[11px] text-[var(--text-muted)]">CBE &amp; Wasserstein Clustering</p>
                  </div>
                </div>
                <Activity className="w-4 h-4 text-[var(--purple)]" />
              </div>
              <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed mt-3 font-sans">
                Computes gradient variance layer sensitivity, Client Backdoor Energy (CBE), and 1D Wasserstein distance matrix with agglomerative clustering to isolate stealthy neural backdoors.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between">
              <span className="eyebrow text-[10px]">Forensic Verdict</span>
              <span className="ds-chip ds-chip-flagged ds-chip-no-dot text-xs font-mono">
                Quarantined: {l2Removed} Clients
              </span>
            </div>
          </SpotlightCard>
        </RevealCard>

        {/* Layer 3 Card */}
        <RevealCard staggerIndex={2} className="h-full">
          <SpotlightCard className="p-5 flex flex-col justify-between h-full relative overflow-hidden bg-[var(--bg-surface)] border border-[var(--border-subtle)] border-t-4 border-t-[var(--green)]">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[var(--green-tint)] text-[var(--green)] text-xs font-bold font-mono flex items-center justify-center border border-[var(--green-border)]">
                    3
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">Robust Aggregation</h3>
                    <p className="text-[11px] text-[var(--text-muted)]">Coordinate Trimmed Mean</p>
                  </div>
                </div>
                <ShieldCheck className="w-4 h-4 text-[var(--green)]" />
              </div>
              <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed mt-3 font-sans">
                Sorts surviving parameter updates per coordinate and trims the top &amp; bottom 10% (β=0.10) to guard against subtle boundary bias before global model consolidation.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between">
              <span className="eyebrow text-[10px]">Consensus</span>
              <span className="ds-chip ds-chip-pass ds-chip-no-dot text-xs font-mono">
                Surviving Trusted: {trustedCount} Clients
              </span>
            </div>
          </SpotlightCard>
        </RevealCard>
      </div>

      {/* ============================================================
          VISUAL ANALYTICS: L1 Norm Bar Chart & MARS Distance Heatmap
          ============================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: L1 Update Norm Profile Bar Chart */}
        <SpotlightCard className="p-6 space-y-4 bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[var(--border-subtle)] pb-3 gap-2">
            <div>
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                Layer 1: L2 Update Norm Profile
              </h3>
              <p className="text-[13px] text-[var(--text-secondary)]">
                Comparison of client update magnitudes against MAD rejection boundary
              </p>
            </div>
            <div className="flex items-center gap-2">
              <ViewModeToggle mode={l1ViewMode} onChange={setL1ViewMode} />
              <span className="ds-chip ds-chip-danger ds-chip-no-dot font-mono text-xs">
                MAD Multiplier: 3.5x
              </span>
            </div>
          </div>

          {l1ViewMode === "3d" ? (
            <div className="h-72 w-full pt-1 relative">
              <React.Suspense fallback={<div className="h-full flex items-center justify-center text-xs font-mono text-[var(--cyan)]">Loading 3D Norm View...</div>}>
                <L1NormBars3D data={displayNormData} threshold={10.0} />
              </React.Suspense>
            </div>
          ) : (
            <div className="h-72 w-full pt-2 relative">
              {/* Top-Right Glass Badge for Rejection Threshold */}
              <div className="absolute top-2 right-4 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[rgba(15,28,66,0.85)] border border-[rgba(255,77,109,0.4)] backdrop-blur-sm text-[11px] font-mono text-[var(--red)] shadow-sm pointer-events-none">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--red)] shadow-[0_0_6px_var(--red-glow)]" />
                <span>Rejection Threshold (10.0)</span>
              </div>

              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={displayNormData} margin={{ top: 12, right: 20, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="normalNormGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#22D3EE" stopOpacity={0.9} />
                      <stop offset="100%" stopColor="#0891B2" stopOpacity={0.6} />
                    </linearGradient>
                    <linearGradient id="outlierNormGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FF4D6D" stopOpacity={1} />
                      <stop offset="100%" stopColor="#BE123C" stopOpacity={0.7} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" />
                  <XAxis 
                    dataKey="clientId" 
                    stroke="var(--text-muted)"
                    tick={{ fill: "var(--text-muted)", fontSize: 12, fontFamily: "JetBrains Mono" }}
                  />
                  <YAxis 
                    stroke="var(--text-muted)"
                    tick={{ fill: "var(--text-muted)", fontSize: 12, fontFamily: "JetBrains Mono" }}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: "var(--bg-elevated)",
                      borderColor: "var(--border-strong)",
                      borderRadius: "8px", 
                      fontFamily: "JetBrains Mono", 
                      fontSize: "12px",
                      boxShadow: "0 8px 24px rgba(0,0,0,0.45)" 
                    }}
                    formatter={(val: any) => [`${val}`, "L2 Norm"]}
                    labelFormatter={(lbl) => `Client ${lbl}`}
                  />
                  <ReferenceLine 
                    y={10.0} 
                    stroke="var(--red)"
                    strokeDasharray="4 4" 
                  />
                  <Bar 
                    dataKey="update_norm" 
                    name="L2 Norm" 
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={true}
                    animationDuration={900}
                  >
                    {displayNormData.map((entry, index) => (
                      <Cell 
                        key={`cell-${index}`} 
                        fill={entry.update_norm > 10.0 ? "url(#outlierNormGrad)" : "url(#normalNormGrad)"} 
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="flex items-center justify-between text-[12px] text-[var(--text-muted)] pt-2 border-t border-[var(--border-subtle)]">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[var(--cyan)]" />
              <span>Normal update magnitude</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[var(--red)] shadow-[0_0_6px_var(--red-glow)]" />
              <span>Outlier gradient explosion</span>
            </span>
          </div>
        </SpotlightCard>

        {/* Right: MARS Pairwise Wasserstein Distance Heatmap */}
        <SpotlightCard className="p-6 space-y-4 bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[var(--border-subtle)] pb-3 gap-2">
            <div>
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                Layer 2: MARS Wasserstein Matrix (W₁)
              </h3>
              <p className="text-[13px] text-[var(--text-secondary)]">
                Pairwise energy distribution distances between client representations
              </p>
            </div>
            <div className="flex items-center gap-2">
              <ViewModeToggle mode={marsViewMode} onChange={setMarsViewMode} />
              <span className="ds-chip ds-chip-mars ds-chip-no-dot font-mono text-xs">
                Gap Threshold: ≥ 0.015
              </span>
            </div>
          </div>

          {marsViewMode === "3d" ? (
            <div className="w-full h-80 pt-1 relative">
              <React.Suspense fallback={<div className="h-full flex items-center justify-center text-xs font-mono text-[var(--cyan)]">Loading 3D Wasserstein Matrix...</div>}>
                <WassersteinMatrix3D matrix={distMatrix} threshold={0.015} />
              </React.Suspense>
            </div>
          ) : (
            <div className="p-4 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl flex flex-col items-center justify-center">
              {/* 4x4 Heatmap Grid with Ripple Animation & Tooltips */}
              <div className="grid grid-cols-4 gap-2.5 w-full max-w-sm">
                {distMatrix.slice(0, 4).map((row, rIdx) =>
                  row.slice(0, 4).map((val, cIdx) => {
                    const isHigh = val >= 0.015;
                    const isDiagonal = rIdx === cIdx;
                    // Calculate ripple delay based on distance from center
                    const rippleDelay = (Math.abs(rIdx - 1.5) + Math.abs(cIdx - 1.5)) * 0.06;
                    // Continuous alpha scale: 0.15 to 0.85
                    const alpha = isDiagonal ? 0.05 : Math.min(0.85, 0.20 + (val / 0.045) * 0.65);

                    return (
                      <motion.div
                        key={`${rIdx}-${cIdx}`}
                        initial={{ scale: 0.85, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ delay: rippleDelay, duration: 0.3 }}
                        className={`p-3 rounded-lg text-center transition-all cursor-default relative group ${
                          isHigh
                            ? "bg-[rgba(255,77,109,0.22)] text-[var(--red)] border-2 border-[var(--red)] font-bold pulse-red-glow"
                            : isDiagonal
                            ? "bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-subtle)]"
                            : "text-[var(--text-primary)] border border-[rgba(139,92,246,0.3)] hover:border-[var(--purple)]"
                        }`}
                        style={!isHigh && !isDiagonal ? {
                          backgroundColor: `rgba(139, 92, 246, ${alpha})`,
                        } : undefined}
                        title={`Pair (C${rIdx}, C${cIdx}): W₁ = ${val.toFixed(4)}`}
                      >
                        <div className={`text-[10px] font-mono ${isHigh ? "text-[var(--red)] font-bold" : "text-[var(--text-muted)]"}`}>
                          C{rIdx} - C{cIdx}
                        </div>
                        <div className="font-mono text-xs font-semibold mt-0.5">
                          {val.toFixed(4)}
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </div>

              {/* Continuous Legend Bar */}
              <div className="w-full max-w-sm mt-4 pt-3 border-t border-[var(--border-subtle)] space-y-2">
                <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)]">
                  <span>0.000 (Benign)</span>
                  <span className="text-[var(--amber)]">0.015 (Gap Threshold)</span>
                  <span className="text-[var(--red)] font-bold">&gt; 0.045 (Backdoor)</span>
                </div>
                <div 
                  className="w-full h-2 rounded-full"
                  style={{
                    background: "linear-gradient(90deg, rgba(139,92,246,0.3) 0%, rgba(139,92,246,0.8) 33%, rgba(245,165,36,0.8) 60%, rgba(255,77,109,1) 100%)"
                  }}
                />
              </div>

              <div className="text-[12px] text-[var(--text-muted)] text-center mt-2.5">
                High Wasserstein distances isolate stealthy backdoor representations from benign client distribution.
              </div>
            </div>
          )}
        </SpotlightCard>
      </div>

      {/* ============================================================
          LAYER 3: TRIMMED-MEAN VISUAL (Illustration)
          ============================================================ */}
      <SpotlightCard className="p-6 bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[var(--border-subtle)] gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                Layer 3: Coordinate-Wise Trimmed-Mean Aggregation
              </h3>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--cyan)] font-bold">
                Illustration
              </span>
            </div>
            <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">
              For every parameter coordinate, updates are sorted and the top &amp; bottom β=10% boundary percentiles are trimmed before mean calculation.
            </p>
          </div>
          <span className="text-xs font-mono text-[var(--green)] font-semibold bg-[rgba(52,211,153,0.1)] px-3 py-1 rounded-lg border border-[rgba(52,211,153,0.25)]">
            Trim Fraction: β = 0.10
          </span>
        </div>

        {/* Sorted Parameter Values Strip */}
        <div className="pt-5">
          <div className="text-[11px] font-mono text-[var(--text-muted)] mb-2 flex items-center justify-between">
            <span>Coordinate Updates Sorted by Magnitude (Lowest → Highest)</span>
            <span className="text-[var(--green)]">Middle 80% Retained for Consensus</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2">
            {sampleCoordinates.map((coord) => (
              <div
                key={coord.id}
                className={`p-3 rounded-xl border text-center transition-all ${
                  coord.trimmed
                    ? "bg-[rgba(255,77,109,0.10)] border-[rgba(255,77,109,0.35)] opacity-60"
                    : "bg-[rgba(52,211,153,0.08)] border-[rgba(52,211,153,0.30)] shadow-sm"
                }`}
              >
                <div className="flex items-center justify-center mb-1">
                  {coord.trimmed ? (
                    <Scissors className="w-3.5 h-3.5 text-[var(--red)]" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[var(--green)]" />
                  )}
                </div>
                <div className={`font-mono text-xs font-bold ${coord.trimmed ? "line-through text-[var(--red)]" : "text-[var(--text-primary)]"}`}>
                  {coord.val > 0 ? `+${coord.val.toFixed(2)}` : coord.val.toFixed(2)}
                </div>
                <div className={`text-[9px] font-sans mt-1 ${coord.trimmed ? "text-[var(--red)] font-semibold" : "text-[var(--green)]"}`}>
                  {coord.trimmed ? "Trimmed" : "Kept"}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between text-[11px] font-sans text-[var(--text-muted)] mt-4 pt-3 border-t border-[var(--border-subtle)] gap-2">
            <span>
              By trimming the extreme 10% bounds per parameter index, residual boundary tampering from survived nodes is completely eradicated.
            </span>
            <span className="font-mono text-[var(--cyan)] shrink-0">
              Consensus Formula: w_global = 1 / ((1 - 2β)N) ∑ w_i
            </span>
          </div>
        </div>
      </SpotlightCard>

      {/* ============================================================
          MULTI-PAPER FORENSIC TELEMETRY (DeepSight / FLTrust / FLAME)
          ============================================================ */}
      <SpotlightCard className="p-6 bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[var(--border-subtle)] gap-2">
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              Multi-Paper Forensic Telemetry
            </h3>
            <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">
              Live signals from DeepSight (TE / NEUPs), FLTrust (ReLU Trust Scores), FLAME (HDBSCAN + DP Noise), and MARS (Spectral BE).
            </p>
          </div>
          <span className="text-xs font-mono text-[var(--purple)] bg-[var(--purple-tint)] px-3 py-1 rounded-lg border border-[var(--purple-border)]">
            Active Method: {((latestRound?.aggregation as any)?.method_used || latestRound?.aggregation?.method || "hybrid").toUpperCase()}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
          <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-2">
            <div className="text-xs font-semibold text-[var(--cyan)]">DeepSight (NDSS '22)</div>
            <p className="text-[11px] text-[var(--text-muted)]">
              Inspects output-layer NEUPs, Threshold Exceedings (TE), DDifs across 3 random seeds, and PCI cluster voting (τ = 1/3).
            </p>
            {Object.values(records).some((r: any) => typeof r.threshold_exceedings === "number") && (
              <div className="pt-2 space-y-1 text-[11px] font-mono">
                {Object.entries(records).slice(0, 5).map(([cid, r]: [string, any]) => (
                  <div key={cid} className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">{cid}</span>
                    <span className="text-[var(--cyan)]">TE = {r.threshold_exceedings}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-2">
            <div className="text-xs font-semibold text-[var(--green)]">FLTrust (NDSS '21)</div>
            <p className="text-[11px] text-[var(--text-muted)]">
              Bootstraps trust from a clean server root dataset (D₀) via ReLU-clipped cosine similarity and ||g₀|| normalization.
            </p>
            {Object.values(records).some((r: any) => typeof r.trust_score === "number") && (
              <div className="pt-2 space-y-1 text-[11px] font-mono">
                {Object.entries(records).slice(0, 5).map(([cid, r]: [string, any]) => (
                  <div key={cid} className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">{cid}</span>
                    <span className={r.trust_score > 0 ? "text-[var(--green)]" : "text-[var(--red)]"}>
                      TS = {Number(r.trust_score).toFixed(3)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-2">
            <div className="text-xs font-semibold text-[var(--amber)]">FLAME (USENIX '22)</div>
            <p className="text-[11px] text-[var(--text-muted)]">
              HDBSCAN majority clustering (min_cluster_size = n/2 + 1), median L2 clipping (Sₜ), and adaptive DP Gaussian noising (σ = λ·Sₜ).
            </p>
            {(latestRound?.aggregation as any)?.noise_sigma !== undefined && (
              <div className="pt-2 space-y-1 text-[11px] font-mono">
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">Clip Bound Sₜ</span>
                  <span className="text-[var(--amber)]">{Number((latestRound?.aggregation as any).clipping_bound ?? 0).toFixed(3)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">DP Noise σ</span>
                  <span className="text-[var(--amber)]">{Number((latestRound?.aggregation as any).noise_sigma ?? 0).toFixed(5)}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </SpotlightCard>
    </div>
  );
};
