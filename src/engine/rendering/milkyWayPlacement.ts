import { Matrix4, Quaternion, Vector3 } from "three/webgpu";

import { getGalacticCentrePosition } from "../../features/cosmos/galacticReference";
import {
  galacticCartesianParsecsToDisplay,
  PARSEC_DISPLAY_UNITS,
} from "../../features/stellar/coordinates";

/** Physical diameter declared by Gaia Sky's default-data Milky Way objects. */
export const GAIA_SKY_MILKY_WAY_DIAMETER_PARSECS = 26_000;
export const GAIA_SKY_MILKY_WAY_SOURCE_DIAMETER = 5.1;

/** Current observational estimate for the major bar's Sun-centre angle. */
export const MILKY_WAY_BAR_ANGLE_DEGREES = 27;

export interface GaiaSkyMilkyWayPlacement {
  orientation: Quaternion;
  sourceScale: Vector3;
}

/**
 * Converts Gaia Sky's normalized billboard coordinates into this renderer's
 * local Milky Way space. Gaia Sky applies the parent object's `size / 2`
 * uniformly to every raw axis; the volume-grid bounds do not participate in
 * billboard placement.
 */
export function gaiaSkyBillboardToSourcePosition(x: number, y: number, z: number) {
  const scale = GAIA_SKY_MILKY_WAY_SOURCE_DIAMETER * 0.5;
  return [x * scale, y * scale, z * scale] as const;
}

/**
 * Maps Gaia Sky's raw galaxy coordinates into the atlas display frame.
 *
 * Gaia Sky 3.9.2 maps each raw billboard `(x, y, z)` to `(-y, z, x)`
 * before applying its Galactic-to-equatorial matrix. In conventional Galactic
 * axes this means raw +X points away from the Sun, raw +Y points opposite
 * positive Galactic longitude, and raw +Z points north. The measured Sgr A*
 * direction supplies +X here so the model centre and the Sun-centre line are
 * coincident rather than separated by the small historical IAU-plane offset.
 */
export function getGaiaSkyMilkyWayPlacement(): GaiaSkyMilkyWayPlacement {
  const galacticX = getGalacticCentrePosition().normalize();
  const iauGalacticNorth = galacticCartesianParsecsToDisplay(0, 0, 1).normalize();
  const galacticZ = iauGalacticNorth
    .clone()
    .addScaledVector(galacticX, -iauGalacticNorth.dot(galacticX))
    .normalize();
  const galacticY = new Vector3().crossVectors(galacticZ, galacticX).normalize();
  const orientation = new Quaternion().setFromRotationMatrix(
    new Matrix4().makeBasis(galacticX, galacticY, galacticZ),
  );
  const scale =
    (GAIA_SKY_MILKY_WAY_DIAMETER_PARSECS * PARSEC_DISPLAY_UNITS) /
    GAIA_SKY_MILKY_WAY_SOURCE_DIAMETER;

  return {
    orientation,
    sourceScale: new Vector3(scale, -scale, scale),
  };
}
