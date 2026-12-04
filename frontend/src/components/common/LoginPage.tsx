import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import {
  ShieldCheck, Key, Lock, User, Server,
  CheckCircle2, Eye, EyeOff,
  ShieldAlert, Activity, Cpu, Info,
} from "lucide-react";
import { loginAdmin, loginClient } from "../../api/auth";
import { SpotlightCard } from "../core/SpotlightCard";
import { usePerformance } from "../../context/PerformanceContext";

const DefenseCore3D = React.lazy(() => import("../core/3d/DefenseCore3D"));

interface LoginPageProps {
  onAuthenticated: () => void;
  onGuest: () => void;
}

const STATS = [
  { label: "Clean Accuracy", value: 97.85, suffix: "%", decimals: 2 },
  { label: "Backdoor ASR",   value: 0.21,  suffix: "%", decimals: 2 },
  { label: "Attackers Isolated", value: 100, suffix: "%", decimals: 0 },
];

const FEATURES = [
  {
    icon: ShieldCheck,
    title: "Multi-Layer Byzantine Defense",
    desc: "MAD + MARS + TrimmedMean stacked firewall pipeline",
  },
  {
    icon: Activity,
    title: "MARS Backdoor Forensics",
    desc: "NeurIPS 2025 robust aggregation with live threat telemetry",
  },
  {
    icon: Cpu,
    title: "JWT Role-Based Access Control",
    desc: "Zero-trust auth with admin, edge-client, and guest tiers",
  },
];

interface CanvasNode {
  x: number; y: number; vx: number; vy: number; r: number;
  malicious: boolean; quarantined: boolean; quarantineTimer: number; pulsePhase: number;
}
interface CanvasEdge { a: number; b: number; pulsePos: number; }

function NetworkCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<{ nodes: CanvasNode[]; edges: CanvasEdge[]; frame: number }>(
    { nodes: [], edges: [], frame: 0 }
  );
  const prefersReduced = useRef(
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  const initNodes = useCallback((w: number, h: number) => {
    const cx = w * 0.5, cy = h * 0.5;
    const nodes: CanvasNode[] = [
      { x: cx, y: cy, vx: 0, vy: 0, r: 18, malicious: false, quarantined: false, quarantineTimer: 0, pulsePhase: 0 },
    ];
    const count = 9;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const dist = Math.min(w, h) * (0.28 + Math.random() * 0.1);
      nodes.push({
        x: cx + Math.cos(angle) * dist,
        y: cy + Math.sin(angle) * dist,
        vx: (Math.random() - 0.5) * 0.18,
        vy: (Math.random() - 0.5) * 0.18,
        r: 7 + Math.random() * 5,
        malicious: i >= count - 2,
        quarantined: false,
        quarantineTimer: 0,
        pulsePhase: Math.random() * Math.PI * 2,
      });
    }
    const edges: CanvasEdge[] = nodes.slice(1).map((_: CanvasNode, i: number) => ({
      a: 0, b: i + 1, pulsePos: Math.random(),
    }));
    stateRef.current = { nodes, edges, frame: 0 };
  }, []);

  useEffect(() => {
    if (prefersReduced.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const resize = () => {
      canvas.width = canvas.offsetWidth * dpr;
      canvas.height = canvas.offsetHeight * dpr;
      initNodes(canvas.offsetWidth, canvas.offsetHeight);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const draw = () => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const { nodes, edges } = stateRef.current;
      const W = canvas.width / dpr, H = canvas.height / dpr;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.scale(dpr, dpr);

      stateRef.current.frame++;
      const frame = stateRef.current.frame;
      if (frame % 320 === 0) {
        nodes.forEach((n: CanvasNode) => {
          if (n.malicious) { n.quarantined = true; n.quarantineTimer = 70; }
        });
      }
      nodes.forEach((n: CanvasNode) => {
        if (n.quarantineTimer > 0) { n.quarantineTimer--; if (n.quarantineTimer === 0) n.quarantined = false; }
      });
      nodes.slice(1).forEach((n: CanvasNode) => {
        n.x += n.vx; n.y += n.vy;
        if (n.x < 30 || n.x > W - 30) n.vx *= -1;
        if (n.y < 30 || n.y > H - 30) n.vy *= -1;
      });

      edges.forEach((e: CanvasEdge) => {
        const a = nodes[e.a], b = nodes[e.b];
        if (b.quarantined) return;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = "rgba(34,211,238,0.12)"; ctx.lineWidth = 1; ctx.stroke();
        e.pulsePos = (e.pulsePos + 0.004) % 1;
        const px = a.x + (b.x - a.x) * e.pulsePos;
        const py = a.y + (b.y - a.y) * e.pulsePos;
        ctx.beginPath(); ctx.arc(px, py, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = b.malicious ? "rgba(255,77,109,0.75)" : "rgba(34,211,238,0.75)";
        ctx.fill();
      });

      nodes.forEach((n: CanvasNode, i: number) => {
        n.pulsePhase += 0.04;
        const alpha = n.quarantined ? (0.2 + Math.sin(n.pulsePhase * 4) * 0.2) : 1;
        if (i === 0) {
          const glowR = n.r + 10 + Math.sin(n.pulsePhase) * 4;
          const glow = ctx.createRadialGradient(n.x, n.y, n.r, n.x, n.y, glowR);
          glow.addColorStop(0, "rgba(34,211,238,0.25)");
          glow.addColorStop(1, "rgba(34,211,238,0)");
          ctx.beginPath(); ctx.arc(n.x, n.y, glowR, 0, Math.PI * 2);
          ctx.fillStyle = glow; ctx.fill();
          ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(10,19,48,0.9)"; ctx.fill();
          ctx.strokeStyle = "rgba(34,211,238,0.6)"; ctx.lineWidth = 1.5; ctx.stroke();
        } else {
          const isMal = n.malicious;
          ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
          ctx.fillStyle = isMal
            ? `rgba(255,77,109,${0.15 * alpha})`
            : `rgba(34,211,238,${0.15 * alpha})`;
          ctx.fill();
          ctx.strokeStyle = isMal
            ? `rgba(255,77,109,${0.5 * alpha})`
            : `rgba(34,211,238,${0.5 * alpha})`;
          ctx.lineWidth = 1; ctx.stroke();
          if (n.quarantined) {
            ctx.beginPath(); ctx.arc(n.x, n.y, n.r + 6, 0, Math.PI * 2);
            ctx.strokeStyle = "rgba(255,77,109,0.5)"; ctx.lineWidth = 1.5; ctx.stroke();
          }
        }
      });

      ctx.restore();
      rafRef = requestAnimationFrame(draw);
    };

    let rafRef = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(rafRef); ro.disconnect(); };
  }, [initNodes]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
      style={{ opacity: 0.8 }}
      aria-hidden="true"
    />
  );
}

