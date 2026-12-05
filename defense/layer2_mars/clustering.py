"""
FedSanitize — MARS Step 5: K-WMeans Clustering & Trust Decision
===============================================================
Implements K-WMeans (2-means clustering using 1D Wasserstein distance) and
MARS Algorithm 1 cluster selection:
  1. Partition CBEs into two clusters S1, S2 using K-WMeans.
  2. Compute cluster centers A1, A2.
  3. If Wass(A1, A2) < epsilon: all clients are benign (no quarantine).
  4. Else: preserve cluster with smaller L1 center norm ||A_k||_1 < ||A_j||_1
     (or larger cluster if selection_mode == "majority" for MARS*).

Reference: Wan et al., NeurIPS 2025 (arXiv:2509.20383), Sec. 4.5 & Alg. 1.
"""

from __future__ import annotations
from typing import Dict, List, Tuple, Optional, Any
import numpy as np
from scipy.stats import wasserstein_distance
import logging

logger = logging.getLogger("FedSanitize.MARS.Clustering")


def k_wmeans(
    cbes: List[np.ndarray],
    max_iter: int = 30,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    """
    Partitions CBE vectors into 2 clusters using 1D Wasserstein-1 distance
    (K-WMeans from MARS Sec. 4.5 & Alg. 1).

    Returns
    -------
    Tuple[np.ndarray, np.ndarray, np.ndarray]
        (labels, center_0, center_1)
    """
    n = len(cbes)
    data = np.vstack([np.asarray(c, dtype=np.float64) for c in cbes])

    # Deterministic initialization: pick the two farthest points by Wasserstein distance
    best_d = -1.0
    i0, i1 = 0, min(1, n - 1)
    for i in range(n):
        for j in range(i + 1, n):
            d = float(wasserstein_distance(data[i], data[j]))
            if d > best_d:
                best_d = d
                i0, i1 = i, j

    center_0 = data[i0].copy()
    center_1 = data[i1].copy()
    labels = np.zeros(n, dtype=int)

    for _ in range(max_iter):
        new_labels = np.zeros(n, dtype=int)
        for i in range(n):
            d0 = float(wasserstein_distance(data[i], center_0))
            d1 = float(wasserstein_distance(data[i], center_1))
            new_labels[i] = 0 if d0 <= d1 else 1

        # Prevent empty cluster
        if np.all(new_labels == 0) or np.all(new_labels == 1):
            break

        if np.array_equal(new_labels, labels):
            break

        labels = new_labels
        center_0 = np.mean(data[labels == 0], axis=0)
        center_1 = np.mean(data[labels == 1], axis=0)

    return labels, center_0, center_1


def cluster_and_classify(
    distance_matrix: np.ndarray,
    client_ids: List[str],
    cbe_concentration_ratios: List[float],
    min_separation_threshold: float = 0.03,
    num_clusters: int = 2,
    cbe_vectors: Optional[List[np.ndarray]] = None,
    selection_mode: str = "smaller_norm",
) -> Dict[str, Any]:
    """
    Clusters clients using K-WMeans (when cbe_vectors provided) or distance matrix
    and applies MARS Algorithm 1 cluster selection.

    Parameters
    ----------
    distance_matrix : np.ndarray
        N x N pairwise Wasserstein distance matrix.
    client_ids : List[str]
        List of client IDs.
    cbe_concentration_ratios : List[float]
        Concentration ratios per client (retained for telemetry/fallback).
    min_separation_threshold : float
        Inter-cluster Wasserstein threshold epsilon (default 0.03 per MARS Sec. 5.1).
    num_clusters : int
        Number of clusters (default 2).
    cbe_vectors : Optional[List[np.ndarray]]
        Raw unnormalized CBE vectors for K-WMeans (MARS Alg. 1).
    selection_mode : str
        "smaller_norm" (MARS Alg. 1) or "majority" (MARS* adaptive defense).
    """
    n = len(client_ids)
    if n < 3:
        return {
            "cluster_labels": {cid: 0 for cid in client_ids},
            "suspicious_cluster_id": None,
            "suspicious_client_ids": [],
            "trusted_client_ids": list(client_ids),
            "separation_score": 0.0,
            "decision_reason": "TOO_FEW_CLIENTS_FOR_MARS_CLUSTERING",
            "cluster_stats": {0: {"size": n, "mean_cbe_ratio": float(np.mean(cbe_concentration_ratios))}},
        }

    if cbe_vectors is not None and len(cbe_vectors) == n:
        labels, center_0, center_1 = k_wmeans(cbe_vectors)
        center_wass = float(wasserstein_distance(center_0, center_1))
        norm_0 = float(np.sum(np.abs(center_0)))
        norm_1 = float(np.sum(np.abs(center_1)))
    else:
        # Fallback if only distance_matrix was passed (e.g. unit test calling directly)
        from sklearn.cluster import AgglomerativeClustering
        clustering = AgglomerativeClustering(
            n_clusters=min(num_clusters, n),
            metric="precomputed",
            linkage="average",
        )
        labels = clustering.fit_predict(distance_matrix)
        c0_idx = np.where(labels == 0)[0]
        c1_idx = np.where(labels == 1)[0]
        if len(c0_idx) > 0 and len(c1_idx) > 0:
            center_wass = float(np.mean([distance_matrix[i, j] for i in c0_idx for j in c1_idx]))
        else:
            center_wass = 0.0
        norm_0 = float(np.mean([cbe_concentration_ratios[i] for i in c0_idx])) if len(c0_idx) > 0 else 0.0
        norm_1 = float(np.mean([cbe_concentration_ratios[i] for i in c1_idx])) if len(c1_idx) > 0 else 0.0

    cluster_stats: Dict[int, Dict[str, Any]] = {}
    for c_id in np.unique(labels):
        member_indices = np.where(labels == c_id)[0]
        member_cbe = [cbe_concentration_ratios[i] for i in member_indices]
        cluster_stats[int(c_id)] = {
            "size": len(member_indices),
            "members": [client_ids[i] for i in member_indices],
            "mean_cbe_ratio": float(np.mean(member_cbe)),
            "center_l1_norm": norm_0 if int(c_id) == 0 else norm_1,
            "indices": member_indices.tolist(),
        }

    if len(cluster_stats) < 2:
        return {
            "cluster_labels": {cid: int(lbl) for cid, lbl in zip(client_ids, labels)},
            "suspicious_cluster_id": None,
            "suspicious_client_ids": [],
            "trusted_client_ids": list(client_ids),
            "separation_score": 0.0,
            "decision_reason": "SINGLE_CLUSTER_IDENTIFIED",
            "cluster_stats": cluster_stats,
        }

    # MARS Algorithm 1 Lines 14-22:
    # If Wass(A1, A2) < epsilon: all clients are benign
    if center_wass < min_separation_threshold:
        return {
            "cluster_labels": {cid: int(lbl) for cid, lbl in zip(client_ids, labels)},
            "suspicious_cluster_id": None,
            "suspicious_client_ids": [],
            "trusted_client_ids": list(client_ids),
            "separation_score": center_wass,
            "decision_reason": (
                f"HOMOGENEOUS_BENIGN_CLUSTER (Wass(A1,A2)={center_wass:.4f} < {min_separation_threshold})"
            ),
            "cluster_stats": cluster_stats,
        }

    # Otherwise, select trusted cluster:
    # - "smaller_norm": preserve cluster with smaller ||A_k||_1 (MARS Alg. 1 on model weights)
    # - "majority": preserve larger cluster (MARS* adaptive defense)
    # - "concentration": preserve cluster with lower CBE concentration ratio (when operating on delta)
    if selection_mode == "majority":
        trusted_cluster_id = 0 if cluster_stats[0]["size"] >= cluster_stats[1]["size"] else 1
    elif selection_mode == "concentration":
        r0 = cluster_stats[0]["mean_cbe_ratio"]
        r1 = cluster_stats[1]["mean_cbe_ratio"]
        trusted_cluster_id = 0 if r0 <= r1 else 1
    else:
        trusted_cluster_id = 0 if norm_0 <= norm_1 else 1

    suspicious_cluster_id = 1 - trusted_cluster_id
    suspicious_client_ids = list(cluster_stats[suspicious_cluster_id]["members"])
    trusted_client_ids = list(cluster_stats[trusted_cluster_id]["members"])

    decision_reason = (
        f"ELEVATED_CBE_NORM (Cluster {suspicious_cluster_id} L1={max(norm_0, norm_1):.4f} "
        f"vs Cluster {trusted_cluster_id} L1={min(norm_0, norm_1):.4f}, Wass={center_wass:.4f})"
    )

    return {
        "cluster_labels": {cid: int(lbl) for cid, lbl in zip(client_ids, labels)},
        "suspicious_cluster_id": suspicious_cluster_id,
        "suspicious_client_ids": suspicious_client_ids,
        "trusted_client_ids": trusted_client_ids,
        "separation_score": center_wass,
        "decision_reason": decision_reason,
        "cluster_stats": cluster_stats,
    }
