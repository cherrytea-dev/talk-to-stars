import { expect, it } from "vitest";
import { buildNavigatorTree } from "./navigatorTree";
import { navigationContext } from "./navigationContext";
import { NavigationHistory } from "../engine/state/navigationHistory";

it("offers the system, planet and sibling moons without treating groups as destinations", () => {
  const tree = buildNavigatorTree("solar", "all");
  const { route, related } = navigationContext(tree, "europa");
  expect(route.map(([id]) => id)).toEqual(["sun", "jupiter"]);
  expect(related.some((body) => body.id === "io")).toBe(true);
  expect(related.some((body) => body.id === "europa")).toBe(false);
  expect(navigationContext(tree, "jupiter").related.some((body) => body.id === "europa")).toBe(
    true,
  );
});

it("goes back across a selection and flight, preserving the previous trip", () => {
  const history = new NavigationHistory();
  function record(from: string, to: string, fly?: true) {
    history.record({
      before: {
        snapshot: { position: [1, 2, 3], quaternion: [0, 0, 0, 1], speed: 1, selectedId: from },
        level: "solar",
        localSystemId: null,
        followId: null,
        orbitId: null,
      },
      action: { targetId: to, fly },
    });
  }
  record("earth", "mars", true);
  record("mars", "phobos");
  record("phobos", "deimos");
  record("deimos", "deimos", true);
  expect(history.back()?.before.snapshot.selectedId).toBe("mars");
  expect(history.back()?.before.snapshot.selectedId).toBe("earth");
  expect(history.canUndo).toBe(false);
});
