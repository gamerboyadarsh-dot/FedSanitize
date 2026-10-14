import React, { useState, useEffect, useRef } from "react";
import { usePerformance } from "../../context/PerformanceContext";

const GLYPHS = "0123456789ABCDEF!@#$%&*<>_";

export interface ScrambleTextProps {
  text: string;
  className?: string;
  duration?: number;
  trigger?: any;
  scrambleOnHover?: boolean;
  as?: "span" | "div" | "p" | "h1" | "h2" | "h3" | "h4" | "code";
  style?: React.CSSProperties;
  onComplete?: () => void;
}

export const ScrambleText: React.FC<ScrambleTextProps> = ({
  text,
  className = "",
  duration = 600,
  trigger,
  scrambleOnHover = false,
  as: Component = "span",
  style,
  onComplete,
}) => {
  const { reducedMotion, tier } = usePerformance();
  const [displayText, setDisplayText] = useState(text);
  const animRef = useRef<number | null>(null);

  const startScramble = () => {
    if (reducedMotion || tier === "low") {
      setDisplayText(text);
      onComplete?.();
      return;
    }

    if (animRef.current) cancelAnimationFrame(animRef.current);

    const startTime = performance.now();
    const length = text.length;

    const frame = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const revealedCount = Math.floor(progress * length);

      let scrambled = "";
      for (let i = 0; i < length; i++) {
        if (text[i] === " " || text[i] === "\n") {
          scrambled += text[i];
        } else if (i < revealedCount) {
          scrambled += text[i];
        } else {
          scrambled += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        }
      }

      setDisplayText(scrambled);

      if (progress < 1) {
        animRef.current = requestAnimationFrame(frame);
      } else {
        setDisplayText(text);
        onComplete?.();
      }
    };

    animRef.current = requestAnimationFrame(frame);
  };

  useEffect(() => {
    startScramble();
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [text, trigger, reducedMotion, tier, duration]);

  const handleMouseEnter = () => {
    if (scrambleOnHover) {
      startScramble();
    }
  };

  return (
    <Component
      className={className}
      style={style}
      onMouseEnter={handleMouseEnter}
    >
      {displayText}
    </Component>
  );
};

export const TextDecode = ScrambleText;
