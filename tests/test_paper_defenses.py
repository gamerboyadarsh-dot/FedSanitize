"""
FedSanitize — Verification Tests for MARS, DeepSight, FLTrust, and FLAME
========================================================================
Tests all four paper defenses and SecurityPipeline mode routing.
"""

import os
import sys
from dataclasses import replace
import numpy as np
import torch
from torch.utils.data import TensorDataset

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from config import DEFAULT_CONFIG
from models.cnn import SmallCNN
from federated.client import ClientUpdate
from defense.deepsight import DeepSightDetector, DeepSightConfig
from defense.deepsight.deepsight import compute_neups, compute_threshold_exceedings
from defense.fltrust import FLTrustAggregator, FLTrustConfig
from defense.flame import FLAMEAggregator, FLAMEConfig
from defense.layer2_mars import MARSDetector
from services.security_service import SecurityPipeline


def _make_cnn_update(
    client_id: str,
    base_state: dict,
    delta_scale: float = 0.01,
    sign: float = 1.0,
    concentrated_backdoor: bool = False,
    output_neuron_focus: int | None = None,
    seed: int = 0,
) -> ClientUpdate:
    rng = np.random.default_rng(seed)
    delta = {}
    new_state = {}
    for k, v in base_state.items():
        if not v.is_floating_point():
            delta[k] = torch.zeros_like(v)
            new_state[k] = v.clone()
            continue
        noise = torch.from_numpy(rng.normal(0.0, delta_scale, size=v.shape).astype(np.float32))
        if sign > 0:
            # Give benign clients a shared positive direction
            d = torch.full_like(v, delta_scale * 0.5) + noise * 0.2
        else:
            d = -torch.full_like(v, delta_scale * 0.5) + noise * 0.2

        if concentrated_backdoor and "conv" in k and "weight" in k:
            d[0:2] += 1.5
        if output_neuron_focus is not None and k == "fc2.weight":
            d.zero_()
            d[output_neuron_focus] = 1.0
        if output_neuron_focus is not None and k == "fc2.bias":
            d.zero_()
            d[output_neuron_focus] = 0.5

        delta[k] = d
        new_state[k] = v + d

    return ClientUpdate(
        client_id=client_id,
        state_dict=new_state,
        delta=delta,
        num_samples=100,
        is_malicious=(sign < 0 or concentrated_backdoor or output_neuron_focus is not None),
        attack_type="SYNTHETIC",
    )


def test_mars_spectral_and_majority_resilience():
    """MARS detects backdoor clients even when >50% of clients are malicious (Alg. 1)."""
    model = SmallCNN()
    base_state = model.state_dict()
    updates = [
        _make_cnn_update(f"B{i}", base_state, delta_scale=0.01, seed=i)
        for i in range(3)
    ] + [
        _make_cnn_update(f"M{i}", base_state, delta_scale=0.01, concentrated_backdoor=True, seed=100 + i)
        for i in range(4)  # >50% malicious!
    ]
    detector = MARSDetector()
    res = detector.analyze_updates(updates)
    suspects = set(res["backdoor_suspects"])
    assert suspects == {"M0", "M1", "M2", "M3"}, f"Expected all 4 malicious flagged, got {suspects}"


def test_deepsight_neups_te_and_filtering():
    """DeepSight detects homogeneous single-target updates via NEUPs + TE + PCI."""
    model = SmallCNN()
    base_state = model.state_dict()
    benign = [
        _make_cnn_update(f"C{i}", base_state, delta_scale=0.02, seed=i)
        for i in range(6)
    ]
    poisoned = [
        _make_cnn_update(f"P{i}", base_state, delta_scale=0.02, output_neuron_focus=0, seed=50 + i)
        for i in range(2)
    ]
    # Verify TE is low for focused updates and high for uniform updates
    neups_benign = compute_neups(base_state, benign[0].state_dict, "fc2.weight", "fc2.bias")
    neups_poison = compute_neups(base_state, poisoned[0].state_dict, "fc2.weight", "fc2.bias")
    assert compute_threshold_exceedings(neups_poison) < compute_threshold_exceedings(neups_benign)

    ds = DeepSightDetector(DeepSightConfig(ddif_samples=32))
    out = ds.filter_and_clip(base_state, benign + poisoned)
    assert "P0" in out["quarantined_clients"]
    assert "P1" in out["quarantined_clients"]
    assert len(out["accepted_updates"]) == 6


def test_fltrust_rejects_opposite_direction_and_normalizes_scale():
    """FLTrust assigns TS=0 to sign-flipped updates and normalizes magnitudes."""
    model = SmallCNN()
    base_state = model.state_dict()
    root_x = torch.randn(32, 1, 28, 28)
    root_y = torch.randint(0, 10, (32,))
    root_ds = TensorDataset(root_x, root_y)

    agg = FLTrustAggregator(root_dataset=root_ds, config=FLTrustConfig(root_epochs=1))
    g0 = agg.compute_server_update(base_state)

    # Create 3 aligned updates (same dir as g0) and 2 opposite updates (-10 * g0)
    updates = []
    for i in range(3):
        d = {k: v.clone() for k, v in g0.items()}
        st = {k: base_state[k] + d[k] for k in base_state}
        updates.append(ClientUpdate(f"B{i}", st, d, 100, False, "NONE"))
    for i in range(2):
        d = {k: (-10.0 * v) for k, v in g0.items()}
        st = {k: base_state[k] + d[k] for k in base_state}
        updates.append(ClientUpdate(f"M{i}", st, d, 100, True, "SIGN_FLIPPING"))

    out = agg.aggregate(base_state, updates)
    assert set(out["quarantined_clients"]) == {"M0", "M1"}
    assert set(out["trusted_clients"]) == {"B0", "B1", "B2"}


def test_flame_hdbscan_clipping_and_noising():
    """FLAME isolates directional outliers via HDBSCAN and clips to median norm."""
    model = SmallCNN()
    base_state = model.state_dict()
    benign = [
        _make_cnn_update(f"B{i}", base_state, delta_scale=0.02, seed=i)
        for i in range(6)
    ]
    outliers = [
        _make_cnn_update(f"M{i}", base_state, delta_scale=0.02, sign=-1.0, seed=200 + i)
        for i in range(2)
    ]
    flame = FLAMEAggregator(FLAMEConfig(noise_lambda=0.001, enable_noising=True))
    out = flame.aggregate(base_state, benign + outliers)
    assert "M0" in out["quarantined_clients"]
    assert "M1" in out["quarantined_clients"]
    assert out["noise_sigma"] > 0.0


def test_security_pipeline_all_modes():
    """SecurityPipeline runs cleanly across hybrid, mars, deepsight, fltrust, and flame."""
    model = SmallCNN()
    base_state = model.state_dict()
    updates = [
        _make_cnn_update(f"C{i}", base_state, delta_scale=0.02, seed=i)
        for i in range(5)
    ]
    root_ds = TensorDataset(torch.randn(32, 1, 28, 28), torch.randint(0, 10, (32,)))

    for mode in ("hybrid", "mars", "deepsight", "fltrust", "flame"):
        cfg = replace(
            DEFAULT_CONFIG,
            defense_mode=mode,
            deepsight=replace(DEFAULT_CONFIG.deepsight, ddif_samples=32),
        )
        pipe = SecurityPipeline(config=cfg, root_dataset=root_ds)
        res = pipe.process_round(base_state, updates, round_number=1)
        assert res.total_clients == 5
        assert len(res.updated_global_state) == len(base_state)
