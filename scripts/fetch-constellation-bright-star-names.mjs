import fs from "node:fs";

const [hipMainPath, outputPath] = process.argv.slice(2);
if (!hipMainPath || !outputPath) {
  throw new Error(
    "Usage: node scripts/fetch-constellation-bright-star-names.mjs <hip-main.json> <output.json>",
  );
}

const hipMain = JSON.parse(fs.readFileSync(hipMainPath, "utf8"));
const hipByHd = new Map(hipMain.flatMap((record) => (record.hd ? [[record.hd, record.hip]] : [])));
const hds = [...hipByHd.keys()];
const records = [];
for (let index = 0; index < hds.length; index += 100) {
  const batch = hds.slice(index, index + 100);
  const url = new URL("https://vizier.cfa.harvard.edu/viz-bin/asu-tsv");
  url.searchParams.set("-source", "V/50/catalog");
  url.searchParams.set("HD", batch.join(","));
  url.searchParams.set("-out", "HR,Name,HD,SAO");
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`VizieR returned ${response.status}.`);
  records.push(...parse(await response.text(), hipByHd));
  process.stderr.write(
    `Bright Star names ${Math.min(index + batch.length, hds.length)}/${hds.length}\n`,
  );
}

const byHip = new Map(records.map((record) => [record.hip, record]));
fs.writeFileSync(
  outputPath,
  `${JSON.stringify(
    [...byHip.values()].sort((left, right) => left.hip - right.hip),
    null,
    2,
  )}\n`,
);

function parse(text, hipByHd) {
  const lines = text.split(/\r?\n/);
  const headerIndex = lines.findIndex((line) => line.startsWith("HR\t"));
  if (headerIndex < 0) throw new Error("VizieR response has no Bright Star table.");
  return lines
    .slice(headerIndex + 3)
    .filter((line) => line.trim())
    .flatMap((line) => {
      const [hr, rawName, hd, sao] = line.split("\t").map((value) => value.trim());
      const hip = hipByHd.get(Number(hd));
      return hip
        ? [
            {
              hip,
              hr: hr ? Number(hr) : null,
              hd: Number(hd),
              sao: sao ? Number(sao) : null,
              brightStarName: rawName || null,
            },
          ]
        : [];
    });
}