function useCountUp(target: number, decimals: number, duration = 1800): number {
  const [val, setVal] = useState(0);
  const prefersReduced =
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => {
    if (prefersReduced) { setVal(target); return; }
    let start: number | null = null;
    const step = (ts: number) => {
      if (!start) start = ts;
      const prog = Math.min((ts - start) / duration, 1);
      const eased = 1 - Math.pow(1 - prog, 3);
      setVal(parseFloat((eased * target).toFixed(decimals)));
      if (prog < 1) requestAnimationFrame(step);
    };
    const raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, decimals, duration, prefersReduced]);
  return val;
}

function StatItem({
  label, value, suffix, decimals,
}: { label: string; value: number; suffix: string; decimals: number }) {
  const displayed = useCountUp(value, decimals);
  return (
    <div className="flex flex-col items-center gap-0.5">
      <span className="text-lg font-bold font-mono text-[var(--cyan)]">
        {displayed.toFixed(decimals)}{suffix}
      </span>
      <span className="eyebrow text-[10px]">
        {label}
      </span>
    </div>
  );
}

export const LoginPage: React.FC<LoginPageProps> = ({ onAuthenticated, onGuest }) => {
  const { tier } = usePerformance();
  // Existing state (strictly unchanged)
  const [mode, setMode] = useState<"admin" | "client">("admin");
  const [adminUser, setAdminUser] = useState("admin");
  const [adminPass, setAdminPass] = useState("admin123");
  const [showAdminPass, setShowAdminPass] = useState(false);
  const [clientId, setClientId] = useState("C0");
  const [clientSecret, setClientSecret] = useState("clientsecret123");
  const [showClientSecret, setShowClientSecret] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Visual animation state
  const [shake, setShake] = useState(false);
  const [visible, setVisible] = useState(false);
  useEffect(() => { const t = setTimeout(() => setVisible(true), 50); return () => clearTimeout(t); }, []);

  // Existing auth submit handler (strictly preserved)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true); setError(null); setSuccessMsg(null);
    try {
      if (mode === "admin") {
        await loginAdmin(adminUser, adminPass);
        setSuccessMsg("Authenticated as Admin");
      } else {
        await loginClient(clientId, clientSecret);
        setSuccessMsg("Authenticated as Edge Client " + clientId);
      }
      setTimeout(() => onAuthenticated(), 800);
    } catch (err: any) {
      setError(err.message || "Authentication failed");
      setShake(true); setTimeout(() => setShake(false), 500);
    } finally { setIsLoading(false); }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[var(--bg-base)] text-[var(--text-primary)] font-sans"
    >
      {/* Aurora Ambient Drift Layer */}
      <div className="aurora-mesh" aria-hidden="true" />

      {/* Cyber Grid Dot Pattern */}
      <div
        className="absolute inset-0 pointer-events-none opacity-20"
        style={{
          backgroundImage:
            "radial-gradient(rgba(34,211,238,0.2) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
        }}
        aria-hidden="true"
      />

      {/* LEFT HERO SECTION */}
      <div
        className="hidden lg:flex flex-1 flex-col justify-between h-full px-14 py-12 relative overflow-hidden z-10"
        style={{
          opacity: visible ? 1 : 0,
          transform: visible ? "translateX(0)" : "translateX(-24px)",
          transition: "opacity 0.6s ease, transform 0.6s ease",
        }}
      >
        {/* Holographic 3D Defense Core (interactive pointer tilt, fallback to NetworkCanvas on low tier) */}
        {tier === "low" ? (
          <NetworkCanvas />
        ) : (
          <div className="absolute inset-0 pointer-events-auto z-0 opacity-80">
            <React.Suspense fallback={<NetworkCanvas />}>
              <DefenseCore3D
                interactive
                intensity="calm"
                fallback2D={<NetworkCanvas />}
              />
            </React.Suspense>
          </div>
        )}

        {/* Brand header */}
        <div className="relative z-10">
          <div className="flex items-center gap-4 mb-5">
            <div className="relative w-14 h-14 flex items-center justify-center">
              <div
                className="absolute inset-0 rounded-full animate-pulse"
                style={{
                  background: "radial-gradient(circle, rgba(34,211,238,0.3) 0%, transparent 70%)",
                  transform: "scale(1.5)",
                }}
                aria-hidden="true"
              />
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center relative z-10 bg-[var(--bg-elevated)] border border-[var(--cyan-border)] shadow-[0_0_24px_rgba(34,211,238,0.25)]">
                <img
                  src="/logo.png"
                  alt="FedSanitize Logo"
                  className="w-9 h-9 object-contain"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                />
              </div>
            </div>
            <div>
              <h1 className="text-3xl font-black tracking-tight text-[var(--text-primary)] flex items-center gap-1 font-sans">
                <span className="text-[var(--cyan)]">FED</span>
                <span className="text-[var(--purple)]">SANITIZE</span>
              </h1>
              <p className="text-sm font-sans text-[var(--cyan)] font-medium tracking-wide mt-0.5">
                Zero-Trust Federated Learning Defense
              </p>
            </div>
          </div>
          <p className="text-base max-w-sm leading-relaxed text-[var(--text-secondary)]">
            A production-grade 3-layer security firewall safeguarding distributed ML systems against
            Byzantine poisoning and backdoor attacks.
          </p>
        </div>

        {/* Feature Cards with SpotlightCard Primitives */}
        <div
          className="relative z-10 flex flex-col gap-3 my-6"
          style={{
            opacity: visible ? 1 : 0,
            transform: visible ? "translateY(0)" : "translateY(16px)",
            transition: "opacity 0.6s ease 0.15s, transform 0.6s ease 0.15s",
          }}
        >
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <SpotlightCard
              key={title}
              spotlightColor="rgba(34, 211, 238, 0.08)"
              className="p-4 cursor-default border border-[var(--border-subtle)] hover:border-[var(--cyan-border)] transition-all duration-200"
            >
              <div className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-[var(--cyan-tint)] border border-[var(--cyan-border)] text-[var(--cyan)]">
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-[var(--text-primary)] mb-0.5">
                    {title}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">{desc}</div>
                </div>
              </div>
            </SpotlightCard>
          ))}
        </div>

        {/* Live stats strip */}
        <div
          className="relative z-10"
          style={{ opacity: visible ? 1 : 0, transition: "opacity 0.6s ease 0.3s" }}
        >
          <div className="flex items-center justify-between px-6 py-4 rounded-2xl ds-card">
            {STATS.map((s, i) => (
              <React.Fragment key={s.label}>
                <StatItem {...s} />
                {i < STATS.length - 1 && (
                  <div className="w-px h-8 bg-[var(--border-subtle)]" />
                )}
              </React.Fragment>
            ))}
          </div>
          <p className="text-center text-[11px] mt-3 font-mono text-[var(--text-muted)]">
            Built on MARS (NeurIPS 2025) robust aggregation
          </p>
        </div>
      </div>

      {/* RIGHT LOGIN CARD */}
      <div
        className="flex items-center justify-center w-full lg:w-auto lg:min-w-[500px] h-full px-4 py-8 lg:px-14 z-10"
        style={{
          opacity: visible ? 1 : 0,
          transform: visible ? "translateX(0)" : "translateX(24px)",
          transition: "opacity 0.6s ease 0.1s, transform 0.6s ease 0.1s",
        }}
      >
        <div className={`w-full max-w-[420px] ${shake ? "animate-shake" : ""}`}>
          <div className="glass-card p-8 rounded-3xl border border-[var(--border-strong)] shadow-[0_20px_50px_rgba(0,0,0,0.7)] backdrop-blur-xl">
            {/* Mobile logo header */}
            <div className="flex lg:hidden items-center gap-3 mb-6">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-[var(--bg-elevated)] border border-[var(--cyan-border)]">
                <img
                  src="/logo.png"
                  alt="FedSanitize"
                  className="w-6 h-6 object-contain"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                />
              </div>
              <span className="font-bold text-base text-[var(--cyan)]">
                FedSanitize
              </span>
            </div>

            {/* Heading */}
            <div className="mb-4">
              <h2 className="text-2xl font-bold mb-1 text-[var(--text-primary)] font-sans">
                Welcome back
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Sign in to your FedSanitize console or launch instant demo
              </p>
            </div>

            {/* Quick Demo Launch Action */}
            <div className="mb-5 p-3.5 rounded-xl bg-gradient-to-r from-[rgba(34,211,238,0.14)] via-[rgba(139,92,246,0.12)] to-[rgba(52,211,153,0.12)] border border-[rgba(34,211,238,0.35)] shadow-[0_0_20px_rgba(34,211,238,0.15)] relative overflow-hidden">
              <div className="flex items-center justify-between gap-3 relative z-10">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--cyan)] opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[var(--cyan)]" />
                  </span>
                  <span className="text-xs font-bold text-[var(--text-primary)] tracking-wide">Live Demo Ready</span>
                </div>
                <button
                  type="button"
                  onClick={onGuest}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-[var(--cyan)] text-black hover:bg-cyan-300 transition-all shadow-[0_0_14px_rgba(34,211,238,0.5)] flex items-center gap-1.5 cursor-pointer font-sans"
                >
                  <span>Launch Console</span>
                  <span className="text-xs">→</span>
                </button>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] mt-2 leading-relaxed">
                Access full 3D defense visuals, interactive attack arena, and telemetry in guest mode without entering credentials.
              </p>
            </div>

            {/* Role switcher with Framer Motion sliding pill */}
            <div
              className="flex p-1 rounded-xl mb-6 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] relative"
              role="tablist"
              aria-label="Authentication mode"
            >
              {(["admin", "client"] as const).map((m) => {
                const isActive = mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => { setMode(m); setError(null); }}
                    className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold relative z-10 transition-colors select-none ${
                      isActive ? "text-[var(--cyan)]" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="loginRolePill"
                        className="absolute inset-0 bg-[rgba(34,211,238,0.12)] border border-[var(--cyan-border)] rounded-lg shadow-[0_0_12px_rgba(34,211,238,0.2)] -z-10"
                        transition={{ type: "spring", stiffness: 350, damping: 28 }}
                      />
                    )}
                    {m === "admin" ? <User className="w-3.5 h-3.5" /> : <Server className="w-3.5 h-3.5" />}
                    {m === "admin" ? "Admin" : "Edge Client"}
                  </button>
                );
              })}
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
              {mode === "admin" ? (
                <>
                  <div>
                    <label
                      htmlFor="lp-admin-user"
                      className="block text-xs font-semibold mb-1.5 text-[var(--text-secondary)]"
                    >
                      Username
                    </label>
                    <div className="relative">
                      <User
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-[var(--cyan)]"
                      />
                      <input
                        id="lp-admin-user"
                        type="text"
                        value={adminUser}
                        onChange={(e) => setAdminUser(e.target.value)}
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl text-xs font-mono bg-[var(--bg-elevated)] border border-[var(--border-subtle)] focus:border-[var(--cyan)] outline-none text-[var(--text-primary)] transition-colors"
                        placeholder="admin"
                        autoComplete="username"
                        aria-label="Admin username"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="lp-admin-pass"
                      className="block text-xs font-semibold mb-1.5 text-[var(--text-secondary)]"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <Lock
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-[var(--cyan)]"
                      />
                      <input
                        id="lp-admin-pass"
                        type={showAdminPass ? "text" : "password"}
                        value={adminPass}
                        onChange={(e) => setAdminPass(e.target.value)}
                        className="w-full pl-9 pr-10 py-2.5 rounded-xl text-xs font-mono bg-[var(--bg-elevated)] border border-[var(--border-subtle)] focus:border-[var(--cyan)] outline-none text-[var(--text-primary)] transition-colors"
                        placeholder="Password"
                        autoComplete="current-password"
                        aria-label="Admin password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowAdminPass((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                        aria-label={showAdminPass ? "Hide password" : "Show password"}
                      >
                        {showAdminPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label
                      htmlFor="lp-client-id"
                      className="block text-xs font-semibold mb-1.5 text-[var(--text-secondary)]"
                    >
                      Client ID
                    </label>
                    <div className="relative">
                      <Server
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-[var(--cyan)]"
                      />
                      <input
                        id="lp-client-id"
                        type="text"
                        value={clientId}
                        onChange={(e) => setClientId(e.target.value)}
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl text-xs font-mono bg-[var(--bg-elevated)] border border-[var(--border-subtle)] focus:border-[var(--cyan)] outline-none text-[var(--text-primary)] transition-colors"
                        placeholder="C0"
                        aria-label="Edge client ID"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="lp-client-secret"
                      className="block text-xs font-semibold mb-1.5 text-[var(--text-secondary)]"
                    >
                      Client Secret
                    </label>
                    <div className="relative">
                      <Lock
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-[var(--cyan)]"
                      />
                      <input
                        id="lp-client-secret"
                        type={showClientSecret ? "text" : "password"}
                        value={clientSecret}
                        onChange={(e) => setClientSecret(e.target.value)}
                        className="w-full pl-9 pr-10 py-2.5 rounded-xl text-xs font-mono bg-[var(--bg-elevated)] border border-[var(--border-subtle)] focus:border-[var(--cyan)] outline-none text-[var(--text-primary)] transition-colors"
                        placeholder="Client secret"
                        aria-label="Edge client secret"
                      />
                      <button
                        type="button"
                        onClick={() => setShowClientSecret((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                        aria-label={showClientSecret ? "Hide secret" : "Show secret"}
                      >
                        {showClientSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* Status / Error feedback */}
              {error && (
                <div
                  className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs bg-[var(--red-tint)] border border-[var(--red-border)] text-[var(--red)]"
                  role="alert"
                >
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              {successMsg && (
                <div
                  className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs bg-[var(--green-tint)] border border-[var(--green-border)] text-[var(--green)]"
                  role="status"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isLoading}
                className="ds-btn ds-btn-primary w-full h-10 text-xs font-bold gap-2 mt-1"
              >
                {isLoading ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Authenticating...
                  </>
                ) : (
                  <>
                    <Key className="w-3.5 h-3.5" />
                    Sign In to Console
                  </>
                )}
              </button>
            </form>

            {/* Divider */}
            <div className="flex items-center gap-3 my-4">
              <div className="flex-1 h-px bg-[var(--border-subtle)]" />
              <span className="text-[11px] font-mono text-[var(--text-muted)]">or</span>
              <div className="flex-1 h-px bg-[var(--border-subtle)]" />
            </div>

            {/* Guest Access Button */}
            <button
              type="button"
              onClick={onGuest}
              className="ds-btn ds-btn-secondary w-full h-9 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <Lock className="w-3.5 h-3.5 text-[var(--amber)]" />
              Continue as Guest (Read-Only)
            </button>

            {/* Demo credential hint chip */}
            <div className="flex items-center justify-center gap-1.5 mt-4">
              <span className="ds-chip ds-chip-neutral ds-chip-no-dot text-[10px] font-mono flex items-center gap-1.5">
                <Info className="w-3 h-3 text-[var(--cyan)]" />
                Demo credentials pre-filled ({mode === "admin" ? "admin / admin123" : "C0 / clientsecret123"})
              </span>
            </div>

            {/* Footer security note */}
            <div className="flex items-center justify-center gap-1.5 mt-2.5">
              <span className="text-[10px] font-mono text-[var(--text-muted)]">
                Secured with HMAC-SHA256 JWT RBAC
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
