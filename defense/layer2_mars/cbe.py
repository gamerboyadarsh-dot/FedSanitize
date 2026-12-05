"""
FedSanitize — MARS Step 3: Concentrated Backdoor Energy (CBE)
=============================================================
Extracts the top-κ% highest Backdoor Energy values from each layer and
concatenates them into the Concentrated Backdoor Energy (CBE) vector.

Reference: Wan et al., NeurIPS 2025 (arXiv:2509.20383), Eq. 4:
  CBE(F) = U_{l=1}^L TopK_{kappa%}({BE_i^(l)(F)}_{i=1}^{n_l})
"""

from __future__ import annotations
from typing import Dict, List, Tuple
import numpy as np


def extract_cbe(
    energies: np.ndarray,
    top_k_percent: float = 0.05,
    epsilon: float = 1e-8,
    normalize: bool = True,
) -> Tuple[np.ndarray, float]:
    """
    Extracts Concentrated Backdoor Energy (CBE) from a 1D array of energies.

    Parameters
    ----------
    energies : np.ndarray
        Array of filter/neuron energies.
    top_k_percent : float
        Fraction of top-energy neurons to extract (default: 0.05 = top 5%).
    epsilon : float
        Numerical stability constant.
    normalize : bool
        If True, normalizes the returned vector to sum to 1.0 (legacy API).
        If False, returns raw unnormalized top-k BE values (MARS paper Eq. 4).

    Returns
    -------
    Tuple[np.ndarray, float]
        (cbe_vector, concentration_ratio)
    """
    if len(energies) == 0:
        return np.array([1.0 if normalize else 0.0], dtype=np.float64), 1.0

    sorted_energies = np.sort(energies)[::-1]
    total_energy = float(np.sum(sorted_energies))

    k = max(1, int(round(len(sorted_energies) * top_k_percent)))
    k = min(k, len(sorted_energies))

    cbe_tail = sorted_energies[:k].copy()
    cbe_sum = float(np.sum(cbe_tail))

    concentration_ratio = cbe_sum / (total_energy + epsilon)

    if normalize:
        cbe_out = cbe_tail / (cbe_sum + epsilon)
    else:
        cbe_out = cbe_tail

    return cbe_out, concentration_ratio


def extract_multilayer_cbe(
    layer_energies: Dict[str, np.ndarray],
    top_k_percent: float = 0.05,
    epsilon: float = 1e-8,
) -> Tuple[np.ndarray, float]:
    """
    Implements MARS Eq. 4 exactly:
    Extracts Top-K% BE values from each layer separately and concatenates
    them into a single unnormalized 1D CBE vector.

    Returns
    -------
    Tuple[np.ndarray, float]
        (raw_cbe_vector, concentration_ratio)
    """
    if not layer_energies:
        return np.zeros(1, dtype=np.float64), 0.0

    cbe_parts: List[np.ndarray] = []
    total_energy = 0.0
    cbe_sum = 0.0

    for energies in layer_energies.values():
        if len(energies) == 0:
            continue
        total_energy += float(np.sum(energies))
        k = max(1, int(round(len(energies) * top_k_percent)))
        k = min(k, len(energies))
        top_vals = np.sort(energies)[::-1][:k]
        cbe_sum += float(np.sum(top_vals))
        cbe_parts.append(top_vals)

    if not cbe_parts:
        return np.zeros(1, dtype=np.float64), 0.0

    raw_cbe = np.concatenate(cbe_parts).astype(np.float64)
    concentration_ratio = cbe_sum / (total_energy + epsilon)
    return raw_cbe, concentration_ratio
