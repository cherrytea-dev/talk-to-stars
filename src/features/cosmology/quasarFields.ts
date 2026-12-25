import type { DesiEdrBinaryTracer } from "./desiEdrBinaryPack";
import type { loadObservedDesiSurvey } from "./observedDesiSurvey";

const RAD = Math.PI / 180;

/** Gnomonic tangent-plane coordinates. East is left and north is up on the chart. */
export function projectQuasar(ra: number, dec: number, centre: { ra: number; dec: number }) {
  const delta = (ra - centre.ra) * RAD;
  const d = dec * RAD;
  const d0 = centre.dec * RAD;
  const cosDistance = Math.sin(d0) * Math.sin(d) + Math.cos(d0) * Math.cos(d) * Math.cos(delta);
  return {
    x: (-Math.cos(d) * Math.sin(delta)) / cosDistance,
    y: -(Math.cos(d0) * Math.sin(d) - Math.sin(d0) * Math.cos(d) * Math.cos(delta)) / cosDistance,
  };
}

export function buildQuasarFields({
  pack,
  manifest,
}: Awaited<ReturnType<typeof loadObservedDesiSurvey>>) {
  const fields = manifest.rosettes.map((field) => ({
    ...field,
    radius: Math.tan(field.angularRadiusDegrees * RAD),
    points: [] as { record: DesiEdrBinaryTracer; x: number; y: number }[],
  }));
  const byId = new Map(fields.map((field) => [field.id, field]));
  for (const record of pack.tracers) {
    if (record.tracer !== "QSO") continue;
    const field = byId.get(record.rosette);
    if (!field) throw new Error("QSO refers to an unknown DESI field");
    field.points.push({
      record,
      ...projectQuasar(record.raDegrees, record.decDegrees, field.centreIcrsDegrees),
    });
  }
  return fields.filter((field) => field.points.length > 0);
}

export type QuasarField = ReturnType<typeof buildQuasarFields>[number];
