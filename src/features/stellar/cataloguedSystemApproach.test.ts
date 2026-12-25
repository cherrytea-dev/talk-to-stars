import { describe, expect, it, vi } from "vitest";
import {
  CataloguedSystemApproachLoader,
  CATALOGUED_SYSTEM_APPROACH_ANCHORS,
} from "./cataloguedSystemApproach";
import {
  materializeGalacticCentreSystem,
  GALACTIC_CENTRE_SYSTEM_ID,
} from "../galactic-centre/galacticCentreSystems";

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("catalogue systems discovered during flight", () => {
  const anchor = CATALOGUED_SYSTEM_APPROACH_ANCHORS.find(
    (a) => a.systemId === GALACTIC_CENTRE_SYSTEM_ID,
  )!;
  const system = materializeGalacticCentreSystem(GALACTIC_CENTRE_SYSTEM_ID)!;

  it("loads the catalogue near its spatial anchor without selecting or searching for it", async () => {
    const load = vi.fn(anchor.load);
    const loaded = new Set<string>();
    const received = vi.fn((value) => loaded.add(value.descriptor.id));
    const loader = new CataloguedSystemApproachLoader(
      [{ ...anchor, load }],
      (id) => loaded.has(id),
      received,
    );
    loader.update({ ...anchor.position, z: anchor.position.z + anchor.radius * 1000 });
    await settle();
    expect(load).not.toHaveBeenCalled();
    loader.update({ ...anchor.position, z: anchor.position.z + anchor.radius * 80 });
    await vi.waitFor(() => expect(received).toHaveBeenCalledOnce());
    expect(received.mock.calls[0][0].descriptor.id).toBe(GALACTIC_CENTRE_SYSTEM_ID);
    expect(received.mock.calls[0][0].stars).toHaveLength(39);
    loader.update(anchor.position);
    await settle();
    expect(load).toHaveBeenCalledOnce();
  });

  it("recognizes a physical root selected on canvas and coalesces simultaneous proximity requests", async () => {
    let finish!: (value: typeof system) => void;
    const load = vi.fn(
      () =>
        new Promise<typeof system>((resolve) => {
          finish = resolve;
        }),
    );
    const received = vi.fn();
    const loader = new CataloguedSystemApproachLoader([{ ...anchor, load }], () => false, received);
    loader.requestForObject("sagittarius-a");
    await settle();
    expect(load).not.toHaveBeenCalled();
    loader.requestForObject("sagittarius-a-star");
    loader.update(anchor.position);
    loader.requestForObject(GALACTIC_CENTRE_SYSTEM_ID);
    await settle();
    expect(load).toHaveBeenCalledOnce();
    finish(system);
    await settle();
    expect(received).toHaveBeenCalledExactlyOnceWith(system);
  });

  it("does not allocate a late scene after disposal or retry failed imports every frame", async () => {
    let finish!: (value: typeof system) => void;
    const received = vi.fn();
    const loader = new CataloguedSystemApproachLoader(
      [
        {
          ...anchor,
          load: () =>
            new Promise((resolve) => {
              finish = resolve;
            }),
        },
      ],
      () => false,
      received,
    );
    loader.update(anchor.position);
    await settle();
    loader.dispose();
    finish(system);
    await settle();
    expect(received).not.toHaveBeenCalled();
    const failedLoad = vi.fn(async () => {
      throw new Error("offline");
    });
    const failed = new CataloguedSystemApproachLoader(
      [{ ...anchor, load: failedLoad }],
      () => false,
      received,
    );
    failed.update(anchor.position);
    await settle();
    failed.update(anchor.position);
    await settle();
    expect(failedLoad).toHaveBeenCalledOnce();
  });
});
