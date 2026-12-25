import {
  getNeutronStarSurfaceStudy,
  NEUTRON_STAR_SURFACE_VIEWS,
  type NeutronStarSurfaceBand,
} from "./neutronStarSurface";
import type { StellarObject } from "../stellar/stellarCatalog";
import {
  NEUTRON_STAR_MODEL,
  neutronDistanceBasis,
  neutronStarClass,
  neutronGalaxyId,
} from "./neutronStarCatalog";
import { getAtlasHostName } from "../atlas/atlasHostChain";

export function NeutronStarCard({
  object,
  visual = true,
  surfaceBand = "optical",
  onSurfaceBandChange,
}: {
  object: StellarObject;
  visual?: boolean;
  surfaceBand?: NeutronStarSurfaceBand;
  onSurfaceBandChange?: (band: NeutronStarSurfaceBand) => void;
}) {
  const r = object.neutronStar!;
  const period = r.periodSeconds;
  const study = getNeutronStarSurfaceStudy(r.name);
  const slowdown = period ? Math.max(1, NEUTRON_STAR_MODEL.visualPeriodSeconds / period) : null;
  const facts = [
    ["Class", neutronStarClass(r)],
    ["Catalogue identity", object.designation],
    ["Catalogue host", getAtlasHostName(neutronGalaxyId(r))],
    ["Spin period", period === null ? "Unknown" : `${(period * 1000).toPrecision(7)} ms`],
    ["Spin frequency", period === null ? "Unknown" : `${(1 / period).toPrecision(7)} Hz`],
    [
      "Period derivative",
      r.periodDerivative === null ? "Unknown" : `${r.periodDerivative.toExponential(5)} s/s`,
    ],
    ["Timing epoch", r.timingEpochMjd === null ? "Unknown" : `MJD ${r.timingEpochMjd}`],
    [
      r.catalogue ? "Catalogue distance" : "ATNF distance",
      r.distance.parsecs === null ? "Unknown" : `${(r.distance.parsecs / 1000).toPrecision(5)} kpc`,
    ],
    ["Distance basis", neutronDistanceBasis(r)],
    [
      "Lensing mass",
      r.compactMassSolar === undefined
        ? `${NEUTRON_STAR_MODEL.representativeMassSolar} M☉ · representative assumption`
        : `${r.compactMassSolar} M☉ · compact binary catalogue`,
    ],
    [
      "Display radius",
      `${NEUTRON_STAR_MODEL.representativeRadiusKm} km · representative assumption`,
    ],
    [
      "Characteristic age · derived",
      r.characteristicAgeYears === null
        ? "Unavailable"
        : `${r.characteristicAgeYears.toPrecision(4)} yr`,
    ],
    [
      "Dipole field · derived",
      r.dipoleFieldGauss === null ? "Unavailable" : `${r.dipoleFieldGauss.toExponential(3)} G`,
    ],
    ["Binary timing model", r.binaryModel ?? "Not catalogued"],
    ["Associations", r.association ?? "Not catalogued"],
  ];
  return (
    <>
      <p>{object.summary}</p>
      {study && onSurfaceBandChange && (
        <div className="scale-mode-toggle" role="group" aria-label="Surface view">
          {(["optical", "xray"] as const).map((band) => (
            <button
              key={band}
              type="button"
              aria-pressed={surfaceBand === band}
              className={surfaceBand === band ? "active" : ""}
              onClick={() => onSurfaceBandChange(band)}
            >
              {NEUTRON_STAR_SURFACE_VIEWS[band].label}
            </button>
          ))}
        </div>
      )}
      <dl>
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {r.catalogue && (
        <p className="object-fact">
          <a href={r.catalogue.url} target="_blank" rel="noreferrer">
            {r.catalogue.label} ↗
          </a>
          . Radio beams are not inferred from accretion-powered X-ray pulsations.
        </p>
      )}
      <p className="object-fact" data-testid="neutron-star-display">
        {visual
          ? slowdown === null
            ? "Rotation unavailable."
            : `Visual rotation: ${Math.max(period!, 3).toFixed(2)} s per turn · slowed ×${slowdown.toFixed(1)}.`
          : "Scientific rotation: catalogue period; unresolved motion uses a sweep envelope."}{" "}
        Gravity bends light from the far side into view. The rotation axis and phase are
        illustrative.
        {study ? "" : " The surface has two illustrative warm polar regions."} Cones show the
        direction of radio emission.
        {visual && " Looking into an incoming beam briefly brightens the simulated view."}
      </p>
      {study && (
        <p className="object-fact">
          {study.description}{" "}
          <a href={study.source.url} target="_blank" rel="noreferrer">
            {study.source.label} ↗
          </a>
        </p>
      )}
      <p className="object-fact">
        Spin-down age and dipole field are model estimates using observed Pdot, which can be
        affected by motion or cluster acceleration.
      </p>
      <p className="object-fact">
        Distant marker blinking is a symbolic catalogue cue, not an optical light curve or the
        physical spin frequency.
      </p>
    </>
  );
}
