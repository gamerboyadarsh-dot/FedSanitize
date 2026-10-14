import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ShieldCheck, CheckCircle2, Loader2, Terminal } from "lucide-react";
import { usePerformance } from "../../context/PerformanceContext";

const DefenseCore3D = React.lazy(() => import("../core/3d/DefenseCore3D"));

interface StartupScreenProps {
  statusText?: string;
  onSkip?: () => void;
}

const BOOT_STEPS = [
  "Initializing federated gateway",
  "Loading SmallCNN - MNIST profile",
  "Arming Layer 1 - MAD anomaly filter",
  "Arming Layer 2 - MARS backdoor forensics",
  "Arming Layer 3 - Trimmed-mean aggregator",
  "Verifying SHA-256 audit chain",
  "Secure channel established",
];

interface ConstellationNode {
  x: number;
  y: number;
  label: string;
  isMalicious: boolean;
  isQuarantined: boolean;
  connected: boolean;
  shockwaveRadius: number;
}

export const StartupScreen: React.FC<StartupScreenProps> = ({
  statusText = "Synchronizing edge cohort telemetry...",
  onSkip,
}) => {
  const { tier } = usePerformance();
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [progress, setProgress] = useState<number>(10);
  const [isExiting, setIsExiting] = useState<boolean>(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);

  const prefersReduced = useRef(
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  const isFastSession = typeof window !== "undefined" && Boolean(sessionStorage.getItem("fedsanitize_started"));
  const stepDuration = isFastSession ? 140 : 360;

  // Handle keyboard or click skip
  const handleSkip = useCallback(() => {
    if (onSkip) {
      setIsExiting(true);
      sessionStorage.setItem("fedsanitize_started", "true");
      setTimeout(() => onSkip(), 280);
    }
  }, [onSkip]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " " || e.key === "Escape") {
        e.preventDefault();
        handleSkip();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSkip]);

  // Step sequencer
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentStep((prev) => {
        if (prev < BOOT_STEPS.length - 1) {
          const next = prev + 1;
          const targetPct = Math.round(((next + 1) / BOOT_STEPS.length) * 100);
          setProgress(targetPct);
          return next;
        }
        setProgress(100);
        return prev;
      });
    }, stepDuration);

    return () => clearInterval(timer);
  }, [stepDuration]);

  // Canvas Constellation Animation
  useEffect(() => {
    if (prefersReduced.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const onResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", onResize);

    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(width, height) * 0.36;

    // 10 edge client nodes surrounding central server
    const clientNodes: ConstellationNode[] = Array.from({ length: 10 }, (_, i) => {
      const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
      return {
        x: centerX + Math.cos(angle) * radius,
        y: centerY + Math.sin(angle) * radius,
        label: `C${i}`,
        isMalicious: i === 6 || i === 8,
        isQuarantined: false,
        connected: false,
        shockwaveRadius: 0,
      };
    });

    let frame = 0;

    const render = () => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      frame++;

      const activeRatio = (currentStep + 1) / BOOT_STEPS.length;
      const numConnected = Math.min(10, Math.floor(activeRatio * 12));

      // Connect nodes sequentially
      clientNodes.forEach((node, idx) => {
        node.connected = idx < numConnected;
        if (currentStep >= 5 && node.isMalicious) {
          node.isQuarantined = true;
        }
      });

      // Draw connection lines from Server to Clients
      clientNodes.forEach((node, idx) => {
        if (!node.connected) return;

        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(node.x, node.y);

        if (node.isQuarantined) {
          ctx.strokeStyle = "rgba(255, 77, 109, 0.25)";
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 4]);
        } else {
          ctx.strokeStyle = "rgba(34, 211, 238, 0.18)";
          ctx.lineWidth = 1.2;
          ctx.setLineDash([]);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // Animated pulses traveling along honest active lines
        if (!node.isQuarantined) {
          const pulseProgress = ((frame * 0.02 + idx * 0.1) % 1);
          const px = centerX + (node.x - centerX) * pulseProgress;
          const py = centerY + (node.y - centerY) * pulseProgress;

          ctx.beginPath();
          ctx.arc(px, py, 2.5, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(34, 211, 238, 0.85)";
          ctx.shadowColor = "rgba(34, 211, 238, 0.8)";
          ctx.shadowBlur = 6;
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        // Shockwave effect on newly quarantined nodes
        if (node.isQuarantined) {
          node.shockwaveRadius += 0.8;
          if (node.shockwaveRadius < 36) {
            ctx.beginPath();
            ctx.arc(node.x, node.y, node.shockwaveRadius, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(255, 77, 109, ${Math.max(0, 1 - node.shockwaveRadius / 36)})`;
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
        }

        // Draw Client Node Circle
        ctx.beginPath();
        ctx.arc(node.x, node.y, 8, 0, Math.PI * 2);
        ctx.fillStyle = node.isQuarantined
          ? "rgba(255, 77, 109, 0.2)"
          : "rgba(34, 211, 238, 0.15)";
        ctx.fill();

        ctx.strokeStyle = node.isQuarantined ? "var(--red)" : "var(--cyan)";
        ctx.lineWidth = node.isQuarantined ? 2 : 1.5;
        ctx.stroke();

        // Node label
        ctx.fillStyle = node.isQuarantined ? "#FF4D6D" : "#9FB0CC";
        ctx.font = "10px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillText(node.label, node.x, node.y + 19);
      });

      // Draw Central Server Node
      const pulseSize = 22 + Math.sin(frame * 0.06) * 3;
      ctx.beginPath();
      ctx.arc(centerX, centerY, pulseSize, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(34, 211, 238, 0.08)";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(centerX, centerY, 16, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(10, 19, 48, 0.9)";
      ctx.fill();
      ctx.strokeStyle = "rgba(34, 211, 238, 0.6)";
      ctx.lineWidth = 2;
      ctx.stroke();

      rafRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("resize", onResize);
    };
  }, [currentStep]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{
        opacity: 0,
        scale: 1.04,
        filter: "blur(12px)",
        transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
      }}
      onClick={handleSkip}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center cursor-pointer select-none overflow-hidden bg-[#050A18]"
    >
      {/* Aurora Ambient Background */}
      <div className="aurora-mesh" aria-hidden="true" />

      {/* Faint Cyber Dot Grid */}
      <div
        className="absolute inset-0 pointer-events-none opacity-30"
        style={{
          backgroundImage:
            "radial-gradient(rgba(34,211,238,0.15) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
        }}
      />

      {/* 3D Defense Core Backdrop with Camera Dolly & Zoom-Through (2D Constellation Fallback on low tier) */}
      <div className="absolute inset-0 pointer-events-none z-0">
        {tier === "low" ? (
          <canvas
            ref={canvasRef}
            className="w-full h-full"
          />
        ) : (
          <React.Suspense
            fallback={
              <canvas
                ref={canvasRef}
                className="w-full h-full"
              />
            }
          >
            <DefenseCore3D
              cameraDollyProgress={(currentStep + 1) / BOOT_STEPS.length}
              cameraZoomThrough={isExiting}
              intensity="calm"
              fallback2D={
                <canvas
                  ref={canvasRef}
                  className="w-full h-full"
                />
              }
            />
          </React.Suspense>
        )}
      </div>

      {/* Center Cinematic Container */}
      <div className="relative z-10 flex flex-col items-center max-w-lg w-full px-6 space-y-6 text-center">
        {/* Animated Brand Shield Logo with Shockwave Expansion */}
        <div className="relative flex items-center justify-center">
          {/* Shockwave expanding ring */}
          <motion.div
            initial={{ scale: 0.8, opacity: 0.8 }}
            animate={{ scale: [1, 1.45, 1.8], opacity: [0.6, 0.2, 0] }}
            transition={{
              duration: 2.2,
              repeat: Infinity,
              ease: "easeOut",
            }}
            className="absolute w-24 h-24 rounded-3xl border border-[var(--cyan)]"
          />

          <motion.div
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-20 h-20 rounded-2xl bg-gradient-to-br from-[#0C1E3E] to-[#07152b] border border-[var(--cyan-border)] flex items-center justify-center shadow-[0_0_35px_rgba(34,211,238,0.35)]"
          >
            <img
              src="/logo.png"
              alt="FedSanitize Logo"
              className="w-12 h-12 object-contain drop-shadow-[0_0_14px_rgba(34,211,238,0.8)]"
              onError={(e) => {
                (e.target as HTMLElement).style.display = "none";
              }}
            />
            <ShieldCheck className="w-10 h-10 text-[var(--cyan)] hidden only:block" />
          </motion.div>
        </div>

        {/* Wordmark revealed with sheen sweep */}
        <div className="space-y-1.5">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15, duration: 0.5 }}
            className="text-2xl font-bold tracking-widest uppercase flex items-center justify-center gap-1 font-sans"
          >
            <span className="text-[var(--cyan)] drop-shadow-[0_0_16px_rgba(34,211,238,0.6)]">
              FED
            </span>
            <span className="text-[var(--purple)] drop-shadow-[0_0_16px_rgba(139,92,246,0.6)]">
              SANITIZE
            </span>
          </motion.div>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.25, duration: 0.5 }}
            className="text-xs text-[var(--text-secondary)] font-sans tracking-wider"
          >
            Zero-Trust Federated Learning Defense
          </motion.p>
        </div>

        {/* Terminal Boot Sequence Log */}
        <div className="w-full glass-card p-4 text-left shadow-[0_12px_40px_rgba(0,0,0,0.6)] max-w-sm rounded-xl">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2 mb-2.5 text-[10px] text-[var(--text-muted)] uppercase tracking-wider">
            <span className="flex items-center gap-1.5 text-[var(--cyan)] font-bold font-sans">
              <Terminal className="w-3.5 h-3.5" />
              Bootstrap Telemetry
            </span>
            <span className="flex items-center gap-1 text-[var(--green)] font-bold font-mono">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--green)] animate-pulse" />
              ARMED
            </span>
          </div>

          <div className="space-y-1.5 font-mono text-[11px]">
            {BOOT_STEPS.slice(0, currentStep + 1).map((step, idx) => {
              const isLatest = idx === currentStep;
              return (
                <motion.div
                  key={step}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.2 }}
                  className="flex items-center justify-between gap-2"
                >
                  <span
                    className={
                      isLatest
                        ? "text-[var(--text-primary)] font-medium"
                        : "text-[var(--text-secondary)]"
                    }
                  >
                    {step}
                  </span>
                  {isLatest && currentStep < BOOT_STEPS.length - 1 ? (
                    <Loader2 className="w-3 h-3 text-[var(--cyan)] animate-spin shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-3 h-3 text-[var(--green)] shrink-0" />
                  )}
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Eased Progress Bar with Glowing Head */}
        <div className="w-full max-w-sm space-y-2">
          <div className="w-full h-1.5 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-full overflow-hidden shadow-inner">
            <motion.div
              className="h-full bg-gradient-to-r from-[var(--cyan)] via-[var(--purple)] to-[var(--green)] rounded-full relative"
              initial={{ width: "8%" }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.35, ease: "easeOut" }}
            >
              {/* Glowing head */}
              <div className="absolute right-0 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-white shadow-[0_0_8px_var(--cyan)]" />
            </motion.div>
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--cyan)] animate-ping" />
              <span>{statusText}</span>
            </span>
            <span className="text-[var(--cyan)] font-bold">{progress}%</span>
          </div>
        </div>

        {/* Subtle skip prompt */}
        <div className="text-[10px] font-mono text-[var(--text-muted)] pt-1 opacity-70 hover:opacity-100 transition-opacity">
          Press Space, Enter or Click anywhere to skip
        </div>
      </div>
    </motion.div>
  );
};
