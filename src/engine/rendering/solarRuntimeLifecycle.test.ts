import { describe, expect, it } from "vitest";

import {
  getSolarRuntimeLifecycleAction,
  shouldKeepSolarRuntimeActive,
} from "./solarRuntimeLifecycle";

describe("Solar System runtime lifecycle", () => {
  it("keeps full Solar System detail only in the local solar frame", () => {
    for (const level of ["body", "planetary", "solar"] as const) {
      expect(shouldKeepSolarRuntimeActive(level, "sun")).toBe(true);
    }

    for (const level of ["stellar", "galactic", "local-group", "local-volume"] as const) {
      expect(shouldKeepSolarRuntimeActive(level, "sun")).toBe(false);
    }
  });

  it("uses only the compact Sun anchor while another stellar system is local", () => {
    expect(shouldKeepSolarRuntimeActive("solar", "alpha-centauri")).toBe(false);
    expect(shouldKeepSolarRuntimeActive("planetary", "meowsa-system")).toBe(false);
  });

  it("emits lifecycle work only when the active state changes", () => {
    expect(getSolarRuntimeLifecycleAction(false, "galactic", "sun")).toBe("suspend");
    expect(getSolarRuntimeLifecycleAction(true, "local-volume", "sun")).toBe("none");
    expect(getSolarRuntimeLifecycleAction(true, "solar", "sun")).toBe("resume");
    expect(getSolarRuntimeLifecycleAction(false, "planetary", "sun")).toBe("none");
  });
});
