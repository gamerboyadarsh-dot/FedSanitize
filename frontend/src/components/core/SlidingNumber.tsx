import { cn } from "../../lib/utils";
import { motion, useSpring, useTransform, useInView } from "framer-motion";
import { useEffect, useRef } from "react";
import { usePerformance } from "../../context/PerformanceContext";

interface DigitProps {
  digit: number;
  isInView: boolean;
}

function DigitWheel({ digit, isInView }: DigitProps) {
  const spring = useSpring(0, { stiffness: 220, damping: 26 });

  useEffect(() => {
    if (isInView) {
      spring.set(digit);
    }
  }, [digit, spring, isInView]);

  return (
    <span className="relative inline-block h-[1.15em] w-[0.62em] overflow-hidden align-middle">
      <motion.span
        style={{
          y: useTransform(spring, (latest) => `${-latest * 1.15}em`),
        }}
        className="absolute top-0 left-0 flex flex-col items-center select-none font-mono"
      >
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className="h-[1.15em] flex items-center justify-center">
            {i}
          </span>
        ))}
      </motion.span>
    </span>
  );
}

export interface SlidingNumberProps {
  value: number;
  decimalPlaces?: number;
  className?: string;
  prefix?: string;
  suffix?: string;
}

export function SlidingNumber({
  value,
  decimalPlaces = 0,
  className,
  prefix = "",
  suffix = "",
}: SlidingNumberProps) {
  const { reducedMotion, tier } = usePerformance();
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-10px" });

  const formatted = decimalPlaces > 0 ? value.toFixed(decimalPlaces) : Math.round(value).toString();

  // Instant static render for reduced motion or low tier
  if (reducedMotion || tier === "low") {
    return (
      <span ref={ref} className={cn("inline-flex items-center font-mono", className)}>
        {prefix && <span className={cn("whitespace-pre", prefix.endsWith(" ") ? "mr-1" : "mr-0.5")}>{prefix}</span>}
        <span>{formatted}</span>
        {suffix && <span className={cn("whitespace-pre", suffix.startsWith(" ") ? "ml-1" : "ml-0.5")}>{suffix}</span>}
      </span>
    );
  }

  const chars = formatted.split("");

  return (
    <span ref={ref} className={cn("inline-flex items-center font-mono", className)}>
      {prefix && (
        <span className={cn("whitespace-pre", prefix.endsWith(" ") ? "mr-1" : "mr-0.5")}>
          {prefix}
        </span>
      )}
      {chars.map((ch, idx) => {
        const isDigit = !isNaN(Number(ch)) && ch !== " ";
        if (isDigit) {
          return <DigitWheel key={idx} digit={Number(ch)} isInView={isInView} />;
        }
        return (
          <span key={idx} className="inline-block">
            {ch}
          </span>
        );
      })}
      {suffix && (
        <span className={cn("whitespace-pre", suffix.startsWith(" ") ? "ml-1" : "ml-0.5")}>
          {suffix}
        </span>
      )}
    </span>
  );
}
