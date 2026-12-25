import type { AtlasLevel } from "../../features/atlas/atlasLevels";
import type { FlightSnapshot } from "./urlState";

export interface NavigationCheckpoint {
  snapshot: FlightSnapshot;
  level: AtlasLevel;
  localSystemId: string | null;
  followId: string | null;
  orbitId: string | null;
}

export interface NavigationAction {
  targetId: string;
  fly?: true;
  view?: "beam";
}

interface NavigationEntry {
  before: NavigationCheckpoint;
  action: NavigationAction;
}

export class NavigationHistory {
  private readonly past: NavigationEntry[] = [];
  private readonly future: NavigationEntry[] = [];

  record(entry: NavigationEntry) {
    this.past.push(entry);
    if (this.past.length > 50) this.past.shift();
    this.future.length = 0;
  }

  undo() {
    const entry = this.past.pop();
    if (entry) this.future.push(entry);
    return entry;
  }

  redo() {
    const entry = this.future.pop();
    if (entry) this.past.push(entry);
    return entry;
  }

  clear() {
    this.past.length = this.future.length = 0;
  }
}
