"""
FedSanitize — DeepSight Defense Implementation
================================================
Implements Rieger et al., NDSS 2022:
  1. Feature Extraction:
     - Pairwise cosine distances of output-layer bias updates (Alg. 1 lines 9-15)
     - NEUPs: Normalized Update Energies of output-layer weights + bias (Eq. 7-8)
     - Threshold Exceedings (TE): homogeneity metric on NEUPs (Eq. 9-11)
     - DDifs: Division Differences across 3 random input seeds (Eq. 6)
  2. Classification:
     - Classification boundary = median(TE) / 2 (Alg. 1 lines 21-22)
  3. Clustering Ensemble (Alg. 2):
     - HDBSCAN on cosine distances, NEUPs, and 3 DDifs -> binary distance matrices
     - Average DDif matrices -> average with cosine & NEUP matrices -> final HDBSCAN
  4. Poisoned Cluster Identification (PCI, Alg. 1 lines 26-32):
     - Reject cluster if fraction of suspicious-labeled models >= tau (default 1/3)
  5. Dynamic L2-Norm Clipping (Eq. 12):
     - S = median(||W_i - G_t||_2) across ALL updates (including filtered)
"""

from __future__ import annotations
from dataclasses import dataclass, field
from typing import Dict, List, Any, Optional, Tuple
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from sklearn.cluster import HDBSCAN

try:
    from ...federated.client import ClientUpdate
    from ...federated.update_utils import flatten_state_dict, compute_l2_norm
    from ...models.cnn import SmallCNN
except (ImportError, ValueError):
    from federated.client import ClientUpdate
    from federated.update_utils import flatten_state_dict, compute_l2_norm
    from models.cnn import SmallCNN


@dataclass(frozen=True)
class DeepSightConfig:
    tau: float = 1.0 / 3.0                 # PCI suspicious-fraction threshold
    ddif_samples: int = 512                # Paper uses 20000; 512 is fast on CPU (configurable)
    ddif_seeds: Tuple[int, int, int] = (42, 43, 44)
    input_shape: Tuple[int, ...] = (1, 28, 28)
    threshold_factor: float = 0.01         # Eq. 10: max(0.01, 1/P)
    enable_clipping: bool = True


def _find_output_layer_keys(state_dict: Dict[str, torch.Tensor]) -> Tuple[str, Optional[str]]:
    """Finds the final linear layer weight and bias keys."""
    weight_keys = [
        k for k, v in state_dict.items()
        if "weight" in k.lower() and v.ndim == 2
    ]
    if not weight_keys:
        raise ValueError("DeepSight requires at least one 2D linear output layer weight.")
    w_key = weight_keys[-1]
    b_candidate = w_key[:-len("weight")] + "bias"
    b_key = b_candidate if b_candidate in state_dict else None
    return w_key, b_key


def compute_neups(
    global_state: Dict[str, torch.Tensor],
    local_state: Dict[str, torch.Tensor],
    w_key: str,
    b_key: Optional[str],
    eps: float = 1e-12,
) -> np.ndarray:
    """
    Computes Normalized Update Energies (NEUPs) per output neuron (Eq. 7 & 8):
      E_{t,k,i} = |b_{t,k,i} - b_{t,Gt,i}| + sum_h |w_{t,k,i,h} - w_{t,Gt,i,h}|
      C_{t,k,i} = E_{t,k,i}^2 / sum_j E_{t,k,j}^2
    """
    dw = torch.abs(local_state[w_key].float() - global_state[w_key].float())
    energy = dw.sum(dim=1)
    if b_key is not None and b_key in local_state and b_key in global_state:
        db = torch.abs(local_state[b_key].float() - global_state[b_key].float())
        energy = energy + db

    e_sq = energy.pow(2)
    denom = float(e_sq.sum().item())
    if denom <= eps:
        p = len(energy)
        return np.full(p, 1.0 / p, dtype=np.float64)
    neups = (e_sq / denom).cpu().numpy().astype(np.float64)
    return neups


def compute_threshold_exceedings(neups: np.ndarray, threshold_factor: float = 0.01) -> int:
    """
    Computes Threshold Exceedings (Eq. 9-11):
      xi_{t,k} = max(threshold_factor, 1/P) * max_i C_{t,k,i}
      TE_{t,k} = sum_i 1_{C_{t,k,i} > xi_{t,k}}
    """
    p = len(neups)
    if p == 0:
        return 0
    c_max = float(np.max(neups))
    xi = max(threshold_factor, 1.0 / p) * c_max
    return int(np.sum(neups > xi))


