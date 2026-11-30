"""Shared convolutional encoder with one binary head per face component.

Why a shared encoder
--------------------
Split 176 images eight ways and each module is left with roughly 22 training
images. Eight independent networks would each be fitting that from scratch and
would overfit immediately. One encoder trained on all of them, feeding eight
1-unit heads, lets the early convolutional filters (stroke edges, curvature,
stroke weight) be learned from the full dataset while each head only has to
learn "is this the shape I care about".

Shape handling
--------------
The encoder is fully convolutional and ends in a global average pool, so it
accepts any input height and width. That is what lets each module keep its own
canvas while still sharing weights.

Output semantics
----------------
Each head emits a single logit trained with BCE against a one-hot target, so
heads are independent sigmoids rather than a softmax. This is deliberate: at
inference a sketch may legitimately contain no ``more`` accessory, and a softmax
over the eight modules would force the probabilities to sum to one and make
"nothing matches" unrepresentable.
"""

from __future__ import annotations

import json
from dataclasses import asdict, dataclass
from pathlib import Path

import torch
from torch import nn

from . import registry


@dataclass
class EncoderConfig:
    """Architecture hyper-parameters, mirrored into ``ml/configs/shared.json``."""

    width: int = 16
    embed_dim: int = 128
    dropout: float = 0.35
    in_channels: int = 2
    stem_kernel: int = 5

    @classmethod
    def from_dict(cls, data: dict) -> "EncoderConfig":
        fields = {f for f in cls.__dataclass_fields__}
        return cls(**{k: v for k, v in data.items() if k in fields})


def _norm(channels: int) -> nn.GroupNorm:
    """GroupNorm, not BatchNorm.

    Batches here are single-module (each module has its own canvas, so tensors
    cannot be stacked across modules). BatchNorm would therefore normalise with
    one module's statistics during training and then apply pooled running
    statistics spanning all eight at eval. That train/eval mismatch is severe
    enough to destroy the signal: the network learns per-module normalisation
    during training and cannot reproduce it at inference.

    GroupNorm normalises per sample, so there is no cross-module contamination
    and no running statistics at all. It is also simply the better choice at
    this batch size.
    """
    groups = 8 if channels % 8 == 0 else 4 if channels % 4 == 0 else 1
    return nn.GroupNorm(groups, channels)


