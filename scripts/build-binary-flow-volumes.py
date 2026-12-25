"""Rebuild the two display volumes from the original snapshot files. Requires NumPy.
Usage: python scripts/build-binary-flow-volumes.py path/to/startup path/to/wind_00584
The input archive members, attribution and projection are documented in project/COMPACT_BINARY_CATALOG.md.
"""
import base64
import hashlib
import json
from pathlib import Path
import struct
import sys
import zlib

import numpy as np


def verified(path, sha):
    raw = Path(path).read_bytes()
    if hashlib.sha256(raw).hexdigest() != sha:
        raise ValueError(f"Unexpected snapshot at {path}")
    return raw


def in_pair_frame(points, origin, direction, span):
    delta = points - origin
    unit = direction / np.linalg.norm(direction)
    tangent = np.array([-unit[1], unit[0]])
    return np.column_stack((-delta[:, :2] @ unit, delta[:, 2], delta[:, :2] @ tangent)) / span


def fitdisk(path):
    raw = verified(path, "af67903da2c53596f529cb04f4bac2b89748404d801ac43cd6a675a7c4f88f4d")
    count, = struct.unpack_from("<I", raw)
    particles = np.frombuffer(raw, "<f4", count * 5, offset=4).reshape(-1, 5)
    outlines = np.frombuffer(raw, "<f4", offset=4 + count * 20).reshape(-1, 2)
    # Both outlines repeat their first vertex to close the curve.
    center = outlines[101:-1].mean(axis=0)
    direction = outlines[0] - center
    xyz = in_pair_frame(particles[:, :3], np.r_[center, 0], direction, np.linalg.norm(direction))
    return xyz, np.full(count, 0.011), particles[:, 4]


def phantom(path):
    raw = verified(path, "c36f9a3deca71d6c178de7f571792a2e90af68e59dfc77131deeab8ccf86efb6")
    offset = 1984  # end of tagged Phantom dump header for this version
    def record():
        nonlocal offset
        length, = struct.unpack_from("<I", raw, offset)
        if length != struct.unpack_from("<I", raw, offset + 4 + length)[0]:
            raise ValueError("Invalid Fortran record")
        value = memoryview(raw)[offset + 4:offset + length + 4]
        offset += length + 8
        return value
    gas, sinks = {}, {}
    while offset < len(raw):
        name = bytes(record()).decode().strip()
        data = record()
        if name in ("x", "y", "z", "h", "Reff", "u"):
            sink = len(data) == 16
            (sinks if sink else gas)[name] = np.frombuffer(data, "<f4" if name == "h" and not sink else "<f8")
    centers = np.column_stack([sinks[k] for k in "xyz"])
    points = np.column_stack([gas[k] for k in "xyz"])
    direction = (centers[0] - centers[1])[:2]
    span = np.linalg.norm(direction) - sinks["Reff"][0]
    active = gas["h"] > 0
    return in_pair_frame(points[active], centers[1], direction, span), gas["h"][active] * 0.55 / span, gas["u"][active]


def smooth(grid, sigmas):
    for axis, sigma in enumerate(sigmas):
        radius = max(1, int(np.ceil(3 * sigma)))
        x = np.arange(-radius, radius + 1)
        weights = np.exp(-0.5 * (x / sigma) ** 2)
        padding = [(0, 0)] * 3
        padding[axis] = (radius, radius)
        padded = np.pad(grid, padding)
        grid = np.zeros_like(grid)
        for i, weight in enumerate(weights / weights.sum()):
            section = [slice(None)] * 3
            section[axis] = slice(i, i + grid.shape[axis])
            grid += padded[tuple(section)] * weight
    return grid


def bake(name, snapshot, lower, upper, size, widths):
    xyz, sigma, thermal = snapshot
    shape = np.array(size)
    pitch = (np.array(upper) - lower) / shape
    # Cloud-in-cell deposition followed by a normalized kernel. Group similar
    # Phantom smoothing lengths so tenuous wind does not break into point noise.
    coords = (xyz - lower) / pitch - 0.5
    inside = ((coords >= -1) & (coords < shape)).all(axis=1)
    coords, sigma, thermal = coords[inside], sigma[inside], thermal[inside]
    thermal /= np.percentile(thermal, 99.5)
    groups = np.abs(np.log(sigma[:, None] / widths)).argmin(axis=1)
    density = np.zeros(size, dtype=np.float32)
    weighted_heat = np.zeros_like(density)
    for group, width in enumerate(widths):
        cells = coords[groups == group]
        heat = thermal[groups == group]
        base = np.floor(cells).astype(int)
        frac = cells - base
        grid = np.zeros_like(density)
        heat_grid = np.zeros_like(grid)
        for corners in np.ndindex(2, 2, 2):
            index = base + corners
            keep = ((index >= 0) & (index < shape)).all(axis=1)
            mass = np.where(corners, frac, 1 - frac).prod(axis=1)
            np.add.at(grid, tuple(index[keep].T), mass[keep])
            np.add.at(heat_grid, tuple(index[keep].T), mass[keep] * heat[keep])
        sigmas = np.maximum(0.55, width / pitch)
        density += smooth(grid, sigmas)
        weighted_heat += smooth(heat_grid, sigmas)
    # Log encoding retains tenuous parts of the stream and concentrates code
    # values near zero. Texture storage has x as its fastest varying axis.
    peak = np.percentile(density[density > 0], 99.95)
    encoded = np.uint8(np.rint(np.minimum(1, np.log1p(80 * density / peak) / np.log(81)) * 255))
    heat = np.uint8(np.rint(np.clip(weighted_heat / np.maximum(density, 1e-12), 0, 1) * 255))
    heat[encoded == 0] = 0
    rg = np.stack((encoded.T, heat.T), axis=-1)
    blob = base64.b64encode(zlib.compress(rg.tobytes(), 9)).decode()
    asset = dict(size=size, lower=lower, upper=upper, particles=len(xyz), samples=blob)
    dest = Path(__file__).resolve().parents[1] / "src/features/compact-objects/data/flow"
    (dest / (name + ".json")).write_text(json.dumps(asset, separators=(",", ":")) + "\n")
    print(name, len(xyz), len(coords), len(blob))


if __name__ == "__main__":
    bake("fitdisk-startup", fitdisk(sys.argv[1]), [-1.055, -.13, -.9], [.55, .13, .69],
         [208, 40, 196], np.array([.011]))
    bake("phantom-v10e00", phantom(sys.argv[2]), [-1.78, -.65, -1.15], [.95, .65, 1.15],
         [196, 80, 160], np.array([.009, .016, .029, .052, .095, .17]))
