import { getGalaxyReconstructionProfile } from "../features/extragalactic/galaxyReconstruction";
import type { CatalogObject, CatalogSource } from "../catalog/types";
import type { GalacticLandmark } from "../features/cosmos/galacticLandmarks";
import type { GalaxyObject } from "../features/cosmos/localGroupCatalog";
import {
  isClusterScaleGalaxy,
  type ClusterScaleStructure,
} from "../features/extragalactic/clusterScaleCatalog";
import { CLUSTER_DISTANCE_SOURCES_BY_ID } from "../features/extragalactic/clusterDistances";
import type { SuperclusterBasinNavigatorEntity } from "../features/cosmology/superclusterBasinCatalog";
import { MAGELLANIC_HI4PI_SNAPSHOT } from "../features/extragalactic/magellanicHi4pi";
import { SMC_RESOLVED_CEPHEID_SNAPSHOT } from "../features/extragalactic/smcResolvedCepheids";
import { CURRENT_CELESTIAL_TOPOLOGY_REGISTRY } from "../features/celestial/currentCelestialTopologyRegistry";
import { getImmediateCentreIdForObject } from "../features/celestial/celestialTopologySelectors";
import {
  BROWN_DWARF_SURFACE_ASSET,
  STELLAR_PHOTOSPHERE_MODEL,
  type VisualAssetRecord,
} from "../features/solar/assetManifest";
import { SOLAR_OBJECTS } from "../features/solar/solarCatalog";
import { SOLAR_FIGURES } from "../features/solar/solarFigureCatalog";
import {
  getSolarNavigationHostId,
  getSolarTopologyParentId,
} from "../features/solar/solarSystemTopology";
import type { SolarVisualProfile, SurfaceProfile } from "../features/solar/solarVisualCatalog";
import {
  GAIA_DR3_ARCHIVE_URL,
  GAIA_DR3_SOURCE_URL,
  type StellarObject,
} from "../features/stellar/stellarCatalog";
import { EXOMOON_SYSTEMS_BY_ID, type ExtrasolarBody } from "../features/stellar/exomoonCatalog";
import {
  GAIA_DR4_EPOCH,
  GAIA_DR4_TABLE_URLS,
  type GaiaDr4Evidence,
} from "../features/stellar/gaiaDr4Catalog";
import { getStellarFigureProfile } from "../features/stellar/stellarFigureCatalog";
import { getNeutronStarSurfaceStudy } from "../features/neutron-stars/neutronStarSurface";
import {
  neutronDistanceBasis,
  NEUTRON_STAR_REFERENCES,
  NEUTRON_STAR_SOURCE,
} from "../features/neutron-stars/neutronStarCatalog";

export interface ObjectDataLink {
  label: string;
  url: string;
}

export interface ObjectDataSection {
  id: string;
  label: string;
  basis: string;
  sources: readonly ObjectDataLink[];
}

export function buildSuperclusterBasinDataSections(
  entity: SuperclusterBasinNavigatorEntity,
): readonly ObjectDataSection[] {
  const sources = entity.sources.map(({ title, url }) => ({ label: title, url }));
  return [
    {
      id: "reconstruction",
      label:
        entity.entityType === "supercluster-basin" ? "Watershed reconstruction" : "Flow attractor",
      basis:
        entity.entityType === "supercluster-basin"
          ? "Basin label 1 in the ungrouped CF4 peculiar-velocity field; this is an inferred dynamical watershed, not a solid boundary."
          : "Central attractor reported for the CF4 Laniakea watershed in heliocentric supergalactic coordinates.",
      sources,
    },
    {
      id: "frame",
      label: "Frame & units",
      basis: entity.distanceNote,
      sources,
    },
  ];
}

