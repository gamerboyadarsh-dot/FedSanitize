import React, { useState, useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sidebar, type NavPage } from "./components/layout/Sidebar";
import { Header } from "./components/layout/Header";
import { Overview } from "./pages/Overview";
import { ClientProfiling } from "./pages/ClientProfiling";
import { DefensePipeline } from "./pages/DefensePipeline";
import { AttackPlayground } from "./pages/AttackPlayground";
import { Analytics } from "./pages/Analytics";
import { DefenseBenchmark } from "./pages/DefenseBenchmark";
import { Configuration } from "./pages/Configuration";
import { SecurityIntelligence } from "./pages/SecurityIntelligence";
import { LiveAttackArena } from "./pages/LiveAttackArena";
import { StartupScreen } from "./components/common/StartupScreen";
import { LoginPage } from "./components/common/LoginPage";
import { CommandPalette } from "./components/common/CommandPalette";
import { TransitionPanel } from "./components/core/TransitionPanel";
import { PerformanceProvider } from "./context/PerformanceContext";
import { CursorGlow } from "./components/core/CursorGlow";
import { useLenisScroll } from "./hooks/useLenisScroll";
import { useKonamiCode } from "./hooks/useKonamiCode";
import type { RoundRecord, ClientSummary } from "./types/telemetry";
import { getAuth } from "./api/auth";
import { 
  fetchHistory, 
  fetchClients, 
  runRound, 
  resetSimulation, 
  loadDemo 
} from "./api/client";

const pageOrder: NavPage[] = ["overview", "clients", "defense", "attacks", "analytics", "benchmark", "arena", "security-intelligence", "config"];

