import React, { useState, useEffect, useRef } from "react";
import { usePerformance } from "../../context/PerformanceContext";

export interface TypewriterProps {
  text: string;
  speed?: number; // ms per character
  cursor?: boolean;
  skipOnClick?: boolean;
  onComplete?: () => void;
  className?: string;
  as?: "span" | "p" | "div" | "h1" | "h2" | "h3" | "h4";
  style?: React.CSSProperties;
}

export const Typewriter: React.FC<TypewriterProps> = ({
  text,
  speed = 22,
  cursor = true,
  skipOnClick = true,
  onComplete,
  className = "",
  as: Component = "span",
  style,
}) => {
  const { reducedMotion, tier } = usePerformance();
  const [displayedText, setDisplayedText] = useState("");
  const [isDone, setIsDone] = useState(false);
  const timeoutRef = useRef<number | null>(null);

  // Fallback to instant rendering if reduced motion or low tier
  useEffect(() => {
    if (reducedMotion || tier === "low") {
      setDisplayedText(text);
      setIsDone(true);
      onComplete?.();
      return;
    }

    setDisplayedText("");
    setIsDone(false);
    let index = 0;

    const tick = () => {
      index++;
      setDisplayedText(text.slice(0, index));
      if (index < text.length) {
        timeoutRef.current = window.setTimeout(tick, speed);
      } else {
        setIsDone(true);
        onComplete?.();
      }
    };

    timeoutRef.current = window.setTimeout(tick, speed);

    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [text, speed, reducedMotion, tier]);

  const handleClick = () => {
    if (skipOnClick && !isDone) {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      setDisplayedText(text);
      setIsDone(true);
      onComplete?.();
    }
  };

  return (
    <Component
      onClick={handleClick}
      className={`${className} ${skipOnClick && !isDone ? "cursor-pointer" : ""}`}
      style={style}
    >
      {displayedText}
      {cursor && !isDone && (
        <span
          className="inline-block w-[2px] h-[1.1em] align-middle ml-1 bg-[var(--cyan)] animate-pulse"
          aria-hidden="true"
        />
      )}
    </Component>
  );
};
