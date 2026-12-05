"""
FedSanitize — MARS Step 4: Pairwise Wasserstein Distance Matrix
==============================================================
Computes pairwise 1D Wasserstein-1 (Earth Mover's) distances between the
Concentrated Backdoor Energy (CBE) vectors of all clients.

Reference: Wan et al., NeurIPS 2025 (arXiv:2509.20383), Eq. 5.
"""

from __future__ import annotations
from typing import List, Optional
import numpy as np
from scipy.stats import wasserstein_distance


def compute_pairwise_wasserstein_matrix(
    cbe_distributions: List[np.ndarray],
    cbe_concentration_ratios: Optional[List[float]] = None,
    ratio_weight: float = 0.0,
) -> np.ndarray:
    """
    Constructs a symmetric N x N pairwise Wasserstein-1 distance matrix:
      D[i, j] = W_1(CBE_i, CBE_j) + ratio_weight * |ratio_i - ratio_j|

    Parameters
    ----------
    cbe_distributions : List[np.ndarray]
        List of 1D CBE vectors, one per client.
    cbe_concentration_ratios : Optional[List[float]]
        Optional concentration ratios (default ratio_weight=0.0 per MARS Eq. 5).
    ratio_weight : float
        Optional weight for concentration ratio difference.

    Returns
    -------
    np.ndarray
        Symmetric N x N distance matrix with zero diagonal.
    """
    n = len(cbe_distributions)
    dist_matrix = np.zeros((n, n), dtype=np.float64)

    for i in range(n):
        for j in range(i + 1, n):
            u = cbe_distributions[i]
            v = cbe_distributions[j]
            dist = float(wasserstein_distance(u, v))
            if cbe_concentration_ratios is not None and ratio_weight > 0.0:
                dist += ratio_weight * abs(cbe_concentration_ratios[i] - cbe_concentration_ratios[j])
            dist_matrix[i, j] = dist
            dist_matrix[j, i] = dist

    return dist_matrix
