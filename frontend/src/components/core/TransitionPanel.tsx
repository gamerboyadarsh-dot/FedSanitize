import { cn } from "../../lib/utils";
import { AnimatePresence, type Transition, type Variant, motion } from "framer-motion";
import { type ReactNode, useState, useEffect } from "react";
import { usePerformance } from "../../context/PerformanceContext";

export type TransitionPanelProps = {
  children: ReactNode[];
  activeIndex: number;
  className?: string;
  transition?: Transition;
  variants?: { enter: Variant; center: Variant; exit: Variant };
};

export function TransitionPanel({
  children,
  activeIndex,
  className,
  transition,
  variants,
}: TransitionPanelProps) {
  const { reducedMotion, tier } = usePerformance();
  const [showWipe, setShowWipe] = useState(false);

  useEffect(() => {
    if (!reducedMotion && tier !== "low") {
      setShowWipe(true);
      const timer = setTimeout(() => setShowWipe(false), 500);
      return () => clearTimeout(timer);
    }
  }, [activeIndex, reducedMotion, tier]);

  const defaultVariants = reducedMotion || tier === "low"
    ? {
        enter: { opacity: 1, y: 0, scale: 1, filter: "none" },
        center: { opacity: 1, y: 0, scale: 1, filter: "none" },
        exit: { opacity: 1, y: 0, scale: 1, filter: "none" },
      }
    : {
        enter: { opacity: 0, y: 14, scale: 0.992, filter: "blur(6px)" },
        center: { opacity: 1, y: 0, scale: 1, filter: "blur(0px)" },
        exit: { opacity: 0, y: -6, scale: 0.985, filter: "blur(6px)" },
      };

  return (
    <div className={cn("relative w-full", className)}>
      {/* Quick cyan wipe line across top on tab change */}
      {showWipe && (
        <motion.div
          initial={{ scaleX: 0, opacity: 0.9, x: "-50%" }}
          animate={{ scaleX: 1, opacity: 0, x: "0%" }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="absolute top-0 left-0 right-0 h-[2px] z-30 pointer-events-none origin-left"
          style={{
            background: "linear-gradient(90deg, transparent, #22D3EE, #8B5CF6, transparent)",
            boxShadow: "0 0 12px rgba(34,211,238,0.7)",
          }}
          aria-hidden="true"
        />
      )}

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activeIndex}
          variants={variants ?? defaultVariants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={
            reducedMotion || tier === "low"
              ? { duration: 0.01 }
              : transition ?? { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
          }
          className="w-full"
        >
          {children[activeIndex]}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