export function buildSolarObjectDataSections(
  object: CatalogObject,
  visual: SolarVisualProfile | undefined,
  surface: SurfaceProfile | undefined,
  surfaceAsset: VisualAssetRecord | undefined,
): readonly ObjectDataSection[] {
  const children = SOLAR_OBJECTS.filter(
    (candidate) =>
      candidate.id !== object.id && getSolarNavigationHostId(candidate.id) === object.id,
  );
  const parentId = getSolarTopologyParentId(object.id);
  const catalogLinks = toLinks(object.sources);
  const positionLinks = preferLinks(object.sources, /jpl|orbit|position|element|ephemer/i);
  const dimensionLinks = preferLinks(object.sources, /physical|parameter|fact|nasa/i);
  const sections: ObjectDataSection[] = [
    {
      id: "position",
      label: object.meanOrbitRadiusKm ? "Position & orbit" : "Position",
      basis: object.meanOrbitRadiusKm
        ? "Catalogued mean orbit and a modelled position at the current simulation epoch."
        : "Catalogued or model-defined position used by the atlas.",
      sources: positionLinks.length > 0 ? positionLinks : catalogLinks,
    },
    {
      id: "dimensions",
      label: "Dimensions",
      basis: isPhysicalBody(object)
        ? "Physical radius and, where available, orbital period."
        : "Display boundary or navigation-marker dimensions; not a resolved solid body.",
      sources: dimensionLinks.length > 0 ? dimensionLinks : catalogLinks,
    },
  ];

  const figure = SOLAR_FIGURES[object.id];
  if (figure) {
    sections.push({
      id: "figure",
      label: "Physical figure",
      basis: figure.evidence.basis,
      sources: figure.evidence.sourceUrl
        ? [{ label: `${figure.evidence.status} figure source`, url: figure.evidence.sourceUrl }]
        : [],
    });
  }

  if (parentId || children.length > 0) {
    const relationshipSources = uniqueLinks([
      ...preferLinks(object.sources, /moon|satellite|nasa|system/i),
      ...children.flatMap((child) => preferLinks(child.sources, /moon|satellite|jpl|nasa/i)),
    ]).slice(0, 4);
    sections.push({
      id: "system",
      label: children.length > 0 ? "Moons & system" : "Parent system",
      basis:
        children.length > 0
          ? `${children.length} direct system member${children.length === 1 ? "" : "s"} currently included in the local atlas catalogue.`
          : `Immediate centre: ${parentId ?? "none"}.`,
      sources: relationshipSources.length > 0 ? relationshipSources : catalogLinks,
    });
  }

  if (object.id === "sun") {
    sections.push(stellarRenderedSurfaceSection());
  } else if (surface || surfaceAsset) {
    sections.push({
      id: "surface",
      label: "Surface texture",
      basis:
        surface?.note ??
        "Representational luminance-detail map; it is not a contemporaneous global observation.",
      sources: uniqueLinks([
        ...(surface ? [{ label: surface.label, url: surface.sourceUrl }] : []),
        ...(surfaceAsset
          ? [
              {
                label: `${surfaceAsset.attribution} · ${surfaceAsset.license.label}`,
                url: surfaceAsset.license.url,
              },
            ]
          : []),
      ]),
    });
  } else if (isPhysicalBody(object)) {
    sections.push({
      id: "surface",
      label: "Surface appearance",
      basis:
        object.type === "moon"
          ? "No approved object-specific global map. Visual uses an illustrative artistic texture tinted with the catalogue display colour; Scientific uses the catalogue colour or the disclosed procedural inspection model. The texture and colour are not necessarily observed. For small-body inspection the shape is also illustrative."
          : "No approved object-specific global map; the renderer uses the catalog colour.",
      sources: [],
    });
  }

  if (visual?.rings) {
    sections.push({
      id: "rings",
      label: "Rings",
      basis: visual.rings.note,
      sources: [{ label: visual.rings.label, url: visual.rings.sourceUrl }],
    });
  }

  if (visual?.atmosphere) {
    sections.push({
      id: "atmosphere",
      label: "Atmosphere display",
      basis: visual.atmosphere.note,
      sources: surface ? [{ label: surface.label, url: surface.sourceUrl }] : [],
    });
  }

  return sections;
}

