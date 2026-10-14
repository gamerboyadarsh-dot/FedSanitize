import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  LayoutDashboard,
  Users,
  ShieldCheck,
  Swords,
  BarChart3,
  PlayCircle,
  BrainCircuit,
  Sliders,
  CornerDownLeft,
  X
} from "lucide-react";

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectPage: (pageId: string) => void;
  currentPage: string;
}

interface CommandItem {
  id: string;
  keyNumber: number;
  title: string;
  category: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const COMMAND_ITEMS: CommandItem[] = [
  {
    id: "overview",
    keyNumber: 1,
    title: "Overview",
    category: "Monitoring",
    description: "Executive defense posture, real-time KPI telemetry, and audit log",
    icon: LayoutDashboard,
  },
  {
    id: "clients",
    keyNumber: 2,
    title: "Client Profiling",
    category: "Monitoring",
    description: "Distributed cohort matrix, anomaly detection, and node inspector",
    icon: Users,
  },
  {
    id: "defense",
    keyNumber: 3,
    title: "3-Layer Defense",
    category: "Deep Forensics",
    description: "Multi-layer firewall pipeline, MARS CBE heatmap, and trimmed-mean filter",
    icon: ShieldCheck,
  },
  {
    id: "attacks",
    keyNumber: 4,
    title: "Attack Playground",
    category: "Deep Forensics",
    description: "Adversarial threat injection, backdoor trigger matrix, and attack vectors",
    icon: Swords,
  },
  {
    id: "analytics",
    keyNumber: 5,
    title: "Comparative Analytics",
    category: "Deep Forensics",
    description: "FedAvg vs. FedSanitize benchmark, confusion matrix, and detection curves",
    icon: BarChart3,
  },
  {
    id: "arena",
    keyNumber: 6,
    title: "Live Attack Arena",
    category: "Simulations",
    description: "Interactive forensic replay, dynamic network topology, and attack simulation",
    icon: PlayCircle,
  },
  {
    id: "security-intelligence",
    keyNumber: 7,
    title: "Security Intelligence",
    category: "Intelligence & Control",
    description: "SOC operations, client trust scoring, and adaptive policy enforcement",
    icon: BrainCircuit,
  },
  {
    id: "config",
    keyNumber: 8,
    title: "System Configuration",
    category: "Intelligence & Control",
    description: "Federated hyperparameters, defense boundaries, and threat intensity knobs",
    icon: Sliders,
  },
];

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onSelectPage,
  currentPage,
}) => {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  const filtered = COMMAND_ITEMS.filter((item) => {
    const q = query.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.id.toLowerCase().includes(q)
    );
  });

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % (filtered.length || 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + (filtered.length || 1)) % (filtered.length || 1));
    } else if (e.key === "Enter" && filtered.length > 0) {
      e.preventDefault();
      const selected = filtered[selectedIndex];
      if (selected) {
        onSelectPage(selected.id);
        onClose();
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-24 px-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 backdrop-blur-md"
          />

          {/* Dialog */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -10 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="relative w-full max-w-xl ds-card-elevated overflow-hidden border border-[var(--border-strong)] shadow-[0_24px_64px_rgba(0,0,0,0.8)] z-10"
          >
            {/* Input Header */}
            <div className="flex items-center px-4 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
              <Search className="w-5 h-5 text-[var(--cyan)] mr-3 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Search tabs or type number (1-8)..."
                className="w-full bg-transparent text-[var(--text-primary)] placeholder-[var(--text-muted)] text-sm outline-none font-sans"
              />
              <button
                onClick={onClose}
                className="p-1 rounded-md text-[var(--text-muted)] hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Results list */}
            <div className="max-h-80 overflow-y-auto p-2 space-y-1">
              {filtered.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                  No matching console modules found for "{query}"
                </div>
              ) : (
                filtered.map((item, idx) => {
                  const Icon = item.icon;
                  const isSelected = idx === selectedIndex;
                  const isCurrent = item.id === currentPage;

                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        onSelectPage(item.id);
                        onClose();
                      }}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      className={`flex items-center justify-between p-3 rounded-xl cursor-pointer transition-all ${
                        isSelected
                          ? "bg-[rgba(34,211,238,0.12)] border border-[rgba(34,211,238,0.3)] shadow-[0_0_15px_rgba(34,211,238,0.1)]"
                          : "border border-transparent hover:bg-white/5"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            isSelected
                              ? "bg-[var(--cyan)] text-black font-bold"
                              : "bg-[var(--bg-base)] text-[var(--text-secondary)] border border-[var(--border-subtle)]"
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">
                              {item.title}
                            </span>
                            {isCurrent && (
                              <span className="ds-chip ds-chip-info ds-chip-no-dot" style={{ fontSize: "10px", padding: "1px 6px" }}>
                                Current
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[var(--text-secondary)] truncate">
                            {item.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 ml-3">
                        <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[var(--bg-base)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
                          {item.keyNumber}
                        </span>
                        {isSelected && (
                          <CornerDownLeft className="w-3.5 h-3.5 text-[var(--cyan)]" />
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="px-4 py-2 border-t border-[var(--border-subtle)] bg-[var(--bg-base)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
              <div className="flex items-center gap-3">
                <span><kbd className="px-1 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] font-mono text-[10px]">↑↓</kbd> navigate</span>
                <span><kbd className="px-1 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] font-mono text-[10px]">↵</kbd> select</span>
                <span><kbd className="px-1 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] font-mono text-[10px]">esc</kbd> close</span>
              </div>
              <span>Press <kbd className="px-1 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] font-mono text-[10px]">1-8</kbd> anytime</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
