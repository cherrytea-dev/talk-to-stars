/** ATNF v2 text format. Keep original field tokens and references for auditability. */
export function parseAtnfDatabase(text) {
  const version = /^#CATALOGUE\s+(\S+)/m.exec(text)?.[1];
  if (!version) throw new Error("Missing ATNF catalogue version");
  const records = text.split(/^@.*$/m).flatMap((block) => {
    const fields = {};
    for (const line of block.split(/\r?\n/)) {
      if (!line.trim() || line.startsWith("#")) continue;
      const [key, ...tokens] = line.trim().split(/\s+/);
      // ATNF can repeat measurements; preserve the first selected solution.
      if (!(key in fields)) fields[key] = tokens;
    }
    if (!fields.PSRJ) return [];
    const number = (key) => numeric(fields[key]?.[0]);
    const position = equatorialPosition(fields);
    const period = number("P0") ?? reciprocal(number("F0"));
    const f0 = number("F0") ?? reciprocal(period);
    const periodDerivative =
      number("P1") ?? (number("F1") !== null && f0 > 0 ? -number("F1") / f0 ** 2 : null);
    const distance = selectAtnfDistance(fields);
    const name = fields.PSRJ[0];
    return [
      {
        name,
        bName: fields.PSRB?.[0] ?? null,
        ...position,
        positionEpochMjd: number("POSEPOCH"),
        periodSeconds: period > 0 ? period : null,
        periodDerivative,
        timingEpochMjd: number("PEPOCH"),
        distance,
        typeCodes: fields.TYPE?.[0] ?? "",
        binaryModel: fields.BINARY?.[0] ?? null,
        association: fields.ASSOC?.[0] ?? null,
        // These formulae assume intrinsic spin-down and conventional NS I/R.
        // Do not compute from negative Pdot (e.g. cluster acceleration).
        characteristicAgeYears:
          period > 0 && periodDerivative > 0
            ? period / (2 * periodDerivative * 365.25 * 86400)
            : null,
        dipoleFieldGauss:
          period > 0 && periodDerivative > 0 ? 3.2e19 * Math.sqrt(period * periodDerivative) : null,
        fields: Object.fromEntries(
          Object.entries(fields).filter(([key]) =>
            [
              "PSRJ",
              "PSRB",
              "RAJ",
              "DECJ",
              "ELONG",
              "ELAT",
              "POSEPOCH",
              "PX",
              "DIST_A",
              "DIST_AMN",
              "DIST_AMX",
              "DIST_DM",
              "DIST_DM1",
              "P0",
              "P1",
              "F0",
              "F1",
              "PEPOCH",
              "TYPE",
              "BINARY",
              "ASSOC",
              "DM",
              "S1400",
            ].includes(key),
          ),
        ),
      },
    ];
  });
  const expected = Number(/# Number of pulsars is (\d+)/.exec(text)?.[1]);
  if (records.length !== expected || new Set(records.map((r) => r.name)).size !== records.length)
    throw new Error("ATNF count mismatch or duplicate PSRJ identity");
  return { version, records };
}

function numeric(value) {
  if (value === undefined || !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[EeDd][+-]?\d+)?$/.test(value))
    return null;
  const result = Number(value.replace(/[Dd]/, "e"));
  return Number.isFinite(result) ? result : null;
}

function reciprocal(value) {
  return value > 0 ? 1 / value : null;
}

export function atnfUncertainty(tokens) {
  if (!tokens || !/^\d+$/.test(tokens[1] ?? "")) return null;
  const [mantissa, exponent = "0"] = tokens[0].toLowerCase().split(/[ed]/);
  const decimals = mantissa.split(".")[1]?.length ?? 0;
  return Number(tokens[1]) * 10 ** (Number(exponent) - decimals);
}

/** Mirrors defineDistance in the pinned ATNF source, with method disclosure. */
export function selectAtnfDistance(fields) {
  const n = (key) => numeric(fields[key]?.[0]);
  const independent = n("DIST_A");
  const px = n("PX");
  const pxError = atnfUncertainty(fields.PX);
  const low = n("DIST_AMN");
  const high = n("DIST_AMX");
  const dm = n("DIST_DM");
  let kpc = null;
  let method = "unavailable";
  if (independent > 0) {
    kpc = independent;
    method = "independent";
  } else if (px > 0 && pxError > 0 && px / pxError > 3) {
    kpc = 1 / px;
    method = "parallax";
  } else if (low > 0 && high >= low) {
    kpc = dm > 0 ? Math.min(high, Math.max(low, dm)) : (low + high) / 2;
    method = "association-bounds";
  } else if (dm > 0) {
    kpc = dm;
    method = "dispersion-model-ymw16";
  }
  // A one-sided bound alone is never a fabricated spatial coordinate.
  return {
    parsecs: kpc === null ? null : kpc * 1000,
    method,
    lowerBoundParsecs: low > 0 ? low * 1000 : null,
    upperBoundParsecs: high > 0 ? high * 1000 : null,
    parallaxMas: px,
    parallaxErrorMas: pxError,
  };
}

function sexagesimal(value) {
  if (!value) return null;
  const parts = value.replace(/^[+-]/, "").split(":").map(Number);
  if (!parts.every(Number.isFinite)) return null;
  return (
    (value.startsWith("-") ? -1 : 1) * (parts[0] + (parts[1] ?? 0) / 60 + (parts[2] ?? 0) / 3600)
  );
}

export function equatorialPosition(fields) {
  const ra = sexagesimal(fields.RAJ?.[0]);
  const dec = sexagesimal(fields.DECJ?.[0]);
  if (ra !== null && dec !== null)
    return { raDegrees: ra * 15, decDegrees: dec, positionBasis: "ICRS-J2000" };
  const longitude = numeric(fields.ELONG?.[0]);
  const latitude = numeric(fields.ELAT?.[0]);
  if (longitude === null || latitude === null)
    return { raDegrees: null, decDegrees: null, positionBasis: "unavailable" };
  const l = (longitude * Math.PI) / 180;
  const b = (latitude * Math.PI) / 180;
  const e = (23.4392911 * Math.PI) / 180;
  const x = Math.cos(b) * Math.cos(l);
  const y = Math.cos(b) * Math.sin(l) * Math.cos(e) - Math.sin(b) * Math.sin(e);
  const z = Math.cos(b) * Math.sin(l) * Math.sin(e) + Math.sin(b) * Math.cos(e);
  return {
    raDegrees: ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360,
    decDegrees: (Math.asin(Math.max(-1, Math.min(1, z))) * 180) / Math.PI,
    positionBasis: "ecliptic-J2000-to-ICRS",
  };
}
