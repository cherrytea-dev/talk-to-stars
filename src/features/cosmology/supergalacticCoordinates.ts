import { Vector3 } from "three/webgpu";

import { galacticCartesianParsecsToDisplay } from "../stellar/coordinates";

// De Vaucouleurs supergalactic basis as used by astropy. The rows transform
// Galactic Cartesian coordinates to (SGX, SGY, SGZ); the transpose below is
// therefore the required SG -> Galactic rotation.
const GALACTIC_TO_SUPERGALACTIC = [
  [-0.735742574804, 0.677261296414, 0],
  [-0.074553778365, -0.080991471307, 0.9939225904],
  [0.673145302109, 0.731271165817, 0.110081262225],
] as const;

/** Converts heliocentric supergalactic h^-1 Mpc coordinates to renderer ECLIPJ2000. */
export function supergalacticMpcHToDisplay(
  sgxMpcH: number,
  sgyMpcH: number,
  sgzMpcH: number,
  hubbleParameterH: number,
  output = new Vector3(),
) {
  if (![sgxMpcH, sgyMpcH, sgzMpcH, hubbleParameterH].every(Number.isFinite)) {
    throw new RangeError("Supergalactic coordinates and h must be finite");
  }
  if (hubbleParameterH <= 0) throw new RangeError("h must be positive");

  const parsecsPerMpcH = 1_000_000 / hubbleParameterH;
  const galacticX =
    GALACTIC_TO_SUPERGALACTIC[0][0] * sgxMpcH +
    GALACTIC_TO_SUPERGALACTIC[1][0] * sgyMpcH +
    GALACTIC_TO_SUPERGALACTIC[2][0] * sgzMpcH;
  const galacticY =
    GALACTIC_TO_SUPERGALACTIC[0][1] * sgxMpcH +
    GALACTIC_TO_SUPERGALACTIC[1][1] * sgyMpcH +
    GALACTIC_TO_SUPERGALACTIC[2][1] * sgzMpcH;
  const galacticZ =
    GALACTIC_TO_SUPERGALACTIC[0][2] * sgxMpcH +
    GALACTIC_TO_SUPERGALACTIC[1][2] * sgyMpcH +
    GALACTIC_TO_SUPERGALACTIC[2][2] * sgzMpcH;

  return galacticCartesianParsecsToDisplay(
    galacticX * parsecsPerMpcH,
    galacticY * parsecsPerMpcH,
    galacticZ * parsecsPerMpcH,
    output,
  );
}
