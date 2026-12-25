import fs from "node:fs";
import path from "node:path";

const [stellariumPath, hip2Path, outputPath] = process.argv.slice(2);
if (![stellariumPath, hip2Path, outputPath].every(Boolean)) {
  throw new Error(
    "Usage: node scripts/build-constellation-sky-data.mjs <stellarium-western.json> <hip2.json> <output.ts>",
  );
}

const western = JSON.parse(fs.readFileSync(stellariumPath, "utf8"));
const hip2ByHip = new Map(
  JSON.parse(fs.readFileSync(hip2Path, "utf8")).map((record) => [
    record.hip,
    {
      raDegrees: record.raDegrees,
      decDegrees: record.decDegrees,
      apparentMagnitude: record.magnitudeHp,
      colorIndex: record.colorBv,
    },
  ]),
);

const stars = new Map();
const figures = western.constellations.map((constellation) => {
  const id = constellation.iau;
  const segments = [];
  for (const path of constellation.lines) {
    const hips = path.filter((value) => typeof value === "number");
    for (const hip of hips) {
      const source = hip2ByHip.get(hip);
      if (!source) throw new Error(`HIP ${hip} is missing from Hipparcos New Reduction.`);
      stars.set(`hip-${hip}`, {
        id: `hip-${hip}`,
        hip,
        ...source,
      });
    }
    for (let index = 1; index < hips.length; index += 1) {
      segments.push([`hip-${hips[index - 1]}`, `hip-${hips[index]}`]);
    }
  }
  const anchors = constellation.image?.anchors ?? [];
  const labelStar = anchors.map((anchor) => hip2ByHip.get(anchor.hip)).find(Boolean);
  return {
    id,
    name: constellation.common_name?.native ?? id,
    abbreviation: id,
    labelRaDegrees: labelStar?.raDegrees ?? 0,
    labelDecDegrees: labelStar?.decDegrees ?? 0,
    segments,
  };
});

const source = `// Generated from Stellarium Western sky culture (HIP line identifiers) and Hipparcos New Reduction (I/311).
// This topology/photometry file intentionally contains no distance estimate; distances are quality-controlled separately.

export interface ConstellationSkyStar {
  id: string;
  hip: number;
  raDegrees: number;
  decDegrees: number;
  apparentMagnitude: number;
  colorIndex: number;
}

export interface ConstellationSkyFigure {
  id: string;
  name: string;
  abbreviation: string;
  labelRaDegrees: number;
  labelDecDegrees: number;
  segments: readonly (readonly [string, string])[];
}

export const CONSTELLATION_SKY_STARS: readonly ConstellationSkyStar[] = ${JSON.stringify([...stars.values()].sort((a, b) => a.hip - b.hip))};

export const CONSTELLATION_SKY_FIGURES: readonly ConstellationSkyFigure[] = ${JSON.stringify(figures.sort((a, b) => a.name.localeCompare(b.name)))};
`;
fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, source);
