"""
FedSanitize — FLTrust Implementation
======================================
Implements Cao et al., NDSS 2021:
  1. Server maintains a clean root dataset D_0 and computes server update g_0.
  2. Trust Score (Eq. 2): TS_i = ReLU(cos(g_i, g_0)) = max(0, <g_i, g_0> / (||g_i|| ||g_0||))
  3. Magnitude Normalization (Eq. 3): g_bar_i = (||g_0|| / ||g_i||) * g_i
  4. Weighted Aggregation (Eq. 4): g = sum(TS_i * g_bar_i) / sum(TS_j)
  5. Global Update (Eq. 5): w <- w + g  (since delta = w_local - w_global = -eta * grad)
"""

from __future__ import annotations
from dataclasses import dataclass
from typing import Dict, List, Any, Optional, Tuple
import torch
import torch.nn as nn
import torch.nn.functional as F
from torch.utils.data import Dataset

try:
    from ...federated.client import ClientUpdate
    from ...federated.trainer import train_local_model
    from ...federated.update_utils import compute_delta, flatten_state_dict
    from ...models.cnn import SmallCNN
except (ImportError, ValueError):
    from federated.client import ClientUpdate
    from federated.trainer import train_local_model
    from federated.update_utils import compute_delta, flatten_state_dict
    from models.cnn import SmallCNN


@dataclass(frozen=True)
class FLTrustConfig:
    root_epochs: int = 5
    root_batch_size: int = 32
    root_lr: float = 0.02
    root_momentum: float = 0.9
    quarantine_zero_trust: bool = True  # Flag clients with TS_i <= 0.0 as quarantined


class FLTrustAggregator:
    """
    FLTrust (NDSS 2021) Root-Dataset Trust Bootstrapping Aggregator.
    """
    def __init__(
        self,
        root_dataset: Dataset,
        config: Optional[FLTrustConfig] = None,
        model_cls: type[nn.Module] = SmallCNN,
    ):
        self.root_dataset = root_dataset
        self.config = config if config is not None else FLTrustConfig()
        self.model_cls = model_cls

    def compute_server_update(
        self,
        global_state: Dict[str, torch.Tensor],
        device: str = "cpu",
    ) -> Dict[str, torch.Tensor]:
        """Trains server model on clean root dataset D_0 and returns delta g_0."""
        server_model = self.model_cls().to(device)
        server_model.load_state_dict(global_state)
        local_state, _ = train_local_model(
            model=server_model,
            dataset=self.root_dataset,
            epochs=self.config.root_epochs,
            batch_size=self.config.root_batch_size,
            lr=self.config.root_lr,
            momentum=self.config.root_momentum,
            device=device,
        )
        return compute_delta(local_state=local_state, global_state=global_state)

    def aggregate(
        self,
        global_state: Dict[str, torch.Tensor],
        client_updates: List[ClientUpdate],
        device: str = "cpu",
    ) -> Dict[str, Any]:
        """
        Executes FLTrust Equations 2-5 and returns updated global state + diagnostics.
        """
        if not client_updates:
            raise ValueError("FLTrust received zero client updates.")

        g0_delta = self.compute_server_update(global_state, device=device)
        g0_flat = flatten_state_dict(g0_delta).float()
        g0_norm = float(torch.norm(g0_flat).item())

        trust_scores: Dict[str, float] = {}
        cos_sims: Dict[str, float] = {}
        norm_scales: Dict[str, float] = {}
        quarantined: List[str] = []
        trusted: List[str] = []

        total_ts = 0.0
        agg_delta: Dict[str, torch.Tensor] = {
            k: torch.zeros_like(v, dtype=torch.float32)
            for k, v in global_state.items()
        }

        for u in client_updates:
            gi_flat = flatten_state_dict(u.delta).float()
            gi_norm = float(torch.norm(gi_flat).item())

            if gi_norm > 1e-12 and g0_norm > 1e-12:
                cos_i = float(F.cosine_similarity(gi_flat.unsqueeze(0), g0_flat.unsqueeze(0)).item())
                ts_i = max(0.0, cos_i)  # ReLU(c_i) (Eq. 2)
                scale_i = g0_norm / gi_norm  # ||g_0|| / ||g_i|| (Eq. 3)
            else:
                cos_i = 0.0
                ts_i = 0.0
                scale_i = 0.0

            cos_sims[u.client_id] = cos_i
            trust_scores[u.client_id] = ts_i
            norm_scales[u.client_id] = scale_i

            if ts_i > 0.0:
                trusted.append(u.client_id)
                total_ts += ts_i
                weight = ts_i * scale_i
                for k, v in u.delta.items():
                    if k in agg_delta:
                        agg_delta[k] += weight * v.float().to(agg_delta[k].device)
            else:
                if self.config.quarantine_zero_trust:
                    quarantined.append(u.client_id)
                else:
                    trusted.append(u.client_id)

        # Normalize by sum of trust scores (Eq. 4); fallback to g_0 if all TS_i == 0
        if total_ts > 1e-12:
            for k in agg_delta:
                agg_delta[k] /= total_ts
        else:
            for k in agg_delta:
                if k in g0_delta:
                    agg_delta[k] = g0_delta[k].float().to(agg_delta[k].device)

        new_global_state = {
            k: (global_state[k].float() + agg_delta[k]).to(dtype=global_state[k].dtype, device=global_state[k].device)
            for k in global_state
        }

        results = {
            u.client_id: {
                "client_id": u.client_id,
                "trust_score": trust_scores[u.client_id],
                "cosine_similarity": cos_sims[u.client_id],
                "norm_scale": norm_scales[u.client_id],
                "status": "FLAGGED" if u.client_id in quarantined else "PASS",
                "reason": "FLTRUST_ZERO_TRUST_SCORE" if u.client_id in quarantined else "FLTRUST_TRUSTED",
            }
            for u in client_updates
        }

        return {
            "updated_global_state": new_global_state,
            "trusted_clients": trusted,
            "quarantined_clients": quarantined,
            "trust_scores": trust_scores,
            "server_update_norm": g0_norm,
            "results": results,
        }
