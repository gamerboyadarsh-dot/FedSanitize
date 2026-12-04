import React from "react";
import type { ArenaClientRecord } from "../../types/telemetry";

interface Props {
  clientId: string;
  record: ArenaClientRecord;
  marsInfo?: Record<string, unknown>;
}

export const ClientDossier: React.FC<Props> = ({ clientId, record, marsInfo }) => {
  const isQuarantined = record.final_status === "QUARANTINED";
  const statusBg = isQuarantined ? "var(--red)" : "var(--green)";
  const cbe = Number(record.cbe_concentration_ratio ?? (marsInfo?.cbe_concentration_ratio ?? 0));
  const clusterId = record.cluster_id ?? (marsInfo?.cluster_id as number | null) ?? null;
  const marsStatus = record.mars_status ?? "PASS";
  const marsReason = record.mars_reason ?? "BENIGN";

  return (
    <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: 12, padding: 16, fontFamily: "monospace", color: "var(--text-secondary)" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--border-subtle)", paddingBottom: 10, marginBottom: 12 }}>
        <div>
          <span style={{ fontSize: 15, fontWeight: "bold", color: "var(--text-primary)" }}>CLIENT FORENSIC DOSSIER: {clientId}</span>
          <span style={{ marginLeft: 8, fontSize: 11, background: record.is_malicious ? "var(--red)" : "var(--green)", color: "var(--status-ink)", padding: "2px 8px", borderRadius: 6 }}>
            {record.is_malicious ? "MALICIOUS" : "HONEST"}
          </span>
        </div>
        <div style={{ background: statusBg, color: "var(--status-ink)", fontWeight: "bold", fontSize: 12, padding: "3px 10px", borderRadius: 6 }}>
          {record.final_status}
        </div>
      </div>

      {/* Attack profile */}
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase" }}>Adversarial Attack Profile</div>
        <div style={{ fontSize: 14, fontWeight: "bold", color: "var(--blue)" }}>{record.attack_type}</div>
      </div>

      {/* Layer 1 */}
      <div style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", borderRadius: 8, padding: 10, marginBottom: 10 }}>
        <div style={{ fontSize: 12, fontWeight: "bold", color: "var(--cyan)", marginBottom: 6 }}>LAYER 1 — STATISTICAL ANOMALY FILTER</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, fontSize: 12 }}>
          <div><span style={{ color: "var(--text-muted)" }}>Update Norm:</span> <b style={{ color: "var(--text-primary)" }}>{record.update_norm.toFixed(4)}</b></div>
          <div><span style={{ color: "var(--text-muted)" }}>Cosine Similarity:</span> <b style={{ color: "var(--text-primary)" }}>{record.cosine_similarity.toFixed(4)}</b></div>
          <div><span style={{ color: "var(--text-muted)" }}>L1 Status:</span> <b style={{ color: record.layer1_status === "FLAGGED" ? "var(--red)" : "var(--green)" }}>{record.layer1_status}</b></div>
          <div><span style={{ color: "var(--text-muted)" }}>L1 Diagnostic:</span> <span style={{ color: "var(--text-secondary)" }}>{record.layer1_reason}</span></div>
        </div>
      </div>

      {/* MARS */}
      <div style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", borderRadius: 8, padding: 10, marginBottom: 10 }}>
        <div style={{ fontSize: 12, fontWeight: "bold", color: "var(--cyan)", marginBottom: 6 }}>LAYER 2 — MARS DEEP REPRESENTATION FORENSICS</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, fontSize: 12 }}>
          <div><span style={{ color: "var(--text-muted)" }}>CBE Ratio:</span> <b style={{ color: "var(--text-primary)" }}>{cbe.toFixed(4)} ({(cbe * 100).toFixed(1)}%)</b></div>
          <div><span style={{ color: "var(--text-muted)" }}>Cluster ID:</span> <b style={{ color: "var(--text-primary)" }}>{clusterId !== null ? clusterId : "N/A"}</b></div>
          <div><span style={{ color: "var(--text-muted)" }}>MARS Status:</span> <b style={{ color: marsStatus === "FLAGGED" ? "var(--red)" : "var(--green)" }}>{marsStatus}</b></div>
          <div><span style={{ color: "var(--text-muted)" }}>MARS Reason:</span> <span style={{ color: "var(--text-secondary)" }}>{marsReason}</span></div>
        </div>
      </div>

      {/* Final decision */}
      <div style={{ background: isQuarantined ? "var(--red-tint)" : "var(--green-tint)", border: `1px solid ${isQuarantined ? "var(--red-border)" : "var(--green-border)"}`, borderRadius: 8, padding: 10 }}>
        <div style={{ fontSize: 11, fontWeight: "bold", color: statusBg, textTransform: "uppercase" }}>FINAL SECURITY ACTION</div>
        <div style={{ fontSize: 13, fontWeight: "bold", color: "var(--text-primary)", marginTop: 2 }}>
          {isQuarantined ? "QUARANTINED & ISOLATED" : "CLEARED FOR ROBUST AGGREGATION"}
        </div>
        <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
          Reason: {record.layer1_status === "FLAGGED" ? record.layer1_reason : marsReason}
        </div>
      </div>
    </div>
  );
};
