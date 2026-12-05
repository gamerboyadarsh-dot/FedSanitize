"""
FedSanitize — MARS Step 2: Backdoor Energy (BE)
===============================================
Computes the Backdoor Energy (Lipschitz constant / spectral norm) of each
neuron/channel in the selected layers.

Reference: Wan et al., NeurIPS 2025 (arXiv:2509.20383), Eq. 3 & Appendix C:
  BE_k^(l)(F) = ||f_k^(l)||_Lip
For Linear layers: spectral norm of each output neuron's weight row (= L2 norm).
For Conv2d layers: spectral norm of each output filter reshaped to (in_channels, k_h * k_w)
  (or L2 norm when in_channels == 1).
For BatchNorm layers: |gamma / sqrt(running_var + eps)|.
"""

from __future__ import annotations
from typing import Dict, List
import numpy as np
import torch


def _spectral_norm_per_output_unit(tensor: torch.Tensor) -> List[float]:
    """
    Computes the Lipschitz constant (spectral norm) per output neuron/channel.
    """
    t = tensor.detach().float()
    if t.ndim == 4:
        # Conv2d: (out_channels, in_channels, k_h, k_w)
        out_c, in_c, kh, kw = t.shape
        if in_c == 1 or (kh * kw) == 1:
            # Matrix is effectively rank-1 per channel; spectral norm == L2 norm
            return torch.norm(t.view(out_c, -1), p=2, dim=1).cpu().numpy().tolist()
        # Reshape each output channel to (in_c, kh * kw) and take largest singular value
        mat = t.view(out_c, in_c, kh * kw)
        svals = torch.linalg.svdvals(mat)  # shape: (out_c, min(in_c, kh*kw))
        return svals[:, 0].cpu().numpy().tolist()
    elif t.ndim == 2:
        # Linear: (out_features, in_features) -> per-neuron spectral norm is row L2 norm
        return torch.norm(t, p=2, dim=1).cpu().numpy().tolist()
    elif t.ndim >= 3:
        out_dim = t.shape[0]
        mat = t.view(out_dim, t.shape[1], -1)
        svals = torch.linalg.svdvals(mat)
        return svals[:, 0].cpu().numpy().tolist()
    else:
        return torch.abs(t).cpu().numpy().tolist()


def compute_filter_energies(
    params: Dict[str, torch.Tensor],
    target_layers: List[str],
) -> np.ndarray:
    """
    Computes per-neuron / per-channel Backdoor Energy (Lipschitz constant)
    across the specified layers of a model's state_dict (or delta).

    Parameters
    ----------
    params : Dict[str, torch.Tensor]
        Model state_dict (per MARS paper Eq. 3) or parameter tensor dict.
    target_layers : List[str]
        List of layer keys selected for energy inspection.

    Returns
    -------
    np.ndarray
        1D array of backdoor energies, one per output neuron/channel.
    """
    energies: List[float] = []

    for layer_key in target_layers:
        if layer_key not in params:
            continue

        tensor = params[layer_key].detach().float()

        # Handle BatchNorm weight using running_var if available
        if "bn" in layer_key.lower() and layer_key.endswith("weight") and tensor.ndim == 1:
            var_key = layer_key[:-len("weight")] + "running_var"
            if var_key in params:
                std = torch.sqrt(params[var_key].detach().float() + 1e-5)
                bn_lip = torch.abs(tensor / std)
                energies.extend(bn_lip.cpu().numpy().tolist())
                continue

        energies.extend(_spectral_norm_per_output_unit(tensor))

    if not energies:
        return np.zeros(1, dtype=np.float64)

    return np.array(energies, dtype=np.float64)


def compute_layerwise_energies(
    params: Dict[str, torch.Tensor],
    target_layers: List[str],
) -> Dict[str, np.ndarray]:
    """
    Computes Backdoor Energy per layer so CBE can extract Top-K% from each layer
    independently before concatenating (MARS Eq. 4).
    """
    layer_energies: Dict[str, np.ndarray] = {}
    for layer_key in target_layers:
        if layer_key not in params:
            continue
        arr = compute_filter_energies(params, [layer_key])
        layer_energies[layer_key] = arr
    return layer_energies