def compute_ddifs(
    global_state: Dict[str, torch.Tensor],
    local_states: List[Dict[str, torch.Tensor]],
    rand_inputs: torch.Tensor,
    model_cls: type[nn.Module] = SmallCNN,
    device: str = "cpu",
) -> np.ndarray:
    """
    Computes Division Differences (Eq. 6):
      DDif_{t,k,i} = (1 / N_samples) * sum_m f(s_m; W_{t,k})_i / f(s_m; G_t)_i
    """
    global_model = model_cls().to(device)
    global_model.load_state_dict(global_state)
    global_model.eval()

    x = rand_inputs.to(device)
    with torch.no_grad():
        g_probs = F.softmax(global_model(x), dim=1).clamp(min=1e-12)

    local_model = model_cls().to(device)
    ddifs: List[np.ndarray] = []
    for st in local_states:
        local_model.load_state_dict(st)
        local_model.eval()
        with torch.no_grad():
            l_probs = F.softmax(local_model(x), dim=1)
            ratio = (l_probs / g_probs).mean(dim=0)
            ddifs.append(ratio.cpu().numpy().astype(np.float64))

    return np.vstack(ddifs)


def _dists_from_clusters(labels: np.ndarray) -> np.ndarray:
    """
    Algorithm 2 DistsFromClust:
      0 if same non-noise cluster, 1 otherwise.
    """
    n = len(labels)
    mat = np.ones((n, n), dtype=np.float64)
    np.fill_diagonal(mat, 0.0)
    for i in range(n):
        for j in range(i + 1, n):
            if labels[i] != -1 and labels[i] == labels[j]:
                mat[i, j] = 0.0
                mat[j, i] = 0.0
    return mat


def _run_hdbscan(data_or_dist: np.ndarray, precomputed: bool = False) -> np.ndarray:
    n = data_or_dist.shape[0]
    if n < 2:
        return np.zeros(n, dtype=int)
    min_cs = max(2, min(2, n))
    clusterer = HDBSCAN(
        min_cluster_size=min_cs,
        min_samples=1,
        metric="precomputed" if precomputed else "euclidean",
        allow_single_cluster=True,
    )
    return clusterer.fit_predict(data_or_dist)


