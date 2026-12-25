import type { GalaxyReconstructionProfile } from "../../features/extragalactic/galaxyReconstruction";
import type { GalaxyReconstructionData } from "../../features/extragalactic/galaxyReconstructionData";
import type { Group } from "three/webgpu";

export interface GalaxyWorkerPort {
  onmessage:
    | ((
        event: MessageEvent<{ id: number; result?: GalaxyReconstructionData; error?: string }>,
      ) => void)
    | null;
  onerror: ((event: ErrorEvent) => void) | null;
  postMessage(message: unknown): void;
  terminate(): void;
}

interface DetailVisual {
  root: Group;
  dispose: () => void;
}
interface Request {
  profile: GalaxyReconstructionProfile;
  priority: number;
}

/** One worker job and one GPU admission at a time. Visible requests replace
 * obsolete queued work every frame; an LRU retains at most eight near models.
 * Pending/failed jobs always leave the analytic far model available.
 */
export class GalaxyDetailCache<T extends DetailVisual> {
  private readonly cache = new Map<string, { visual: T; created: number }>();
  private readonly wanted = new Map<string, Request>();
  private readonly failed = new Set<string>();
  private worker?: GalaxyWorkerPort;
  private active?: { id: string; requestId: number; profile: GalaxyReconstructionProfile };
  private ready?: {
    id: string;
    profile: GalaxyReconstructionProfile;
    data: GalaxyReconstructionData;
  };
  private sequence = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private disposed = false;

  constructor(
    private readonly create: (
      id: string,
      profile: GalaxyReconstructionProfile,
      data: GalaxyReconstructionData,
    ) => T,
    private readonly capacity = 8,
    private readonly factory: () => GalaxyWorkerPort = () =>
      new Worker(
        new URL("../../features/extragalactic/galaxyReconstructionWorker.ts", import.meta.url),
        { type: "module" },
      ),
  ) {}

  beginFrame() {
    this.wanted.clear();
    for (const { visual } of this.cache.values()) visual.root.visible = false;
  }

  request(id: string, profile: GalaxyReconstructionProfile, priority: number, now: number) {
    if (this.disposed) return undefined;
    this.wanted.set(id, { profile, priority });
    if (this.wanted.size > this.capacity) {
      const lowest = [...this.wanted].sort((a, b) => a[1].priority - b[1].priority)[0][0];
      this.wanted.delete(lowest);
      const rejected = this.cache.get(lowest);
      if (rejected) rejected.visual.root.visible = false;
      if (lowest === id) return undefined;
    }
    const entry = this.cache.get(id);
    if (!entry) return undefined;
    this.cache.delete(id);
    this.cache.set(id, entry);
    entry.visual.root.visible = true;
    return { visual: entry.visual, weight: Math.min(1, Math.max(0, (now - entry.created) / 250)) };
  }

  endFrame(now: number) {
    if (this.disposed) return;
    if (this.ready) {
      const ready = this.ready;
      this.ready = undefined;
      if (this.wanted.has(ready.id)) {
        try {
          const visual = this.create(ready.id, ready.profile, ready.data);
          visual.root.visible = false;
          this.cache.set(ready.id, { visual, created: now });
        } catch {
          this.failed.add(ready.id);
        }
      }
    }
    for (const [id, entry] of this.cache) {
      if (this.cache.size <= this.capacity) break;
      if (this.wanted.has(id)) continue;
      entry.visual.dispose();
      this.cache.delete(id);
    }
    if (this.active) return;
    const next = [...this.wanted]
      .filter(([id]) => !this.cache.has(id) && !this.failed.has(id))
      .sort((a, b) => b[1].priority - a[1].priority)[0];
    if (!next) return;
    const [id, request] = next;
    const requestId = ++this.sequence;
    try {
      const worker = (this.worker ??= this.factory());
      this.active = { id, requestId, profile: request.profile };
      worker.onmessage = ({ data }) => {
        if (this.disposed || data.id !== this.active?.requestId) return;
        clearTimeout(this.timer);
        this.active = undefined;
        if (data.result) this.ready = { id, profile: request.profile, data: data.result };
        else this.failed.add(id);
      };
      worker.onerror = () => this.failActive();
      this.timer = setTimeout(() => this.failActive(), 15_000);
      worker.postMessage({ id: requestId, profile: request.profile });
    } catch {
      this.failed.add(id);
      this.failActive();
    }
  }

  private failActive() {
    if (this.active) this.failed.add(this.active.id);
    clearTimeout(this.timer);
    this.active = undefined;
    this.worker?.terminate();
    this.worker = undefined;
  }

  get stats() {
    return {
      resident: this.cache.size,
      active: [...this.cache.values()].filter(({ visual }) => visual.root.visible).length,
      queued: [...this.wanted.keys()].filter(
        (id) =>
          !this.cache.has(id) &&
          id !== this.active?.id &&
          id !== this.ready?.id &&
          !this.failed.has(id),
      ).length,
      jobs: Number(Boolean(this.active || this.ready)),
    };
  }

  dispose() {
    this.disposed = true;
    this.failActive();
    for (const { visual } of this.cache.values()) visual.dispose();
    this.cache.clear();
    this.wanted.clear();
    this.ready = undefined;
  }
}
