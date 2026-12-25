import { describe, expect, it } from "vitest";

import { choosePickCandidate } from "./picking";

describe("object picking", () => {
  it("selects a small body's proxy when its centre is in front of a planet", () => {
    expect(
      choosePickCandidate({ value: "saturn", distance: 10 }, [
        { value: "saturn", centreDistance: 12 },
        { value: "rhea", centreDistance: 8 },
      ]),
    ).toBe("rhea");
  });

  it("does not select an occluded moon through a foreground planet", () => {
    expect(
      choosePickCandidate({ value: "saturn", distance: 10 }, [
        { value: "rhea", centreDistance: 16 },
      ]),
    ).toBe("saturn");
  });
});
