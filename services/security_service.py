"""
FedSanitize — Central Security Pipeline Service
================================================
Supports 5 defense modes grounded in the research papers:
  - "hybrid" (default): Layer 1 (Norm/Cosine/Output-Cosine/MAD)
                        -> Layer 2 (MARS Spectral BE + CBE + K-WMeans)
                        -> Layer 3 (Coordinate-wise Trimmed Mean)
  - "mars"            : Pure MARS (Wan et al., NeurIPS 2025) + Trimmed Mean
  - "deepsight"       : DeepSight (Rieger et al., NDSS 2022) + FedAvg
  - "fltrust"         : FLTrust (Cao et al., NDSS 2021) root-dataset bootstrapping
  - "flame"           : FLAME (Nguyen et al., USENIX Security 2022)
"""

from __future__ import annotations
from dataclasses import dataclass, field
from typing import Dict, List, Any, Optional
import torch
from torch.utils.data import Dataset

try:
    from ..federated.client import ClientUpdate
    from ..federated.baseline_aggregation import federated_averaging
    from ..defense.layer1_anomaly import Layer1AnomalyDetector, ClientSecurityResult
    from ..defense.layer2_mars import MARSDetector
    from ..defense.layer3_robust import Layer3RobustAggregator
    from ..defense.deepsight import DeepSightDetector, DeepSightConfig
    from ..defense.fltrust import FLTrustAggregator, FLTrustConfig
    from ..defense.flame import FLAMEAggregator, FLAMEConfig
    from ..config import FedSanitizeConfig, DEFAULT_CONFIG
except (ImportError, ValueError):
    from federated.client import ClientUpdate
    from federated.baseline_aggregation import federated_averaging
    from defense.layer1_anomaly import Layer1AnomalyDetector, ClientSecurityResult
    from defense.layer2_mars import MARSDetector
    from defense.layer3_robust import Layer3RobustAggregator
    from defense.deepsight import DeepSightDetector, DeepSightConfig
    from defense.fltrust import FLTrustAggregator, FLTrustConfig
    from defense.flame import FLAMEAggregator, FLAMEConfig
    from config import FedSanitizeConfig, DEFAULT_CONFIG


@dataclass
class SecurityPipelineResult:
    """
    Encapsulates all results, telemetry, and per-client security diagnostics
    produced by the security firewall.
    """
    updated_global_state: Dict[str, torch.Tensor]
    total_clients: int
    round_number: int
    layer1_results: Dict[str, ClientSecurityResult]
    layer1_quarantined: List[str]
    mars_results: Dict[str, Dict[str, Any]]
    mars_quarantined: List[str]
    trusted_clients: List[str]
    aggregation_metadata: Dict[str, Any]
    security_summary: Dict[str, Any]
    client_security_records: Dict[str, Dict[str, Any]]
    distance_matrix: Any = None  # np.ndarray from MARS / DeepSight / FLAME