class DeepSightDetector:
    """
    DeepSight (NDSS 2022) Filtering + Clipping Defense.
    """
    def __init__(self, config: Optional[DeepSightConfig] = None, model_cls: type[nn.Module] = SmallCNN):
        self.config = config if config is not None else DeepSightConfig()
        self.model_cls = model_cls

    def filter_and_clip(
        self,
        global_state: Dict[str, torch.Tensor],
        client_updates: List[ClientUpdate],
        device: str = "cpu",
    ) -> Dict[str, Any]:
        n = len(client_updates)
        if n == 0:
            return {"accepted_updates": [], "quarantined_clients": [], "results": {}, "clipping_bound": 0.0}

        w_key, b_key = _find_output_layer_keys(global_state)
        client_ids = [u.client_id for u in client_updates]
        local_states = [u.state_dict for u in client_updates]

        # 1. Pairwise cosine distances on output-layer bias updates (or weights if no bias)
        bias_key = b_key if b_key is not None else w_key
        bias_updates = [
            (u.state_dict[bias_key].float() - global_state[bias_key].float()).flatten()
            for u in client_updates
        ]
        cosine_dists = np.zeros((n, n), dtype=np.float64)
        for i in range(n):
            for j in range(i + 1, n):
                ni = float(torch.norm(bias_updates[i]).item())
                nj = float(torch.norm(bias_updates[j]).item())
                if ni > 1e-12 and nj > 1e-12:
                    sim = float(F.cosine_similarity(bias_updates[i].unsqueeze(0), bias_updates[j].unsqueeze(0)).item())
                    d = max(0.0, 1.0 - sim)
                else:
                    d = 1.0
                cosine_dists[i, j] = d
                cosine_dists[j, i] = d

        # 2. NEUPs & Threshold Exceedings
        neups_list = [compute_neups(global_state, st, w_key, b_key) for st in local_states]
        neups_arr = np.vstack(neups_list)
        thresh_exds = np.array(
            [compute_threshold_exceedings(np_vec, self.config.threshold_factor) for np_vec in neups_list],
            dtype=np.float64,
        )

        # Classification (Alg. 1 lines 21-22)
        classificat_boundary = float(np.median(thresh_exds)) / 2.0
        labels_suspicious = (thresh_exds <= classificat_boundary).astype(int)

        # 3. DDifs across 3 seeds
        ddif_cluster_dists: List[np.ndarray] = []
        for seed in self.config.ddif_seeds:
            gen = torch.Generator().manual_seed(seed)
            rand_x = torch.randn((self.config.ddif_samples, *self.config.input_shape), generator=gen)
            ddif_vals = compute_ddifs(global_state, local_states, rand_x, model_cls=self.model_cls, device=device)
            ddif_lbls = _run_hdbscan(ddif_vals, precomputed=False)
            ddif_cluster_dists.append(_dists_from_clusters(ddif_lbls))

        merged_ddif_dists = np.mean(ddif_cluster_dists, axis=0)
        cos_lbls = _run_hdbscan(cosine_dists, precomputed=True)
        cos_clust_dists = _dists_from_clusters(cos_lbls)
        neup_lbls = _run_hdbscan(neups_arr, precomputed=False)
        neup_clust_dists = _dists_from_clusters(neup_lbls)

        merged_distances = (merged_ddif_dists + neup_clust_dists + cos_clust_dists) / 3.0
        final_clusters = _run_hdbscan(merged_distances, precomputed=True)

        # 4. Poisoned Cluster Identification (PCI, Alg. 1 lines 26-32)
        accepted_indices: List[int] = []
        rejected_indices: List[int] = []
        unique_c = set(final_clusters.tolist())

        for c_id in unique_c:
            members = [i for i, lbl in enumerate(final_clusters) if lbl == c_id]
            if c_id == -1:
                # Outliers evaluated individually by TE classifier
                for idx in members:
                    if labels_suspicious[idx] == 1:
                        rejected_indices.append(idx)
                    else:
                        accepted_indices.append(idx)
            else:
                frac_pos = float(np.sum(labels_suspicious[members])) / len(members)
                if frac_pos < self.config.tau:
                    accepted_indices.extend(members)
                else:
                    rejected_indices.extend(members)

        accepted_indices.sort()
        rejected_indices.sort()

        # 5. Dynamic L2-Norm Clipping (Eq. 12) using median over ALL updates
        all_norms = [u.update_norm for u in client_updates]
        clip_bound = float(np.median(all_norms)) if all_norms else 1.0

        accepted_updates: List[ClientUpdate] = []
        for idx in accepted_indices:
            u = client_updates[idx]
            if self.config.enable_clipping and u.update_norm > clip_bound and u.update_norm > 1e-12:
                scale = clip_bound / u.update_norm
                clipped_delta = {k: (v.float() * scale).to(dtype=v.dtype) for k, v in u.delta.items()}
                clipped_state = {
                    k: (global_state[k].float() + clipped_delta[k].float()).to(dtype=global_state[k].dtype)
                    for k in global_state
                }
                accepted_updates.append(ClientUpdate(
                    client_id=u.client_id,
                    state_dict=clipped_state,
                    delta=clipped_delta,
                    num_samples=u.num_samples,
                    is_malicious=u.is_malicious,
                    attack_type=u.attack_type,
                    metadata={**u.metadata, "deepsight_clipped": True, "clip_scale": scale},
                ))
            else:
                accepted_updates.append(u)

        quarantined_clients = [client_ids[idx] for idx in rejected_indices]
        results = {}
        for i, cid in enumerate(client_ids):
            is_rej = i in rejected_indices
            results[cid] = {
                "client_id": cid,
                "threshold_exceedings": int(thresh_exds[i]),
                "te_boundary": classificat_boundary,
                "te_suspicious": bool(labels_suspicious[i]),
                "cluster_id": int(final_clusters[i]),
                "status": "FLAGGED" if is_rej else "PASS",
                "reason": "DEEPSIGHT_POISONED_CLUSTER" if is_rej else "DEEPSIGHT_BENIGN",
            }

        return {
            "accepted_updates": accepted_updates,
            "quarantined_clients": quarantined_clients,
            "results": results,
            "clipping_bound": clip_bound,
            "distance_matrix": merged_distances,
        }