export function buildGaiaDr4DataSection({
  dataProduct,
  measurement,
}: GaiaDr4Evidence): ObjectDataSection {
  const [dr3Id, dr4Id, ra, dec, parallax, error, pmRa, pmDec, magnitudeG, bpRp, , ruwe] =
    measurement;
  const product =
    dataProduct === "nearest_stars_dynamics"
      ? "Nearest Stars Dynamics (linear solution)"
      : "Gaia Source";
  const fields = [
    `Gaia DR4 ${dr4Id} · Gaia DR3 ${dr3Id}`,
    `ICRS at J${GAIA_DR4_EPOCH} · ${ra.toFixed(7)}° / ${dec.toFixed(7)}°`,
    parallax !== null &&
      `Parallax ${parallax.toFixed(4)}${error === null ? "" : ` ± ${error.toFixed(4)}`} mas`,
    pmRa !== null &&
      pmDec !== null &&
      `Proper motion (RA*, Dec) ${pmRa.toFixed(2)} / ${pmDec.toFixed(2)} mas/yr`,
    magnitudeG !== null && `G ${magnitudeG.toFixed(3)} mag`,
    bpRp !== null && `BP−RP ${bpRp.toFixed(3)} mag`,
    ruwe !== null && `RUWE ${ruwe.toFixed(2)}`,
  ];
  return {
    id: "gaia-dr4-measurements",
    label: "Gaia DR4 measurements",
    basis: fields.filter(Boolean).join("\n"),
    sources: [{ label: product, url: GAIA_DR4_TABLE_URLS[dataProduct] }],
  };
}

