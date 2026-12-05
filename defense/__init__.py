"""
FedSanitize — Defense Engine Packages
=====================================
- Layer 1: Statistical Anomaly Detection (Norm, Cosine Sim, Output-Layer Cosine, MAD)
- Layer 2: MARS Backdoor Defense (Spectral BE, CBE, Wasserstein, K-WMeans)
- Layer 3: Robust Aggregation (Coordinate-wise Trimmed Mean)
- DeepSight: Deep Model Inspection (NEUPs, Threshold Exceedings, DDifs, HDBSCAN, PCI)
- FLTrust: Root-Dataset Trust Bootstrapping (ReLU Cosine + Magnitude Normalization)
- FLAME: HDBSCAN Majority Clustering + Adaptive Clipping + Adaptive DP Noising
"""

from .layer1_anomaly import Layer1AnomalyDetector, ClientSecurityResult
from .layer2_mars import MARSDetector
from .layer3_robust import coordinate_wise_trimmed_mean, Layer3RobustAggregator
from .deepsight import DeepSightDetector, DeepSightConfig
from .fltrust import FLTrustAggregator, FLTrustConfig
from .flame import FLAMEAggregator, FLAMEConfig

__all__ = [
    "Layer1AnomalyDetector",
    "ClientSecurityResult",
    "MARSDetector",
    "coordinate_wise_trimmed_mean",
    "Layer3RobustAggregator",
    "DeepSightDetector",
    "DeepSightConfig",
    "FLTrustAggregator",
    "FLTrustConfig",
    "FLAMEAggregator",
    "FLAMEConfig",
]
