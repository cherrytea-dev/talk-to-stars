import type { GalaxyObject } from "../cosmos/localGroupCatalog";
import { redshiftToComovingDistanceMpc } from "../cosmology/observableUniverseCoordinates";

const redshift = 0.158;
const comovingParsecs = redshiftToComovingDistanceMpc(redshift) * 1e6;
const angularDiameterParsecs = comovingParsecs / (1 + redshift);
const radiansPerArcsecond = Math.PI / (180 * 3600);

export const QUASAR_JET = {
  positionAngleDegrees: 222,
  innerArcseconds: 12,
  outerArcseconds: 22,
} as const;

export const QUASAR_HOST = {
  id: "3c-273",
  name: "3C 273",
  aliases: ["3C273", "PG 1226+023", "Quasar", "Квазар"],
  morphology: "elliptical",
  catalogueMorphology: "E4 · quasar host",
  raDegrees: 187.277916,
  decDegrees: 2.052388,
  redshift,
  distanceParsecs: comovingParsecs,
  majorDiameterParsecs: 30 * radiansPerArcsecond * angularDiameterParsecs,
  minorDiameterParsecs: 0.6 * 30 * radiansPerArcsecond * angularDiameterParsecs,
  positionAngleDegrees: 0,
  color: "#ffe0c5",
  status: "Derived",
  summary:
    "A quasar in a giant elliptical galaxy. The unresolved nucleus dominates the optical light. Its bright outer jet extends southwest, from 12″ to 22″ at position angle 222°. The atlas draws the measured sky projection; jet depth, knot texture, colour and nuclear glare are illustrative.",
  distanceNote: "Comoving distance from spectroscopic z = 0.158 in the Atlas Planck 2018 model.",
  extentDefinition:
    "Approximate 30″ optical diameter and E4 axis ratio, converted with angular-diameter distance. Host orientation and depth are illustrative.",
  sources: [
    {
      label: "Lisakov et al. · inner jet inclination model",
      url: "https://doi.org/10.3847/1538-4357/abe1bd",
    },
    {
      label: "Thorne et al. · optical disk reverberation",
      url: "https://doi.org/10.1093/mnras/staf258",
    },
    {
      label: "SIMBAD · 3C 273 ICRS position",
      url: "https://simbad.cds.unistra.fr/simbad/sim-id?Ident=3C+273",
    },
    {
      label: "Türler et al. · redshift, elliptical host and optical extent",
      url: "https://aas.aanda.org/articles/aas/pdf/1999/01/ds7889.pdf",
    },
    {
      label: "Courvoisier · optical jet geometry",
      url: "https://ned.ipac.caltech.edu/level5/March02/Courvoisier/Cour6.html",
    },
    {
      label: "Hubble ACS · optical host and jet",
      url: "https://science.nasa.gov/asset/hubble/quasar-3c-273/",
    },
  ],
} satisfies GalaxyObject & { redshift: number };
