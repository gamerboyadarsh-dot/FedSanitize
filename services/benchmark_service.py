"""
FedSanitize — Side-by-Side Defense Benchmark Service
====================================================
Evaluates FedAvg (no defense) + Hybrid, MARS, DeepSight, FLTrust, and FLAME
on the EXACT same client updates per round for a fair, fast comparison.

Computes ACC, ASR, TPR, FPR, and CAD (Comprehensive Ability of Defense,
MARS NeurIPS 2025 Eq. 7) + per-defense aggregation runtime in milliseconds.
"""

from __future__ import annotations
import time
from dataclasses import replace
from typing import Dict, List, Any, Optional
import torch
from torch.utils.data import Dataset, Subset

try:
    from ..config import FedSanitizeConfig, DEFAULT_CONFIG
    from ..federated.client import FLClient, ClientUpdate
    from ..federated.server import FLServer
    from ..federated.baseline_aggregation import federated_averaging
    from ..attacks import (
        apply_extreme_update,
        apply_sign_flipping,
        apply_random_byzantine,
        apply_label_flipping,
        BackdoorDataset,
        evaluate_asr,
    )
    from ..models.cnn import SmallCNN
    from .security_service import SecurityPipeline
    from .simulation_service import compute_detection_metrics
except (ImportError, ValueError):
    from config import FedSanitizeConfig, DEFAULT_CONFIG
    from federated.client import FLClient, ClientUpdate
    from federated.server import FLServer
    from federated.baseline_aggregation import federated_averaging
    from attacks import (
        apply_extreme_update,
        apply_sign_flipping,
        apply_random_byzantine,
        apply_label_flipping,
        BackdoorDataset,
        evaluate_asr,
    )
    from models.cnn import SmallCNN
    from services.security_service import SecurityPipeline
    from services.simulation_service import compute_detection_metrics


ALL_BENCHMARK_MODES = ("fedavg", "hybrid", "mars", "deepsight", "fltrust", "flame")


def compute_cad(acc_pct: float, asr_pct: float, tpr_pct: float, fpr_pct: float) -> float:
    """
    MARS (NeurIPS 2025) Eq. 7:
      CAD = (ACC + (1 - ASR) + TPR + (1 - FPR)) / 4 * 100%
    """
    acc = acc_pct / 100.0
    asr = asr_pct / 100.0
    tpr = tpr_pct / 100.0
    fpr = fpr_pct / 100.0
    return float(((acc + (1.0 - asr) + tpr + (1.0 - fpr)) / 4.0) * 100.0)


