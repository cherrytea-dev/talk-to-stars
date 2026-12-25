import {
  getCosmicAgeGyr,
  PLANCK_2018_L11_COSMOLOGY,
  PLANCK_2018_LAST_SCATTERING_EVENT,
  redshiftToComovingDistanceMpc,
  redshiftToLookbackTimeGyr,
  type ObservableUniverseCosmology,
} from "./observableUniverseCoordinates";

export type CosmicHistoryShellKind =
  "survey-boundary" | "reionization-reference" | "last-scattering";

export interface CosmicHistoryShellDefinition {
  id: "desi-pilot-limit" | "planck-reionization-midpoint" | "planck-last-scattering";
  label: string;
  kind: CosmicHistoryShellKind;
  redshift: number;
  source: string;
  sourceDoi: string | null;
}

export interface CosmicHistoryShell extends CosmicHistoryShellDefinition {
  provenance: "model-derived";
  cosmologyId: string;
  lookbackTimeGyr: number;
  comovingDistanceMpc: number;
  cosmicAgeGyr: number;
  displaySemantics: "informational-radial-guide";
}

export const COSMIC_HISTORY_SHELL_DEFINITIONS: readonly CosmicHistoryShellDefinition[] =
  Object.freeze([
    {
      id: "desi-pilot-limit",
      label: "L10 DESI pilot limit",
      kind: "survey-boundary",
      redshift: 3.5,
      source: "DESI EDR Visualization and Outreach VAC pilot selection",
      sourceDoi: null,
    },
    {
      id: "planck-reionization-midpoint",
      label: "Planck reionization midpoint",
      kind: "reionization-reference",
      redshift: 7.67,
      source: "Planck 2018 base-ΛCDM TT,TE,EE+lowE+lensing mean z_re",
      sourceDoi: PLANCK_2018_L11_COSMOLOGY.sourceDoi,
    },
    {
      id: "planck-last-scattering",
      label: "CMB surface of last scattering",
      kind: "last-scattering",
      redshift: PLANCK_2018_LAST_SCATTERING_EVENT.redshift,
      source: "Planck 2018 base-ΛCDM photon-decoupling redshift",
      sourceDoi: PLANCK_2018_LAST_SCATTERING_EVENT.sourceDoi,
    },
  ]);

export function createCosmicHistoryShells(
  cosmology: Readonly<ObservableUniverseCosmology> = PLANCK_2018_L11_COSMOLOGY,
): readonly CosmicHistoryShell[] {
  const cosmicAgeGyr = getCosmicAgeGyr(cosmology);
  return Object.freeze(
    COSMIC_HISTORY_SHELL_DEFINITIONS.map((definition) => {
      const lookbackTimeGyr = redshiftToLookbackTimeGyr(definition.redshift, cosmology);
      return Object.freeze({
        ...definition,
        provenance: "model-derived" as const,
        cosmologyId: cosmology.id,
        lookbackTimeGyr,
        comovingDistanceMpc: redshiftToComovingDistanceMpc(definition.redshift, cosmology),
        cosmicAgeGyr: cosmicAgeGyr - lookbackTimeGyr,
        displaySemantics: "informational-radial-guide" as const,
      });
    }),
  );
}
