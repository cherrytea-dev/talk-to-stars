export function formatDistance(distance: number) {
  const absolute = Math.abs(distance);
  const lightYearDisplayUnits = 9_460_730.4725808;
  const auDisplayUnits = 149.5978707;

  if (absolute < 0.01) {
    const kilometres = distance * 1_000_000;
    if (Math.abs(kilometres) >= 1) {
      return `${kilometres.toFixed(Math.abs(kilometres) < 100 ? 1 : 0)} km`;
    }
    return `${(kilometres * 1_000).toFixed(0)} m`;
  }

  if (absolute >= lightYearDisplayUnits * 0.1) {
    return `${(distance / lightYearDisplayUnits).toFixed(2)} ly`;
  }

  if (absolute >= auDisplayUnits * 5) {
    return `${(distance / auDisplayUnits).toFixed(distance < auDisplayUnits * 100 ? 1 : 0)} AU`;
  }

  if (absolute >= 1_000_000) {
    return `${(distance / 1_000_000).toFixed(2)} M display u`;
  }

  if (absolute >= 1_000) {
    return `${(distance / 1_000).toFixed(2)} k display u`;
  }

  if (absolute >= 10) {
    return `${distance.toFixed(1)} display u`;
  }

  return `${distance.toFixed(2)} display u`;
}

const solarMultiple = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const largeSolarMultiple = new Intl.NumberFormat("en-US", {
  notation: "compact",
  compactDisplay: "long",
  maximumFractionDigits: 1,
});
const smallSolarMultiple = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 2 });

export function formatSolarMultiple(value: number | undefined, unit: "M☉" | "D☉") {
  if (value === undefined || !Number.isFinite(value) || value < 0) return "—";
  const formatter =
    value >= 1e6 ? largeSolarMultiple : value < 0.1 ? smallSolarMultiple : solarMultiple;
  return `${formatter.format(value)} × ${unit}`;
}
