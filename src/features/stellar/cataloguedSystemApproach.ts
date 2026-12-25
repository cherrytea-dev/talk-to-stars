import { COMPACT_BINARY_APPROACH_ANCHORS } from "../compact-objects/compactBinaryApproach";
import { BLACK_HOLE_PAIR_RECORDS } from "../compact-objects/blackHolePairCatalog";
import { BLACK_HOLES_BY_ID } from "../cosmos/blackHoleCatalog";
import { OBSERVED_PAIR_LANDMARKS_BY_ID } from "../compact-objects/observedPairLandmarks";
import { GALACTIC_CENTRE_APPROACH_ANCHOR } from "../galactic-centre/galacticCentreApproach";
import type { MaterializedCataloguedStellarSystem } from "./cataloguedStellarSystemTypes";
import { NEARBY_DWARF_RECORDS } from "./nearbyDwarfObjects";
import { icrsDistanceToDisplayPosition } from "./coordinates";
import { AU_DISPLAY_UNITS } from "../solar/solarUnits";

interface Position {
  x: number;
  y: number;
  z: number;
}
export interface CataloguedSystemApproachAnchor {
  systemId: string;
  objectIds: readonly string[];
  position: Position;
  radius: number;
  load: () => Promise<MaterializedCataloguedStellarSystem | undefined>;
}

/** Catalogue adapters register discoverable spatial anchors independently of Navigator search. */
export const CATALOGUED_SYSTEM_APPROACH_ANCHORS: readonly CataloguedSystemApproachAnchor[] = [
  ...BLACK_HOLE_PAIR_RECORDS.flatMap((pair) => {
    const primary =
      BLACK_HOLES_BY_ID.get(pair.components[0].id) ??
      OBSERVED_PAIR_LANDMARKS_BY_ID.get(pair.components[0].id);
    if (
      !primary ||
      pair.components.some(
        (c) => !BLACK_HOLES_BY_ID.has(c.id) && !OBSERVED_PAIR_LANDMARKS_BY_ID.has(c.id),
      )
    )
      return [];
    return [
      {
        systemId: pair.id,
        objectIds: pair.components.map((c) => c.id),
        position: icrsDistanceToDisplayPosition(
          primary.raDegrees,
          primary.decDegrees,
          primary.distanceParsecs,
        ),
        radius: ((pair.publishedSeparationParsecs * 648000) / Math.PI) * AU_DISPLAY_UNITS,
        load: async () => {
          const { materializeBlackHolePairSystem } =
            await import("../compact-objects/blackHolePairSystems");
          return materializeBlackHolePairSystem(pair.id);
        },
      },
    ];
  }),
  {
    ...GALACTIC_CENTRE_APPROACH_ANCHOR,
    load: async () => {
      const { materializeGalacticCentreSystem } =
        await import("../galactic-centre/galacticCentreSystems");
      return materializeGalacticCentreSystem(GALACTIC_CENTRE_APPROACH_ANCHOR.systemId);
    },
  },
  ...COMPACT_BINARY_APPROACH_ANCHORS.map((anchor) => ({
    ...anchor,
    load: async () => {
      const { materializeCompactBinarySystem } =
        await import("../compact-objects/compactBinarySystems");
      return materializeCompactBinarySystem(anchor.systemId);
    },
  })),
  ...NEARBY_DWARF_RECORDS.filter((r) => !r.existingSystem).map((r) => ({
    systemId: r.systemId,
    objectIds: [r.id],
    position: icrsDistanceToDisplayPosition(r.raDegrees, r.decDegrees, 1000 / r.parallaxMas),
    radius: AU_DISPLAY_UNITS,
    load: async () => {
      const { materializeNearbyDwarfSystem } = await import("./nearbyDwarfCatalog");
      return materializeNearbyDwarfSystem(r.systemId);
    },
  })),
];

/** Prefetch before the existing 10–20% system-extent handoff, including the narrowest FOV. */
const PREFETCH_RADIUS_MULTIPLIER = 128;

export class CataloguedSystemApproachLoader {
  private readonly pending = new Set<string>();
  private readonly failed = new Set<string>();
  private disposed = false;

  constructor(
    private readonly anchors: readonly CataloguedSystemApproachAnchor[],
    private readonly isLoaded: (id: string) => boolean,
    private readonly onMaterialized: (system: MaterializedCataloguedStellarSystem) => void,
  ) {}

  update(camera: Position) {
    for (const anchor of this.anchors) {
      const distance = Math.hypot(
        camera.x - anchor.position.x,
        camera.y - anchor.position.y,
        camera.z - anchor.position.z,
      );
      if (anchor.radius > 0 && distance <= anchor.radius * PREFETCH_RADIUS_MULTIPLIER)
        this.request(anchor);
    }
  }

  requestForObject(objectId: string) {
    for (const anchor of this.anchors) {
      if (anchor.systemId === objectId || anchor.objectIds.includes(objectId)) this.request(anchor);
    }
  }

  dispose() {
    this.disposed = true;
  }

  private request(anchor: CataloguedSystemApproachAnchor) {
    if (
      this.disposed ||
      this.isLoaded(anchor.systemId) ||
      this.pending.has(anchor.systemId) ||
      this.failed.has(anchor.systemId)
    )
      return;
    this.pending.add(anchor.systemId);
    void Promise.resolve()
      .then(anchor.load)
      .then((system) => {
        if (!this.disposed && system) this.onMaterialized(system);
        if (!system) this.failed.add(anchor.systemId);
      })
      .catch(() => {
        // Avoid retrying a failed optional catalogue import every animation frame.
        this.failed.add(anchor.systemId);
      })
      .finally(() => this.pending.delete(anchor.systemId));
  }
}
