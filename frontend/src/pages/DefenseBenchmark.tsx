import React, { useState, useEffect } from "react";
import {
  Play,
  Trophy,
  Clock,
  ShieldCheck,
  AlertTriangle,
  Activity,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import type { BenchmarkResult } from "../types/telemetry";
import { runDefenseBenchmark, fetchLatestBenchmark } from "../api/client";
import { ScrambleText } from "../components/core/ScrambleText";

const MODE_LABELS: Record<string, string> = {
  fedavg: "FedAvg (No Defense)",
  hybrid: "Hybrid (L1+MARS+L3)",
  mars: "MARS (NeurIPS '25)",
  deepsight: "DeepSight (NDSS '22)",
  fltrust: "FLTrust (NDSS '21)",
  flame: "FLAME (USENIX '22)",
};

export const DefenseBenchmark: React.FC = () => {
  const [data, setData] = useState<BenchmarkResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchLatestBenchmark()
      .then((res) => {
        if (res && Array.isArray(res.results) && res.results.length > 0) {
          setData(res);
        }
      })
      .catch(() => {});
  }, []);

  const handleRun = async () => {
    try {
      setIsRunning(true);
      setError(null);
      const res = await runDefenseBenchmark();
      setData(res);
    } catch (err: any) {
      setError(err?.message || "Benchmark execution failed");
    } finally {
      setIsRunning(false);
    }
  };

  const chartData = (data?.results ?? []).map((r) => ({
    name: MODE_LABELS[r.mode] || r.mode.toUpperCase(),
    ACC: r.clean_accuracy,
    ASR: r.backdoor_asr,
    TPR: r.tpr,
    FPR: r.fpr,
    CAD: r.cad,
  }));

  return (
    <div className="space-y-6 pb-8 page-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            <ScrambleText text="Side-by-Side Defense Benchmark" />
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
            Evaluates FedAvg, Hybrid, MARS, DeepSight, FLTrust, and FLAME on identical client updates using CAD (MARS Eq. 7).
          </p>
        </div>

        <button
          onClick={handleRun}
          disabled={isRunning}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[var(--cyan)] text-[#04101f] hover:opacity-90 disabled:opacity-50 transition-all shadow-lg shrink-0"
        >
          <Play className={`w-4 h-4 ${isRunning ? "animate-spin" : ""}`} />
          <span>{isRunning ? "Running Benchmark..." : "Run Side-by-Side Benchmark"}</span>
        </button>
      </div>

      {error && (
        <div className="ds-card p-4 border border-[var(--red-border)] bg-[var(--red-tint)] text-xs text-[var(--red)] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!data || data.results.length === 0 ? (
        <div className="ds-card p-10 text-center space-y-3 border border-[var(--border-subtle)]">
          <Activity className="w-10 h-10 mx-auto text-[var(--cyan)] opacity-70" />
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            No Benchmark Results Yet
          </h2>
          <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
            Click <strong>Run Side-by-Side Benchmark</strong> to train all clients once under the current attack assignment and compare all 6 aggregation strategies simultaneously.
          </p>
        </div>
      ) : (
        <>
          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="ds-card p-4 border border-[var(--border-subtle)]">
              <div className="text-[11px] text-[var(--text-muted)] uppercase tracking-wider">Top Defense (CAD)</div>
              <div className="mt-1 flex items-center gap-2 text-base font-bold text-[var(--green)]">
                <Trophy className="w-4 h-4 shrink-0" />
                <span>{MODE_LABELS[data.best_mode || ""] || data.best_mode?.toUpperCase()}</span>
              </div>
            </div>
            <div className="ds-card p-4 border border-[var(--border-subtle)]">
              <div className="text-[11px] text-[var(--text-muted)] uppercase tracking-wider">Round Evaluated</div>
              <div className="mt-1 text-base font-bold font-mono text-[var(--text-primary)]">
                Round #{data.round ?? 1}
              </div>
            </div>
            <div className="ds-card p-4 border border-[var(--border-subtle)]">
              <div className="text-[11px] text-[var(--text-muted)] uppercase tracking-wider">Malicious / Total</div>
              <div className="mt-1 text-base font-bold font-mono text-[var(--amber)]">
                {data.malicious_clients ?? 0} / {data.total_clients ?? 0} Clients
              </div>
            </div>
            <div className="ds-card p-4 border border-[var(--border-subtle)]">
              <div className="text-[11px] text-[var(--text-muted)] uppercase tracking-wider">Active Attacks</div>
              <div className="mt-1 text-xs font-mono font-semibold text-[var(--text-primary)] line-clamp-2 break-words">
                {(data.attack_summary && data.attack_summary.length > 0)
                  ? data.attack_summary.join(", ")
                  : "NONE (CLEAN)"}
              </div>
            </div>
          </div>

          {/* Grouped Bar Chart */}
          <div className="ds-card p-5 border border-[var(--border-subtle)]">
            <div className="flex items-center gap-2 mb-4 text-sm font-semibold text-[var(--text-primary)]">
              <ShieldCheck className="w-4 h-4 text-[var(--cyan)]" />
              <span>ACC, ASR, TPR, FPR &amp; CAD Comparison (%)</span>
            </div>
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                  <XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: "#94a3b8", fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      border: "1px solid rgba(148,163,184,0.2)",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar dataKey="ACC" name="Clean Acc ↑" fill="#22d3ee" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  <Bar dataKey="ASR" name="Backdoor ASR ↓" fill="#ef4444" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  <Bar dataKey="TPR" name="TPR ↑" fill="#a855f7" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  <Bar dataKey="CAD" name="CAD Score ↑" fill="#10b981" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Detailed Table */}
          <div className="ds-card p-5 border border-[var(--border-subtle)] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] uppercase text-[10px]">
                  <th className="py-2.5 pr-4">Defense</th>
                  <th className="py-2.5 px-3">ACC ↑</th>
                  <th className="py-2.5 px-3">ASR ↓</th>
                  <th className="py-2.5 px-3">TPR ↑</th>
                  <th className="py-2.5 px-3">FPR ↓</th>
                  <th className="py-2.5 px-3">CAD ↑</th>
                  <th className="py-2.5 px-3">Quarantined</th>
                  <th className="py-2.5 pl-3 text-right">Runtime</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {data.results.map((r) => {
                  const isBest = r.mode === data.best_mode;
                  return (
                    <tr key={r.mode} className={isBest ? "bg-[var(--green)]/5" : ""}>
                      <td className="py-3 pr-4 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span>{MODE_LABELS[r.mode] || r.mode}</span>
                          {isBest && (
                            <span className="px-1.5 py-0.5 text-[9px] rounded bg-[var(--green)]/20 text-[var(--green)] font-bold">
                              BEST
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[var(--cyan)]">{r.clean_accuracy.toFixed(2)}%</td>
                      <td className="py-3 px-3 font-mono text-[var(--red)]">{r.backdoor_asr.toFixed(2)}%</td>
                      <td className="py-3 px-3 font-mono text-[var(--purple)]">{r.tpr.toFixed(2)}%</td>
                      <td className="py-3 px-3 font-mono text-[var(--amber)]">{r.fpr.toFixed(2)}%</td>
                      <td className="py-3 px-3 font-mono font-bold text-[var(--green)]">{r.cad.toFixed(2)}%</td>
                      <td className="py-3 px-3 font-mono text-[var(--text-muted)]">
                        {r.quarantined_clients.length > 0 ? r.quarantined_clients.join(", ") : "None"}
                      </td>
                      <td className="py-3 pl-3 font-mono text-right text-[var(--text-muted)] whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {r.runtime_ms.toFixed(1)} ms
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