class SecurityPipeline:
    """
    Central security coordinator supporting hybrid, mars, deepsight, fltrust, and flame.
    """
    def __init__(
        self,
        config: Optional[FedSanitizeConfig] = None,
        root_dataset: Optional[Dataset] = None,
    ):
        self.config = config if config is not None else DEFAULT_CONFIG
        self.root_dataset = root_dataset
        self.layer1 = Layer1AnomalyDetector(config=self.config.layer1)
        self.layer2 = MARSDetector(config=self.config.mars)
        self.layer3 = Layer3RobustAggregator(config=self.config.aggregation)

    def _run_deepsight(
        self,
        global_state_dict: Dict[str, torch.Tensor],
        client_updates: List[ClientUpdate],
        round_number: int,
    ) -> SecurityPipelineResult:
        ds_cfg = DeepSightConfig(
            tau=self.config.deepsight.tau,
            ddif_samples=self.config.deepsight.ddif_samples,
            ddif_seeds=self.config.deepsight.ddif_seeds,
            threshold_factor=self.config.deepsight.threshold_factor,
            enable_clipping=self.config.deepsight.enable_clipping,
        )
        detector = DeepSightDetector(config=ds_cfg)
        ds_out = detector.filter_and_clip(
            global_state_dict,
            client_updates,
            device=self.config.system.device,
        )
        accepted = ds_out["accepted_updates"] or [client_updates[0]]
        new_state, agg_meta = federated_averaging(accepted, global_state_dict)
        agg_meta["method_used"] = "deepsight_fedavg"
        agg_meta["clipping_bound"] = ds_out["clipping_bound"]

        quarantined = set(ds_out["quarantined_clients"])
        trusted_ids = [u.client_id for u in accepted]
        l1_dummy: Dict[str, ClientSecurityResult] = {}
        records: Dict[str, Dict[str, Any]] = {}

        for u in client_updates:
            cid = u.client_id
            r = ds_out["results"][cid]
            is_q = cid in quarantined
            l1_dummy[cid] = ClientSecurityResult(
                client_id=cid,
                update_norm=float(u.update_norm),
                norm_score=0.0,
                cosine_similarity=1.0,
                anomaly_flag=is_q,
                reason=r["reason"],
                status=r["status"],
            )
            records[cid] = {
                "client_id": cid,
                "attack_type": u.attack_type,
                "is_malicious": u.is_malicious,
                "update_norm": float(u.update_norm),
                "cosine_similarity": 1.0,
                "layer1_status": "SKIPPED_DEEPSIGHT",
                "layer1_reason": "DeepSight mode active",
                "mars_cluster": r["cluster_id"],
                "mars_status": r["status"],
                "mars_reason": r["reason"],
                "final_status": "QUARANTINED" if is_q else "TRUSTED",
                "threshold_exceedings": r["threshold_exceedings"],
            }

        return SecurityPipelineResult(
            updated_global_state=new_state,
            total_clients=len(client_updates),
            round_number=round_number,
            layer1_results=l1_dummy,
            layer1_quarantined=[],
            mars_results=ds_out["results"],
            mars_quarantined=ds_out["quarantined_clients"],
            trusted_clients=trusted_ids,
            aggregation_metadata=agg_meta,
            security_summary={
                "round": round_number,
                "total_clients": len(client_updates),
                "layer1_blocked": 0,
                "mars_blocked": len(quarantined),
                "total_quarantined": len(quarantined),
                "trusted_count": len(trusted_ids),
                "aggregation_method": "deepsight_fedavg",
                "trim_count_applied": 0,
            },
            client_security_records=records,
            distance_matrix=ds_out["distance_matrix"],
        )

    def _run_fltrust(
        self,
        global_state_dict: Dict[str, torch.Tensor],
        client_updates: List[ClientUpdate],
        round_number: int,
        root_dataset: Optional[Dataset] = None,
    ) -> SecurityPipelineResult:
        ds = root_dataset if root_dataset is not None else self.root_dataset
        if ds is None:
            raise ValueError("FLTrust mode requires a clean root_dataset.")

        flt_cfg = FLTrustConfig(
            root_epochs=self.config.fltrust.root_epochs,
            root_batch_size=self.config.fltrust.root_batch_size,
            root_lr=self.config.fltrust.root_lr,
            quarantine_zero_trust=self.config.fltrust.quarantine_zero_trust,
        )
        aggregator = FLTrustAggregator(root_dataset=ds, config=flt_cfg)
        flt_out = aggregator.aggregate(
            global_state_dict,
            client_updates,
            device=self.config.system.device,
        )
        quarantined = set(flt_out["quarantined_clients"])
        trusted_ids = flt_out["trusted_clients"]
        l1_dummy: Dict[str, ClientSecurityResult] = {}
        records: Dict[str, Dict[str, Any]] = {}

        for u in client_updates:
            cid = u.client_id
            r = flt_out["results"][cid]
            is_q = cid in quarantined
            l1_dummy[cid] = ClientSecurityResult(
                client_id=cid,
                update_norm=float(u.update_norm),
                norm_score=0.0,
                cosine_similarity=float(r["cosine_similarity"]),
                anomaly_flag=is_q,
                reason=r["reason"],
                status=r["status"],
            )
            records[cid] = {
                "client_id": cid,
                "attack_type": u.attack_type,
                "is_malicious": u.is_malicious,
                "update_norm": float(u.update_norm),
                "cosine_similarity": float(r["cosine_similarity"]),
                "layer1_status": r["status"],
                "layer1_reason": r["reason"],
                "mars_cluster": None,
                "mars_status": "SKIPPED_FLTRUST",
                "mars_reason": f"FLTrust TS={r['trust_score']:.3f}",
                "final_status": "QUARANTINED" if is_q else "TRUSTED",
                "trust_score": r["trust_score"],
            }

        return SecurityPipelineResult(
            updated_global_state=flt_out["updated_global_state"],
            total_clients=len(client_updates),
            round_number=round_number,
            layer1_results=l1_dummy,
            layer1_quarantined=flt_out["quarantined_clients"],
            mars_results=flt_out["results"],
            mars_quarantined=[],
            trusted_clients=trusted_ids,
            aggregation_metadata={
                "method_used": "fltrust",
                "server_update_norm": flt_out["server_update_norm"],
                "trim_count_applied": 0,
            },
            security_summary={
                "round": round_number,
                "total_clients": len(client_updates),
                "layer1_blocked": len(quarantined),
                "mars_blocked": 0,
                "total_quarantined": len(quarantined),
                "trusted_count": len(trusted_ids),
                "aggregation_method": "fltrust",
                "trim_count_applied": 0,
            },
            client_security_records=records,
            distance_matrix=None,
        )

    def _run_flame(
        self,
        global_state_dict: Dict[str, torch.Tensor],
        client_updates: List[ClientUpdate],
        round_number: int,
    ) -> SecurityPipelineResult:
        fl_cfg = FLAMEConfig(
            noise_lambda=self.config.flame.noise_lambda,
            dp_epsilon=self.config.flame.dp_epsilon,
            dp_delta=self.config.flame.dp_delta,
            enable_noising=self.config.flame.enable_noising,
        )
        aggregator = FLAMEAggregator(config=fl_cfg)
        fl_out = aggregator.aggregate(global_state_dict, client_updates)

        quarantined = set(fl_out["quarantined_clients"])
        trusted_ids = fl_out["trusted_clients"]
        l1_dummy: Dict[str, ClientSecurityResult] = {}
        records: Dict[str, Dict[str, Any]] = {}

        for u in client_updates:
            cid = u.client_id
            r = fl_out["results"][cid]
            is_q = cid in quarantined
            l1_dummy[cid] = ClientSecurityResult(
                client_id=cid,
                update_norm=float(u.update_norm),
                norm_score=0.0,
                cosine_similarity=1.0,
                anomaly_flag=is_q,
                reason=r["reason"],
                status=r["status"],
            )
            records[cid] = {
                "client_id": cid,
                "attack_type": u.attack_type,
                "is_malicious": u.is_malicious,
                "update_norm": float(u.update_norm),
                "cosine_similarity": 1.0,
                "layer1_status": "SKIPPED_FLAME",
                "layer1_reason": "FLAME mode active",
                "mars_cluster": r["cluster_id"],
                "mars_status": r["status"],
                "mars_reason": r["reason"],
                "final_status": "QUARANTINED" if is_q else "TRUSTED",
            }

        return SecurityPipelineResult(
            updated_global_state=fl_out["updated_global_state"],
            total_clients=len(client_updates),
            round_number=round_number,
            layer1_results=l1_dummy,
            layer1_quarantined=[],
            mars_results=fl_out["results"],
            mars_quarantined=fl_out["quarantined_clients"],
            trusted_clients=trusted_ids,
            aggregation_metadata={
                "method_used": "flame",
                "clipping_bound": fl_out["clipping_bound"],
                "noise_sigma": fl_out["noise_sigma"],
                "trim_count_applied": 0,
            },
            security_summary={
                "round": round_number,
                "total_clients": len(client_updates),
                "layer1_blocked": 0,
                "mars_blocked": len(quarantined),
                "total_quarantined": len(quarantined),
                "trusted_count": len(trusted_ids),
                "aggregation_method": "flame",
                "trim_count_applied": 0,
            },
            client_security_records=records,
            distance_matrix=fl_out["cosine_distance_matrix"],
        )

    def process_round(
        self,
        global_state_dict: Dict[str, torch.Tensor],
        client_updates: List[ClientUpdate],
        round_number: int = 1,
        root_dataset: Optional[Dataset] = None,
    ) -> SecurityPipelineResult:
        """
        Executes the configured defense pipeline.
        """
        total_clients = len(client_updates)
        if total_clients == 0:
            raise ValueError("Security pipeline received zero client updates.")

        mode = getattr(self.config, "defense_mode", "hybrid").lower()
        if mode == "deepsight":
            return self._run_deepsight(global_state_dict, client_updates, round_number)
        if mode == "fltrust":
            return self._run_fltrust(global_state_dict, client_updates, round_number, root_dataset=root_dataset)
        if mode == "flame":
            return self._run_flame(global_state_dict, client_updates, round_number)

        # Keep sub-components synced with config
        self.layer1.config = self.config.layer1
        self.layer2.config = self.config.mars
        self.layer3.config = self.config.aggregation

        # -------------------------------------------------------------------
        # LAYER 1: Statistical Anomaly Filter (skipped in pure "mars" mode)
        # -------------------------------------------------------------------
        if mode == "mars":
            l1_trusted = list(client_updates)
            l1_quarantined = []
            l1_results = {
                u.client_id: ClientSecurityResult(
                    client_id=u.client_id,
                    update_norm=float(u.update_norm),
                    norm_score=0.0,
                    cosine_similarity=1.0,
                    anomaly_flag=False,
                    reason="SKIPPED_MARS_MODE",
                    status="PASS",
                )
                for u in client_updates
            }
        else:
            l1_output = self.layer1.detect_anomalies(client_updates)
            l1_trusted = l1_output["trusted_updates"]
            l1_quarantined = l1_output["quarantined_clients"]
            l1_results = l1_output["results"]

        # -------------------------------------------------------------------
        # LAYER 2: MARS Backdoor Analysis (runs ONLY on Layer 1 survivors)
        # -------------------------------------------------------------------
        mars_output: Dict[str, Any] = {}
        mars_quarantined: List[str] = []
        mars_results: Dict[str, Dict[str, Any]] = {}
        mars_distance_matrix = None
        mars_trusted: List[ClientUpdate] = []

        if self.config.mars.enabled and len(l1_trusted) >= self.config.mars.min_clients_for_mars:
            mars_output = self.layer2.analyze_updates(l1_trusted)
            mars_trusted = mars_output["trusted_after_mars"]
            mars_quarantined = mars_output["backdoor_suspects"]
            mars_results = mars_output["mars_results"]
            mars_distance_matrix = mars_output["distance_matrix"]
        else:
            mars_trusted = l1_trusted
            for u in l1_trusted:
                mars_results[u.client_id] = {
                    "client_id": u.client_id,
                    "cluster_id": None,
                    "status": "PASS",
                    "reason": "MARS_SKIPPED (Insufficient surviving clients or disabled)",
                    "cbe_concentration_ratio": 0.0,
                    "is_backdoor_suspect": False,
                }

        # -------------------------------------------------------------------
        # LAYER 3: Robust Aggregation (runs ONLY on MARS survivors)
        # -------------------------------------------------------------------
        if not mars_trusted:
            fallback_u = l1_trusted[0] if l1_trusted else client_updates[0]
            mars_trusted = [fallback_u]

        new_global_state, agg_meta = self.layer3.aggregate(
            trusted_updates=mars_trusted,
            global_state_dict=global_state_dict,
        )

        trusted_ids = [u.client_id for u in mars_trusted]

        # -------------------------------------------------------------------
        # Build Per-Client Security Records
        # -------------------------------------------------------------------
        client_security_records: Dict[str, Dict[str, Any]] = {}

        for update in client_updates:
            cid = update.client_id
            l1_res = l1_results.get(cid)
            m_res = mars_results.get(cid)

            l1_status = l1_res.status if l1_res else "UNKNOWN"
            l1_reason = l1_res.reason if l1_res else "UNKNOWN"

            if cid in l1_quarantined:
                mars_cluster = None
                mars_status = "SKIPPED_L1_QUARANTINE"
                mars_reason = "Blocked at Layer 1; skipped MARS analysis"
                final_status = "QUARANTINED"
            elif cid in mars_quarantined:
                mars_cluster = m_res.get("cluster_id") if m_res else None
                mars_status = "FLAGGED"
                mars_reason = m_res.get("reason", "FLAGGED_BY_MARS") if m_res else "FLAGGED_BY_MARS"
                final_status = "QUARANTINED"
            else:
                mars_cluster = m_res.get("cluster_id") if m_res else None
                mars_status = "PASS"
                mars_reason = m_res.get("reason", "BENIGN") if m_res else "BENIGN"
                final_status = "TRUSTED"

            client_security_records[cid] = {
                "client_id": cid,
                "attack_type": update.attack_type,
                "is_malicious": update.is_malicious,
                "update_norm": float(update.update_norm),
                "cosine_similarity": float(l1_res.cosine_similarity if l1_res else 0.0),
                "layer1_status": l1_status,
                "layer1_reason": l1_reason,
                "mars_cluster": mars_cluster,
                "mars_status": mars_status,
                "mars_reason": mars_reason,
                "final_status": final_status,
            }

        security_summary = {
            "round": round_number,
            "total_clients": total_clients,
            "layer1_blocked": len(l1_quarantined),
            "mars_blocked": len(mars_quarantined),
            "total_quarantined": len(l1_quarantined) + len(mars_quarantined),
            "trusted_count": len(trusted_ids),
            "aggregation_method": agg_meta.get("method_used", "coordinate_trimmed_mean"),
            "trim_count_applied": agg_meta.get("trim_count_applied", 0),
        }

        return SecurityPipelineResult(
            updated_global_state=new_global_state,
            total_clients=total_clients,
            round_number=round_number,
            layer1_results=l1_results,
            layer1_quarantined=l1_quarantined,
            mars_results=mars_results,
            mars_quarantined=mars_quarantined,
            trusted_clients=trusted_ids,
            aggregation_metadata=agg_meta,
            security_summary=security_summary,
            client_security_records=client_security_records,
            distance_matrix=mars_distance_matrix,
        )
