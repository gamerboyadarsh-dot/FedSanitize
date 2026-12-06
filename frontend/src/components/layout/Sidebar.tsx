import React, { useState, useEffect, useRef } from "react";
import { 
  ShieldAlert, 
  LayoutDashboard, 
  Users, 
  ShieldCheck, 
  Swords, 
  BarChart3, 
  Sliders, 
  Cpu, 
  Database, 
  BookOpen,
  Award,
  Activity,
  ChevronLeft,
  ChevronRight,
  X
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { VisualEffectsControl } from "../common/VisualEffectsControl";
import { GradientSheen } from "../core/GradientSheen";

export type NavPage = "overview" | "clients" | "defense" | "attacks" | "analytics" | "benchmark" | "arena" | "security-intelligence" | "config";

interface SidebarProps {
  currentPage: NavPage;
  onSelectPage: (page: NavPage) => void;
  activeRounds: number;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ 
  currentPage, 
  onSelectPage, 
  activeRounds,
  mobileOpen = false,
  onCloseMobile
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const activeItemRef = useRef<HTMLButtonElement>(null);

  // Auto-collapse rail under 1100px
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 1100 && window.innerWidth >= 768) {
        setIsCollapsed(true);
      } else if (window.innerWidth >= 1100) {
        setIsCollapsed(false);
      }
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (!activeItemRef.current) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    activeItemRef.current.scrollIntoView({ block: "nearest", behavior: reducedMotion ? "auto" : "smooth" });
  }, [currentPage, isCollapsed]);

  const navGroups = [
    {
      title: "Core Dashboards",
      items: [
        { id: "overview", label: "Overview", icon: LayoutDashboard },
        { id: "analytics", label: "Comparative Analytics", icon: BarChart3 },
        { id: "benchmark", label: "Defense Benchmark", icon: Activity },
      ]
    },
    {
      title: "Threat Pipeline",
      items: [
        { id: "clients", label: "Client Profiling", icon: Users },
        { id: "defense", label: "3-Layer Defense", icon: ShieldCheck },
        { id: "security-intelligence", label: "Security Intelligence", icon: Award },
      ]
    },
    {
      title: "Adversarial Arena",
      items: [
        { id: "attacks", label: "Attack Playground", icon: Swords },
        { id: "arena", label: "Live Attack Arena", icon: ShieldAlert },
      ]
    },
    {
      title: "System Settings",
      items: [
        { id: "config", label: "System Configuration", icon: Sliders },
      ]
    }
  ];

  const handleItemClick = (id: NavPage) => {
    onSelectPage(id);
    if (onCloseMobile) onCloseMobile();
  };

  const sidebarContent = (
    <div className={`sidebar-content relative isolate flex flex-col justify-between h-full select-none ${isCollapsed ? "w-20" : "w-72"} transition-all duration-300`}>
      <div className="sidebar-ambient" aria-hidden="true" />
      {/* Brand Header — softly pulsing logo glow */}
      <div>
        <div className={`sidebar-brand-header p-5 border-b border-[var(--border-subtle)] flex items-center ${isCollapsed ? "justify-center" : "justify-between"}`}>
          <div className="flex items-center gap-3 min-w-0">
            {/* Logo with soft pulsing glow ring */}
            <div className="sidebar-logo-frame relative w-12 h-12 flex items-center justify-center shrink-0">
              <div className="sidebar-logo-aura absolute inset-1 rounded-full bg-[var(--cyan)] opacity-30 blur-md" />
              <img 
                src="/logo.png" 
                alt="FedSanitize Logo" 
                className="sidebar-logo relative z-10 w-full h-full object-contain mix-blend-screen drop-shadow-[0_0_12px_rgba(34,211,238,0.48)] transition-all duration-300"
              />
            </div>
            {!isCollapsed && (
              <div className="min-w-0">
                <div className="text-xs font-mono tracking-widest uppercase font-bold truncate">
                  <GradientSheen>FedSanitize</GradientSheen>
                </div>
                <div className="text-[11px] font-sans text-[var(--text-secondary)] truncate">
                  Threat-Defense Console
                </div>
              </div>
            )}
          </div>

          {/* Desktop collapse toggle button */}
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="hidden lg:flex items-center justify-center w-7 h-7 rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
            title={isCollapsed ? "Expand sidebar" : "Collapse to rail"}
            aria-label="Toggle sidebar collapse"
          >
            {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
          </button>

          {/* Mobile close button */}
          {onCloseMobile && (
            <button
              onClick={onCloseMobile}
              className="md:hidden flex items-center justify-center w-8 h-8 rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              aria-label="Close navigation menu"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Navigation Groups with Framer Motion sliding pill indicator */}
        <div 
          className="sidebar-navigation relative z-10 min-h-0 p-3 space-y-5 overflow-y-auto custom-scrollbar"
          style={{ maxHeight: "max(140px, calc(100dvh - 300px))" }}
        >
          {navGroups.map((group) => (
            <div key={group.title} className="flex flex-col space-y-1">
              {/* Group label */}
              {!isCollapsed ? (
                <div className="sidebar-section-label eyebrow px-3 py-1 text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  {group.title}
                </div>
              ) : (
                <div className="w-8 h-px bg-[var(--border-subtle)] mx-auto my-1" />
              )}

              {/* Group Items */}
              <div className="flex flex-col space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentPage === item.id;

                  return (
                    <button
                      key={item.id}
                      ref={isActive ? activeItemRef : undefined}
                      type="button"
                      onClick={() => handleItemClick(item.id as NavPage)}
                      title={isCollapsed ? item.label : undefined}
                      aria-current={isActive ? "page" : undefined}
                      className={`sidebar-nav-item relative flex items-center h-11 px-3 rounded-lg text-xs font-sans transition-colors duration-150 outline-none group/item ${
                        isCollapsed ? "justify-center" : "justify-start gap-3"
                      } ${
                        isActive
                          ? "text-[var(--cyan)] font-semibold"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                      }`}
                    >
                      {/* Active sliding pill using Framer Motion layoutId */}
                      {isActive && (
                        <motion.div
                          layoutId="sidebarActivePill"
                          className="sidebar-active-pill absolute inset-0 rounded-lg pointer-events-none"
                          style={{
                            boxShadow: "0 0 16px rgba(34,211,238,0.20), inset 0 1px 0 rgba(255,255,255,0.04)"
                          }}
                          transition={{
                            type: "spring",
                            stiffness: 380,
                            damping: 32
                          }}
                        />
                      )}

                      {/* Icon */}
                      <Icon className={`sidebar-nav-icon w-4 h-4 shrink-0 relative z-10 transition-colors duration-200 ${
                        isActive ? "text-[var(--cyan)]" : "text-[var(--text-muted)] group-hover/item:text-[var(--text-primary)]"
                      }`} />

                      {/* Label & Active round chip */}
                      {!isCollapsed && (
                        <>
                          <span className="truncate relative z-10">{item.label}</span>
                          {item.id === "overview" && activeRounds > 0 && (
                            <span className="ml-auto relative z-10 text-[10px] font-mono bg-[rgba(34,211,238,0.15)] text-[var(--cyan)] border border-[rgba(34,211,238,0.30)] px-1.5 py-0.5 rounded font-bold shrink-0">
                              R{activeRounds}
                            </span>
                          )}
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* System Telemetry Card & Graphics Governor */}
      <div className="sidebar-footer relative z-10 shrink-0 p-3 border-t border-[var(--border-subtle)] space-y-2">
        <VisualEffectsControl compact={isCollapsed} />
        {!isCollapsed ? (
          <div className="sidebar-telemetry-card bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl p-3 space-y-2 shadow-sm">
            {/* Header row */}
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-1.5">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-[var(--cyan)]">
                System Telemetry
              </span>
              <span className="flex items-center gap-1.5 text-[var(--green)] text-[10px] font-mono">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--green)] animate-pulse shadow-[0_0_6px_var(--green-glow)]" />
                ONLINE
              </span>
            </div>

            {/* Spec rows — font-sans, text-[11px] */}
            <div className="space-y-1 text-[11px] font-sans text-[var(--text-secondary)]">
              <div className="flex items-center gap-1.5">
                <Cpu className="w-3 h-3 text-[var(--cyan)] shrink-0" />
                <span className="text-[var(--text-primary)] font-medium">SmallCNN</span>
                <span className="text-[var(--text-muted)] text-[10px]">(2 Conv, 2 FC)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Database className="w-3 h-3 text-[var(--cyan)] shrink-0" />
                <span>MNIST Dirichlet (α=0.5)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-3 h-3 text-[var(--green)] shrink-0" />
                <span className="text-[var(--text-primary)]">3-Layer Firewall</span>
              </div>
            </div>

            {/* Citation line */}
            <div className="pt-1.5 border-t border-[var(--border-subtle)]">
              <div className="flex items-center gap-1 text-[10px] font-sans text-[var(--text-muted)]">
                <BookOpen className="w-3 h-3 shrink-0" />
                <span className="truncate">NeurIPS 2025 · arXiv:2509.20383</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center py-2" title="System Online: 3-Layer Firewall Active">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--green)] animate-pulse shadow-[0_0_8px_var(--green-glow)]" />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className={`hidden md:block bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] h-screen shrink-0 z-20 transition-all duration-300 ${
        isCollapsed ? "w-20" : "w-72"
      }`}>
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Backdrop & Drawer (< 768px) */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 md:hidden"
            />
            <motion.aside
              id="mobile-dashboard-menu"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 300 }}
              className="fixed inset-y-0 left-0 w-72 bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] z-50 md:hidden shadow-2xl"
            >
              {sidebarContent}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
};
