import { createHash } from "node:crypto";
/** Fortin TABLEDATA reader. Gaia identifiers remain strings (never IEEE-754 numbers). */
export function parseCompactBinaryVotable(xml) {
  const fields = [...xml.matchAll(/<FIELD\b([^>]*?)\/?\s*>/g)].map(([, attrs]) => {
    const attr = (key) => new RegExp(`\\b${key}="([^"]*)"`).exec(attrs)?.[1];
    return { name: attr("name"), unit: attr("unit") };
  });
  const decode = (s) =>
    s
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .trim();
  const rows = [...xml.matchAll(/<TR\b[^>]*>([\s\S]*?)<\/TR>/g)].map(([, tr]) => {
    const values = [...tr.matchAll(/<TD\b[^>]*>([\s\S]*?)<\/TD>|<TD\s*\/>/g)].map((m) =>
      decode(m[1] ?? ""),
    );
    if (values.length !== fields.length) throw new Error("VOTable field count mismatch");
    return Object.fromEntries(fields.map((f, i) => [f.name, values[i]]));
  });
  return { rows, units: Object.fromEntries(fields.map((f) => [f.name, f.unit])) };
}
export const compactIdentity = (s) =>
  s
    .toLowerCase()
    .replace(/^v\*\s*/, "")
    .replace(/[^a-z0-9+-]/g, "");
export function normalizeCompactBinary(row, catalogue, units) {
  const number = (key, scale = 1) => {
    const value = row[key]?.trim();
    return value && Number.isFinite(Number(value)) ? Number(value) * scale : null;
  };
  const aliases = [
    ...new Set(
      Object.entries(row)
        .filter(([k, v]) => /_ID$/.test(k) && v && k !== "Gaia_ID")
        .map(([, v]) => v),
    ),
  ];
  const kind =
    row.Compact === "BH" ? "black-hole" : row.Compact === "NS" ? "neutron-star" : "unknown";
  const confidence =
    catalogue === "fortin-lmxb"
      ? row.Compact_flag === "0"
        ? "secure"
        : "candidate"
      : kind === "neutron-star" && number("Spin_period") > 0
        ? "secure"
        : "reported";
  const gaiaDistance = row.Gaia_flag === "1" ? null : number("Gaia_Distance");
  const otherDistance = number("Other_Distance", 1000);
  const distance =
    catalogue === "fortin-hmxb"
      ? number("Distance")
      : otherDistance > 0
        ? otherDistance
        : gaiaDistance;
  return {
    id: `xrb:${catalogue}:${compactIdentity(row.Main_ID).slice(0, 48)}-${createHash("sha256").update(row.Main_ID).digest("hex").slice(0, 8)}`,
    name: row.Popular_ID || row.Main_ID,
    aliases,
    sourceId: catalogue,
    sourceRow: row.Main_ID,
    compactKind: kind,
    confidence,
    status: row.Status || "catalogue-reported",
    gaiaId: /^\d+$/.test(row.Gaia_ID) ? row.Gaia_ID : null,
    gaiaAssociationFlag: row.Gaia_flag || null,
    raDegrees: number("RAdeg"),
    decDegrees: number("DEdeg"),
    distanceParsecs: distance > 0 ? distance : null,
    distanceBasis:
      catalogue === "fortin-hmxb"
        ? "Catalogue distance"
        : otherDistance > 0
          ? "Published non-Gaia distance"
          : "Catalogue Gaia counterpart distance; association flag retained",
    compactMassSolar: number("Mx") > 0 ? number("Mx") : null,
    companionMassSolar: number("Mo") > 0 ? number("Mo") : null,
    periodDays: number("Period", units.Period === "hr" ? 1 / 24 : 1),
    eccentricity: number("Eccentricity"),
    spinPeriodSeconds: number("Spin_period"),
    spectralType: row.Spectype || null,
    companionKind: /\bWD\b|white dwarf/i.test(row.Spectype)
      ? "white-dwarf"
      : row.Spectype
        ? "star"
        : "unknown",
    evidence: Object.fromEntries(
      Object.entries(row).filter(
        ([k, v]) =>
          v && (/_ref$|_flag$/.test(k) || ["Compact", "Status", "Bursts", "Comments"].includes(k)),
      ),
    ),
  };
}
