import { describe, expect, it } from "vitest";

import { SOLAR_OBJECTS_BY_ID } from "../../features/solar/solarCatalog";
import { getSelectedL1SystemId, isObjectInL1System } from "./localAtlasFocus";

describe("selected L1 focus", () => {
  it("uses the selected planet or dwarf planet as the only L1 system candidate", () => {
    const ceres = SOLAR_OBJECTS_BY_ID.get("ceres");
    const jupiter = SOLAR_OBJECTS_BY_ID.get("jupiter")!;
    const systemId = getSelectedL1SystemId(ceres);

    expect(systemId).toBe("ceres");
    expect(isObjectInL1System(jupiter, systemId!)).toBe(false);
  });

  it("maps a selected moon to its parent L1 system", () => {
    expect(getSelectedL1SystemId(SOLAR_OBJECTS_BY_ID.get("europa"))).toBe("jupiter");
    expect(getSelectedL1SystemId(SOLAR_OBJECTS_BY_ID.get("charon"))).toBe("pluto");
  });

  it("opens compact trans-Neptunian systems from their host object", () => {
    expect(getSelectedL1SystemId(SOLAR_OBJECTS_BY_ID.get("orcus"))).toBe("orcus");
    expect(getSelectedL1SystemId(SOLAR_OBJECTS_BY_ID.get("gonggong"))).toBe("gonggong");
    expect(getSelectedL1SystemId(SOLAR_OBJECTS_BY_ID.get("quaoar"))).toBe("quaoar");
    expect(getSelectedL1SystemId(SOLAR_OBJECTS_BY_ID.get("sedna"))).toBeNull();
  });

  it("keeps a compact-system moon in the same L1 host", () => {
    const vanth = SOLAR_OBJECTS_BY_ID.get("vanth")!;
    const xiangliu = SOLAR_OBJECTS_BY_ID.get("xiangliu")!;

    expect(getSelectedL1SystemId(vanth)).toBe("orcus");
    expect(getSelectedL1SystemId(xiangliu)).toBe("gonggong");
    expect(isObjectInL1System(vanth, "orcus")).toBe(true);
    expect(isObjectInL1System(xiangliu, "gonggong")).toBe(true);
  });

  it("does not reveal an L1 system for a selected non-system object", () => {
    expect(getSelectedL1SystemId(SOLAR_OBJECTS_BY_ID.get("vesta"))).toBeNull();
    expect(getSelectedL1SystemId(SOLAR_OBJECTS_BY_ID.get("voyager-1"))).toBeNull();
  });
});