function AppContent() {
  const [currentPage, setCurrentPage] = useState<NavPage>("overview");
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    const savedTheme = localStorage.getItem("fedsanitize_theme");
    if (savedTheme === "dark" || savedTheme === "light") return savedTheme;
    return window.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark";
  });
  const [history, setHistory] = useState<RoundRecord[]>([]);
  const [clients, setClients] = useState<ClientSummary[]>([]);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  // Show login only on initial entry if not previously visited in session
  const [showLogin, setShowLogin] = useState<boolean>(() => {
    return !sessionStorage.getItem("fedsanitize_logged_in");
  });
  // Incremented after login/guest so AuthBadgeModal in Header remounts and re-reads auth
  const [authVersion, setAuthVersion] = useState<number>(0);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState<boolean>(false);
  const [scrollTop, setScrollTop] = useState<number>(0);
  const [showOverdriveBanner, setShowOverdriveBanner] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    localStorage.setItem("fedsanitize_theme", theme);
  }, [theme]);

  useKonamiCode(() => {
    setShowOverdriveBanner(true);
    setTimeout(() => setShowOverdriveBanner(false), 8000);
  });

  const mainRef = useRef<HTMLElement>(null);

  // Scoped smooth scroll via Lenis on the main container
  useLenisScroll({
    wrapperRef: mainRef,
    currentPage,
    isPaused: isCommandPaletteOpen || showLogin || isInitializing,
  });

  // Parallax tracking for ambient aurora background
  const handleScroll = (e: React.UIEvent<HTMLElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  };

  // Global Keyboard Navigation (1-8 to switch tabs, Ctrl/Cmd+K to search)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Toggle Command Palette on Ctrl+K or Cmd+K
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
        return;
      }

      // Ignore standard key shortcuts if active element is an input, textarea, or select
      const activeTag = document.activeElement?.tagName.toLowerCase();
      const isEditable = (document.activeElement as HTMLElement)?.isContentEditable;
      if (activeTag === "input" || activeTag === "textarea" || activeTag === "select" || isEditable) {
        return;
      }

      // 1-8 key jumps
      if (e.key >= "1" && e.key <= "8") {
        const index = parseInt(e.key, 10) - 1;
        if (index >= 0 && index < pageOrder.length) {
          e.preventDefault();
          setCurrentPage(pageOrder[index]);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const refreshData = async () => {
    try {
      let [histData, clientsData] = await Promise.all([
        fetchHistory(),
        fetchClients(),
      ]);
      // If no history recorded yet, automatically seed with demo rounds for instant rich visuals
      if (!histData || histData.length === 0) {
        try {
          const demoRes = await loadDemo();
          if (demoRes?.history && demoRes.history.length > 0) {
            histData = demoRes.history;
          }
        } catch {
          // keep empty if demo endpoint unreached
        }
      }
      setHistory(histData || []);
      setClients(clientsData || []);
      setErrorMsg(null);
    } catch (err: any) {
      const activeApi = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, "") || "http://127.0.0.1:8000";
      setErrorMsg(`Connecting to FedSanitize API gateway at ${activeApi}...`);
    }
  };

  useEffect(() => {
    const isFirstTime = !sessionStorage.getItem("fedsanitize_started");
    const minDisplay = isFirstTime ? 2600 : 1000;
    const startTime = Date.now();

    // Safety timeout: never block longer than 4.5s
    const maxTimeout = setTimeout(() => {
      setIsInitializing(false);
      sessionStorage.setItem("fedsanitize_started", "true");
    }, 4500);

    refreshData().finally(() => {
      const elapsed = Date.now() - startTime;
      const remaining = Math.max(0, minDisplay - elapsed);
      setTimeout(() => {
        clearTimeout(maxTimeout);
        setIsInitializing(false);
        sessionStorage.setItem("fedsanitize_started", "true");
      }, remaining);
    });

    return () => clearTimeout(maxTimeout);
  }, []);

  const handleRunRound = async () => {
    try {
      setIsRunning(true);
      const newRound = await runRound();
      setHistory((prev) => [...prev, newRound]);
      const updatedClients = await fetchClients();
      setClients(updatedClients);
    } catch (err: any) {
      alert(`Error running round: ${err.message}`);
    } finally {
      setIsRunning(false);
    }
  };

  const handleReset = async () => {
    try {
      setIsRunning(true);
      await resetSimulation();
      setHistory([]);
      const updatedClients = await fetchClients();
      setClients(updatedClients);
    } catch (err: any) {
      alert(`Error resetting: ${err.message}`);
    } finally {
      setIsRunning(false);
    }
  };

  const handleLoadDemo = async () => {
    try {
      setIsRunning(true);
      const res = await loadDemo();
      setHistory(res.history);
      const updatedClients = await fetchClients();
      setClients(updatedClients);
    } catch (err: any) {
      alert(`Error loading demo: ${err.message}`);
    } finally {
      setIsRunning(false);
    }
  };

  const latestRound = history.length > 0 ? history[history.length - 1] : null;
  const activePageIndex = pageOrder.indexOf(currentPage);

  return (
    <>
      {/* Full-page login — shown before dashboard if not authenticated */}
      {showLogin && !isInitializing && (
        <LoginPage
          onAuthenticated={() => { 
            sessionStorage.setItem("fedsanitize_logged_in", "true");
            setShowLogin(false); 
            setAuthVersion((v) => v + 1); 
          }}
          onGuest={() => { 
            sessionStorage.setItem("fedsanitize_logged_in", "true");
            setShowLogin(false); 
            setAuthVersion((v) => v + 1); 
          }}
        />
      )}

      <AnimatePresence mode="wait">
        {isInitializing && (
          <StartupScreen 
            onSkip={() => setIsInitializing(false)}
            statusText={errorMsg ? "Connecting to backend gateway..." : "Cohort telemetry synchronized. Launching console..."} 
          />
        )}
      </AnimatePresence>

      {/* Global Command Palette (Ctrl/Cmd+K) */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onSelectPage={(p) => setCurrentPage(p as NavPage)}
        currentPage={currentPage}
      />

      {/* Root Layout Wrapper — uses app-bg utility from index.css */}
      <div className="app-bg h-dvh min-h-[100dvh] w-full text-text-primary overflow-hidden font-sans selection:bg-primary selection:text-black relative">
        {/* Soft Ambient Cursor Glow */}
        <CursorGlow />

        {/* Ambient Aurora Mesh Layer with gentle parallax (5-8% against scroll) */}
        <div 
          className="aurora-mesh transition-transform duration-75"
          style={{ transform: `translate3d(0, ${(-scrollTop * 0.06).toFixed(1)}px, 0)` }}
          aria-hidden="true" 
        />

        {/* Easter Egg Konami Code Overdrive Toast */}
        <AnimatePresence>
          {showOverdriveBanner && (
            <motion.div
              initial={{ y: -60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -60, opacity: 0 }}
              className="fixed top-20 left-1/2 transform -translate-x-1/2 z-50 px-6 py-2.5 rounded-2xl bg-gradient-to-r from-purple-900/95 via-cyan-900/95 to-emerald-900/95 border border-cyan-400/60 shadow-[0_0_30px_rgba(34,211,238,0.6)] backdrop-blur-xl flex items-center gap-3 select-none pointer-events-none"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping" />
              <span className="text-xs font-mono font-bold text-cyan-200 tracking-wider">
                ⚡ OVERDRIVE ENGAGED: Hyper-Defense Protocol Activated! (Konami Code)
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* App Container */}
        <div className="flex w-full h-full relative z-10">
          {/* Persistent Left Sidebar with AnimatedBackground */}
          <Sidebar 
            currentPage={currentPage} 
            onSelectPage={setCurrentPage} 
            activeRounds={history.length} 
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
          />

          {/* Main Content Area */}
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
            {/* Top Header Controls with Stacked Stats & No-Wrap */}
            <Header 
              currentRoundData={latestRound}
              isRunning={isRunning}
              onRunRound={handleRunRound}
              onReset={handleReset}
              onLoadDemo={handleLoadDemo}
              authVersion={authVersion}
              onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)}
              mobileMenuOpen={mobileMenuOpen}
              theme={theme}
              onToggleTheme={() => setTheme((current) => current === "dark" ? "light" : "dark")}
            />

            {errorMsg && (
              <div role="status" aria-live="polite" className="bg-accent-warning/10 border-b border-accent-warning/30 px-4 sm:px-6 py-2 text-xs font-mono text-accent-warning flex items-center justify-between gap-3 shrink-0">
                <span className="hidden sm:block min-w-0 truncate" title={errorMsg}>{errorMsg}</span>
                <span className="sm:hidden min-w-0 truncate" title={errorMsg}>API gateway unavailable</span>
                <button onClick={refreshData} className="shrink-0 whitespace-nowrap underline hover:text-white">
                  Retry Connection
                </button>
              </div>
            )}

            {/* Scrollable Page Body animated with TransitionPanel */}
            <main 
              ref={mainRef}
              onScroll={handleScroll}
              className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6 xl:px-8 xl:py-8 pb-16"
            >
              <TransitionPanel activeIndex={activePageIndex}>
                <Overview 
                  history={history} 
                  latestRound={latestRound} 
                  isRunning={isRunning} 
                  onRunRound={handleRunRound}
                  onLoadDemo={handleLoadDemo}
                  onNavigate={(p) => setCurrentPage(p as NavPage)}
                />
                <ClientProfiling clients={clients} latestRound={latestRound} />
                <DefensePipeline latestRound={latestRound} isRunning={isRunning} scrollContainerRef={mainRef} />
                <AttackPlayground clients={clients} onRefreshClients={refreshData} />
                <Analytics history={history} latestRound={latestRound} />
                <DefenseBenchmark />
                <LiveAttackArena />
                <SecurityIntelligence latestRound={latestRound} />
                <Configuration />
              </TransitionPanel>
            </main>

            {/* Global Footer */}
            <footer className="shrink-0 min-h-10 border-t border-[var(--border-subtle)] px-4 sm:px-6 xl:px-8 flex items-center justify-between gap-3 text-[10px] sm:text-[11px] text-[var(--text-muted)] bg-[var(--footer-bg)]">
              <span className="sm:hidden truncate">© 2026 FedSanitize</span>
              <span className="hidden sm:inline truncate">© 2026 FedSanitize — Multi-Layer Byzantine &amp; Backdoor Defense Framework</span>
              <span className="hidden md:inline shrink-0">NeurIPS 2025 MARS Forensics</span>
            </footer>
          </div>
        </div>
      </div>
    </>
  );
}

export function App() {
  return (
    <PerformanceProvider>
      <AppContent />
    </PerformanceProvider>
  );
}

export default App;
