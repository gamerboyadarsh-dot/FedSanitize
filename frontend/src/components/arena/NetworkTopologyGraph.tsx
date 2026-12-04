import React, { useState } from "react";
import type { ArenaNetworkNode } from "../../types/telemetry";
import { ViewModeToggle } from "../core/3d/ViewModeToggle";
import { usePerformance } from "../../context/PerformanceContext";

const NetworkTopologyGraph3D = React.lazy(() => import("./NetworkTopologyGraph3D"));

interface NetworkTopologyGraphProps {
  nodes: Record<string, ArenaNetworkNode>;
  selectedClient: string | null;
  onSelectClient: (cid: string) => void;
}

const STATE_COLORS: Record<string, string> = {
  TRUSTED: "var(--green)",
  TRAINING: "var(--cyan)",
  TRANSMITTING: "var(--cyan)",
  FLAGGED: "var(--amber)",
  QUARANTINED: "var(--red)",
};

const STATE_LABELS: Record<string, string> = {
  TRUSTED: "Trusted",
  TRAINING: "Training",
  TRANSMITTING: "Transmitting",
  FLAGGED: "Flagged",
  QUARANTINED: "Quarantined",
};

export const NetworkTopologyGraph: React.FC<NetworkTopologyGraphProps> = ({
  nodes,
  selectedClient,
  onSelectClient,
}) => {
  const { tier } = usePerformance();
  const [viewMode, setViewMode] = useState<"2d" | "3d">(() => (tier === "high" ? "3d" : "2d"));
  const [hoveredNode, setHoveredNode] = useState<ArenaNetworkNode | null>(null);

  const W = 520;
  const H = 400;
  const CX = W / 2;
  const CY = H / 2;

  const toSVG = (x: number, y: number): [number, number] => [x * W, y * H];
  const clientList = Object.values(nodes);
  const render2DSvg = () => (
    <div className="relative flex-1 flex items-center justify-center min-h-[300px] max-h-[380px] overflow-hidden my-auto">
      <svg 
        viewBox={`0 0 ${W} ${H}`} 
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-full max-h-[360px]"
      >
        <defs>
          {/* Server Core Ambient Glow */}
          <radialGradient id="serverCoreGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#22D3EE" stopOpacity={0.35} />
            <stop offset="60%" stopColor="#22D3EE" stopOpacity={0.10} />
            <stop offset="100%" stopColor="#22D3EE" stopOpacity={0} />
          </radialGradient>

          {/* Quarantined Shockwave Glow */}
          <radialGradient id="quarantineShockwave" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FF4D6D" stopOpacity={0.45} />
            <stop offset="100%" stopColor="#FF4D6D" stopOpacity={0} />
          </radialGradient>
        </defs>

        {/* Background Ambient Radar Circle */}
        <circle 
          cx={CX} 
          cy={CY} 
          r={135} 
          fill="none" 
          stroke="rgba(34, 211, 238, 0.08)" 
          strokeWidth="1" 
          strokeDasharray="4 4"
        />

        {/* Links between Clients and Central Server with Traveling Data Packets */}
        {clientList.map((node, i) => {
          const [nx, ny] = toSVG(node.x, node.y);
          const isQuarantined = node.visual_state === "QUARANTINED";
          const color = STATE_COLORS[node.visual_state] || "#22D3EE";

          return (
            <g key={`link-${node.client_id}`}>
              {!isQuarantined ? (
                <>
                  <line 
                    x1={CX} y1={CY} 
                    x2={nx} y2={ny} 
                    stroke="rgba(34, 211, 238, 0.20)" 
                    strokeWidth="1.5" 
                  />
                  <circle r="2.5" fill={color}>
                    <animateMotion 
                      path={`M ${nx} ${ny} L ${CX} ${CY}`} 
                      dur={`${1.8 + (i % 3) * 0.4}s`} 
                      repeatCount="indefinite" 
                    />
                  </circle>
                </>
              ) : (
                <line 
                  x1={CX} y1={CY} 
                  x2={nx} y2={ny} 
                  stroke="rgba(255, 77, 109, 0.18)" 
                  strokeWidth="1" 
                  strokeDasharray="3 3" 
                />
              )}
            </g>
          );
        })}

        {/* Central Server Core */}
        <circle cx={CX} cy={CY} r={32} fill="url(#serverCoreGlow)" />
        <circle cx={CX} cy={CY} r={18} fill="var(--bg-elevated)" stroke="var(--cyan)" strokeWidth="2" />
        <text 
          x={CX} y={CY + 4} 
          textAnchor="middle" 
          fill="var(--cyan)"
          fontSize="10" 
          fontFamily="JetBrains Mono" 
          fontWeight="bold"
        >
          FED
        </text>

        {/* Client Nodes */}
        {clientList.map((node) => {
          const [nx, ny] = toSVG(node.x, node.y);
          const isSelected = selectedClient === node.client_id;
          const isQuarantined = node.visual_state === "QUARANTINED";
          const isFlagged = node.visual_state === "FLAGGED";
          const color = STATE_COLORS[node.visual_state] || "#22D3EE";

          return (
            <g 
              key={node.client_id}
              onClick={() => onSelectClient(node.client_id)}
              onMouseEnter={() => setHoveredNode(node)}
              onMouseLeave={() => setHoveredNode(null)}
              className="cursor-pointer transition-transform hover:scale-110"
              style={{ transformOrigin: `${nx}px ${ny}px` }}
            >
              {/* Selected highlight ring */}
              {isSelected && (
                <circle cx={nx} cy={ny} r={22} fill="none" stroke="var(--cyan)" strokeWidth="2" strokeDasharray="3 3" />
              )}

              {/* Quarantined Shockwave Ring */}
              {isQuarantined && (
                <circle cx={nx} cy={ny} r={20} fill="none" stroke="var(--red)" strokeWidth="1.5">
                  <animate attributeName="r" values="14;24;28" dur="1.8s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.8;0.3;0" dur="1.8s" repeatCount="indefinite" />
                </circle>
              )}

              {/* Node Outer Halo */}
              <circle 
                cx={nx} cy={ny} r={14} 
                fill={isQuarantined ? "rgba(255, 77, 109, 0.15)" : `${color}18`} 
              />

              {/* Node Circle */}
              <circle 
                cx={nx} cy={ny} r={10} 
                fill={isQuarantined ? "#25080c" : "#0A1330"} 
                stroke={color} 
                strokeWidth={isFlagged || isQuarantined ? 2.5 : 1.5} 
              />

              {/* Node Label */}
              <text 
                x={nx} y={ny + 3.5} 
                textAnchor="middle" 
                fill={isQuarantined ? "#FF4D6D" : "#E8EEF9"} 
                fontSize="9" 
                fontFamily="JetBrains Mono" 
                fontWeight="bold"
              >
                {node.client_id}
              </text>

              {/* Severed Shield-X Badge for Quarantined Nodes */}
              {isQuarantined && (
                <g transform={`translate(${nx + 8}, ${ny - 12})`}>
                  <circle cx={0} cy={0} r={6} fill="var(--red)" />
                  <line x1={-3} y1={-3} x2={3} y2={3} stroke="#FFFFFF" strokeWidth={1.5} />
                  <line x1={3} y1={-3} x2={-3} y2={3} stroke="#FFFFFF" strokeWidth={1.5} />
                </g>
              )}
            </g>
          );
        })}
      </svg>

      {/* Hover Micro-Tooltip */}
      {hoveredNode && (
        <div 
          className="absolute top-3 left-3 bg-[rgba(15,28,66,0.92)] border border-[var(--border-strong)] rounded-lg p-2.5 shadow-xl text-xs font-mono pointer-events-none z-20 backdrop-blur-md"
        >
          <div className="text-[var(--cyan)] font-bold mb-0.5">
            Client {hoveredNode.client_id}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)]">
            Status: <span style={{ color: STATE_COLORS[hoveredNode.visual_state] }}>{hoveredNode.visual_state}</span>
          </div>
          <div className="text-[10px] text-[var(--text-muted)] mt-1">
            Click to inspect in dossier
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex flex-col justify-between h-full bg-[var(--bg-base)] rounded-xl border border-[var(--border-subtle)] p-4 relative overflow-hidden select-none">
      {/* Header with Title & Legend Chips & 2D | 3D Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)] shrink-0 z-10 relative">
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <span className="text-base">🌐</span> Federated Network Topology
          </span>
          <ViewModeToggle mode={viewMode} onChange={setViewMode} />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            ["TRUSTED", "var(--green)", "ds-chip-trusted"],
            ["TRAINING", "var(--cyan)", "ds-chip-info"],
            ["FLAGGED", "var(--amber)", "ds-chip-warning"],
            ["QUARANTINED", "var(--red)", "ds-chip-quarantined"],
          ].map(([s, c, chipCls]) => (
            <span key={s} className={`ds-chip ${chipCls} text-[10px] py-0.5 px-2 font-mono`}>
              {STATE_LABELS[s]}
            </span>
          ))}
        </div>
      </div>

      {/* Render 3D Topology or 2D SVG Canvas */}
      {viewMode === "3d" ? (
        <div className="relative flex-1 min-h-[300px] max-h-[380px] my-auto">
          <React.Suspense fallback={render2DSvg()}>
            <NetworkTopologyGraph3D
              nodes={nodes}
              selectedClient={selectedClient}
              onSelectClient={onSelectClient}
              fallback2D={render2DSvg()}
            />
          </React.Suspense>
        </div>
      ) : (
        render2DSvg()
      )}

      {/* Footer Info */}
      <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)] shrink-0 z-10 relative">
        <span>10 Edge Nodes · 1 Central Coordinator</span>
        {selectedClient ? (
          <span className="text-[var(--cyan)] font-medium">Selected Inspector: <b>{selectedClient}</b></span>
        ) : (
          <span>Click any node to inspect</span>
        )}
      </div>
    </div>
  );
};
