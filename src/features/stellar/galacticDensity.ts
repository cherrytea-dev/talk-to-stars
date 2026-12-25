import { Color, Vector3 } from "three/webgpu";

import { getGalacticCentrePosition } from "../cosmos/galacticReference";
import { galacticCartesianParsecsToDisplay } from "./coordinates";

export interface GalacticDensityModel {
  positions: Float32Array;
  colors: Float32Array;
  sampleCount: number;
  description: string;
}

export interface GalactocentricDensityModel {
  positionsParsecs: Float32Array;
  colors: Float32Array;
  sampleCount: number;
  description: string;
}

const DISK_SCALE_LENGTH_PC = 2_600;
const THIN_DISK_SCALE_HEIGHT_PC = 300;
const DISK_RADIUS_PC = 16_000;
const BAR_HALF_LENGTH_PC = 4_200;
const ARM_START_RADIUS_PC = 2_800;
const ARM_PITCH_RADIANS = (12 * Math.PI) / 180;
const BAR_ANGLE_RADIANS = (27 * Math.PI) / 180;

/**
 * A deterministic, derived density context for orientation at L4.
 * These particles are model samples, not individual catalogue stars.
 */
export function createGalacticDensityModel(sampleCount = 24_000): GalacticDensityModel {
  const model = createGalactocentricDensityModel(sampleCount);
  const positions = new Float32Array(model.sampleCount * 3);
  const output = new Vector3();
  const galacticCentre = getGalacticCentrePosition();

  for (let index = 0; index < model.sampleCount; index += 1) {
    const offset = index * 3;
    galacticCartesianParsecsToDisplay(
      -model.positionsParsecs[offset],
      model.positionsParsecs[offset + 1],
      model.positionsParsecs[offset + 2],
      output,
    ).add(galacticCentre);
    positions.set([output.x, output.y, output.z], offset);
  }

  return {
    positions,
    colors: model.colors,
    sampleCount: model.sampleCount,
    description: model.description,
  };
}

/**
 * The same deterministic model in a centre-relative Galactic frame. Visual Lab
 * uses this form so the production density treatment can be compared face-on
 * without duplicating its morphology or enormous world-space coordinates.
 */
export function createGalactocentricDensityModel(sampleCount = 24_000): GalactocentricDensityModel {
  const count = Math.max(0, Math.floor(sampleCount));
  const positionsParsecs = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const random = mulberry32(0x4d574c34);

  for (let index = 0; index < count; index += 1) {
    const component = random();
    const bulge = component < 0.14;
    const bar = !bulge && component < 0.24;
    let galactocentricX: number;
    let galactocentricY: number;
    let z: number;

    if (bulge) {
      const radius = Math.min(3_200, -Math.log(Math.max(1e-8, 1 - random())) * 620);
      const azimuth = random() * Math.PI * 2;
      const vertical = (random() * 2 - 1) * radius * 0.58;
      const planar = Math.sqrt(Math.max(0, radius * radius - vertical * vertical));
      galactocentricX = Math.cos(azimuth) * planar;
      galactocentricY = Math.sin(azimuth) * planar;
      z = vertical;
    } else if (bar) {
      // The Milky Way is barred: a broad central population connects the
      // bulge to the inner ends of the spiral pattern. This is deliberately a
      // statistical density component, not a catalogue of individual stars.
      const along = gaussian(random) * BAR_HALF_LENGTH_PC * 0.46;
      const across = gaussian(random) * 520;
      galactocentricX = Math.cos(BAR_ANGLE_RADIANS) * along - Math.sin(BAR_ANGLE_RADIANS) * across;
      galactocentricY = Math.sin(BAR_ANGLE_RADIANS) * along + Math.cos(BAR_ANGLE_RADIANS) * across;
      z = gaussian(random) * 220;
    } else {
      const radius = sampleTruncatedExponentialDiskRadius(random, DISK_SCALE_LENGTH_PC);
      const baseAngle = random() * Math.PI * 2;
      // A logarithmic four-arm overdensity supplies the approximate morphology
      // commonly used for Milky Way orientation. A broad inter-arm population
      // prevents the reconstruction from becoming a four-bladed "fan" and
      // makes its statistical nature visible.
      const arm = Math.floor(random() * 4);
      const armAngle =
        BAR_ANGLE_RADIANS +
        arm * (Math.PI / 2) +
        Math.log(Math.max(radius, ARM_START_RADIUS_PC) / ARM_START_RADIUS_PC) /
          Math.tan(ARM_PITCH_RADIANS);
      const armWeight = radius >= ARM_START_RADIUS_PC && random() < 0.48;
      const azimuth = armWeight
        ? armAngle + gaussian(random) * (0.1 + 0.12 * (radius / DISK_RADIUS_PC))
        : baseAngle;
      galactocentricX = Math.cos(azimuth) * radius;
      galactocentricY = Math.sin(azimuth) * radius;
      z = gaussian(random) * THIN_DISK_SCALE_HEIGHT_PC;
    }

    positionsParsecs.set([galactocentricX, galactocentricY, z], index * 3);

    const tint =
      bulge || bar
        ? new Color("#ffd2a0").lerp(new Color("#ff9c68"), random() * 0.35)
        : new Color("#d9e5ff").lerp(new Color("#fff2d2"), random() * 0.68);
    colors.set([tint.r, tint.g, tint.b], index * 3);
  }

  return {
    positionsParsecs,
    colors,
    sampleCount: count,
    description:
      "Derived Milky Way density context: exponential thin disk, central bulge and bar, plus a broad logarithmic four-arm overdensity; particles are not catalogue stars.",
  };
}

function sampleTruncatedExponentialDiskRadius(random: () => number, scaleLength: number) {
  for (;;) {
    // Gamma(k=2) has density proportional to R·exp(-R/h), matching an
    // exponential surface-density disk after accounting for annulus area.
    const radius =
      -Math.log(Math.max(1e-8, 1 - random())) * scaleLength -
      Math.log(Math.max(1e-8, 1 - random())) * scaleLength;
    if (radius <= DISK_RADIUS_PC) return radius;
  }
}

function gaussian(random: () => number) {
  const left = Math.max(random(), 1e-8);
  return Math.sqrt(-2 * Math.log(left)) * Math.cos(2 * Math.PI * random());
}

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}
