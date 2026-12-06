"""
FedSanitize — Side-by-Side Defense Benchmark Tests
==================================================
Verifies BenchmarkService across FedAvg, Hybrid, MARS, DeepSight, FLTrust, and FLAME.
"""

import os
import sys
from dataclasses import replace
import torch
from torch.utils.data import TensorDataset

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from config import DEFAULT_CONFIG
from models.cnn import SmallCNN
from federated.client import FLClient
from attacks import TriggeredTestDataset
from services.benchmark_service import BenchmarkService, compute_cad


def test_compute_cad_formula():
    """CAD = (ACC + (1 - ASR) + TPR + (1 - FPR)) / 4 * 100."""
    assert compute_cad(100.0, 0.0, 100.0, 0.0) == 100.0
    assert compute_cad(0.0, 100.0, 0.0, 100.0) == 0.0
    assert abs(compute_cad(85.0, 10.0, 100.0, 0.0) - 93.75) < 1e-6


def test_benchmark_service_all_modes():
    """BenchmarkService evaluates all 6 modes on identical client updates."""
    torch.manual_seed(42)
    x = torch.randn(120, 1, 28, 28)
    y = torch.randint(0, 10, (120,))
    ds = TensorDataset(x, y)
    triggered = TriggeredTestDataset(ds, target_class=0, trigger_size=4)

    clients = [FLClient(client_id=i, dataset=TensorDataset(x[i * 20:(i + 1) * 20], y[i * 20:(i + 1) * 20])) for i in range(5)]
    clients[4].is_malicious = True
    clients[4].attack_type = "SIGN_FLIPPING"

    cfg = replace(
        DEFAULT_CONFIG,
        federated=replace(DEFAULT_CONFIG.federated, num_clients=5, local_epochs=1, local_batch_size=10),
        deepsight=replace(DEFAULT_CONFIG.deepsight, ddif_samples=16),
        fltrust=replace(DEFAULT_CONFIG.fltrust, root_dataset_size=20, root_epochs=1),
    )

    model = SmallCNN()
    svc = BenchmarkService(config=cfg)
    res = svc.run_benchmark(
        clients=clients,
        initial_global_state=model.state_dict(),
        clean_test_dataset=ds,
        triggered_test_dataset=triggered,
        round_number=1,
    )

    assert res["total_clients"] == 5
    assert res["malicious_clients"] == 1
    assert len(res["results"]) == 6
    modes = [r["mode"] for r in res["results"]]
    assert modes == ["fedavg", "hybrid", "mars", "deepsight", "fltrust", "flame"]
    for entry in res["results"]:
        assert 0.0 <= entry["cad"] <= 100.0
        assert entry["runtime_ms"] >= 0.0
