import type { MaterializedCataloguedStellarSystem } from "../stellar/cataloguedStellarSystemTypes";
import { ALPHA_CENTAURI_SYSTEM_ID, PROXIMA_CENTAURI_ID } from "../stellar/stellarSystemCatalog";
import { STELLAR_OBJECTS_BY_ID } from "../stellar/stellarCatalog";

export function querySystemName(id: string, catalogueName: string): string {
  if (id === ALPHA_CENTAURI_SYSTEM_ID && catalogueName === "Proxima Cen")
    return STELLAR_OBJECTS_BY_ID.get(PROXIMA_CENTAURI_ID)!.name;
  return catalogueName;
}

/** A planet-host row in a wide referenced multiple should open its actual host component. */
export function querySystemTarget(system: MaterializedCataloguedStellarSystem): string {
  if (system.topology.nodes.some((node) => node.kind === "system-reference")) {
    const centres = new Set(system.planets.map((planet) => planet.orbitCentreId));
    const [centre] = centres;
    if (centres.size === 1 && centre && system.stars.some((star) => star.id === centre))
      return centre;
  }
  return system.descriptor.id;
}
