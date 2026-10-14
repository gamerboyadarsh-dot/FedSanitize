import React, { createContext, useContext, useState, useEffect, useRef } from "react";

export type PerformanceTier = "high" | "balanced" | "low";
export type PerformancePreference = "auto" | "high" | "balanced" | "low";

interface PerformanceContextValue {
  tier: PerformanceTier;
  userPreference: PerformancePreference;
  setUserPreference: (pref: PerformancePreference) => void;
  set: (pref: PerformancePreference) => void;
  fps: number;
  isWebGLAvailable: boolean;
  prefersReducedMotion: boolean;
  reducedMotion: boolean;
  tierReason: string;
}

const STORAGE_KEY = "fedsanitize_perf_preference";

function checkWebGLSupport(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
      (canvas.getContext("webgl") || canvas.getContext("experimental-webgl") || canvas.getContext("webgl2"))
    );
  } catch {
    return false;
  }
}

function getStoredPreference(): PerformancePreference {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "auto" || saved === "high" || saved === "balanced" || saved === "low") {
      return saved;
    }
  } catch {
    // LocalStorage inaccessible
  }
  return "auto";
}

function setStoredPreference(pref: PerformancePreference): void {
  try {
    localStorage.setItem(STORAGE_KEY, pref);
  } catch {
    // Ignore
  }
}

function detectBaselineTier(): { tier: PerformanceTier; reason: string } {
  if (typeof window === "undefined") return { tier: "low", reason: "Server environment" };

  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (motionQuery.matches) {
    return { tier: "low", reason: "Reduced motion preference active" };
  }

  if (!checkWebGLSupport()) {
    return { tier: "low", reason: "WebGL unavailable on this device" };
  }

  const nav = navigator as any;
  if (nav.connection?.saveData) {
    return { tier: "low", reason: "Data saver active" };
  }

  const cores = nav.hardwareConcurrency || 4;
  const memory = nav.deviceMemory || 8;

  if (cores < 4 || memory < 4) {
    return { tier: "low", reason: `Hardware constrained (${cores} cores, ${memory}GB RAM)` };
  }

  if (cores < 8 || memory < 8) {
    return { tier: "balanced", reason: `Standard hardware (${cores} cores, ${memory}GB RAM)` };
  }

  return { tier: "high", reason: `High-performance hardware (${cores} cores, ${memory}GB+ RAM)` };
}

const PerformanceContext = createContext<PerformanceContextValue | null>(null);

export const PerformanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [userPreference, setUserPrefState] = useState<PerformancePreference>(getStoredPreference);
  const [autoTier, setAutoTier] = useState<PerformanceTier>(() => detectBaselineTier().tier);
  const [tierReason, setTierReason] = useState<string>(() => detectBaselineTier().reason);
  const [fps, setFps] = useState<number>(60);
  const [isWebGLAvailable] = useState<boolean>(() => checkWebGLSupport());
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  // Track low FPS duration to auto-downshift
  const lowFpsStartRef = useRef<number | null>(null);
  const autoTierRef = useRef<PerformanceTier>(autoTier);
  autoTierRef.current = autoTier;

  // Listen to prefers-reduced-motion changes
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleChange = (e: MediaQueryListEvent) => {
      setPrefersReducedMotion(e.matches);
      if (e.matches) {
        setAutoTier("low");
        setTierReason("Reduced motion preference triggered");
      } else {
        const baseline = detectBaselineTier();
        setAutoTier(baseline.tier);
        setTierReason(baseline.reason);
      }
    };

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener("change", handleChange);
      return () => mediaQuery.removeEventListener("change", handleChange);
    }
  }, []);

  // Live FPS Monitor (rolls over 1 second, steps down if < 40 for 3 continuous seconds)
  useEffect(() => {
    if (typeof window === "undefined") return;

    let frameCount = 0;
    let lastTime = performance.now();
    let animId: number;

    const loop = (currentTime: number) => {
      frameCount++;
      const elapsed = currentTime - lastTime;

      if (elapsed >= 1000) {
        const currentFps = Math.round((frameCount * 1000) / elapsed);
        setFps(currentFps);
        frameCount = 0;
        lastTime = currentTime;

        // Auto-downshift evaluation
        if (currentFps < 40 && autoTierRef.current !== "low") {
          if (!lowFpsStartRef.current) {
            lowFpsStartRef.current = currentTime;
          } else if (currentTime - lowFpsStartRef.current >= 3000) {
            // Sustained low FPS for 3s -> downshift
            if (autoTierRef.current === "high") {
              setAutoTier("balanced");
              setTierReason("Auto-downshifted: FPS below 40 threshold");
              lowFpsStartRef.current = null;
            } else if (autoTierRef.current === "balanced") {
              setAutoTier("low");
              setTierReason("Auto-downshifted to Low: FPS below 40 threshold");
              lowFpsStartRef.current = null;
            }
          }
        } else {
          // Reset low FPS timer if recovered
          lowFpsStartRef.current = null;
        }
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, []);

  const setUserPreference = (pref: PerformancePreference) => {
    setUserPrefState(pref);
    setStoredPreference(pref);
    if (pref !== "auto") {
      setTierReason(`Manual user preference: ${pref.toUpperCase()}`);
    } else {
      const baseline = detectBaselineTier();
      setAutoTier(baseline.tier);
      setTierReason(baseline.reason);
    }
  };

  // Determine effective tier
  let effectiveTier: PerformanceTier = autoTier;
  if (!isWebGLAvailable || prefersReducedMotion) {
    effectiveTier = "low";
  } else if (userPreference !== "auto") {
    effectiveTier = userPreference;
  }

  const value: PerformanceContextValue = {
    tier: effectiveTier,
    userPreference,
    setUserPreference,
    set: setUserPreference,
    fps,
    isWebGLAvailable,
    prefersReducedMotion,
    reducedMotion: prefersReducedMotion,
    tierReason,
  };

  return <PerformanceContext.Provider value={value}>{children}</PerformanceContext.Provider>;
};

export const EffectsProvider = PerformanceProvider;

export const usePerformance = (): PerformanceContextValue => {
  const context = useContext(PerformanceContext);
  if (!context) {
    return {
      tier: "balanced",
      userPreference: "auto",
      setUserPreference: () => {},
      set: () => {},
      fps: 60,
      isWebGLAvailable: true,
      prefersReducedMotion: false,
      reducedMotion: false,
      tierReason: "Default baseline fallback",
    };
  }
  return context;
};

// Direct hook for components that only need tier
export const usePerformanceTier = (): PerformanceTier => {
  const { tier } = usePerformance();
  return tier;
};
