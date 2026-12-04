import React, { useState, useEffect } from "react";
import { ShieldAlert, RefreshCw, Menu, Volume2, VolumeX, Moon, Play, Sun } from "lucide-react";
import type { RoundRecord } from "../../types/telemetry";
import { AnimatedNumber } from "../core/AnimatedNumber";
import { AuthBadgeModal } from "../common/AuthBadgeModal";
import { isSoundMuted, toggleSound, playClick } from "../../utils/soundEffects";

import { useMagneticButton } from "../../hooks/useMagneticButton";
import { useRipple } from "../../hooks/useRipple";

interface HeaderProps {
  currentRoundData?: RoundRecord | null;
  isRunning: boolean;
  onRunRound: () => void;
  onReset: () => void;
  onLoadDemo: () => void;
  authVersion?: number;
  onToggleMobileMenu?: () => void;
  mobileMenuOpen?: boolean;
  theme: "dark" | "light";
  onToggleTheme: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentRoundData,
  isRunning,
  onRunRound,
  onReset,
  onLoadDemo,
  authVersion = 0,
  onToggleMobileMenu,
  mobileMenuOpen = false,
  theme,
  onToggleTheme,
}) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [flashKey, setFlashKey] = useState(0);
  const [isMutedState, setIsMutedState] = useState(isSoundMuted());

  const { ref: magneticRef, style: magneticStyle } = useMagneticButton({ threshold: 60, maxOffset: 7 });
  const ripple = useRipple();

  const roundNum = currentRoundData?.round ?? 0;
  const cleanAcc = currentRoundData?.clean_accuracy ?? 0;
  const asr = currentRoundData?.backdoor_asr ?? 0;
  const totalQuarantined = currentRoundData?.quarantined_clients.length ?? 0;

  // Flash metric strip briefly whenever telemetry updates
  useEffect(() => {
    if (roundNum > 0) {
      setFlashKey((k) => k + 1);
    }
  }, [roundNum, cleanAcc, asr, totalQuarantined]);

  // Track scroll position & progress on main content for sticky glass depth & progress bar
  useEffect(() => {
    const mainEl = document.querySelector("main");
    const checkScroll = () => {
      if (!mainEl) return;
      const top = mainEl.scrollTop;
      setIsScrolled(top > 12);
      const maxScroll = mainEl.scrollHeight - mainEl.clientHeight;
      setScrollProgress(maxScroll > 0 ? Math.min(1, Math.max(0, top / maxScroll)) : 0);
    };
    if (mainEl) {
      mainEl.addEventListener("scroll", checkScroll, { passive: true });
    }
    window.addEventListener("scroll", checkScroll, { passive: true });
    return () => {
      if (mainEl) mainEl.removeEventListener("scroll", checkScroll);
      window.removeEventListener("scroll", checkScroll);
    };
  }, []);

  return (
    <header
      className={`app-header sticky top-0 min-h-16 px-3 sm:px-5 lg:px-6 flex items-center justify-between gap-3 shrink-0 z-20 backdrop-blur-xl transition-all duration-200 relative ${
        isScrolled
          ? "border-b border-[var(--border-strong)] shadow-[0_12px_36px_rgba(0,0,0,0.12)]"
          : "border-b border-[var(--border-subtle)]"
      }`}
      style={{ background: "var(--header-bg)" }}
    >
      {/* LEFT: Mobile Menu Button & Gateway status indicator */}
      <div className="header-left flex flex-1 items-center gap-2 sm:gap-4 lg:gap-6 min-w-0">
        {onToggleMobileMenu && (
          <button
            onClick={onToggleMobileMenu}
            className="md:hidden flex items-center justify-center w-10 h-10 rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
            aria-label="Toggle mobile menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-dashboard-menu"
          >
            <Menu className="w-4 h-4" />
          </button>
        )}

        {/* Pulsing Gateway Status Pill */}
        <div className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-full bg-[var(--green-tint)] border border-[var(--green-border)] shrink-0">
          <span className="relative flex h-2 w-2">
            <span
              className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75"
              style={{ backgroundColor: "var(--green)" }}
            />
            <span
              className="relative inline-flex rounded-full h-2 w-2"
              style={{ backgroundColor: "var(--green)" }}
            />
          </span>
          <span
            className="text-[12px] font-mono font-bold tracking-wide whitespace-nowrap hidden lg:inline"
            style={{ color: "var(--green)" }}
          >
            FIREWALL ONLINE
          </span>
        </div>

        {/* Cyber Command Telemetry Ticker */}
        <div className="header-telemetry-ticker hidden 2xl:flex items-center gap-2.5 px-3 py-1 rounded-lg bg-[rgba(15,28,66,0.7)] border border-[rgba(34,211,238,0.22)] font-mono text-[11px] text-[var(--cyan)] shadow-[0_0_15px_rgba(34,211,238,0.08)]">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--cyan)] animate-pulse" />
          <span className="tracking-wider font-semibold">ZERO-TRUST RBAC</span>
          <span className="text-[var(--text-muted)] opacity-50">/</span>
          <span className="text-[var(--text-secondary)]">10 NODES</span>
          <span className="text-[var(--text-muted)] opacity-50">/</span>
          <span className="text-[var(--purple)] font-semibold">NEURIPS MARS</span>
          <span className="text-[var(--text-muted)] opacity-50">/</span>
          <span className="text-[var(--green)] font-semibold">SHA-256 AUDIT</span>
        </div>

        {/* CENTER: Metric strip with AnimatedNumber — only shown when roundNum > 0 */}
        {roundNum > 0 && (
          <div
            key={flashKey}
            className="header-metric-strip hidden sm:flex items-center border-l border-[rgba(148,163,184,0.12)] pl-4 lg:pl-6 transition-all duration-300"
          >
            {/* Round */}
            <div className="header-metric-item flex flex-col items-start px-3 lg:px-4">
              <span className="eyebrow text-[10px]">Round</span>
              <span className="header-metric-value kpi-value text-[13px] lg:text-[14px] text-[var(--cyan)]">
                <AnimatedNumber value={roundNum} />
              </span>
            </div>

            <div className="w-px h-6 bg-[rgba(148,163,184,0.12)]" />

            {/* Clean Accuracy */}
            <div className="header-metric-item flex flex-col items-start px-3 lg:px-4">
              <span className="eyebrow text-[10px]">Clean Acc</span>
              <span className="header-metric-value kpi-value text-[13px] lg:text-[14px] text-[var(--green)]">
                <AnimatedNumber value={cleanAcc} decimalPlaces={1} suffix="%" />
              </span>
            </div>

            <div className="w-px h-6 bg-[rgba(148,163,184,0.12)]" />

            {/* Backdoor ASR */}
            <div className="header-metric-item flex flex-col items-start px-3 lg:px-4">
              <span className="eyebrow text-[10px]">ASR</span>
              <span
                className="header-metric-value kpi-value text-[13px] lg:text-[14px]"
                style={{ color: asr > 2 ? "var(--red)" : "var(--green)" }}
              >
                <AnimatedNumber value={asr} decimalPlaces={2} suffix="%" />
              </span>
            </div>

            <div className="w-px h-6 bg-[rgba(148,163,184,0.12)]" />

            {/* Quarantined */}
            <div className="header-metric-item flex flex-col items-start px-3 lg:px-4">
              <span className="eyebrow text-[10px]">Quarantined</span>
              <span className="header-metric-value kpi-value text-[13px] lg:text-[14px] text-[var(--amber)]">
                <AnimatedNumber value={totalQuarantined} />
              </span>
            </div>
          </div>
        )}
      </div>

      {/* RIGHT: Action buttons grouped */}
      <div className="header-action-group flex items-center gap-1.5 sm:gap-2 text-xs shrink-0">
        <AuthBadgeModal key={authVersion} />

        <button
          type="button"
          onClick={onToggleTheme}
          className="ds-btn ds-btn-secondary h-9 w-9 p-0 flex items-center justify-center"
          title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        >
          {theme === "dark" ? <Sun className="w-4 h-4 text-[var(--amber)]" /> : <Moon className="w-4 h-4 text-[var(--cyan)]" />}
        </button>

        {/* Audio Effects Toggle (Off by default) */}
        <button
          onClick={() => {
            const muted = toggleSound();
            setIsMutedState(muted);
          }}
          className="ds-btn ds-btn-secondary hidden md:flex h-9 w-9 p-0 items-center justify-center text-xs"
          title={isMutedState ? "Enable UI Sound Effects (Off by default)" : "Mute UI Sound Effects"}
          aria-label={isMutedState ? "Enable Sound Effects" : "Mute Sound Effects"}
        >
          {isMutedState ? (
            <VolumeX className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-[var(--cyan)]" />
          )}
        </button>

        {/* Load Demo — secondary */}
        <button
          onClick={(e) => { playClick(); ripple(e); onLoadDemo(); }}
          disabled={isRunning}
          className="ds-btn ds-btn-secondary h-9 w-9 sm:w-auto sm:px-3 lg:px-3.5 p-0 sm:p-0 text-xs font-medium whitespace-nowrap"
          title="Load 5-Round Demo"
          aria-label="Load 5-Round Demo"
        >
          <Play className="w-3.5 h-3.5 text-[var(--purple)] sm:hidden" />
          <span className="hidden sm:inline"><span className="hidden lg:inline">Load 5-Round </span>Demo</span>
        </button>

        {/* Reset — secondary with icon */}
        <button
          onClick={(e) => { playClick(); ripple(e); onReset(); }}
          disabled={isRunning}
          className="ds-btn ds-btn-secondary h-9 w-9 sm:w-auto px-0 sm:px-3 lg:px-3.5 text-xs font-medium whitespace-nowrap flex items-center justify-center sm:justify-start gap-1.5"
          title="Reset simulation to initial round"
          aria-label="Reset simulation"
        >
          <RefreshCw className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          <span className="hidden sm:inline">Reset</span>
        </button>

        {/* Run Secure Round — primary with magnetic pull, shine sweep and glow */}
        <button
          ref={magneticRef}
          style={magneticStyle}
          onClick={(e) => { playClick(); ripple(e); onRunRound(); }}
          disabled={isRunning}
          className={`header-run-button ds-btn ds-btn-primary h-9 px-3.5 lg:px-4 text-xs font-bold text-white flex items-center gap-2 whitespace-nowrap shadow-glow-cyan ${
            isRunning ? "opacity-75 cursor-not-allowed" : ""
          }`}
          aria-label={isRunning ? "Running secure round" : "Run secure round"}
        >
          {isRunning ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>Running...</span>
            </>
          ) : (
            <>
              <ShieldAlert className="w-3.5 h-3.5" />
              <span className="header-run-label hidden sm:inline">Run Secure Round</span>
              <span className="header-run-short sm:hidden">Run</span>
            </>
          )}
        </button>
      </div>

      {/* Thin glowing scroll-progress line (cyan to purple gradient) */}
      <div
        className="absolute bottom-0 left-0 h-[2px] transition-all duration-75 pointer-events-none z-30"
        style={{
          width: `${scrollProgress * 100}%`,
          background: "linear-gradient(90deg, #22D3EE, #8B5CF6)",
          boxShadow: "0 0 10px rgba(34,211,238,0.5)",
          opacity: scrollProgress > 0.005 ? 1 : 0,
        }}
        aria-hidden="true"
      />

      {/* Thin glowing progress line while isRunning (visual only) */}
      {isRunning && <div className="header-running-bar" aria-hidden="true" />}
    </header>
  );
};