export function buildStellarObjectDataSections(
  object: StellarObject,
): readonly ObjectDataSection[] {
  if (object.neutronStar) {
    const r = object.neutronStar;
    const surfaceStudy = getNeutronStarSurfaceStudy(r.name);
    const sources = r.catalogue
      ? [{ label: r.catalogue.label, url: r.catalogue.url }]
      : [
          {
            label: `ATNF ${NEUTRON_STAR_SOURCE.version} · Manchester et al.`,
            url: NEUTRON_STAR_SOURCE.url,
          },
        ];
    const references = [
      ...new Set(
        Object.values(r.fields).flatMap((tokens) =>
          tokens.slice(1).filter((t) => t in NEUTRON_STAR_REFERENCES),
        ),
      ),
    ];
    return [
      {
        id: "position",
        label: "Catalogue coordinates & distance",
        basis: object.astrometryBasis ?? neutronDistanceBasis(r),
        sources,
      },
      {
        id: "timing",
        label: "Spin timing",
        basis: `Catalogue period at MJD ${r.timingEpochMjd ?? "unspecified"}; not a phase-connected ephemeris. No glitches, binary delays or pulse arrival times propagated.`,
        sources,
      },
      {
        id: "derived",
        label: "Derived estimates",
        basis:
          "Characteristic spin-down age is not a measured age. Dipole field assumes conventional radius and moment of inertia; observed Pdot may contain kinematic or cluster acceleration contributions.",
        sources,
      },
      {
        id: "appearance",
        label: surfaceStudy
          ? "NICER surface model and illustrative radio beam"
          : "Illustrative compact-remnant model",
        basis:
          (surfaceStudy ? surfaceStudy.description + " " : "") +
          "Procedural surface, representative 12 km radius, world-fixed assumed axis (35° obliquity), 10° radio-beam half-angle and arbitrary phase. The optical surface tint and radio-beam geometry are display assumptions. Visual slows fast rotation to 3 s; Scientific uses catalogue spin and a sweep envelope when motion is unresolved. AXP/XINS/RRAT/NRAD and accretion-powered catalogue records do not receive inferred radio cones. Distant catalogue points blink in a symbolic renderer-time rhythm, not observed optical photometry or the physical spin frequency.",
        sources: [
          ...(surfaceStudy ? [surfaceStudy.source] : []),
          {
            label: "NASA pulsar explanation",
            url: "https://science.nasa.gov/universe/glossary/#pulsar",
          },
        ],
      },
      {
        id: "references",
        label: "Published parameter references",
        basis:
          r.catalogue?.label ??
          (references.map((code) => NEUTRON_STAR_REFERENCES[code]).join("\n") ||
            NEUTRON_STAR_SOURCE.citation),
        sources,
      },
    ];
  }
  if (object.fictional) {
    return [
      {
        id: "fictional-position",
        label: "Fictional placement",
        basis: object.astrometryBasis ?? "Deliberately invented position.",
        sources: [],
      },
      {
        id: "fictional-appearance",
        label: "Easter-egg appearance",
        basis: "Procedural cat-eared star made only for this fictional family system.",
        sources: [],
      },
    ];
  }
  if (object.catalogLabel && object.catalogUrl) {
    const catalogLinks = [{ label: object.catalogLabel, url: object.catalogUrl }];
    return [
      {
        id: "position",
        label: "Coordinates & distance",
        basis: object.astrometryBasis ?? "Published astrometry and parallax.",
        sources: catalogLinks,
      },
      {
        id: "photometry",
        label: "Photometry & temperature",
        basis: object.photometryBasis ?? "Published photometry and effective temperature.",
        sources: object.photometryEvidence?.length
          ? [...new Set(object.photometryEvidence.map((measurement) => measurement.sourceUrl))].map(
              (url) => ({
                label: `${object
                  .photometryEvidence!.filter((measurement) => measurement.sourceUrl === url)
                  .map((measurement) => measurement.band)
                  .join(", ")} measurements`,
                url,
              }),
            )
          : catalogLinks,
      },
      {
        id: "dimensions",
        label: "Dimensions",
        basis: object.radiusBasis ?? "Published stellar-radius estimate.",
        sources: object.stellarAppearance?.sources ?? catalogLinks,
      },
      ...(object.stellarAppearance
        ? [
            {
              id: "stellar-appearance",
              label: "Stellar parameters & display assumptions",
              basis: object.stellarAppearance.description,
              sources: object.stellarAppearance.sources,
            },
          ]
        : []),
      ...stellarFigureSections(object.id),
      ...(object.irradiation
        ? [
            {
              id: "irradiation",
              label:
                object.irradiation.kind === "heated-face"
                  ? "Pulsar heating & orbital variability"
                  : "X-ray heating & optical variability",
              basis: object.irradiation.description,
              sources: object.irradiation.sources,
            },
          ]
        : []),
      stellarRenderedSurfaceSection(object),
    ];
  }
  const gaiaLinks = [
    { label: "Gaia DR3 documentation", url: GAIA_DR3_SOURCE_URL },
    { label: "Gaia Archive", url: GAIA_DR3_ARCHIVE_URL },
  ];
  return [
    {
      id: "position",
      label: "Coordinates & distance",
      basis: "ICRS coordinates, parallax and parallax uncertainty from the Gaia DR3 source record.",
      sources: gaiaLinks,
    },
    {
      id: "photometry",
      label: "Photometry & temperature",
      basis: "Gaia G, BP−RP and, when available, Gaia astrophysical-parameter estimates.",
      sources: gaiaLinks,
    },
    {
      id: "dimensions",
      label: "Dimensions",
      basis:
        object.radiusBasis ??
        "Radius estimated from Gaia photometry and effective temperature; not a direct angular-radius measurement.",
      sources: gaiaLinks,
    },
    ...stellarFigureSections(object.id),
    stellarRenderedSurfaceSection(object),
  ];
}

function stellarFigureSections(id: string): ObjectDataSection[] {
  const profile = getStellarFigureProfile(id);
  if (!profile) return [];
  const sourceUrl = profile.figure.evidence.sourceUrl;
  return [
    {
      id: "figure",
      label: "Rotational figure",
      basis: profile.figure.evidence.basis,
      sources: sourceUrl
        ? [{ label: `${profile.figure.evidence.status} figure source`, url: sourceUrl }]
        : [],
    },
    ...(profile.gravityDarkening
      ? [
          {
            id: "gravity-darkening",
            label: "Gravity darkening",
            basis: profile.gravityDarkening.basis,
            sources: [
              {
                label: "Gravity-darkening model source",
                url: profile.gravityDarkening.sourceUrl,
              },
            ],
          },
        ]
      : []),
    ...(profile.orientation
      ? [
          {
            id: "spin-orientation",
            label: "Spin orientation",
            basis: profile.orientation.basis,
            sources: [
              {
                label: "Interferometric orientation source",
                url: profile.orientation.sourceUrl,
              },
            ],
          },
        ]
      : []),
  ];
}

