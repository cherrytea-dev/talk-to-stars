import { getGalacticCentrePosition } from "../cosmos/galacticReference";
import { AU_DISPLAY_UNITS } from "../solar/solarUnits";
import {
  GALACTIC_CENTRE_CATALOG,
  GALACTIC_CENTRE_SYSTEM_ID,
  getSelectedGalacticCentreOrbit,
  getGalacticCentrePotential,
  getGalacticCentreOrbitAdmissionIssues,
} from "./galacticCentreCatalog";
import { getGalacticCentreOrbitDimensions } from "./galacticCentreOrbits";

/** Small spatial index: no star meshes, full stellar catalogue or scene allocation. */
export const GALACTIC_CENTRE_APPROACH_ANCHOR = {
  systemId: GALACTIC_CENTRE_SYSTEM_ID,
  objectIds: ["sagittarius-a-star"],
  position: getGalacticCentrePosition(),
  radius: Math.max(
    ...GALACTIC_CENTRE_CATALOG.stars.map((star) => {
      const solution = getSelectedGalacticCentreOrbit(star);
      const potential = solution && getGalacticCentrePotential(solution);
      if (
        !solution ||
        !potential ||
        getGalacticCentreOrbitAdmissionIssues(solution, potential).length
      )
        return 0;
      return (
        getGalacticCentreOrbitDimensions(solution, potential).semimajorAxisAu *
        (1 + solution.eccentricity!.value) *
        AU_DISPLAY_UNITS
      );
    }),
  ),
};
