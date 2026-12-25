import counts from "./confirmedPlanetCounts.json";

// A missing record has no coverage. A null count means unresolved membership.
const confirmed: Readonly<Record<string, number | null>> = counts;

export function confirmedPlanetCount(id: string): number | null | undefined {
  return Object.hasOwn(confirmed, id) ? confirmed[id] : undefined;
}

export function planetCountLabel(id: string) {
  const count = confirmedPlanetCount(id);
  if (count === undefined) return undefined;
  if (count === null) return "confirmed count unknown";
  return `${count} confirmed ${count === 1 ? "planet" : "planets"}`;
}

export function savedPlanetMeta(id: string, meta: string) {
  // Older saves cached model membership under the confirmed count label.
  return meta.replace(/ · (?:\d+ confirmed planets?|confirmed count unknown)$/, () => {
    const label = planetCountLabel(id);
    return label ? " · " + label : "";
  });
}
