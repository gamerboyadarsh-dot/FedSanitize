import React, { useState } from "react";
import { 
  Swords, 
  Target, 
  Check, 
  RefreshCw,
  AlertOctagon,
  Shield,
  Zap,
  RotateCcw,
  Sparkles,
  Shuffle,
  Info
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import type { ClientSummary } from "../types/telemetry";
import { setClientAttack, applyAttackPreset } from "../api/client";
import { SpotlightCard } from "../components/core/SpotlightCard";
import { ScrambleText } from "../components/core/ScrambleText";
import { ViewModeToggle } from "../components/core/3d/ViewModeToggle";
import { usePerformance } from "../context/PerformanceContext";

const TriggerDepth3D = React.lazy(() => import("../components/core/3d/TriggerDepth3D"));

interface AttackPlaygroundProps {
  clients: ClientSummary[];
  onRefreshClients: () => void;
}

export const AttackPlayground: React.FC<AttackPlaygroundProps> = ({ clients, onRefreshClients }) => {
  const { tier } = usePerformance();
  const [selectedClient, setSelectedClient] = useState<string>("C6");
  const [selectedAttack, setSelectedAttack] = useState<string>("EXTREME_UPDATE");
  const [isUpdating, setIsUpdating] = useState<boolean>(false);
  const [assignmentStatus, setAssignmentStatus] = useState<"idle" | "success" | "error">("idle");
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [triggerViewMode, setTriggerViewMode] = useState<"2d" | "3d">(() => (tier === "high" ? "3d" : "2d"));
  const [triggerPreset, setTriggerPreset] = useState<"corner" | "cross" | "checker" | "custom">("corner");
  const [customCells, setCustomCells] = useState<Record<number, boolean>>({});

  const toggleCell = (idx: number) => {
    setTriggerPreset("custom");
    setCustomCells((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const getIsTrigger = (r: number, c: number, idx: number) => {
    if (triggerPreset === "corner") {
      return r >= 24 && r < 28 && c >= 24 && c < 28;
    }
    if (triggerPreset === "cross") {
      return (r === 25 && c >= 23 && c <= 27) || (c === 25 && r >= 23 && r <= 27);
    }
    if (triggerPreset === "checker") {
      return r >= 24 && r < 28 && c >= 24 && c < 28 && (r + c) % 2 === 0;
    }
    return Boolean(customCells[idx]);
  };

  const attackOptions = [
    { 
      id: "NONE", 
      label: "Honest (Benign)", 
      desc: "Standard local stochastic gradient descent without adversarial perturbation", 
      formula: "Δw = -η ∇L(w)",
      icon: Shield,
      isAttack: false
    },
    { 
      id: "EXTREME_UPDATE", 
      label: "Extreme Update", 
      desc: "Multiplicative 10x magnitude scaling to destabilize global weight aggregation", 
      formula: "Δw_adv = 10 · Δw",
      icon: Zap,
      isAttack: true
    },
    { 
      id: "SIGN_FLIPPING", 
      label: "Sign Flipping", 
      desc: "Directional inversion pushing global parameters toward gradient ascent", 
      formula: "Δw_adv = -1 · Δw",
      icon: RotateCcw,
      isAttack: true
    },
    { 
      id: "RANDOM_BYZANTINE", 
      label: "Random Byzantine", 
      desc: "High-entropy Gaussian tensor noise obliterating clean feature representations", 
      formula: "Δw_adv ~ N(0, σ² I)",
      icon: Sparkles,
      isAttack: true
    },
    { 
      id: "BACKDOOR", 
      label: "Stealthy Backdoor", 
      desc: "Injects 4x4 white pixel trigger targeting class 0 while preserving benign accuracy", 
      formula: "x' = x ⊕ Trigger",
      icon: AlertOctagon,
      isAttack: true
    },
    { 
      id: "LABEL_FLIPPING", 
      label: "Label Flipping", 
      desc: "Permutes local training sample labels (e.g. source 1->7, 2->5)", 
      formula: "y_adv = π(y)",
      icon: Shuffle,
      isAttack: true
    },
    { 
      id: "CONSTRAIN_AND_SCALE", 
      label: "Constrain & Scale", 
      desc: "Norm-constrained stealthy backdoor (Bagdasaryan et al.) engineered to evade Layer 1 norm filters", 
      formula: "‖Δw_adv‖₂ ≤ S_benign",
      icon: Target,
      isAttack: true
    },
  ];

  const scenarioPresets = [
    { id: "clean", label: "Clean Baseline", desc: "All clients honest" },
    { id: "mixed_default", label: "Mixed Threat", desc: "Extreme + SignFlip + 2x Backdoor" },
    { id: "backdoor_swarm", label: "Backdoor Swarm", desc: "3x Stealthy Backdoor" },
    { id: "constrain_and_scale", label: "Constrain & Scale", desc: "3x Norm-evading Backdoor" },
    { id: "label_flip_ring", label: "Label-Flip Ring", desc: "3x Label Flipping" },
    { id: "majority_sybil", label: "Majority Sybil (>50%)", desc: "6/10 Malicious Fleet" },
  ];

  const handleApplyPreset = async (presetId: string) => {
    try {
      setIsUpdating(true);
      setAssignmentStatus("idle");
      const res = await applyAttackPreset(presetId);
      setAssignmentStatus("success");
      setStatusMessage(`Applied '${presetId}' preset (${res.malicious_count} malicious clients)`);
      onRefreshClients();
      setTimeout(() => setAssignmentStatus("idle"), 4000);
    } catch (err: any) {
      setAssignmentStatus("error");
      setStatusMessage(err?.message ?? "Failed to apply preset");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleApplyAttack = async () => {
    try {
      setIsUpdating(true);
      setAssignmentStatus("idle");
      await setClientAttack(selectedClient, selectedAttack);
      setAssignmentStatus("success");
      setStatusMessage(`Assigned ${selectedAttack} to Client ${selectedClient}`);
      onRefreshClients();
      setTimeout(() => setAssignmentStatus("idle"), 4000);
    } catch (err: any) {
      setAssignmentStatus("error");
      setStatusMessage(err?.message ?? "Failed to assign attack vector");
    } finally {
      setIsUpdating(false);
    }
  };

  const activeThreatsCount = clients.filter((c) => c.is_malicious).length;

  return (
    <div className="space-y-6 pb-8 page-enter">
      {/* Header Banner */}
      <SpotlightCard className="p-6 flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--red-tint)] text-[var(--red)] border border-[var(--red-border)]">
              <Swords className="w-4 h-4" />
            </div>
            <h1 className="text-base font-semibold text-[var(--text-primary)]">
              <ScrambleText text="Adversarial Attack Simulation Playground" />
            </h1>
          </div>
          <p className="text-[13px] text-[var(--text-secondary)] mt-1">
            Dynamically reassign adversarial vectors to edge clients and inspect backdoor trigger parameters.
          </p>
        </div>

        {/* Disambiguated Header Chip */}
        <div className="flex w-full xl:w-auto items-center gap-2">
          <span className="attack-count-chip ds-chip ds-chip-danger ds-chip-no-dot text-xs font-mono">
            Active Threat Configurations: {activeThreatsCount} / {clients.length || 10} (configured fleet)
          </span>
        </div>
      </SpotlightCard>

      {/* One-Click Adversarial Scenario Presets */}
      <SpotlightCard className="p-4 bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            One-Click Adversarial Fleet Presets
          </span>
          <span className="text-[11px] text-[var(--text-muted)]">
            Instantly configure all {clients.length || 10} edge nodes for paper-benchmark scenarios
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {scenarioPresets.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={isUpdating}
              onClick={() => handleApplyPreset(p.id)}
              className="p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--cyan)] hover:bg-[var(--cyan-tint)] text-left transition-all disabled:opacity-50"
            >
              <div className="text-xs font-semibold text-[var(--text-primary)] truncate">{p.label}</div>
              <div className="text-[10px] text-[var(--text-muted)] truncate mt-0.5">{p.desc}</div>
            </button>
          ))}
        </div>
      </SpotlightCard>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Threat Assignment Studio */}
        <SpotlightCard className="lg:col-span-2 p-6 space-y-6 bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 border-b border-[var(--border-subtle)] pb-4">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-[var(--cyan)]" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Target Edge Client Selection
              </h2>
            </div>
            <span className="text-[12px] text-[var(--text-muted)]">
              Changes take effect on next global round
            </span>
          </div>

          {/* Client Selector Grid (5x2) with 3D Tilt & Rotating Active Border */}
          <div>
            <span className="eyebrow block mb-2.5 text-[11px]">Edge Node Fleet</span>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {clients.map((c) => {
                const isSelected = selectedClient === c.client_id;
                return (
                  <button
                    key={c.client_id}
                    onClick={() => {
                      setSelectedClient(c.client_id);
                      setSelectedAttack(c.attack_type);
                    }}
                    type="button"
                    className={`p-3 rounded-xl text-left transition-all duration-200 border outline-none relative overflow-hidden group ${
                      isSelected
                        ? "border-[var(--cyan)] bg-[var(--cyan-tint)] shadow-glow-cyan"
                        : "bg-[var(--bg-elevated)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:-translate-y-0.5 hover:rotate-1 hover:scale-[1.02]"
                    }`}
                  >
                    {/* Active highlight border */}
                    {isSelected && (
                      <div className="absolute inset-0 border-2 border-[var(--cyan)] rounded-xl pointer-events-none" />
                    )}

                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-bold text-[var(--text-primary)]">
                        {c.client_id}
                      </span>
                      {c.is_malicious ? (
                        <span
                          className="w-2.5 h-2.5 rounded-full bg-[var(--red)] shadow-[0_0_8px_var(--red-glow)] animate-pulse"
                          title="Malicious Client"
                        />
                      ) : (
                        <span
                          className="w-2.5 h-2.5 rounded-full bg-[var(--green)]"
                          title="Honest Client"
                        />
                      )}
                    </div>
                    {/* Full Attack Label (No Truncation) */}
                    <div 
                      className="text-[11px] font-sans font-medium mt-1 text-[var(--text-secondary)] leading-tight whitespace-normal"
                    >
                      {c.attack_type}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Attack Vector Cards (2x3 Grid with Equal Heights & Animated Icons) */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <span className="eyebrow text-[11px]">
                Select Attack Vector for Client {selectedClient}
              </span>
              <span className="text-[11px] font-mono text-[var(--cyan)] font-semibold">
                Targeting: {selectedClient}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {attackOptions.map((opt, idx) => {
                const isSelected = selectedAttack === opt.id;
                const IconComponent = opt.icon;

                return (
                  <motion.div
                    key={opt.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    onClick={() => setSelectedAttack(opt.id)}
                    className={`p-4 rounded-xl border cursor-pointer transition-all flex flex-col justify-between group ${
                      isSelected
                        ? "border-[var(--cyan)] bg-[var(--cyan-tint)] shadow-[0_0_16px_rgba(34,211,238,0.2)]"
                        : "bg-[var(--bg-elevated)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          {/* Animated Icon Tile */}
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-transform group-hover:scale-110 group-hover:rotate-6 ${
                            opt.isAttack 
                              ? "bg-[var(--red-tint)] text-[var(--red)] border border-[var(--red-border)]" 
                              : "bg-[var(--green-tint)] text-[var(--green)] border border-[var(--green-border)]"
                          }`}>
                            <IconComponent className="w-4 h-4" />
                          </div>
                          <span className={`text-sm font-semibold ${
                            isSelected ? "text-[var(--cyan)]" : "text-[var(--text-primary)]"
                          }`}>
                            {opt.label}
                          </span>
                        </div>

                        {/* Selection Check with spring animation */}
                        {isSelected && (
                          <motion.div 
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ type: "spring", stiffness: 500, damping: 25 }}
                            className="w-5 h-5 rounded-full bg-[var(--cyan)] text-black flex items-center justify-center shrink-0"
                          >
                            <Check className="w-3 h-3 stroke-[3]" />
                          </motion.div>
                        )}
                      </div>

                      <p className="text-[12px] text-[var(--text-secondary)] mt-2 leading-relaxed">
                        {opt.desc}
                      </p>
                    </div>

                    <div className="mt-3 pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between">
                      <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[var(--bg-base)] border border-[var(--border-subtle)] text-[var(--cyan)]">
                        {opt.formula}
                      </span>
                      <span className="text-[10px] uppercase font-mono text-[var(--text-muted)]">
                        {opt.isAttack ? "Adversarial" : "Benign"}
                      </span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* Action Row with Morphing Button & Toast */}
          <div className="pt-4 flex flex-col sm:flex-row items-center justify-between border-t border-[var(--border-subtle)] gap-3">
            <div className="flex items-center gap-2 min-h-[24px]">
              <AnimatePresence mode="wait">
                {assignmentStatus === "success" && (
                  <motion.span 
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0 }}
                    className="text-xs text-[var(--green)] flex items-center gap-1.5 font-medium bg-[rgba(52,211,153,0.1)] px-2.5 py-1 rounded-lg border border-[rgba(52,211,153,0.25)]"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {statusMessage}
                  </motion.span>
                )}
                {assignmentStatus === "error" && (
                  <motion.span 
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0 }}
                    className="text-xs text-[var(--red)] flex items-center gap-1.5 font-medium bg-[rgba(255,77,109,0.1)] px-2.5 py-1 rounded-lg border border-[rgba(255,77,109,0.25)]"
                  >
                    <AlertOctagon className="w-3.5 h-3.5" />
                    {statusMessage}
                  </motion.span>
                )}
                {assignmentStatus === "idle" && (
                  <span className="text-[12px] text-[var(--text-muted)]">
                    Assigning updates local training or adversarial delta manipulation.
                  </span>
                )}
              </AnimatePresence>
            </div>

            {/* Morphing Assign Button */}
            <button
              onClick={handleApplyAttack}
              disabled={isUpdating}
              className={`ds-btn min-w-[200px] h-10 font-bold transition-all ${
                assignmentStatus === "success"
                  ? "bg-[var(--green)] text-black"
                  : "ds-btn-primary shadow-glow-cyan"
              }`}
            >
              {isUpdating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Assigning to {selectedClient}...</span>
                </>
              ) : assignmentStatus === "success" ? (
                <>
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>Assigned to {selectedClient}!</span>
                </>
              ) : (
                <>
                  <Swords className="w-4 h-4" />
                  <span>Assign to {selectedClient}</span>
                </>
              )}
            </button>
          </div>
        </SpotlightCard>

        {/* Right Col: Backdoor Trigger Preview (Hero Moment) */}
        <SpotlightCard className="p-6 space-y-5 bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
            <div className="flex items-center gap-2">
              <AlertOctagon className="w-4 h-4 text-[var(--amber)]" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Backdoor Trigger Matrix
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <ViewModeToggle mode={triggerViewMode} onChange={setTriggerViewMode} />
              <span className="ds-chip ds-chip-warning ds-chip-no-dot font-mono text-xs">
                Target: Class 0
              </span>
            </div>
          </div>

          {triggerViewMode === "3d" ? (
            <div className="w-full h-[320px] relative">
              <React.Suspense fallback={<div className="h-full flex items-center justify-center text-xs font-mono text-[var(--cyan)]">Loading 3D Trigger Map...</div>}>
                <TriggerDepth3D intensity={2.82} targetClass={0} />
              </React.Suspense>
            </div>
          ) : (
            /* 28x28 MNIST "7" Canvas with Scanline Sweep & Pulsing 4x4 Patch */
            <div className="flex flex-col items-center justify-center p-5 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl space-y-3 relative overflow-hidden">
              {/* Scanline Sweep Effect */}
              <div className="absolute inset-0 pointer-events-none overflow-hidden opacity-30">
                <div 
                  className="w-full h-8 bg-gradient-to-b from-transparent via-[var(--cyan)] to-transparent opacity-20"
                  style={{
                    animation: "flow-particles 4s infinite linear"
                  }}
                />
              </div>

              {/* Pattern Presets Selector */}
              <div className="flex items-center gap-1.5 bg-[var(--bg-elevated)] p-1 rounded-lg border border-[var(--border-subtle)] z-10">
                {(["corner", "cross", "checker", "custom"] as const).map((p) => (
                  <button
                    key={p}
                    onClick={() => setTriggerPreset(p)}
                    className={`px-2.5 py-1 rounded text-[11px] font-mono font-medium transition-all cursor-pointer ${
                      triggerPreset === p
                        ? "bg-[var(--cyan)] text-black font-bold shadow-[0_0_10px_rgba(34,211,238,0.5)]"
                        : "text-[var(--text-secondary)] hover:text-white"
                    }`}
                  >
                    {p === "corner" ? "Corner 4×4" : p === "cross" ? "Cross (+)" : p === "checker" ? "Checker" : "Click / Draw"}
                  </button>
                ))}
              </div>

              {/* Interactive 28x28 Pixel Grid */}
              <div className="relative">
                <div 
                  className="grid grid-cols-[repeat(28,minmax(0,1fr))] gap-0 w-52 h-52 border border-[rgba(34,211,238,0.25)] bg-[var(--bg-surface)] rounded-lg overflow-hidden p-1 shadow-[inset_0_0_24px_rgba(0,0,0,0.85)] cursor-crosshair"
                  style={{
                    backgroundImage: 'linear-gradient(rgba(34,211,238,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.06) 1px, transparent 1px)',
                    backgroundSize: '7.4px 7.4px'
                  }}
                >
                  {Array.from({ length: 28 * 28 }).map((_, i) => {
                    const r = Math.floor(i / 28);
                    const col = i % 28;
                    const isTrigger = getIsTrigger(r, col, i);
                    const isSeven = (r === 6 && col >= 8 && col <= 20) || (r >= 7 && r <= 22 && col === 20 - Math.floor((r-7)/1.5));
                    
                    return (
                      <div 
                        key={i} 
                        onClick={() => toggleCell(i)}
                        className={`w-full h-full transition-colors ${
                          isTrigger 
                            ? "bg-white shadow-[0_0_8px_white] z-10 relative animate-pulse" 
                            : isSeven 
                            ? "bg-[var(--cyan)] opacity-70" 
                            : "bg-transparent hover:bg-white/20"
                        }`}
                        title={`Pixel (${r}, ${col}) - Click to toggle`}
                      />
                    );
                  })}
                </div>

                {/* Callout Line & Badge for Trigger Patch */}
                <div className="absolute -bottom-2 -right-2 transform translate-y-full flex items-center gap-1.5 text-[10px] font-mono text-[var(--red)] bg-[rgba(255,77,109,0.15)] px-2.5 py-0.5 rounded border border-[rgba(255,77,109,0.35)] shadow-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--red)] animate-pulse" />
                  <span>Interactive Trigger: {triggerPreset.toUpperCase()}</span>
                </div>
              </div>

              <div className="pt-5 text-[12px] text-[var(--text-secondary)] text-center leading-relaxed max-w-xs">
                Bottom-Right 4×4 white trigger patch stamped on 40% of local training samples during MNIST training.
              </div>

              {/* Visual Legend */}
              <div className="flex items-center gap-4 text-[11px] text-[var(--text-muted)] pt-1">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-white border border-white shadow-[0_0_4px_white]" />
                  <span className="text-[var(--text-primary)]">Trigger Patch</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[var(--cyan)] opacity-75" />
                  <span>Base Digit ("7")</span>
                </span>
              </div>
            </div>
          )}

          {/* 40% Poison-Ratio Donut Chart & Key-Value Spec Sheet */}
          <div className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4 rounded-xl space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[var(--border-subtle)]">
              <div>
                <span className="eyebrow text-[10px] block">Dataset Poison Ratio</span>
                <span className="text-xs text-[var(--text-secondary)]">Shard Corruption Depth</span>
              </div>

              {/* Donut Chart */}
              <div className="relative w-12 h-12 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90">
                  <circle
                    cx="24"
                    cy="24"
                    r="18"
                    stroke="var(--bg-base)"
                    strokeWidth="4"
                    fill="transparent"
                  />
                  <circle
                    cx="24"
                    cy="24"
                    r="18"
                    stroke="var(--amber)"
                    strokeWidth="4"
                    strokeDasharray={2 * Math.PI * 18}
                    strokeDashoffset={2 * Math.PI * 18 * (1 - 0.40)}
                    strokeLinecap="round"
                    fill="transparent"
                  />
                </svg>
                <span className="absolute font-mono text-[10px] font-bold text-[var(--amber)]">
                  40%
                </span>
              </div>
            </div>

            {/* Clean Key-Value Rows */}
            <div className="space-y-2 text-[12px] font-mono">
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-secondary)] font-sans">Trigger Position:</span>
                <span className="text-[var(--text-primary)] font-semibold">(24:28, 24:28)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-secondary)] font-sans">Pixel Intensity:</span>
                <span className="text-[var(--text-primary)]">+2.82 normalized</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-secondary)] font-sans">Target Class:</span>
                <span className="text-[var(--green)] font-bold">Class 0 ("Zero")</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-secondary)] font-sans">Local Poison Ratio:</span>
                <span className="text-[var(--amber)] font-bold">40% of Client Shard</span>
              </div>
            </div>
          </div>
        </SpotlightCard>
      </div>
    </div>
  );
};
