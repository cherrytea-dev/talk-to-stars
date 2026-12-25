import fs from "node:fs";

const [figuresPath, outputPath] = process.argv.slice(2);
if (!figuresPath || !outputPath) {
  throw new Error(
    "Usage: node scripts/fetch-constellation-hip2.mjs <constellation-figures.ts> <output.json>",
  );
}

const hips = [
  ...new Set(
    [...fs.readFileSync(figuresPath, "utf8").matchAll(/hip: (\d+)/g)].map((match) => match[1]),
  ),
];
const columns = "HIP,RArad,DErad,Plx,e_Plx,pmRA,pmDE,Hpmag,B-V";
const rows = [];
for (let index = 0; index < hips.length; index += 100) {
  const batch = hips.slice(index, index + 100);
  const url = new URL("https://vizier.cfa.harvard.edu/viz-bin/asu-tsv");
  url.searchParams.set("-source", "I/311/hip2");
  url.searchParams.set("HIP", batch.join(","));
  url.searchParams.set("-out", columns);
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`VizieR returned ${response.status}.`);
  rows.push(...parse(await response.text()));
  process.stderr.write(`HIP2 ${Math.min(index + batch.length, hips.length)}/${hips.length}\n`);
}
if (rows.length !== hips.length) {
  throw new Error(`Expected ${hips.length} HIP2 records, received ${rows.length}.`);
}
fs.writeFileSync(outputPath, `${JSON.stringify(rows, null, 2)}\n`);

function parse(text) {
  const lines = text.split(/\r?\n/);
  const headerIndex = lines.findIndex((line) => line.startsWith("HIP\t"));
  if (headerIndex < 0) throw new Error("VizieR response has no HIP2 table.");
  return lines
    .slice(headerIndex + 3)
    .filter((line) => line.trim())
    .map((line) => {
      const [
        hip,
        raDegrees,
        decDegrees,
        parallaxMas,
        parallaxErrorMas,
        pmRa,
        pmDec,
        magnitudeHp,
        colorBv,
      ] = line.split("\t").map((value) => value.trim());
      return {
        hip: Number(hip),
        raDegrees: Number(raDegrees),
        decDegrees: Number(decDegrees),
        parallaxMas: Number(parallaxMas),
        parallaxErrorMas: Number(parallaxErrorMas),
        pmRaMasYr: Number(pmRa),
        pmDecMasYr: Number(pmDec),
        magnitudeHp: Number(magnitudeHp),
        colorBv: Number(colorBv),
      };
    });
}
