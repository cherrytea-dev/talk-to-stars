import { describe, expect, it } from "vitest";

import {
  decodeSavedNavigatorTargets,
  loadSavedNavigatorTargets,
  SAVED_NAVIGATOR_TARGETS_STORAGE_KEY,
  type SavedNavigatorTarget,
} from "./savedNavigatorTargets";

const earth: SavedNavigatorTarget = {
  id: "earth",
  scope: "solar",
  label: "Earth",
  meta: "planet",
  color: "#6f9fd8",
  breadcrumb: ["Solar System", "Planets", "Earth"],
  savedAt: 10,
};

describe("saved Navigator targets", () => {
  it("loads valid targets newest first and deduplicates object ids", () => {
    const newerEarth = { ...earth, label: "Newer Earth", savedAt: 20 };
    const mars = { ...earth, id: "mars", label: "Mars", savedAt: 15 };

    expect(decodeSavedNavigatorTargets(JSON.stringify([earth, mars, newerEarth]))).toEqual([
      newerEarth,
      mars,
    ]);
  });

  it("ignores malformed records without losing valid targets", () => {
    expect(
      decodeSavedNavigatorTargets(
        JSON.stringify([earth, { ...earth, id: "", scope: "unknown" }, null]),
      ),
    ).toEqual([earth]);
  });

  it("falls back to an empty list when storage is unavailable or corrupt", () => {
    expect(
      loadSavedNavigatorTargets({
        getItem(key) {
          expect(key).toBe(SAVED_NAVIGATOR_TARGETS_STORAGE_KEY);
          throw new Error("storage disabled");
        },
      }),
    ).toEqual([]);
    expect(decodeSavedNavigatorTargets("not json")).toEqual([]);
  });
});
