import type { BinaryMassTransfer } from "../compact-objects/binaryMassTransfer";
import type { GalacticLandmark } from "../cosmos/galacticLandmarks";
import type { CelestialSystemTopology } from "../celestial/celestialSystemTopology";
import type { AdmittedExoplanetCatalogRecord } from "./admittedExoplanetCatalog";
import type { CataloguedTopologyOffset } from "./cataloguedTopologyMotion";
import type { StellarSourceBinding } from "./multipleStarCatalogTypes";
import type { StellarObject } from "./stellarCatalog";
import type { KnownStellarSystem } from "./stellarSystemCatalog";

export interface CataloguedStellarSystem extends KnownStellarSystem {
  cataloguedStarCount: number;
  /** Compact components are counted separately from stars when the source distinguishes them. */
  cataloguedCompactObjectCount?: number;
  cataloguedPlanetCount: number;
  topologySource: string;
  representation?: string;
  /** Existing source aliases represented by this system in catalogue search. */
  sourceObjectIds?: readonly string[];
  capabilities?: StellarSystemCapabilities;
  identityMatch?: "ambiguous";
}

export interface StellarSystemCapabilities {
  spatialNavigation: boolean;
  topology: "complete" | "partial" | "unresolved";
  reasons: readonly string[];
}

export interface CataloguedStellarSubsystem extends CataloguedStellarSystem {
  targetKind: "stellar-subsystem";
  systemId: string;
  nodeId: string;
}

/** Structure remains inspectable when spatial reconstruction is unavailable. */
export interface CataloguedStellarStructure {
  descriptor: CataloguedStellarSystem;
  topology?: CelestialSystemTopology;
  components: readonly {
    id: string;
    name: string;
    label: string;
    kind: "body" | "subsystem" | "unresolved";
  }[];
  relations: readonly { parent: string; primary: string; secondary: string }[];
  facts?: readonly { label: string; value: string }[];
}

/** A system exists independently of whether any planets have been discovered. */
export interface MaterializedCataloguedStellarSystem {
  descriptor: CataloguedStellarSystem;
  topology: CelestialSystemTopology;
  stars: readonly StellarObject[];
  /** Non-stellar bodies keep their catalogue identity and specialized renderer. */
  landmarks?: readonly GalacticLandmark[];
  planets: readonly AdmittedExoplanetCatalogRecord[];
  anchorPosition: { raDegrees: number; decDegrees: number; distanceParsecs: number };
  sourceBindings?: readonly StellarSourceBinding[];
  evaluateOffsets?: (
    topology: CelestialSystemTopology,
    timeMs: number,
  ) => ReadonlyMap<string, CataloguedTopologyOffset>;
  orbitPaths?: ReadonlyMap<string, readonly CataloguedTopologyOffset[]>;
  preservePhysicalLayout?: boolean;
  massTransfers?: readonly BinaryMassTransfer[];
  /** Members without supported spatial reconstruction remain inspectable, not rendered at a fake offset. */
  catalogueOnlyMembers?: readonly CataloguedStellarStructure[];
}
