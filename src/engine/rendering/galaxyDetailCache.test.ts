import { Group } from "three/webgpu";
import { describe, expect, it, vi } from "vitest";
import { GalaxyDetailCache, type GalaxyWorkerPort } from "./galaxyDetailCache";
import { getGalaxyReconstructionProfile } from "../../features/extragalactic/galaxyReconstruction";
import { LOCAL_GROUP_OBJECTS_BY_ID } from "../../features/cosmos/localGroupCatalog";
import type { GalaxyReconstructionData } from "../../features/extragalactic/galaxyReconstructionData";

const profile = getGalaxyReconstructionProfile(
  LOCAL_GROUP_OBJECTS_BY_ID.get("large-magellanic-cloud")!,
)!;
const data: GalaxyReconstructionData = {
  sampleCount: 0,
  channels: [],
  medium: {
    width: 1,
    height: 1,
    depth: 1,
    depthRatio: 1,
    emissive: new Uint8Array(4),
    occlusive: new Uint8Array(4),
  },
};
function setup(capacity = 2) {
  const worker: GalaxyWorkerPort = {
    onmessage: null,
    onerror: null,
    postMessage: vi.fn(),
    terminate: vi.fn(),
  };
  const factory = vi.fn(() => worker);
  const visuals: Array<{ root: Group; dispose: ReturnType<typeof vi.fn> }> = [];
  const create = vi.fn((_id: string, _profile: typeof profile, _data: GalaxyReconstructionData) => {
    const visual = { root: new Group(), dispose: vi.fn() };
    visuals.push(visual);
    return visual;
  });
  const cache = new GalaxyDetailCache(create, capacity, factory);
  const reply = () => {
    const call = vi.mocked(worker.postMessage).mock.lastCall![0] as { id: number };
    worker.onmessage!({ data: { id: call.id, result: data } } as MessageEvent);
  };
  return { cache, worker, factory, visuals, create, reply };
}

describe("galaxy detail admission and cache", () => {
  it("starts lazily, prioritizes the selected target, and never dispatches a second concurrent job", () => {
    const { cache, worker, factory, create, reply } = setup();
    cache.beginFrame();
    cache.endFrame(0);
    expect(factory).not.toHaveBeenCalled();
    cache.request("other", profile, 100, 0);
    cache.request("lowest", profile, -1, 0);
    cache.request("selected", profile, 1_000_000, 0);
    cache.endFrame(0);
    expect(cache.stats).toMatchObject({ queued: 1, jobs: 1, resident: 0 });
    cache.endFrame(1);
    expect(worker.postMessage).toHaveBeenCalledOnce();
    reply();
    expect(create).not.toHaveBeenCalled(); // A worker response cannot upload GPU state.
    cache.endFrame(10);
    expect(create.mock.calls[0][0]).toBe("selected");
    expect(cache.request("selected", profile, 1, 10)?.weight).toBe(0);
    expect(cache.request("selected", profile, 1, 260)?.weight).toBe(1);
    cache.dispose();
  });

  it("drops obsolete work and late responses when the camera moves or the scene closes", () => {
    const { cache, create, reply, worker } = setup();
    cache.beginFrame();
    cache.request("old-view", profile, 1, 0);
    cache.endFrame(0);
    cache.beginFrame(); // Old target is no longer visible.
    reply();
    cache.endFrame(1);
    expect(create).not.toHaveBeenCalled();
    cache.request("new-view", profile, 1, 2);
    cache.endFrame(2);
    const late = worker.onmessage!;
    cache.dispose();
    late({ data: { id: 2, result: data } } as MessageEvent);
    expect(create).not.toHaveBeenCalled();
    expect(worker.terminate).toHaveBeenCalled();
  });

  it("bounds retained models and releases the least recently used off-screen visual", () => {
    const { cache, reply, visuals } = setup(2);
    for (const [i, id] of ["first", "second", "third"].entries()) {
      cache.beginFrame();
      cache.request(id, profile, 1, i * 1000);
      cache.endFrame(i * 1000);
      reply();
      cache.endFrame(i * 1000 + 1);
    }
    expect(cache.stats.resident).toBe(2);
    expect(visuals[0].dispose).toHaveBeenCalledOnce();
    expect(visuals[1].dispose).not.toHaveBeenCalled();
    cache.dispose();
    expect(visuals[1].dispose).toHaveBeenCalledOnce();
    expect(visuals[2].dispose).toHaveBeenCalledOnce();
  });

  it("keeps the simplified fallback on worker failure without a retry storm", () => {
    const { cache, worker, factory } = setup();
    cache.beginFrame();
    cache.request("failed", profile, 1, 0);
    cache.endFrame(0);
    worker.onerror!({} as ErrorEvent);
    cache.endFrame(1);
    cache.endFrame(2);
    expect(cache.request("failed", profile, 1, 3)).toBeUndefined();
    expect(factory).toHaveBeenCalledOnce();
    expect(cache.stats.jobs).toBe(0);
    cache.dispose();
  });
});
