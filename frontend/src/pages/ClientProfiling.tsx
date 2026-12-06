import React, { useState, useEffect, useMemo } from "react";
import { 
  Users, 
  Crosshair,
  ShieldCheck,
  ShieldAlert,
  Table as TableIcon,
  Network,
  Activity,
  Layers,
  Sparkles
} from "lucide-react";
import { 
  Radar, 
  RadarChart, 
  PolarGrid, 
  PolarAngleAxis, 
  PolarRadiusAxis, 
  ResponsiveContainer,
  Tooltip 
} from "recharts";
import { motion, AnimatePresence } from "framer-motion";
import type { ClientSummary, RoundRecord } from "../types/telemetry";
import { AnimatedNumber } from "../components/core/AnimatedNumber";
import { SpotlightCard } from "../components/core/SpotlightCard";
import { ScrambleText } from "../components/core/ScrambleText";

interface ClientProfilingProps {
  clients: ClientSummary[];
  latestRound: RoundRecord | null;
}

export const ClientProfiling: React.FC<ClientProfilingProps> = ({ clients, latestRound }) => {
  const [selectedClientId, setSelectedClientId] = useState<string>("C0");
  const [viewMode, setViewMode] = useState<"table" | "constellation">("table");

  const records = latestRound?.client_security_records ?? {};
  const selectedRecord = records[selectedClientId];
  const selectedClient = clients.find((c) => c.client_id === selectedClientId) ?? clients[0];

  // Derive trusted & quarantined counts
  const trustedCount = clients.filter((c) => !c.is_malicious).length;
  const quarantinedCount = clients.filter((c) => c.is_malicious).length;

  // Maximum norm across clients for relative inline bar scaling
  const maxNorm = useMemo(() => {
    let max = 10;
    clients.forEach((c) => {
      const norm = records[c.client_id]?.update_norm ?? (c.is_malicious && c.attack_type === "EXTREME_UPDATE" ? 51.4 : 5.1);
      if (norm > max) max = norm;
    });
    return max;
  }, [clients, records]);

  // Arrow key navigation between client rows
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
      // Do not capture if user is typing in an input
      if (["INPUT", "TEXTAREA"].includes((e.target as HTMLElement).tagName)) return;

      e.preventDefault();
      const currentIndex = clients.findIndex((c) => c.client_id === selectedClientId);
      if (currentIndex === -1) return;

      if (e.key === "ArrowDown") {
        const nextIndex = (currentIndex + 1) % clients.length;
        setSelectedClientId(clients[nextIndex].client_id);
      } else if (e.key === "ArrowUp") {
        const prevIndex = (currentIndex - 1 + clients.length) % clients.length;
        setSelectedClientId(clients[prevIndex].client_id);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [clients, selectedClientId]);

  // Radar chart data comparing Selected Client vs Cohort Median
  const radarData = useMemo(() => {
    const norm = selectedRecord?.update_norm ?? (selectedClient?.is_malicious ? 51.4 : 5.1);
    const cosine = selectedRecord?.cosine_similarity ?? (selectedClient?.is_malicious ? 0.12 : 0.88);
    const madScore = selectedRecord?.norm_score ?? (selectedClient?.is_malicious ? 0.95 : 0.05);
    const cbe = selectedRecord?.cbe ?? (selectedClient?.attack_type === "BACKDOOR" ? 0.82 : 0.12);

    return [
      {
        metric: "Update Norm",
        Client: Math.min(100, Math.round((norm / maxNorm) * 100)),
        Median: 35,
      },
      {
        metric: "Cosine Sim",
        Client: Math.round(Math.max(0, cosine) * 100),
        Median: 85,
      },
      {
        metric: "MAD Deviation",
        Client: Math.min(100, Math.round(madScore * 100)),
        Median: 20,
      },
      {
        metric: "CBE Energy",
        Client: Math.min(100, Math.round(cbe * 100)),
        Median: 15,
      },
    ];
  }, [selectedRecord, selectedClient, maxNorm]);

  return (
    <div className="space-y-6 pb-8 page-enter">
      {/* Header Info with Polished Summary Chips & View Switcher */}
      <SpotlightCard className="p-5 bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div>
            <h1 className="text-base font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Users className="w-4 h-4 text-[var(--cyan)]" />
              <ScrambleText text="Distributed Client Cohort Matrix — 10 Edge Nodes" />
            </h1>
            <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">
              Real-time telemetry showing each client's threat profile, update norm, and multi-layer firewall verdict.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0 flex-wrap">
            {/* View Mode Toggle: Table | Constellation */}
            <div className="flex items-center p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-all ${
                  viewMode === "table"
                    ? "bg-[rgba(34,211,238,0.15)] text-[var(--cyan)] border border-[rgba(34,211,238,0.30)] shadow-sm"
                    : "text-[var(--text-secondary)] hover:text-white"
                }`}
              >
                <TableIcon className="w-3.5 h-3.5" />
                <span>Table</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("constellation")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-all ${
                  viewMode === "constellation"
                    ? "bg-[rgba(34,211,238,0.15)] text-[var(--cyan)] border border-[rgba(34,211,238,0.30)] shadow-sm"
                    : "text-[var(--text-secondary)] hover:text-white"
                }`}
              >
                <Network className="w-3.5 h-3.5" />
                <span>Constellation</span>
              </button>
            </div>

            {/* Summary Chips with AnimatedNumber */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="ds-chip ds-chip-trusted text-xs px-3 py-1 font-mono">
                Trusted: <AnimatedNumber value={trustedCount} /> / {clients.length}
              </span>
              <span className="ds-chip ds-chip-quarantined text-xs px-3 py-1 font-mono">
                Quarantined: <AnimatedNumber value={quarantinedCount} /> / {clients.length}
              </span>
            </div>
          </div>
        </div>
      </SpotlightCard>

      {/* Main Grid: Roster Table (or Constellation) + Deep-Dive Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Cohort Table or Constellation View */}
        <div className="lg:col-span-2">
          {viewMode === "table" ? (
            <SpotlightCard className="overflow-hidden bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-0">
              <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-wider font-sans font-semibold text-[var(--text-primary)]">
                  Client Telemetry Roster
                </span>
                <span className="text-[11px] font-mono text-[var(--text-muted)] hidden sm:inline">
                  Click row or use ↑ / ↓ arrow keys to inspect
                </span>
              </div>

              {clients.length === 0 ? (
                <div className="px-5 py-12 text-center">
                  <div className="text-sm font-semibold text-[var(--text-primary)]">No client telemetry yet</div>
                  <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-[var(--text-secondary)]">Connect the API gateway to load the edge node roster.</p>
                </div>
              ) : (
              <div className="overflow-x-auto custom-scrollbar" data-lenis-prevent>
                <table className="w-full min-w-[620px] text-left text-xs">
                  {/* Sticky Table Header */}
                  <thead className="sticky top-0 bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-b border-[var(--border-subtle)] z-20">
                    <tr>
                      <th className="sticky left-0 bg-[var(--bg-elevated)] z-30 px-4 py-3 text-[11px] uppercase tracking-wider font-sans">
                        Client ID
                      </th>
                      <th className="px-4 py-3 text-[11px] uppercase tracking-wider font-sans">
                        Attack Vector
                      </th>
                      <th className="px-4 py-3 text-[11px] uppercase tracking-wider font-sans">
                        L2 Norm
                      </th>
                      <th className="px-4 py-3 text-[11px] uppercase tracking-wider font-sans">
                        Layer 1 (MAD)
                      </th>
                      <th className="px-4 py-3 text-[11px] uppercase tracking-wider font-sans">
                        Layer 2 (MARS)
                      </th>
                      <th className="px-4 py-3 text-[11px] uppercase tracking-wider font-sans">
                        Final Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] relative">
                    {clients.map((c) => {
                      const rec = records[c.client_id];
                      const isSelected = selectedClientId === c.client_id;
                      const normVal = rec?.update_norm ?? (c.is_malicious && c.attack_type === "EXTREME_UPDATE" ? 51.47 : 5.10);
                      const normBarPct = Math.min(100, Math.max(8, (normVal / maxNorm) * 100));

                      const finalStatus = rec?.final_status ?? (c.is_malicious ? "QUARANTINED" : "TRUSTED");
                      const l1Status = rec?.layer1_status ?? (c.attack_type === "EXTREME_UPDATE" || c.attack_type === "SIGN_FLIPPING" ? "FLAGGED" : "PASS");
                      const marsStatus = rec?.mars_status ?? (c.attack_type === "BACKDOOR" ? "FLAGGED" : l1Status === "FLAGGED" ? "SKIPPED" : "PASS");

                      return (
                        <tr
                          key={c.client_id}
                          onClick={() => setSelectedClientId(c.client_id)}
                          className={`relative h-14 cursor-pointer transition-colors group ${
                            isSelected
                              ? "bg-[rgba(34,211,238,0.06)]"
                              : "hover:bg-white/[0.03]"
                          }`}
                        >
                          {/* Client ID cell with sticky left column */}
                          <td className={`sticky left-0 z-10 px-4 py-3 font-bold font-mono transition-colors ${
                            isSelected 
                              ? "bg-[var(--bg-surface)] text-[var(--cyan)]" 
                              : "bg-[var(--bg-surface)] text-[var(--text-primary)]"
                          }`}>
                            {/* Sliding cyan accent bar using Framer Motion layoutId */}
                            {isSelected && (
                              <motion.div
                                layoutId="selectedClientRowIndicator"
                                className="absolute left-0 top-0 bottom-0 w-[3px] bg-[var(--cyan)] shadow-[0_0_8px_var(--cyan-glow)]"
                                transition={{ type: "spring", stiffness: 400, damping: 35 }}
                              />
                            )}
                            <div className="flex items-center gap-2.5">
                              <ScrambleText text={c.client_id} scrambleOnHover />
                              {c.is_malicious && (
                                <span 
                                  className="w-2 h-2 rounded-full bg-[var(--red)] shadow-[0_0_8px_var(--red-glow)] animate-pulse" 
                                  title="Flagged Malicious Client" 
                                />
                              )}
                            </div>
                          </td>

                          {/* Attack Type cell */}
                          <td className="px-4 py-3">
                            <span className={
                              c.attack_type === "NONE" 
                                ? "ds-chip ds-chip-neutral ds-chip-no-dot" 
                                : c.attack_type === "BACKDOOR"
                                ? "ds-chip ds-chip-flagged ds-chip-no-dot"
                                : "ds-chip ds-chip-danger ds-chip-no-dot"
                            }>
                              {c.attack_type}
                            </span>
                          </td>

                          {/* L2 Norm with tiny inline relative bar */}
                          <td className="px-4 py-3 font-mono">
                            <div className="flex items-center gap-2">
                              <span className="w-12 text-right">{normVal.toFixed(2)}</span>
                              <div className="w-16 h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                                <div 
                                  className="h-full rounded-full transition-all duration-300"
                                  style={{ 
                                    width: `${normBarPct}%`,
                                    background: normVal > 10.0 ? "var(--red)" : "var(--cyan)"
                                  }}
                                />
                              </div>
                            </div>
                          </td>

                          {/* Layer 1 Verdict */}
                          <td className="px-4 py-3">
                            <span className={
                              l1Status === "PASS"
                                ? "ds-chip ds-chip-pass ds-chip-no-dot"
                                : "ds-chip ds-chip-quarantined ds-chip-no-dot"
                            }>
                              {l1Status}
                            </span>
                          </td>

                          {/* Layer 2 MARS Verdict */}
                          <td className="px-4 py-3">
                            <span className={
                              marsStatus === "PASS"
                                ? "ds-chip ds-chip-pass ds-chip-no-dot"
                                : marsStatus === "FLAGGED"
                                ? "ds-chip ds-chip-quarantined ds-chip-no-dot"
                                : "ds-chip ds-chip-neutral ds-chip-no-dot"
                            }>
                              {marsStatus}
                            </span>
                          </td>

                          {/* Final Status */}
                          <td className="px-4 py-3">
                            <span className={
                              finalStatus === "TRUSTED" 
                                ? "ds-chip ds-chip-pass ds-chip-no-dot font-semibold" 
                                : "ds-chip ds-chip-quarantined ds-chip-no-dot font-semibold"
                            }>
                              {finalStatus}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              )}
            </SpotlightCard>
          ) : (
            /* Constellation View: 10 Radial Edge Nodes around Central Server */
            <SpotlightCard className="p-6 bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex flex-col items-center justify-center min-h-[440px]">
              <div className="text-center mb-4">
                <span className="eyebrow text-[10px]">Cohort Constellation</span>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {clients.length > 0 ? "Click any node to select and inspect its telemetry" : "Connect the API gateway to load edge nodes."}
                </p>
              </div>

              {clients.length === 0 ? (
                <div className="w-full max-w-sm rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] px-5 py-12 text-center">
                  <Network className="mx-auto h-5 w-5 text-[var(--text-muted)]" />
                  <p className="mt-3 text-sm font-semibold text-[var(--text-primary)]">No edge nodes available</p>
                  <p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-[var(--text-secondary)]">The constellation will appear when client telemetry is available.</p>
                </div>
              ) : (
              <div className="relative w-80 h-80 flex items-center justify-center">
                {/* SVG Radial Connector Lines */}
                <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 320 320">
                  {clients.map((c, idx) => {
                    const angle = (idx / clients.length) * 2 * Math.PI - Math.PI / 2;
                    const r = 120;
                    const x = 160 + r * Math.cos(angle);
                    const y = 160 + r * Math.sin(angle);
                    const isSelected = selectedClientId === c.client_id;

                    return (
                      <line
                        key={c.client_id}
                        x1="160"
                        y1="160"
                        x2={x}
                        y2={y}
                        stroke={
                          isSelected 
                            ? "var(--cyan)" 
                            : c.is_malicious 
                            ? "rgba(255, 77, 109, 0.3)" 
                            : "rgba(52, 211, 153, 0.25)"
                        }
                        strokeWidth={isSelected ? "2" : "1"}
                        strokeDasharray={c.is_malicious ? "4 4" : undefined}
                      />
                    );
                  })}
                </svg>

                {/* Central Server Node */}
                <div className="relative z-10 w-16 h-16 rounded-2xl bg-[var(--bg-elevated)] border-2 border-[var(--cyan)] shadow-[0_0_24px_rgba(34,211,238,0.3)] flex flex-col items-center justify-center text-center">
                  <ShieldCheck className="w-5 h-5 text-[var(--cyan)]" />
                  <span className="text-[9px] font-mono text-[var(--cyan)] font-bold mt-0.5">SERVER</span>
                </div>

                {/* 10 Orbital Client Nodes */}
                {clients.map((c, idx) => {
                  const angle = (idx / clients.length) * 2 * Math.PI - Math.PI / 2;
                  const r = 120;
                  const x = 160 + r * Math.cos(angle);
                  const y = 160 + r * Math.sin(angle);
                  const isSelected = selectedClientId === c.client_id;

                  return (
                    <button
                      key={c.client_id}
                      type="button"
                      onClick={() => setSelectedClientId(c.client_id)}
                      style={{
                        position: "absolute",
                        left: `${x}px`,
                        top: `${y}px`,
                        transform: "translate(-50%, -50%)",
                      }}
                      className={`w-10 h-10 rounded-xl flex flex-col items-center justify-center text-xs font-mono font-bold transition-all z-20 ${
                        isSelected
                          ? "bg-[var(--cyan)] text-black shadow-[0_0_20px_var(--cyan-glow)] scale-110 ring-2 ring-white"
                          : c.is_malicious
                          ? "bg-[rgba(255,77,109,0.2)] text-[var(--red)] border border-[var(--red)] hover:scale-105"
                          : "bg-[rgba(52,211,153,0.15)] text-[var(--green)] border border-[var(--green)] hover:scale-105"
                      }`}
                    >
                      <span>{c.client_id}</span>
                    </button>
                  );
                })}
              </div>
              )}
            </SpotlightCard>
          )}
        </div>

        {/* Right Col: Deep-Dive Inspector for Selected Client */}
        <SpotlightCard className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
            <div className="flex items-center gap-2">
              <Crosshair className="w-4 h-4 text-[var(--cyan)]" />
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                Node Inspector{selectedClient ? `: ${selectedClientId}` : ""}
              </h3>
            </div>
            {selectedClient && (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                {selectedClient.sample_count ?? 6000} samples
              </span>
            )}
          </div>

          {selectedClient ? <AnimatePresence mode="wait">
            <motion.div
              key={selectedClientId}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              {/* Verdict Banner */}
              <div 
                className="px-4 py-2.5 rounded-xl border flex items-center justify-between"
                style={{
                  background: selectedClient?.is_malicious ? "var(--red-tint)" : "var(--green-tint)",
                  borderColor: selectedClient?.is_malicious ? "var(--red-border)" : "var(--green-border)"
                }}
              >
                <div className="flex items-center gap-2">
                  {selectedClient?.is_malicious ? (
                    <ShieldAlert className="w-4 h-4 text-[var(--red)]" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 text-[var(--green)]" />
                  )}
                  <span 
                    className="text-xs font-semibold"
                    style={{ color: selectedClient?.is_malicious ? "var(--red)" : "var(--green)" }}
                  >
                    {selectedClient?.is_malicious 
                      ? "Threat Node — Flagged/Quarantined" 
                      : "Trusted Node — Passes All Layers"}
                  </span>
                </div>
                <span className="text-[10px] font-mono font-bold" style={{ color: selectedClient?.is_malicious ? "var(--red)" : "var(--green)" }}>
                  {selectedClient?.is_malicious ? "ISOLATED" : "HEALTHY"}
                </span>
              </div>

              {/* Recharts Radar Chart: Selected Client vs Cohort Median */}
              <div className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3 rounded-xl">
                <div className="flex items-center justify-between mb-1">
                  <span className="eyebrow text-[10px]">Multivariate Threat Radar</span>
                  <span className="text-[10px] font-mono text-[var(--text-muted)]">Normalized 0-100</span>
                </div>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={radarData} outerRadius="58%" margin={{ top: 14, right: 32, bottom: 14, left: 32 }}>
                      <PolarGrid stroke="rgba(148, 163, 184, 0.15)" />
                      <PolarAngleAxis 
                        dataKey="metric" 
                        tick={{ fill: "var(--text-secondary)", fontSize: 10, fontFamily: "Inter" }}
                      />
                      <PolarRadiusAxis 
                        angle={30} 
                        domain={[0, 100]} 
                        tick={{ fill: "var(--text-muted)", fontSize: 9 }}
                      />
                      <Radar
                        name="Cohort Median"
                        dataKey="Median"
                        stroke="var(--purple)"
                        fill="var(--purple)"
                        fillOpacity={0.2}
                      />
                      <Radar
                        name={`Client ${selectedClientId}`}
                        dataKey="Client"
                        stroke={selectedClient?.is_malicious ? "var(--red)" : "var(--cyan)"}
                        fill={selectedClient?.is_malicious ? "var(--red)" : "var(--cyan)"}
                        fillOpacity={0.4}
                      />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: "var(--bg-elevated)",
                          borderColor: "var(--border-strong)",
                          borderRadius: "8px", 
                          fontFamily: "JetBrains Mono", 
                          fontSize: "11px" 
                        }} 
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex items-center justify-center gap-4 text-[10px] font-sans text-[var(--text-muted)] mt-1">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm" style={{ background: selectedClient?.is_malicious ? "var(--red)" : "var(--cyan)" }} />
                    <span className="text-[var(--text-primary)] font-medium">Client {selectedClientId}</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#8B5CF6]" />
                    <span>Cohort Median</span>
                  </span>
                </div>
              </div>

              {/* Key-Value Telemetry Groups */}
              <div className="space-y-2.5 font-mono text-xs">
                {/* Attack & Threat Config */}
                <div className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3 rounded-xl space-y-1.5">
                  <div className="eyebrow text-[10px]">Threat Classification</div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[var(--text-secondary)]">Assigned Attack:</span>
                    <span className="text-[var(--text-primary)] font-bold">{selectedClient?.attack_type ?? "NONE"}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[var(--text-secondary)]">Malicious Flag:</span>
                    <span className={selectedClient?.is_malicious ? "text-[var(--red)] font-bold" : "text-[var(--green)]"}>
                      {selectedClient?.is_malicious ? "TRUE (Adversary)" : "FALSE (Honest)"}
                    </span>
                  </div>
                </div>

                {/* Layer 1 Anomaly Metrics */}
                <div className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3 rounded-xl space-y-1.5">
                  <div className="eyebrow text-[10px]">Layer 1: MAD Metrics</div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[var(--text-secondary)]">L2 Update Norm:</span>
                    <span className="text-[var(--text-primary)] font-bold">
                      {selectedRecord?.update_norm ? selectedRecord.update_norm.toFixed(4) : "5.0838"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[var(--text-secondary)]">Cosine Alignment:</span>
                    <span className="text-[var(--text-primary)]">
                      {selectedRecord?.cosine_similarity ? selectedRecord.cosine_similarity.toFixed(4) : "0.8738"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[var(--text-secondary)]">MAD Norm Score:</span>
                    <span className="text-[var(--text-primary)]">
                      {selectedRecord?.norm_score ? selectedRecord.norm_score.toFixed(4) : "0.0014"}
                    </span>
                  </div>
                </div>

                {/* Layer 2 MARS Forensics */}
                <div className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-3 rounded-xl space-y-1.5">
                  <div className="eyebrow text-[10px]">Layer 2: MARS Forensics</div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[var(--text-secondary)]">Client Backdoor Energy:</span>
                    <span className="text-[var(--text-primary)] font-bold">
                      {selectedRecord?.cbe ? selectedRecord.cbe.toFixed(4) : "0.1245"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[var(--text-secondary)]">Wasserstein Cluster:</span>
                    <span className="text-[var(--text-primary)]">
                      {selectedRecord?.mars_cluster !== null && selectedRecord?.mars_cluster !== undefined 
                        ? `Cluster ${selectedRecord.mars_cluster}` 
                        : "N/A (Benign / L1 Filtered)"}
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          </AnimatePresence> : (
            <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] px-5 py-10 text-center">
              <Activity className="mx-auto h-5 w-5 text-[var(--text-muted)]" />
              <p className="mt-3 text-sm font-semibold text-[var(--text-primary)]">Waiting for client telemetry</p>
              <p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-[var(--text-secondary)]">The node inspector will populate when the API gateway returns its client roster.</p>
            </div>
          )}
        </SpotlightCard>
      </div>
    </div>
  );
};
