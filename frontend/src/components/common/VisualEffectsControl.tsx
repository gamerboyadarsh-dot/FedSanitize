import React, { useState, useRef, useEffect } from "react";
import { Sparkles, Gauge, Zap, Check, ChevronDown, Monitor } from "lucide-react";
import { usePerformance, PerformancePreference } from "../../context/PerformanceContext";

export const VisualEffectsControl: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { tier, userPreference, setUserPreference, fps, tierReason } = usePerformance();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const tierColors = {
    high: "text-[var(--cyan)] border-[var(--cyan-border)] bg-[var(--cyan-tint)]",
    balanced: "text-[var(--amber)] border-[var(--amber-border)] bg-[var(--amber-tint)]",
    low: "text-[var(--text-muted)] border-[var(--border-subtle)] bg-[var(--bg-elevated)]",
  }[tier];

  const options: { id: PerformancePreference; label: string; desc: string }[] = [
    { id: "auto", label: "Auto", desc: "Detected from hardware concurrency & live FPS" },
    { id: "high", label: "High", desc: "Full procedural 3D, particles & silky transitions" },
    { id: "balanced", label: "Balanced", desc: "Reduced particle density & capped DPR" },
    { id: "low", label: "Low (2D)", desc: "Zero WebGL overhead, maximum battery life" },
  ];

  if (compact) {
    return (
      <div className="relative inline-block" ref={menuRef}>
        <button
          onClick={() => setIsOpen((prev) => !prev)}
          className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] font-mono transition-all hover:brightness-110 ${tierColors}`}
          title={`Visual Tier: ${tier.toUpperCase()} (${tierReason})`}
        >
          <Sparkles className="w-3 h-3" />
          <span className="capitalize">{userPreference === "auto" ? `Auto (${tier})` : tier}</span>
          <span className="opacity-60 text-[10px]">{fps}fps</span>
        </button>

        {isOpen && (
          <div className="absolute right-0 bottom-full mb-2 w-64 ds-card-elevated p-2 rounded-xl border border-[var(--border-strong)] shadow-2xl z-50 text-left">
            <div className="px-2 py-1.5 border-b border-[var(--border-subtle)] mb-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-primary)]">
                <span>Graphics Governor</span>
                <span className="font-mono text-[var(--cyan)]">{fps} FPS</span>
              </div>
              <p className="text-[10px] text-[var(--text-muted)] mt-0.5 truncate" title={tierReason}>
                {tierReason}
              </p>
            </div>

            <div className="space-y-0.5">
              {options.map((opt) => {
                const isSelected = userPreference === opt.id;
                return (
                  <button
                    key={opt.id}
                    onClick={() => {
                      setUserPreference(opt.id);
                      setIsOpen(false);
                    }}
                    className={`w-full flex items-start gap-2.5 px-2.5 py-1.5 rounded-lg text-left transition-colors ${
                      isSelected
                        ? "bg-[rgba(34,211,238,0.12)] text-[var(--cyan)]"
                        : "hover:bg-white/5 text-[var(--text-secondary)]"
                    }`}
                  >
                    <div className="mt-0.5">
                      {isSelected ? <Check className="w-3 h-3 text-[var(--cyan)]" /> : <div className="w-3 h-3" />}
                    </div>
                    <div>
                      <div className="text-[11px] font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                        <span>{opt.label}</span>
                        {opt.id === "auto" && <span className="text-[10px] font-mono text-[var(--text-muted)]">({tier})</span>}
                      </div>
                      <p className="text-[10px] text-[var(--text-muted)] leading-tight">{opt.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-all text-xs"
      >
        <div className="flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-[var(--cyan)]" />
          <span className="text-[var(--text-secondary)]">Visual Effects:</span>
          <span className="font-semibold text-[var(--text-primary)] capitalize">
            {userPreference === "auto" ? `Auto (${tier})` : tier}
          </span>
        </div>
        <div className="flex items-center gap-1.5 font-mono text-[11px] text-[var(--cyan)]">
          <span>{fps} FPS</span>
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpen ? "rotate-180" : ""}`} />
        </div>
      </button>

      {isOpen && (
        <div className="absolute left-0 bottom-full mb-2 w-full ds-card-elevated p-2 rounded-xl border border-[var(--border-strong)] shadow-2xl z-50">
          <div className="px-2 py-1.5 border-b border-[var(--border-subtle)] mb-1">
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
              <span>Performance Governor</span>
              <span className="font-mono text-[var(--cyan)]">{fps} FPS</span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5 line-clamp-1" title={tierReason}>
              {tierReason}
            </p>
          </div>

          <div className="space-y-0.5">
            {options.map((opt) => {
              const isSelected = userPreference === opt.id;
              return (
                <button
                  key={opt.id}
                  onClick={() => {
                    setUserPreference(opt.id);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-start gap-2.5 px-2.5 py-1.5 rounded-lg text-left transition-colors ${
                    isSelected
                      ? "bg-[rgba(34,211,238,0.12)] text-[var(--cyan)]"
                      : "hover:bg-white/5 text-[var(--text-secondary)]"
                  }`}
                >
                  <div className="mt-0.5">
                    {isSelected ? <Check className="w-3.5 h-3.5 text-[var(--cyan)]" /> : <div className="w-3.5 h-3.5" />}
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                      <span>{opt.label}</span>
                      {opt.id === "auto" && <span className="text-[10px] font-mono text-[var(--text-muted)]">({tier})</span>}
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] leading-tight">{opt.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