export function buildExoplanetDataSections(object: ExtrasolarBody): readonly ObjectDataSection[] {
  if (object.fictional) {
    return [
      {
        id: "fictional-orbit",
        label: "Fictional orbit",
        basis: "Invented Earth-like orbit for the family easter egg.",
        sources: [],
      },
      {
        id: "fictional-surface",
        label: "Easter-egg surface",
        basis: "Unique procedural orange oceans, continents and cat ears; not scientific data.",
        sources: [],
      },
    ];
  }
  const surface: ObjectDataSection = {
    id: "surface",
    label: "Surface appearance",
    basis:
      "Visual uses an illustrative Auto texture when available. Scientific uses the catalogue colour. Neither is an observed surface map.",
    sources: [],
  };
  if ("radiusErrors" in object) {
    const system = EXOMOON_SYSTEMS_BY_ID.get(object.systemId)!;
    return [
      {
        id: "transits",
        label: "Transit model",
        basis: system.transitNote + " Radii and periods depend on this interpretation.",
        sources: [{ label: system.host.sourceLabel, url: object.sourceUrl }],
      },
      {
        id: "position",
        label: "Sky position",
        basis: system.positionNote,
        sources: [system.astrometry],
      },
      surface,
    ];
  }
  const archive = [{ label: "NASA Exoplanet Archive", url: object.sourceUrl }];
  const centreId = getImmediateCentreIdForObject(CURRENT_CELESTIAL_TOPOLOGY_REGISTRY, object.id);
  return [
    {
      id: "orbit",
      label: "Orbit",
      basis: `Semi-major axis, orbital period and eccentricity are catalogued; the displayed ${centreId?.includes("barycentre") ? "barycentric " : ""}phase is a model.`,
      sources: archive,
    },
    {
      id: "dimensions",
      label: "Size & mass",
      basis: "Published radius and mass estimates in Earth units.",
      sources: archive,
    },
    {
      id: "system",
      label: "Planetary system",
      basis: `Confirmed membership of the ${object.hostName} system.`,
      sources: archive,
    },
    surface,
  ];
}

