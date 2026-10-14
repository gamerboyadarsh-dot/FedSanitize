import React, { useState, useEffect, useRef } from "react";
import { usePerformance } from "../../context/PerformanceContext";

export interface LogEntry {
  id: string | number;
  text: string;
  severity?: "info" | "warn" | "danger" | "critical" | "success";
  timestamp?: string;
}

export interface LiveLogStreamProps {
  entries: LogEntry[];
  className?: string;
  maxEntries?: number;
  speed?: number; // ms per char for new lines
}

export const LiveLogStream: React.FC<LiveLogStreamProps> = ({
  entries,
  className = "",
  maxEntries = 50,
  speed = 10,
}) => {
  const { reducedMotion, tier } = usePerformance();
  // Set of IDs that have already finished typing or existed on mount
  const seenIdsRef = useRef<Set<string | number>>(new Set());
  const [typingId, setTypingId] = useState<string | number | null>(null);
  const [typedChars, setTypedChars] = useState<number>(0);

  const displayedEntries = entries.slice(-maxEntries);

  useEffect(() => {
    if (reducedMotion || tier === "low") {
      displayedEntries.forEach((e) => seenIdsRef.current.add(e.id));
      return;
    }

    // Find the first entry that hasn't been seen yet
    const newestUnseen = displayedEntries.find((e) => !seenIdsRef.current.has(e.id));
    if (newestUnseen && typingId !== newestUnseen.id) {
      setTypingId(newestUnseen.id);
      setTypedChars(0);

      let count = 0;
      const fullText = newestUnseen.text;
      const interval = setInterval(() => {
        count++;
        setTypedChars(count);
        if (count >= fullText.length) {
          clearInterval(interval);
          seenIdsRef.current.add(newestUnseen.id);
          setTypingId(null);
        }
      }, speed);

      return () => clearInterval(interval);
    }
  }, [displayedEntries, speed, reducedMotion, tier, typingId]);

  const getSeverityBadge = (sev?: LogEntry["severity"]) => {
    switch (sev) {
      case "danger":
      case "critical":
        return <span className="ds-chip ds-chip-danger ds-chip-no-dot text-[10px] py-0 px-1.5 uppercase font-mono">ALERT</span>;
      case "warn":
        return <span className="ds-chip ds-chip-quarantined ds-chip-no-dot text-[10px] py-0 px-1.5 uppercase font-mono">WARN</span>;
      case "success":
        return <span className="ds-chip ds-chip-pass ds-chip-no-dot text-[10px] py-0 px-1.5 uppercase font-mono">PASS</span>;
      case "info":
      default:
        return <span className="ds-chip ds-chip-info ds-chip-no-dot text-[10px] py-0 px-1.5 uppercase font-mono">INFO</span>;
    }
  };

  return (
    <div className={`space-y-1.5 font-mono text-[12px] ${className}`} data-lenis-prevent>
      {displayedEntries.map((entry) => {
        const isCurrentTyping = typingId === entry.id;
        const textToDisplay = isCurrentTyping ? entry.text.slice(0, typedChars) : entry.text;

        return (
          <div
            key={entry.id}
            className="flex items-start gap-2 py-1 px-2 rounded hover:bg-white/[0.02] transition-colors leading-relaxed"
          >
            {entry.timestamp && (
              <span className="text-[11px] text-[var(--text-muted)] shrink-0 select-none">
                {entry.timestamp}
              </span>
            )}
            {entry.severity && <div className="shrink-0">{getSeverityBadge(entry.severity)}</div>}
            <span className="flex-1 text-[var(--text-secondary)] break-all">
              {textToDisplay}
              {isCurrentTyping && (
                <span className="inline-block w-[1.5px] h-[1em] bg-[var(--cyan)] ml-0.5 animate-pulse" />
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
};
