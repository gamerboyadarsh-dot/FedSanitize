"""
FedSanitize — MARS Step 1: Layer Selection
===========================================
Identifies and extracts the target representation-bearing layers from client
models for backdoor energy analysis.

Reference: Wan et al., NeurIPS 2025 (arXiv:2509.20383), Sec. 4.4 & Appendix J.
Extracts BE across all convolutional and normalization layers (and linear layers
when convolutional layers are absent or when include_fc=True).
"""

from __future__ import annotations
from typing import Dict, List, Optional
import torch
import logging

logger = logging.getLogger("FedSanitize.MARS.LayerSelection")


def select_target_layers(
    state_dict: Dict[str, torch.Tensor],
    configured_layers: Optional[List[str]] = None,
    include_fc: bool = False,
) -> List[str]:
    """
    Selects layers for MARS backdoor energy analysis.

    Per MARS (Wan et al., NeurIPS 2025, Appendix J), BE is computed across
    all convolutional and batch-normalization layers (optionally including
    fully connected layers).
    """
    if configured_layers:
        valid_keys = [k for k in configured_layers if k in state_dict]
        if valid_keys:
            return valid_keys
        logger.warning(
            f"None of configured_layers {configured_layers} found in state_dict. "
            f"Falling back to automatic layer selection."
        )

    # Select all 2D/4D convolutional weight layers and BN weights
    conv_bn_keys = [
        k for k, v in state_dict.items()
        if (
            ("conv" in k.lower() and "weight" in k.lower() and v.ndim >= 2)
            or ("bn" in k.lower() and "weight" in k.lower() and v.ndim == 1)
        )
    ]

    if include_fc:
        fc_keys = [
            k for k, v in state_dict.items()
            if ("fc" in k.lower() or "linear" in k.lower()) and "weight" in k.lower() and v.ndim == 2
        ]
        conv_bn_keys.extend([k for k in fc_keys if k not in conv_bn_keys])

    if conv_bn_keys:
        return conv_bn_keys

    # Fallback to linear layers (e.g. MLP / ViT)
    fc_keys = [
        k for k, v in state_dict.items()
        if ("fc" in k.lower() or "linear" in k.lower()) and "weight" in k.lower() and v.ndim == 2
    ]
    if fc_keys:
        return fc_keys

    # Fallback to any 2D+ floating point weight
    candidate_keys = [
        k for k, v in state_dict.items()
        if "weight" in k.lower() and v.ndim >= 2 and v.is_floating_point()
    ]
    if candidate_keys:
        return candidate_keys

    return [list(state_dict.keys())[0]]