export function buildGalaxyDataSections(object: GalaxyObject): readonly ObjectDataSection[] {
  const sources = object.sources.map((source) => ({ ...source }));
  const reconstruction = getGalaxyReconstructionProfile(object);
  const markerOnly = object.scientificRepresentation === "catalogue-marker";
  const halfLightModel = object.scientificRepresentation === "published-half-light-model";
  const sections: ObjectDataSection[] = [
    {
      id: "position",
      label: "Centre & coordinates",
      basis: "Catalogued ICRS centre used to place the galaxy.",
      sources,
    },
    {
      id: "dimensions",
      label: markerOnly ? "Distance & missing structure" : "Distance & extent",
      basis: markerOnly
        ? `${object.distanceNote}; this source does not publish the complete ellipse required for display geometry.`
        : `${object.distanceNote}; ${object.extentDefinition ?? "optical dimensions are representative rather than a hard boundary"}.`,
      sources,
    },
    {
      id: "appearance",
      label: "Rendered appearance",
      basis: reconstruction
        ? `Visual at every distance: statistical 3D ${reconstruction.morphology} light-density reconstruction constrained by catalogue centre and distance. ${reconstruction.sizeBasis === "illustrative-size-proxy" ? "Illustrative size proxy; no measured physical extent is available." : reconstruction.sizeBasis === "published-half-light-radius" ? "Published projected half-light radius constrains generic derived density; the outer envelope is a model." : "Published optical extent constrains the model size."} ${reconstruction.geometryBasis === "projected-ellipsoid" ? (reconstruction.projectedShapeBasis === "published" ? "The published sky ellipse is retained; line-of-sight depth is assumed, not measured." : "Apparent axis ratio and line-of-sight depth are assumed, not measured.") : isClusterScaleGalaxy(object) ? "Disk inclination, thickness and near-side geometry are assumed, not measured in this snapshot." : "Disk thickness and near-side geometry are model-dependent."} ${reconstruction.orientationBasis === "catalogue" ? "Published sky position angle; inclination and near-side geometry remain model-dependent." : "Sky position angle is unavailable: a stable assumed orientation is used only in the reconstruction."} Distant integrated light and resolved detail share the same 3D orientation and density generator. The shared galaxy renderer integrates modelled stellar emission and dust absorption. Thickness, arms, dust, colours and H II light parcels are modelled, not individual observed stars. Scientific and Catalogue only retain the existing plate or marker.`
        : markerOnly
          ? "Symbolic catalogue marker; no physical shape or orientation is inferred."
          : halfLightModel
            ? "Published half-light ellipse and position angle constrain a static model; the internal light texture is generic derived density."
            : object.id === "small-magellanic-cloud"
              ? "The L4 points are catalogue Cepheids with derived standard-candle radial coordinates. A separately disclosed KDE display layer smooths their young-population density."
              : "Morphology and dimensions constrain the atlas model; the rendered light distribution is not an observed viewpoint image.",
      sources,
    },
  ];
  if (isClusterScaleGalaxy(object)) {
    const measurement = object.distanceMeasurement;
    const distanceSource = measurement
      ? CLUSTER_DISTANCE_SOURCES_BY_ID.get(measurement.sourceId)!
      : null;
    sections.push({
      id: "radial-distance",
      label: "Line-of-sight distance",
      basis:
        measurement && distanceSource
          ? `${object.distanceNote} Selection uses the exact VCC/FCC identifier. ACS SBF is preferred; NGVS q1/q2 extends coverage. Published calibrations are retained separately; overlapping estimates are not averaged. ${object.distanceCandidates.length} published estimate(s) retained. ${distanceSource.calibration}`
          : `${object.distanceNote} The mean is a display fallback with unknown individual depth, not a zero-error measurement.`,
      sources: distanceSource
        ? [{ label: distanceSource.title, url: distanceSource.url }]
        : sources,
    });
  }
  if (object.id === "small-magellanic-cloud") {
    sections.push({
      id: "resolved-population",
      label: "Resolved population",
      basis: `${SMC_RESOLVED_CEPHEID_SNAPSHOT.summary.records.toLocaleString()} F/1O Classical Cepheids trace the young SMC population. Their RA/Dec and photometry are observed; line-of-sight distance is derived with the published W(V,Ks) relation and 3.5σ quality cut.`,
      sources,
    });
    sections.push({
      id: "density-lod",
      label: "Derived density LOD",
      basis:
        "8,316 deterministic KDE samples smooth only the catalogue Cepheid field (180 pc sky-plane / 600 pc radial kernel). They are model samples, not additional stars or a complete SMC stellar model.",
      sources,
    });
    sections.push({
      id: "hi-ppv",
      label: "H I survey dataset · not rendered",
      basis: `${MAGELLANIC_HI4PI_SNAPSHOT.summary.records.toLocaleString()} downsampled HI4PI high-velocity pixels encode Sun-view sky position, column density and v_GSR. The dataset is retained for a future 2D sky/PPV map and is not placed in the 3D scene because it contains no measured gas depth.`,
      sources: [
        {
          label: "NASA/LAMBDA · HI4PI high-velocity H I",
          url: MAGELLANIC_HI4PI_SNAPSHOT.source.landingPage,
        },
        {
          label: "Westmeier 2018 · MNRAS 474, 289",
          url: `https://doi.org/${MAGELLANIC_HI4PI_SNAPSHOT.source.publicationDoi}`,
        },
      ],
    });
  }
  return sections;
}

