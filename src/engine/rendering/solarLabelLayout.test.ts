import { expect, it } from "vitest";
import { placeSolarLabel } from "./solarLabelLayout";

it("keeps overlapping ordinary labels at their anchors and reserves a nearby slot for hover", () => {
  const anchor = { x: 150, y: 100, width: 64, height: 10 };
  expect(placeSolarLabel(anchor, [anchor], 3, 600, 400)).toBeUndefined();
  expect(placeSolarLabel(anchor, [anchor], 1, 600, 400)).toBe(82);
});

it("limits nearby groups across boundaries and admits labels in other parts of the sky", () => {
  const anchor = { x: 160, y: 100, width: 16, height: 8 };
  const placed = [
    { ...anchor, x: 100 },
    { ...anchor, x: 210 },
  ];
  expect(placeSolarLabel(anchor, placed, 3, 600, 400)).toBeUndefined();
  expect(placeSolarLabel({ ...anchor, x: 360 }, placed, 3, 600, 400)).toBe(100);
  expect(placeSolarLabel(anchor, placed, 0, 600, 400)).toBe(100);
});
