import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const OUTPUT_DIRECTORY = path.resolve("public/assets/local-volume-pilot");
const SERVICE_URL = "https://skyview.gsfc.nasa.gov/current/cgi/runquery.pl";
const SURVEY = "DSS2 Red";
const IMAGE_SIZE = 512;

const targets = [
  ["andromeda-pilot", 10.685417, 41.269167, 190.55],
  ["triangulum-pilot", 23.461667, 30.660278, 69.18],
  ["ngc-55-pilot", 3.785417, -39.220278, 37.15],
  ["ngc-247-pilot", 11.784583, -20.76, 25.12],
  ["ngc-253-pilot", 11.892917, -25.292222, 37.15],
  ["ngc-300-pilot", 13.722917, -37.6825, 25.7],
  ["ngc-2403-pilot", 114.214167, 65.599444, 28.18],
  ["m81-pilot", 148.889583, 69.066667, 28.18],
  ["m82-pilot", 148.974583, 69.6825, 11.48],
  ["centaurus-a-pilot", 201.370417, -43.016667, 34.67],
  ["m83-pilot", 204.250417, -29.867778, 18.62],
  ["m94-pilot", 192.722917, 41.119444, 15.14],
  ["m106-pilot", 184.739583, 47.303889, 18.62],
  ["m101-pilot", 210.803333, 54.350556, 30.2],
];

await mkdir(OUTPUT_DIRECTORY, { recursive: true });

const manifest = {
  generatedAt: new Date().toISOString(),
  service: SERVICE_URL,
  survey: SURVEY,
  projection: "TAN",
  coordinateSystem: "ICRS/J2000",
  orientation: "north up, east left",
  imageSizePixels: IMAGE_SIZE,
  scaling: "Sqrt",
  assets: [],
};

for (const [id, raDegrees, decDegrees, angularMajorArcminutes] of targets) {
  const fieldOfViewDegrees = (angularMajorArcminutes / 60) * 1.35;
  const query = new URLSearchParams({
    Position: `${raDegrees},${decDegrees}`,
    Survey: SURVEY,
    Coordinates: "J2000",
    Projection: "Tan",
    Size: fieldOfViewDegrees.toFixed(8),
    Pixels: String(IMAGE_SIZE),
    Scaling: "Sqrt",
    Return: "JPEG",
  });
  const sourceUrl = `${SERVICE_URL}?${query.toString()}`;
  const response = await fetch(sourceUrl);
  if (!response.ok) throw new Error(`${id}: ${response.status} ${response.statusText}`);
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.startsWith("image/")) {
    throw new Error(`${id}: expected a JPEG, received ${contentType || "unknown content"}`);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  const fileName = `${id}.jpg`;
  await writeFile(path.join(OUTPUT_DIRECTORY, fileName), bytes);
  manifest.assets.push({
    id,
    file: fileName,
    raDegrees,
    decDegrees,
    angularMajorArcminutes,
    fieldOfViewDegrees,
    sourceUrl,
    bytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  });
  process.stdout.write(`${id}: ${bytes.length.toLocaleString()} bytes\n`);
}

await writeFile(
  path.join(OUTPUT_DIRECTORY, "manifest.json"),
  `${JSON.stringify(manifest, null, 2)}\n`,
);