export function buildClusterScaleStructureDataSections(
  structure: ClusterScaleStructure,
): readonly ObjectDataSection[] {
  const sources = structure.sources.map((source) => ({ ...source }));
  return [
    {
      id: "position",
      label: "Catalogue centroid & distance",
      basis: `${structure.distanceNote}. The centroid is derived from the included member directions and is a navigation anchor, not a uniquely measured physical centre.`,
      sources,
    },
    {
      id: "membership",
      label: "Catalogue membership",
      basis: `${structure.memberCount} bright high-confidence members define the displayed L7 sample. The view is not a complete cluster census.`,
      sources,
    },
    {
      id: "appearance",
      label: "Rendered appearance",
      basis:
        "Individual member galaxies provide the visible light. Only a cluster label and navigation anchor remain; no aggregate glow, area sprite or boundary is rendered.",
      sources: [],
    },
  ];
}

export function buildLandmarkDataSections(object: GalacticLandmark): readonly ObjectDataSection[] {
  const sources = object.sources.map((source) => ({ ...source }));
  return [
    {
      id: "position",
      label: "Coordinates & distance",
      basis: object.blackHole
        ? `${object.blackHole.positionNote} Reference epoch: ${object.blackHole.positionEpoch}. ${object.blackHole.distanceNote}`
        : object.catalogueContext
          ? `${object.catalogueContext.positionNote} ${object.catalogueContext.distanceNote}`
          : object.landmarkType === "supernova-remnant"
            ? "Observed ICRS image centre. Adopted approximate distance: 2.0 kpc; the source does not provide a formal uncertainty."
            : "Observed ICRS centre and Galactic-centre distance.",
      sources,
    },
    {
      id: "dimensions",
      label:
        object.landmarkType === "black-hole"
          ? "Mass & event horizon"
          : object.landmarkType === "radio-core"
            ? "Radio-core identification"
            : "Region extent",
      basis:
        object.landmarkType === "black-hole"
          ? `${object.blackHole?.massNote ?? "Published mass."} Derived non-rotating Schwarzschild radius; spin is not inferred from this navigation scale.`
          : object.landmarkType === "radio-core"
            ? "Observed compact radio emission; black-hole identification remains candidate. Individual mass and event-horizon radius are unknown. Marker size is UI chrome."
            : object.landmarkType === "supernova-remnant"
              ? "Published approximate 11 light-year extent; image field is 6.41 arcminutes. Line-of-sight depth is assumed."
              : "Catalogued region centre represented by a navigation marker.",
      sources,
    },
    {
      id: "appearance",
      label: "Rendered appearance",
      basis: object.representation,
      sources: [],
    },
  ];
}

function stellarRenderedSurfaceSection(object?: StellarObject): ObjectDataSection {
  if (object?.bodyKind === "brown-dwarf")
    return {
      id: "surface",
      label: "Rendered surface",
      basis:
        "Illustrative copper/brown atmosphere with scarlet cloud wisps, not magma or an observed map. Temperature grades artistic emission; cold or unknown-temperature objects have no thermal glow. Inspection exposure is enhanced. The same licensed bitmap and palette are retained in Visual and Scientific; renderer-time flow is illustrative.",
      sources: [
        { label: BROWN_DWARF_SURFACE_ASSET.attribution, url: BROWN_DWARF_SURFACE_ASSET.sourceUrl },
        {
          label: BROWN_DWARF_SURFACE_ASSET.license.label,
          url: BROWN_DWARF_SURFACE_ASSET.license.url,
        },
      ],
    };
  return {
    id: "surface",
    label: "Rendered surface",
    basis: STELLAR_PHOTOSPHERE_MODEL.assumptions,
    sources: STELLAR_PHOTOSPHERE_MODEL.sources,
  };
}

function preferLinks(sources: readonly CatalogSource[], pattern: RegExp) {
  return toLinks(sources.filter((source) => pattern.test(source.label)));
}

function toLinks(sources: readonly Pick<CatalogSource, "label" | "url">[]): ObjectDataLink[] {
  return uniqueLinks(sources.map(({ label, url }) => ({ label, url })));
}

function uniqueLinks(links: readonly ObjectDataLink[]) {
  return Array.from(new Map(links.map((link) => [link.url, link])).values());
}

function isPhysicalBody(object: CatalogObject) {
  return !["spacecraft", "derived-boundary", "inferred-region"].includes(object.type);
}
