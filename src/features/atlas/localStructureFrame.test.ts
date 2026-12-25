import { describe, expect, it } from "vitest";
import { resolveLocalStructureFrame } from "./localStructureFrame";

describe("resolved local structure frames", () => {
  it("enters L3 and then L2 by source radius, with hysteresis independent of selection and time", () => {
    expect(resolveLocalStructureFrame("galactic", false, 81, 10)).toBeNull();
    expect(resolveLocalStructureFrame("galactic", false, 79, 10)?.level).toBe("stellar");
    expect(resolveLocalStructureFrame("stellar", true, 95, 10)?.level).toBe("stellar");
    expect(resolveLocalStructureFrame("stellar", true, 101, 10)).toBeNull();
    expect(resolveLocalStructureFrame("stellar", true, 10, 10)?.level).toBe("solar");
    expect(resolveLocalStructureFrame("solar", true, 14, 10)?.level).toBe("solar");
    expect(resolveLocalStructureFrame("solar", true, 16, 10)?.level).toBe("stellar");
    expect(resolveLocalStructureFrame("galactic", false, 0, 10)?.level).toBe("solar");
  });
  it("provides existing Atlas transition edges for both local boundaries", () => {
    expect(resolveLocalStructureFrame("stellar", true, 13, 10)?.transition).toMatchObject({
      from: "solar",
      to: "stellar",
    });
    expect(resolveLocalStructureFrame("stellar", true, 80, 10)?.transition).toMatchObject({
      from: "stellar",
      to: "galactic",
    });
    expect(resolveLocalStructureFrame("galactic", false, Infinity, 10)).toBeNull();
  });
});