def _conv_block(
    in_ch: int, out_ch: int, kernel: int, stride: int = 1
) -> nn.Sequential:
    return nn.Sequential(
        nn.Conv2d(in_ch, out_ch, kernel, stride=stride, padding=kernel // 2, bias=False),
        _norm(out_ch),
        nn.ReLU(inplace=True),
    )


class SharedEncoder(nn.Module):
    """Small stride-8 CNN producing a fixed-length embedding.

    Kept deliberately small. With 176 images the binding constraint is sample
    count, not capacity; a wider net here memorises the training set and the
    validation macro-F1 plateaus while train accuracy climbs.
    """

    def __init__(self, cfg: EncoderConfig) -> None:
        super().__init__()
        w = cfg.width
        self.stem = _conv_block(cfg.in_channels, w, cfg.stem_kernel, stride=2)
        self.down1 = nn.Sequential(
            _conv_block(w, w, 3),
            _conv_block(w, 2 * w, 3, stride=2),
        )
        self.down2 = nn.Sequential(
            _conv_block(2 * w, 2 * w, 3),
            _conv_block(2 * w, 4 * w, 3, stride=2),
        )
        self.refine = _conv_block(4 * w, 4 * w, 3)
        self.pool = nn.AdaptiveAvgPool2d(1)
        self.dropout = nn.Dropout(cfg.dropout)
        self.project = nn.Linear(4 * w, cfg.embed_dim)
        self.cfg = cfg

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        x = self.stem(x)
        x = self.down1(x)
        x = self.down2(x)
        x = self.refine(x)
        x = self.pool(x).flatten(1)
        return self.project(self.dropout(x))


class ComponentHeads(nn.Module):
    """Encoder plus one independent binary head per module.

    Parameters
    ----------
    cfg:
        Encoder architecture.
    modules:
        Module names in head order. Defaults to the registry order, and the
        saved order is what gets restored at load time.
    """

    def __init__(self, cfg: EncoderConfig, modules: tuple[str, ...] | None = None) -> None:
        super().__init__()
        self.modules_order = tuple(modules or registry.MODULE_ORDER)
        self.cfg = cfg
        self.encoder = SharedEncoder(cfg)
        self.dropout = nn.Dropout(cfg.dropout)
        self.heads = nn.ModuleList(
            [nn.Linear(cfg.embed_dim, 1) for _ in self.modules_order]
        )
        self._init_weights()

    def _init_weights(self) -> None:
        for m in self.encoder.modules():
            if isinstance(m, nn.Conv2d):
                nn.init.kaiming_normal_(m.weight, mode="fan_out", nonlinearity="relu")
            elif isinstance(m, nn.GroupNorm):
                nn.init.ones_(m.weight)
                nn.init.zeros_(m.bias)
        for head in self.heads:
            nn.init.normal_(head.weight, std=0.01)
            nn.init.zeros_(head.bias)

    def embed(self, x: torch.Tensor) -> torch.Tensor:
        """Shared feature vector before any head."""
        return self.encoder(x)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        """Logits of shape ``(batch, n_modules)``."""
        z = self.dropout(self.encoder(x))
        return torch.cat([head(z) for head in self.heads], dim=1)

    # -- freezing, used when tuning a single head on a frozen encoder ---------

    def freeze_encoder(self) -> None:
        for p in self.encoder.parameters():
            p.requires_grad_(False)
        self.encoder.eval()

    def unfreeze_encoder(self) -> None:
        for p in self.encoder.parameters():
            p.requires_grad_(True)
        self.encoder.train()

    def head_parameters(self, index: int) -> list[nn.Parameter]:
        return list(self.heads[index].parameters())

    def n_parameters(self) -> dict[str, int]:
        enc = sum(p.numel() for p in self.encoder.parameters())
        heads = sum(p.numel() for h in self.heads for p in h.parameters())
        return {"encoder": enc, "heads": heads, "total": enc + heads}


def build_model(shared: dict | None = None) -> ComponentHeads:
    """Construct the model from ``ml/configs/shared.json`` plus overrides."""
    cfg_dict = dict(shared or registry.shared_config())
    encoder_section = cfg_dict.get("encoder", cfg_dict)
    return ComponentHeads(EncoderConfig.from_dict(encoder_section))


def save_checkpoint(
    path: str | Path,
    model: ComponentHeads,
    meta: dict | None = None,
) -> Path:
    """Write weights, architecture and module order to one file.

    The module order is saved because head ``i`` of a checkpoint loaded into a
    different order would silently mean a different face part. Loading checks
    it and refuses on mismatch.
    """
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "state_dict": model.state_dict(),
        "modules_order": list(model.modules_order),
        "encoder_config": asdict(model.cfg),
        "meta": meta or {},
    }
    torch.save(payload, path)
    sidecar = path.with_suffix(".config.json")
    sidecar.write_text(
        json.dumps(
            {
                "modules_order": list(model.modules_order),
                "encoder_config": asdict(model.cfg),
                "n_parameters": model.n_parameters(),
                "meta": meta or {},
            },
            indent=2,
        )
    )
    return path


def load_checkpoint(path: str | Path) -> tuple[ComponentHeads, dict]:
    """Load a checkpoint, verifying the module order matches the registry."""
    payload = torch.load(Path(path), map_location="cpu", weights_only=False)
    saved_order = tuple(payload["modules_order"])
    if saved_order != registry.MODULE_ORDER:
        raise ValueError(
            "checkpoint module order does not match the registry.\n"
            f"  checkpoint: {saved_order}\n"
            f"  registry:   {registry.MODULE_ORDER}\n"
            "Re-train, or regenerate the configs so the orders agree."
        )
    model = ComponentHeads(EncoderConfig(**payload["encoder_config"]), saved_order)
    model.load_state_dict(payload["state_dict"])
    model.eval()
    return model, payload.get("meta", {})