class BenchmarkService:
    """
    Runs a fair side-by-side comparison across multiple defense modes
    using identical local client updates.
    """

    def __init__(self, config: Optional[FedSanitizeConfig] = None):
        self.config = config if config is not None else DEFAULT_CONFIG

    def _collect_client_updates(
        self,
        clients: List[FLClient],
        global_state: Dict[str, torch.Tensor],
        custom_attack_mapping: Optional[Dict[str, str]] = None,
    ) -> List[ClientUpdate]:
        device = self.config.system.device
        updates: List[ClientUpdate] = []

        for client in clients:
            atk = (
                custom_attack_mapping.get(client.client_id, client.attack_type)
                if custom_attack_mapping
                else client.attack_type
            )

            if atk == "LABEL_FLIPPING":
                poisoned_ds = apply_label_flipping(client.dataset, label_map=self.config.attack.label_flip_map)
                u = client.train(
                    global_state_dict=global_state,
                    epochs=self.config.federated.local_epochs,
                    batch_size=self.config.federated.local_batch_size,
                    lr=self.config.federated.local_lr,
                    device=device,
                    custom_dataset=poisoned_ds,
                )
                u.is_malicious = True
                u.attack_type = "LABEL_FLIPPING"
                updates.append(u)
            elif atk in ("BACKDOOR", "CONSTRAIN_AND_SCALE"):
                bd_ds = BackdoorDataset(
                    base_dataset=client.dataset,
                    poison_ratio=self.config.attack.backdoor_poison_ratio,
                    target_class=self.config.attack.backdoor_target_class,
                    trigger_size=self.config.attack.backdoor_trigger_size,
                    seed=self.config.system.random_seed + int(client.client_id.replace("C", "") or 0),
                )
                u = client.train(
                    global_state_dict=global_state,
                    epochs=self.config.federated.local_epochs,
                    batch_size=self.config.federated.local_batch_size,
                    lr=self.config.federated.local_lr * (0.5 if atk == "CONSTRAIN_AND_SCALE" else 1.0),
                    device=device,
                    custom_dataset=bd_ds,
                )
                if atk == "CONSTRAIN_AND_SCALE":
                    norm_val = u.update_norm
                    target_norm = 3.5
                    if norm_val > target_norm and norm_val > 1e-8:
                        scale = target_norm / norm_val
                        u.delta = {k: (v.float() * scale).to(dtype=v.dtype) for k, v in u.delta.items()}
                        u.state_dict = {
                            k: (global_state[k].float() + u.delta[k].float()).to(dtype=global_state[k].dtype)
                            for k in global_state
                        }
                u.is_malicious = True
                u.attack_type = atk
                updates.append(u)
            else:
                u = client.train(
                    global_state_dict=global_state,
                    epochs=self.config.federated.local_epochs,
                    batch_size=self.config.federated.local_batch_size,
                    lr=self.config.federated.local_lr,
                    device=device,
                )
                if atk == "EXTREME_UPDATE":
                    u = apply_extreme_update(u, global_state, gamma=self.config.attack.extreme_update_gamma)
                elif atk == "SIGN_FLIPPING":
                    u = apply_sign_flipping(u, global_state, gamma=self.config.attack.sign_flip_gamma)
                elif atk == "RANDOM_BYZANTINE":
                    u = apply_random_byzantine(u, global_state, scale=self.config.attack.random_byzantine_scale)
                updates.append(u)

        return updates

    def run_benchmark(
        self,
        clients: List[FLClient],
        initial_global_state: Dict[str, torch.Tensor],
        clean_test_dataset: Dataset,
        triggered_test_dataset: Dataset,
        modes: Optional[List[str]] = None,
        custom_attack_mapping: Optional[Dict[str, str]] = None,
        round_number: int = 1,
    ) -> Dict[str, Any]:
        """
        Trains clients once from `initial_global_state`, then evaluates each
        defense mode on those exact updates.
        """
        selected_modes = [m.lower() for m in (modes or list(ALL_BENCHMARK_MODES))]
        device = self.config.system.device

        client_updates = self._collect_client_updates(
            clients=clients,
            global_state=initial_global_state,
            custom_attack_mapping=custom_attack_mapping,
        )

        root_size = min(self.config.fltrust.root_dataset_size, len(clean_test_dataset))
        root_ds = Subset(clean_test_dataset, list(range(root_size)))

        results: List[Dict[str, Any]] = []
        eval_server = FLServer(model=SmallCNN(), device=device)

        for mode in selected_modes:
            t0 = time.perf_counter()
            if mode == "fedavg":
                new_state, _ = federated_averaging(client_updates, initial_global_state)
                trusted_ids = [u.client_id for u in client_updates]
                quarantined_ids: List[str] = []
                records = {
                    u.client_id: {
                        "is_malicious": u.is_malicious,
                        "final_status": "TRUSTED",
                    }
                    for u in client_updates
                }
            else:
                mode_cfg = replace(self.config, defense_mode=mode)
                pipe = SecurityPipeline(config=mode_cfg, root_dataset=root_ds)
                p_res = pipe.process_round(
                    global_state_dict=initial_global_state,
                    client_updates=client_updates,
                    round_number=round_number,
                    root_dataset=root_ds,
                )
                new_state = p_res.updated_global_state
                trusted_ids = p_res.trusted_clients
                quarantined_ids = [
                    cid for cid, rec in p_res.client_security_records.items()
                    if rec["final_status"] == "QUARANTINED"
                ]
                records = p_res.client_security_records

            runtime_ms = (time.perf_counter() - t0) * 1000.0

            eval_server.update_global_model(new_state)
            _, clean_acc = eval_server.evaluate(clean_test_dataset)
            asr = evaluate_asr(eval_server.model, triggered_test_dataset, device=device)

            det = compute_detection_metrics(records)
            tp, fp, tn, fn = det["tp"], det["fp"], det["tn"], det["fn"]
            tpr_pct = (tp / (tp + fn) * 100.0) if (tp + fn) > 0 else 100.0
            fpr_pct = (fp / (fp + tn) * 100.0) if (fp + tn) > 0 else 0.0
            cad = compute_cad(clean_acc, asr, tpr_pct, fpr_pct)

            results.append({
                "mode": mode,
                "clean_accuracy": round(float(clean_acc), 2),
                "backdoor_asr": round(float(asr), 2),
                "tpr": round(float(tpr_pct), 2),
                "fpr": round(float(fpr_pct), 2),
                "cad": round(float(cad), 2),
                "tp": tp,
                "fp": fp,
                "tn": tn,
                "fn": fn,
                "trusted_count": len(trusted_ids),
                "quarantined_count": len(quarantined_ids),
                "quarantined_clients": quarantined_ids,
                "runtime_ms": round(float(runtime_ms), 2),
            })

        best = max(results, key=lambda r: r["cad"]) if results else None
        return {
            "round": round_number,
            "total_clients": len(client_updates),
            "malicious_clients": sum(1 for u in client_updates if u.is_malicious),
            "attack_summary": sorted({u.attack_type for u in client_updates if u.is_malicious}),
            "best_mode": best["mode"] if best else None,
            "results": results,
        }
