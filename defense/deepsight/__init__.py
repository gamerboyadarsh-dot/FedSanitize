"""
DeepSight: Mitigating Backdoor Attacks in Federated Learning Through Deep Model Inspection
(Rieger et al., NDSS 2022)
"""

from .deepsight import DeepSightDetector, DeepSightConfig

__all__ = ["DeepSightDetector", "DeepSightConfig"]
