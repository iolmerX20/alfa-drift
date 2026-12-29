"""Rebuild or verify byte-identical APD5 companions to the original gzip GLBs."""
from pathlib import Path
import argparse
import gzip

from priora_pack import decode, pack

ROOT = Path(__file__).resolve().parents[1] / "public"
MODELS = [
    "art/works", "art/metro/service", "art/metro/tokyo", "art/metro/shinjuku",
    "fleet/Lowrider64-High",
    *(f"fleet/{name}-{level}" for name in ("Push", "Paws") for level in ("Low", "Medium", "High")),
]


def verify(write=False):
    for name in MODELS:
        src = ROOT / (name + ".glb.gz")
        dst = ROOT / (name + ".glb.pack")
        raw = gzip.decompress(src.read_bytes())
        payload = pack(raw) if write else dst.read_bytes()
        if decode(gzip.decompress(payload)) != raw or len(payload) >= src.stat().st_size:
            raise ValueError(f"{name} did not round-trip or shrink")
        if write:
            dst.write_bytes(payload)
        print(name, src.stat().st_size, len(payload))


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--write", action="store_true")
    verify(cli.parse_args().write)
