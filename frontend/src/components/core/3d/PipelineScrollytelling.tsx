import React, { type RefObject, useRef, useState, useEffect } from "react";
import { motion, useScroll } from "framer-motion";
import { DefenseCore3D } from "./DefenseCore3D";
import { Typewriter } from "../Typewriter";
import { usePerformance } from "../../../context/PerformanceContext";
import { 
  ShieldCheck, 
  Layers, 
  Filter, 
  Activity, 
  CheckCircle2, 
  AlertTriangle 
} from "lucide-react";

interface PipelineScrollytellingProps {
  scrollContainerRef: RefObject<HTMLElement>;
  totalClients: number;
  l1Removed: number;
  l2Removed: number;
  trustedCount: number;
  isRunning?: boolean;
}

interface StoryStep {
  index: number;
  title: string;
  badge: string;
  badgeColor: string;
  description: string;
  countLabel: string;
  countValue: number;
  activeRing: "all" | "layer1" | "layer2" | "layer3" | "consensus";
}

export const PipelineScrollytelling: React.FC<PipelineScrollytellingProps> = ({
  scrollContainerRef,
  totalClients,
  l1Removed,
  l2Removed,
  trustedCount,
  isRunning = false,
}) => {
  const { tier, reducedMotion } = usePerformance();
  const containerRef = useRef<HTMLDivElement>(null);
  const [currentStepIdx, setCurrentStepIdx] = useState<number>(0);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    container: scrollContainerRef,
    offset: ["start start", "end end"],
  });

  const steps: StoryStep[] = [
    {
      index: 0,
      title: "Distributed Edge Update Ingestion",
      badge: "PHASE 1 · INGESTION",
      badgeColor: "var(--cyan)",
      description: `All ${totalClients} participating edge nodes stream local neural model gradient tensors to the federated defense coordinator.`,
      countLabel: "Raw Client Updates",
      countValue: totalClients,
      activeRing: "all",
    },
    {
      index: 1,
      title: "Layer 1: MAD Statistical Anomaly Filter",
      badge: "PHASE 2 · L1 FILTER",
      badgeColor: "var(--cyan)",
      description: `Median Absolute Deviation (MAD) calculates update norm deviation. Gradient explosion and sign-flipping anomalies are instantaneously intercepted and quarantined.`,
      countLabel: "Tampered Nodes Filtered",
      countValue: l1Removed,
      activeRing: "layer1",
    },
    {
      index: 2,
      title: "Layer 2: MARS Backdoor Clustering",
      badge: "PHASE 3 · L2 FORENSICS",
      badgeColor: "var(--purple)",
      description: l2Removed > 0
        ? `NeurIPS 2025 MARS Forensics analyzes Client Backdoor Energy (CBE) and pairwise 1D Wasserstein distances. ${l2Removed} covert backdoor cluster node(s) isolated.`
        : `Pairwise 1D Wasserstein distance matrix verified clean. No stealthy backdoor clusters detected among surviving updates.`,
      countLabel: "Backdoor Nodes Isolated",
      countValue: l2Removed,
      activeRing: "layer2",
    },
    {
      index: 3,
      title: "Layer 3: Robust Coordinate Trimmed-Mean",
      badge: "PHASE 4 · L3 AGGREGATION",
      badgeColor: "var(--green)",
      description: `Surviving client weights are sorted coordinate-wise. The top and bottom 10% (β=0.10) boundary extremes are symmetrically trimmed to neutralize subtle bias.`,
      countLabel: "Trim Ratio (β)",
      countValue: 10,
      activeRing: "layer3",
    },
    {
      index: 4,
      title: "Sanitized Consensus & Global Consolidation",
      badge: "PHASE 5 · CONSENSUS",
      badgeColor: "var(--green)",
      description: `Clean robust global model weights finalized. Exactly ${trustedCount} verified trusted clients formed the impenetrable defense consensus.`,
      countLabel: "Consensus Nodes",
      countValue: trustedCount,
      activeRing: "consensus",
    },
  ];

  useEffect(() => {
    return scrollYProgress.onChange((latest) => {
      let nextStep = 0;
      if (latest < 0.2) nextStep = 0;
      else if (latest < 0.45) nextStep = 1;
      else if (latest < 0.70) nextStep = 2;
      else if (latest < 0.90) nextStep = 3;
      else nextStep = 4;
      setCurrentStepIdx(nextStep);
    });
  }, [scrollYProgress]);

  const currentStep = steps[currentStepIdx];

  // Scroll to step when clicking right dots
  const scrollToStep = (idx: number) => {
    const section = containerRef.current;
    const scrollContainer = scrollContainerRef.current;
    if (!section || !scrollContainer) return;
    const sectionRect = section.getBoundingClientRect();
    const scrollRect = scrollContainer.getBoundingClientRect();
    const sectionTop = sectionRect.top - scrollRect.top + scrollContainer.scrollTop;
    const scrollRange = Math.max(0, section.offsetHeight - scrollContainer.clientHeight);
    const targets = [0.05, 0.32, 0.58, 0.80, 0.98];
    const targetY = sectionTop + scrollRange * targets[idx] - 16;
    scrollContainer.scrollTo({ top: targetY, behavior: reducedMotion ? "auto" : "smooth" });
  };

  const fallback2DSvg = (
    <div className="flex flex-col items-center justify-center h-full p-6 text-center">
      <div className="w-16 h-16 rounded-2xl flex items-center justify-center bg-[var(--cyan-tint)] border border-[var(--cyan-border)] mb-4">
        <Layers className="w-8 h-8 text-[var(--cyan)]" />
      </div>
      <div className="text-base font-bold text-white mb-1">{currentStep.title}</div>
      <div className="text-xs text-[var(--text-secondary)] max-w-sm">{currentStep.description}</div>
    </div>
  );

  return (
    <div ref={containerRef} className="relative min-h-[250vh] mb-8">
      {/* Pinned Sticky Scrollytelling Stage */}
      <div className="sticky top-4 z-20 w-full">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[#0A1330]/90 backdrop-blur-xl p-6 shadow-2xl relative overflow-hidden">
          {/* Ambient Corner Glow */}
          <div
            className="absolute -top-20 -right-20 w-72 h-72 rounded-full pointer-events-none opacity-20 blur-3xl transition-colors duration-700"
            style={{ background: currentStep.badgeColor }}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* 3D Holographic Stage (Cols 1-7) */}
            <div className="lg:col-span-7 h-[340px] md:h-[390px] relative rounded-xl overflow-hidden bg-[#050A18]/60 border border-[var(--border-subtle)] flex items-center justify-center">
              {tier === "low" ? (
                fallback2DSvg
              ) : (
                <DefenseCore3D
                  compact={false}
                  interactive={true}
                  intensity={currentStepIdx === 1 || (currentStepIdx === 2 && l2Removed > 0) ? "alert" : "calm"}
                  isRunning={isRunning}
                  quarantinedCount={l1Removed + l2Removed}
                  fallback2D={fallback2DSvg}
                  className="w-full h-full"
                />
              )}

              {/* Floating Stage Overlay Tag */}
              <div className="absolute top-3 left-3 flex items-center gap-2 px-2.5 py-1 rounded-md bg-[#0F1C42]/85 border border-[var(--border-subtle)] text-[11px] font-mono backdrop-blur-md">
                <span className="w-2 h-2 rounded-full" style={{ background: currentStep.badgeColor }} />
                <span style={{ color: currentStep.badgeColor }} className="font-bold">
                  {currentStep.badge}
                </span>
              </div>
            </div>

            {/* Scrollytelling Narrative Text Panel (Cols 8-11) */}
            <div className="lg:col-span-4 space-y-4">
              <div>
                <span className="eyebrow text-[10px] tracking-widest" style={{ color: currentStep.badgeColor }}>
                  SCROLL-DRIVEN DEFENSE WALKTHROUGH
                </span>
                <h3 className="text-xl font-bold text-[var(--text-primary)] mt-1 tracking-tight leading-snug">
                  <Typewriter key={currentStep.title} text={currentStep.title} speed={20} />
                </h3>
              </div>

              <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                {currentStep.description}
              </p>

              {/* Dynamic Step Metric Card */}
              <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-between">
                <div>
                  <span className="eyebrow text-[10px] block">{currentStep.countLabel}</span>
                  <div className="kpi-value text-2xl font-mono font-bold mt-0.5" style={{ color: currentStep.badgeColor }}>
                    {currentStep.countValue}
                    {currentStepIdx === 3 ? "%" : ""}
                  </div>
                </div>
                <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-[#050A18] border border-[var(--border-subtle)]">
                  {currentStepIdx === 0 && <Layers className="w-5 h-5 text-[var(--cyan)]" />}
                  {currentStepIdx === 1 && <Filter className="w-5 h-5 text-[var(--cyan)]" />}
                  {currentStepIdx === 2 && <Activity className="w-5 h-5 text-[var(--purple)]" />}
                  {currentStepIdx === 3 && <ShieldCheck className="w-5 h-5 text-[var(--green)]" />}
                  {currentStepIdx === 4 && <CheckCircle2 className="w-5 h-5 text-[var(--green)]" />}
                </div>
              </div>

              <div className="text-[11px] font-mono text-[var(--text-muted)] flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--cyan)] animate-pulse" />
                <span>Scroll down to advance sequence</span>
              </div>
            </div>

            {/* Clickable Progress Dots Rail (Col 12) */}
            <div className="hidden lg:flex lg:col-span-1 flex-col items-center justify-center gap-3">
              {steps.map((st, idx) => {
                const isActive = idx === currentStepIdx;
                return (
                  <button
                    key={st.index}
                    onClick={() => scrollToStep(idx)}
                    title={`Jump to ${st.title}`}
                    aria-label={`Jump to Step ${idx + 1}: ${st.title}`}
                    aria-current={isActive ? "step" : undefined}
                    className="group flex flex-col items-center py-1 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cyan)] rounded"
                  >
                    <div
                      className={`w-3.5 h-3.5 rounded-full border-2 transition-all flex items-center justify-center ${
                        isActive
                          ? "scale-125 border-[var(--cyan)] bg-[var(--cyan)] shadow-[0_0_10px_var(--cyan)]"
                          : "border-[var(--border-strong)] bg-transparent hover:border-white"
                      }`}
                    >
                      {isActive && <div className="w-1 h-1 rounded-full bg-black" />}
                    </div>
                    <span className={`text-[9px] font-mono mt-1 ${isActive ? "text-[var(--cyan)] font-bold" : "text-[var(--text-muted)]"}`}>
                      0{idx + 1}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PipelineScrollytelling;
