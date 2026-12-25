import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { decodeDesiEdrBinaryPack } from "./desiEdrBinaryPack";
import { buildQuasarFields, projectQuasar } from "./quasarFields";

describe("DESI quasar fields", () => {
  it("plots east to the left and north up across the RA seam", () => {
    const centre = { ra: 359, dec: 0 };
    expect(projectQuasar(0, 0, centre).x).toBeCloseTo(-Math.tan(Math.PI / 180), 12);
    expect(projectQuasar(359, 1, centre).y).toBeCloseTo(-Math.tan(Math.PI / 180), 12);
    expect(projectQuasar(91, 70, { ra: 90, dec: 70 }).x).toBeCloseTo(
      (-Math.PI / 180) * Math.cos((70 * Math.PI) / 180),
      6,
    );
  });

  it("preserves every sampled QSO, its field, source identity and angular extent", () => {
    const base = new URL("../../../public/assets/cosmological-survey/", import.meta.url);
    const pack = decodeDesiEdrBinaryPack(readFileSync(new URL("cosmological-survey.bin", base)));
    const manifest = JSON.parse(readFileSync(new URL("manifest.json", base), "utf8"));
    const fields = buildQuasarFields({ pack, manifest });
    expect(fields).toHaveLength(20);
    const points = fields.flatMap((field) => field.points);
    expect(points).toHaveLength(manifest.summary.displayCounts.QSO);
    expect(new Set(points.map(({ record }) => record.targetId)).size).toBe(13516);
    expect(
      fields.every((field) =>
        field.points.every(
          ({ record, x, y }) =>
            record.tracer === "QSO" &&
            record.rosette === field.id &&
            Math.hypot(x, y) <= field.radius + 1e-6,
        ),
      ),
    ).toBe(true);
    expect(fields[0].points[0].record.targetId).toBe("39627859735610794");
  });
});
