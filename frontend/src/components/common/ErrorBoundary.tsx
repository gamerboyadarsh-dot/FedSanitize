import React, { Component, ErrorInfo, ReactNode } from "react";
import { ShieldAlert, RefreshCw, RotateCcw } from "lucide-react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("FedSanitize Uncaught Boundary Exception:", error, errorInfo);
    this.setState({ errorInfo });
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    window.location.reload();
  };

  private handleClearAndReset = () => {
    try {
      sessionStorage.clear();
      localStorage.removeItem("fedsanitize_perf_preference");
    } catch {}
    window.location.href = "/";
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-6 bg-[var(--bg-base)] text-[var(--text-primary)] font-sans">
          <div className="aurora-mesh" aria-hidden="true" />
          <div className="relative z-10 max-w-lg w-full p-8 rounded-2xl bg-[var(--bg-surface)] border border-[var(--red-border)] shadow-[var(--shadow-elevated)] backdrop-blur-xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-[rgba(255,77,109,0.12)] border border-[rgba(255,77,109,0.3)]">
                <ShieldAlert className="w-6 h-6 text-[#FF4D6D]" />
              </div>
              <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">Console Runtime Alert</h2>
                <p className="text-xs text-[#9FB0CC]">An unexpected error occurred during execution</p>
              </div>
            </div>

            <div className="p-3 mb-6 rounded-lg bg-[var(--bg-base)] border border-[var(--border-subtle)] font-mono text-xs text-[var(--red)] max-h-40 overflow-y-auto break-all">
              {this.state.error?.message || "Unknown error encountered"}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={this.handleReset}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/25 hover:brightness-110 active:scale-95 transition-all"
              >
                <RefreshCw className="w-4 h-4" />
                Reload Application
              </button>
              <button
                type="button"
                onClick={this.handleClearAndReset}
                className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold bg-[var(--bg-elevated)] border border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] active:scale-95 transition-all"
              >
                <RotateCcw className="w-4 h-4" />
                Reset Cache
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
