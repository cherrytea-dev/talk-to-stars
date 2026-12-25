export interface AppearanceMeasurement {
  value: number | null;
  errorPlus: number | null;
  errorMinus: number | null;
  limit: number | null;
  origin: "published" | "published-fit" | "calculated" | "unknown";
  referenceUrl: string | null;
}

export interface ExoplanetAppearanceEvidence {
  radius: AppearanceMeasurement;
  mass: AppearanceMeasurement;
  massProvenance: "mass" | "inclination-corrected" | "minimum-mass" | "mass-radius" | "unknown";
  equilibriumTemperature: AppearanceMeasurement;
}

export interface AppearanceEvidenceSnapshot {
  schemaVersion: number;
  retrievedAt: string;
  sourceUrl: string;
  sourceRevision: string;
  catalogueRevision: string;
  missingPlanetNames: readonly string[];
  columns: readonly string[];
  references: readonly string[];
  rows: readonly (readonly (string | number | null)[])[];
}

/** Reference HTML is parsed as data and is never injected into the DOM. */
export function decodeAppearanceEvidence(snapshot: AppearanceEvidenceSnapshot) {
  const provenance: Record<string, ExoplanetAppearanceEvidence["massProvenance"]> = {
    Mass: "mass",
    "Msin(i)/sin(i)": "inclination-corrected",
    "M*sin(i)/sin(i)": "inclination-corrected",
    Msini: "minimum-mass",
    "M*sini": "minimum-mass",
    "M-R relationship": "mass-radius",
  };
  return new Map(
    snapshot.rows.map((row) => {
      const data = Object.fromEntries(snapshot.columns.map((column, i) => [column, row[i]]));
      const measurement = (prefix: string): AppearanceMeasurement => {
        const refIndex = data[`${prefix}_reflink`];
        const html = typeof refIndex === "number" ? snapshot.references[refIndex] : "";
        const href = /href\s*=\s*["']?([^\s"'>]+)/i.exec(html ?? "")?.[1];
        const url = href ? new URL(href, snapshot.sourceUrl).href : null;
        return {
          value: finite(data[prefix]),
          errorPlus: finite(data[`${prefix}err1`]),
          errorMinus: finite(data[`${prefix}err2`]),
          limit: finite(data[`${prefix}lim`]),
          origin: /calculated[_ ]value/i.test(html ?? "")
            ? "calculated"
            : url
              ? "published"
              : "unknown",
          referenceUrl: url?.startsWith("https://") ? url : null,
        };
      };
      return [
        String(data.pl_name),
        {
          radius: measurement("pl_rade"),
          mass: measurement("pl_bmasse"),
          massProvenance: provenance[String(data.pl_bmassprov)] ?? "unknown",
          equilibriumTemperature: { ...measurement("pl_eqt"), origin: "calculated" },
        },
      ] as const;
    }),
  );
}

function finite(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
