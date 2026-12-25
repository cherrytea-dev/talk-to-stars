import fs from "node:fs";

const [outputPath] = process.argv.slice(2);
if (!outputPath) throw new Error("Usage: node scripts/fetch-iau-star-names.mjs <output.json>");

const sourceUrl = "https://exopla.net/star-names/modern-iau-star-names/";
const response = await fetch(sourceUrl, { signal: AbortSignal.timeout(90_000) });
if (!response.ok) throw new Error(`IAU WGSN catalogue returned ${response.status}.`);
const html = await response.text();
const rows = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].flatMap((row) => {
  const cells = [...row[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((cell) =>
    decodeHtml(stripTags(cell[1])).trim(),
  );
  if (cells.length < 5 || !/^\d+[A-Z]?$/.test(cells[3])) return [];
  return [
    {
      name: cells[0],
      designation: cells[2],
      hip: Number.parseInt(cells[3], 10),
      hipComponent: cells[3].replace(/^\d+/, "") || null,
      bayerId: cells[4] || null,
      sourceUrl,
    },
  ];
});
if (rows.length < 400)
  throw new Error(`Expected a full IAU WGSN table, parsed only ${rows.length}.`);
fs.writeFileSync(outputPath, `${JSON.stringify(rows, null, 2)}\n`);

function stripTags(value) {
  return value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
}

function decodeHtml(value) {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#039;", "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)));
}
