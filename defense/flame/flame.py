"""
FedSanitize — FLAME Implementation
====================================
Implements Nguyen et al., USENIX Security 2022 (Algorithm 1):
  1. Dynamic Model Filtering (§4.3.1):
     - Pairwise cosine distances over client models / updates
     - HDBSCAN with min_cluster_size = floor(n/2) + 1, min_samples = 1
     - Outliers (-1) rejected; majority cluster admitted
  2. Adaptive Clipping (§4.3.2):
     - S_t = median(e_1, ..., e_n) over ALL n updates (including rejected)
     - Clip admitted updates: W_c = G_{t-1} + (W_i - G_{t-1}) * min(1, S_t / e_i)
  3. Adaptive Noising (§4.3.2, §5.1, App. B.3):
     - Average clipped admitted updates -> G_t
     - Add Gaussian noise N(0, sigma^2) where sigma = lambda * S_t
       and lambda = (1 / epsilon) * sqrt(2 * ln(1.25 / delta)) (or direct noise_lambda)
"""

from __future__ import annotations
from dataclasses import dataclass
from typing import Dict, List, Any, Optional
import math
import numpy as np
import torch
import torch.nn.functional as F
from sklearn.cluster import HDBSCAN

try:
    from ...federated.client import ClientUpdate
    from ...federated.update_utils import flatten_state_dict
except (ImportError, ValueError):
    from federated.client import ClientUpdate
    from federated.update_utils import flatten_state_dict


@dataclass(frozen=True)
class FLAMEConfig:
    noise_lambda: Optional[float] = 0.001   # App. B.3: 0.001 for IC/NLP, 0.01 for NIDS
    dp_epsilon: float = 3705.0              # Used if noise_lambda is None
    dp_delta: float = 1e-5
    enable_noising: bool = True


class FLAMEAggregator:
    """
    FLAME (USENIX Security 2022) Filtering + Adaptive Clipping + Adaptive Noising.
    """
    def __init__(self, config: Optional[FLAMEConfig] = None):
        self.config = config if config is not None else FLAMEConfig()

    def aggregate(
        self,
        global_state: Dict[str, torch.Tensor],
        client_updates: List[ClientUpdate],
    ) -> Dict[str, Any]:
        n = len(client_updates)
        if n == 0:
            raise ValueError("FLAME received zero client updates.")

        client_ids = [u.client_id for u in client_updates]
        flat_updates = [flatten_state_dict(u.delta).float() for u in client_updates]

        # 1. Pairwise cosine distance matrix (Alg. 1 line 6)
        cos_dists = np.zeros((n, n), dtype=np.float64)
        for i in range(n):
            for j in range(i + 1, n):
                ni = float(torch.norm(flat_updates[i]).item())
                nj = float(torch.norm(flat_updates[j]).item())
                if ni > 1e-12 and nj > 1e-12:
                    sim = float(F.cosine_similarity(flat_updates[i].unsqueeze(0), flat_updates[j].unsqueeze(0)).item())
                    d = max(0.0, 1.0 - sim)
                else:
                    d = 1.0
                cos_dists[i, j] = d
                cos_dists[j, i] = d

        # 2. HDBSCAN with min_cluster_size = n // 2 + 1, min_samples = 1 (Alg. 1 line 7, §E)
        if n >= 3:
            min_cs = max(2, n // 2 + 1)
            clusterer = HDBSCAN(
                min_cluster_size=min_cs,
                min_samples=1,
                metric="precomputed",
                allow_single_cluster=True,
            )
            labels = clusterer.fit_predict(cos_dists)
        else:
            labels = np.zeros(n, dtype=int)

        # Admitted models: non-noise points (if all -1, fallback to all)
        admitted_indices = [i for i, lbl in enumerate(labels) if lbl != -1]
        if not admitted_indices:
            admitted_indices = list(range(n))
        rejected_indices = [i for i in range(n) if i not in admitted_indices]

        # 3. Adaptive Clipping bound S_t = median(e_1, ..., e_n) across ALL n updates (Alg. 1 lines 8-9)
        all_norms = [u.update_norm for u in client_updates]
        s_t = float(np.median(all_norms)) if all_norms else 1.0

        # Clip admitted updates and average (Alg. 1 lines 10-12)
        agg_delta: Dict[str, torch.Tensor] = {
            k: torch.zeros_like(v, dtype=torch.float32)
            for k, v in global_state.items()
        }

        for idx in admitted_indices:
            u = client_updates[idx]
            e_i = u.update_norm
            gamma = min(1.0, s_t / e_i) if e_i > 1e-12 else 1.0
            for k, v in u.delta.items():
                if k in agg_delta:
                    agg_delta[k] += (v.float() * gamma).to(agg_delta[k].device)

        num_admitted = len(admitted_indices)
        for k in agg_delta:
            agg_delta[k] /= float(num_admitted)

        # 4. Adaptive Noising (Alg. 1 lines 13-14)
        if self.config.noise_lambda is not None:
            lam = self.config.noise_lambda
        else:
            lam = (1.0 / self.config.dp_epsilon) * math.sqrt(2.0 * math.log(1.25 / self.config.dp_delta))
        sigma = lam * s_t

        new_global_state: Dict[str, torch.Tensor] = {}
        for k, param in global_state.items():
            updated = param.float() + agg_delta[k].to(param.device)
            if self.config.enable_noising and sigma > 0.0 and param.is_floating_point():
                noise = torch.randn_like(updated) * sigma
                updated = updated + noise
            new_global_state[k] = updated.to(dtype=param.dtype, device=param.device)

        results = {
            client_ids[i]: {
                "client_id": client_ids[i],
                "cluster_id": int(labels[i]),
                "update_norm": float(all_norms[i]),
                "status": "FLAGGED" if i in rejected_indices else "PASS",
                "reason": "FLAME_HDBSCAN_OUTLIER" if i in rejected_indices else "FLAME_MAJORITY_CLUSTER",
            }
            for i in range(n)
        }

        return {
            "updated_global_state": new_global_state,
            "trusted_clients": [client_ids[i] for i in admitted_indices],
            "quarantined_clients": [client_ids[i] for i in rejected_indices],
            "clipping_bound": s_t,
            "noise_sigma": sigma,
            "cosine_distance_matrix": cos_dists,
            "results": results,
        }
