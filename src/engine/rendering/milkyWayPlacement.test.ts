import { describe, expect, it } from "vitest";
import { Vector3 } from "three/webgpu";

import {
  GALACTIC_CENTRE_DISTANCE_PARSECS,
  getGalacticCentrePosition,
} from "../../features/cosmos/galacticReference";
import {
  galacticCartesianParsecsToDisplay,
  PARSEC_DISPLAY_UNITS,
} from "../../features/stellar/coordinates";
import {
  GAIA_SKY_MILKY_WAY_DIAMETER_PARSECS,
  GAIA_SKY_MILKY_WAY_SOURCE_DIAMETER,
  gaiaSkyBillboardToSourcePosition,
  getGaiaSkyMilkyWayPlacement,
  MILKY_WAY_BAR_ANGLE_DEGREES,
} from "./milkyWayPlacement";

function placeSourceOffset(offset: Vector3) {
  const placement = getGaiaSkyMilkyWayPlacement();
  return offset.multiply(placement.sourceScale).applyQuaternion(placement.orientation);
}

describe("Gaia Sky Milky Way placement", () => {
  it("preserves Gaia Sky's raw axis mapping in the atlas frame", () => {
    const sourceX = placeSourceOffset(new Vector3(1, 0, 0)).normalize();
    const sourceY = placeSourceOffset(new Vector3(0, 1, 0)).normalize();
    const sourceZ = placeSourceOffset(new Vector3(0, 0, 1)).normalize();
    const centreDirection = getGalacticCentrePosition().normalize();
    const positiveLongitude = galacticCartesianParsecsToDisplay(0, 1, 0).normalize();
    const north = galacticCartesianParsecsToDisplay(0, 0, 1).normalize();

    expect(sourceX.dot(centreDirection)).toBeCloseTo(1, 8);
    expect(sourceY.dot(positiveLongitude)).toBeLessThan(-0.999_99);
    expect(sourceZ.dot(north)).toBeGreaterThan(0.999_99);
  });

  it("places the Sun at the measured galactocentric radius", () => {
    const sourceUnitsPerParsec =
      GAIA_SKY_MILKY_WAY_SOURCE_DIAMETER / GAIA_SKY_MILKY_WAY_DIAMETER_PARSECS;
    const centreToSun = placeSourceOffset(
      new Vector3(-GALACTIC_CENTRE_DISTANCE_PARSECS * sourceUnitsPerParsec, 0, 0),
    );
    const sunPosition = getGalacticCentrePosition().add(centreToSun);

    expect(centreToSun.length() / PARSEC_DISPLAY_UNITS).toBeCloseTo(
      GALACTIC_CENTRE_DISTANCE_PARSECS,
      6,
    );
    expect(sunPosition.length() / PARSEC_DISPLAY_UNITS).toBeLessThan(1e-6);
    expect(
      GALACTIC_CENTRE_DISTANCE_PARSECS / (GAIA_SKY_MILKY_WAY_DIAMETER_PARSECS * 0.5),
    ).toBeCloseTo(0.6365, 4);
  });

  it("uses Gaia Sky's declared 26 kpc physical diameter", () => {
    const displayedDiameter = placeSourceOffset(
      new Vector3(GAIA_SKY_MILKY_WAY_SOURCE_DIAMETER, 0, 0),
    ).length();

    expect(displayedDiameter / PARSEC_DISPLAY_UNITS).toBeCloseTo(
      GAIA_SKY_MILKY_WAY_DIAMETER_PARSECS,
      6,
    );
  });

  it("scales raw billboard coordinates uniformly by the Gaia Sky object radius", () => {
    const positiveEdge = gaiaSkyBillboardToSourcePosition(1, 0, 0);
    const negativeEdge = gaiaSkyBillboardToSourcePosition(-1, 0, 0);
    const verticalOffset = gaiaSkyBillboardToSourcePosition(0, 0, 0.1);

    expect(positiveEdge[0] - negativeEdge[0]).toBeCloseTo(
      GAIA_SKY_MILKY_WAY_SOURCE_DIAMETER,
      8,
    );
    expect(verticalOffset[2]).toBeCloseTo(GAIA_SKY_MILKY_WAY_SOURCE_DIAMETER * 0.05, 8);
  });

  it("puts the near end of the bar at positive Galactic longitude", () => {
    const angle = (MILKY_WAY_BAR_ANGLE_DEGREES * Math.PI) / 180;
    const nearEnd = placeSourceOffset(
      new Vector3(-Math.cos(angle), -Math.sin(angle), 0),
    ).normalize();
    const towardSun = getGalacticCentrePosition().normalize().negate();
    const positiveLongitude = galacticCartesianParsecsToDisplay(0, 1, 0).normalize();

    expect(nearEnd.dot(towardSun)).toBeGreaterThan(0);
    expect(nearEnd.dot(positiveLongitude)).toBeGreaterThan(0);
  });
});
