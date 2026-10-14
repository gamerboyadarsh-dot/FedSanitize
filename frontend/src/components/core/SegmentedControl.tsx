import React, { useId } from "react";
import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { cn } from "../../lib/utils";

export interface SegmentedItem {
  id: string;
  label: string;
  icon?: LucideIcon;
}

export interface SegmentedControlProps {
  items: SegmentedItem[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
  size?: "sm" | "md";
}

export const SegmentedControl: React.FC<SegmentedControlProps> = ({
  items,
  value,
  onChange,
  className,
  size = "md",
}) => {
  const layoutId = useId();

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key === "ArrowRight") {
      const nextIndex = (index + 1) % items.length;
      onChange(items[nextIndex].id);
    } else if (e.key === "ArrowLeft") {
      const prevIndex = (index - 1 + items.length) % items.length;
      onChange(items[prevIndex].id);
    }
  };

  return (
    <div
      role="tablist"
      className={cn("ds-seg-control relative p-1 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl inline-flex gap-1", className)}
    >
      {items.map((item, index) => {
        const isActive = item.id === value;
        const Icon = item.icon;

        return (
          <button
            key={item.id}
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(item.id)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={cn(
              "relative z-10 flex items-center justify-center gap-2 rounded-lg font-medium transition-colors select-none outline-none focus-visible:ring-2 focus-visible:ring-[var(--cyan)]",
              size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-1.5 text-xs sm:text-sm",
              isActive
                ? "text-[var(--cyan)] font-semibold"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            )}
          >
            {isActive && (
              <motion.div
                layoutId={`active-pill-${layoutId}`}
                className="absolute inset-0 bg-[rgba(34,211,238,0.12)] border border-[var(--cyan-border)] rounded-lg shadow-[0_0_12px_rgba(34,211,238,0.15)] -z-10"
                transition={{
                  type: "spring",
                  stiffness: 380,
                  damping: 30,
                }}
              />
            )}
            {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
};
