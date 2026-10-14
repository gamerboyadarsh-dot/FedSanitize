import { useEffect, useRef } from "react";
import Lenis from "lenis";
import { usePerformance } from "../context/PerformanceContext";

interface UseLenisScrollOptions {
  wrapperRef: React.RefObject<HTMLElement | null>;
  currentPage: string;
  isPaused?: boolean;
}

export function useLenisScroll({ wrapperRef, currentPage, isPaused = false }: UseLenisScrollOptions) {
  const { tier, reducedMotion } = usePerformance();
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    // Disable on low tier, reduced motion, or if container not ready
    if (reducedMotion || tier === "low" || !wrapperRef.current) {
      if (lenisRef.current) {
        lenisRef.current.destroy();
        lenisRef.current = null;
      }
      return;
    }

    const wrapper = wrapperRef.current;
    const content = (wrapper.firstElementChild as HTMLElement) || wrapper;

    const lenis = new Lenis({
      wrapper,
      content,
      lerp: 0.1,
      wheelMultiplier: 1.0,
      touchMultiplier: 1.2,
      smoothWheel: true,
      syncTouch: false,
    });

    lenisRef.current = lenis;

    let rafId: number;
    function raf(time: number) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [tier, reducedMotion, wrapperRef]);

  // Pause / resume when modals are open
  useEffect(() => {
    if (!lenisRef.current) return;
    if (isPaused) {
      lenisRef.current.stop();
    } else {
      lenisRef.current.start();
    }
  }, [isPaused]);

  // Scroll to top smoothly on tab / page change
  useEffect(() => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: false, duration: 0.4 });
    } else if (wrapperRef.current) {
      wrapperRef.current.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
    }
  }, [currentPage, reducedMotion, wrapperRef]);

  return lenisRef;
}
