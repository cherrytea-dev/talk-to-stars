"""Fit/check a display-only Hubble-to-SITELLE similarity registration.

Requires NumPy and Pillow. --apply writes calibration metadata, never the image
or gas samples. Default / --check verifies the current calibration against data.
"""
import hashlib
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
DESTINATION = ROOT / "src/features/cosmos/data/crabImageRegistration.json"
SIZE = 256
IMAGE = ROOT / "public/assets/supernova-remnants/crab-hubble.jpg"
GAS = ROOT / "public/assets/supernova-remnants/crab-sitelle.bin"
metadata = json.loads((GAS.parent / "crab-sitelle-manifest.json").read_text())
records = np.frombuffer(GAS.read_bytes(), offset=16, dtype=np.dtype([
    ("x", "<f4"), ("y", "<f4"), ("z", "<f4"), ("flux", "<f4"), ("index", "<u4"),
]))
# Canonical Hubble image centre, 6.41 arcminute field, adopted distance 2 kpc.
ra = (5 + 34 / 60 + 32.53 / 3600) * 15
dec = 22 + 54.87 / 3600
field = 4000 * math.tan(6.41 * math.pi / 21600)
c = math.cos(metadata["detectorRotationRadians"])
s = math.sin(metadata["detectorRotationRadians"])
west = -(metadata["sourceCentreRaDegrees"] - ra) * math.pi / 180 * math.cos(math.radians(dec)) * 2000
north = (metadata["sourceCentreDecDegrees"] - dec) * math.pi / 180 * 2000
x = (c * records["x"] - s * records["y"] + west) / field
y = (s * records["x"] + c * records["y"] + north) / field
weights = .12 + .88 * np.sqrt(np.clip(
    (records["flux"] - metadata["fluxLow"]) / (metadata["fluxHigh"] - metadata["fluxLow"]), 0, 1,
))
projection = np.histogram2d((.5 - y) * (SIZE - 1), (.5 + x) * (SIZE - 1),
                            bins=SIZE, range=[[0, SIZE], [0, SIZE]], weights=weights)[0]
frequency = np.fft.fftfreq(SIZE)
kernel = np.exp(-2 * math.pi ** 2 * 1.4 ** 2 * (frequency[:, None] ** 2 + frequency[None, :] ** 2))


def blur(array):
    return np.fft.ifft2(np.fft.fft2(array) * kernel).real


rgb = np.asarray(Image.open(IMAGE).resize((SIZE, SIZE), Image.Resampling.LANCZOS), dtype=float) / 255
# Emphasize common gas-line structure; suppress most blue continuum and stars.
photo = np.maximum(0, .7 * rgb[:, :, 0] + .3 * rgb[:, :, 1] - .4 * rgb[:, :, 2])
photo = blur(np.minimum(photo, np.quantile(photo, .995)))
photo_image = Image.fromarray(photo.astype(np.float32))
target = blur(np.minimum(projection, np.quantile(projection, .995)))
target -= target.mean()
target /= np.linalg.norm(target)
target_fft = np.fft.fft2(target)


def warp(scale, dx, dy):
    mid = (SIZE - 1) / 2
    return np.asarray(photo_image.transform((SIZE, SIZE), Image.Transform.AFFINE,
        (1 / scale, 0, mid - (mid + dx) / scale,
         0, 1 / scale, mid - (mid + dy) / scale), Image.Resampling.BILINEAR), dtype=float)


def score(parameters):
    image = warp(*parameters)
    image -= image.mean()
    return float(np.sum(image * target) / np.linalg.norm(image))


def fit():
    best = (-math.inf, np.array([1., 0., 0.]))
    shift = np.arange(SIZE)
    shift = np.where(shift <= SIZE // 2, shift, shift - SIZE)
    for scale in np.arange(.7, 1.161, .01):
        image = warp(scale, 0, 0)
        image -= image.mean()
        correlation = np.fft.ifft2(target_fft * np.conj(np.fft.fft2(image))).real / np.linalg.norm(image)
        correlation[np.abs(shift) > 32, :] = -math.inf
        correlation[:, np.abs(shift) > 32] = -math.inf
        iy, ix = np.unravel_index(np.argmax(correlation), correlation.shape)
        if correlation[iy, ix] > best[0]:
            best = (float(correlation[iy, ix]), np.array([scale, shift[ix], shift[iy]], dtype=float))
    parameters = best[1]
    value = score(parameters)
    steps = np.array([.002, .25, .25])
    for _ in range(6):
        for _ in range(60):
            proposals = []
            for axis in range(3):
                for direction in [-1, 1]:
                    candidate = parameters.copy()
                    candidate[axis] += direction * steps[axis]
                    proposals.append((score(candidate), candidate))
            candidate_value, candidate_parameters = max(proposals, key=lambda candidate: candidate[0])
            if candidate_value <= value + 1e-10:
                break
            value, parameters = candidate_value, candidate_parameters
        steps *= .5
    return parameters


baseline = score([1, 0, 0])
if "--apply" in sys.argv:
    parameters = fit()
    calibration = {
        "scale": round(float(parameters[0]), 8),
        "offsetField": [round(float(parameters[1] / (SIZE - 1)), 8), round(float(-parameters[2] / (SIZE - 1)), 8)],
        "rotationDegrees": 0,
        "sourceImageSha256": hashlib.sha256(IMAGE.read_bytes()).hexdigest(),
        "sourceGasSha256": hashlib.sha256(GAS.read_bytes()).hexdigest(),
        "method": "Global display scale and translation from common gas-line morphology; north-up orientation preserved. No gas-coordinate changes or per-filament deformation.",
        "analysisResolution": SIZE,
        "baselineCorrelation": baseline,
        "registeredCorrelation": score(parameters),
    }
    DESTINATION.write_text(json.dumps(calibration, indent=2) + "\n")
else:
    calibration = json.loads(DESTINATION.read_text())
assert hashlib.sha256(IMAGE.read_bytes()).hexdigest() == calibration["sourceImageSha256"]
assert hashlib.sha256(GAS.read_bytes()).hexdigest() == calibration["sourceGasSha256"]
parameters = [calibration["scale"], calibration["offsetField"][0] * (SIZE - 1), -calibration["offsetField"][1] * (SIZE - 1)]
registered = score(parameters)
assert registered > baseline + .2, f"Registration regressed: {baseline:.3f} -> {registered:.3f}"
print(f"Crab image registration: NCC {baseline:.3f} -> {registered:.3f}; scale {parameters[0]:.5f}")
