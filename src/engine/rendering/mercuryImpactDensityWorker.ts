/// <reference lib="webworker" />

import {
  integrateImpactDebris,
  type ImpactDebrisFlight,
  type ImpactDebrisSeeds,
} from "../../features/solar/mercuryImpactDebrisFlight";
import {
  ImpactDensityField,
  type ImpactDensityGeometry,
  type ImpactDensityInput,
} from "./mercuryImpactDensityField";

export type ImpactDensityRequest =
  | {
      kind: "initialize";
      materials: Uint8Array;
      volumes: Float32Array;
      smoothingLength: number;
      gridSpacing?: number;
      crustReference?: Float32Array;
      trackMotion?: boolean | "weighted";
    }
  | ({ kind: "frame"; id: number } & ImpactDensityInput)
  | { kind: "debris"; seeds: ImpactDebrisSeeds; durationHours?: number };

export type ImpactDensityResponse =
  | ({ kind: "geometry"; id: number } & ImpactDensityGeometry)
  | { kind: "debris"; flight: ImpactDebrisFlight }
  | { kind: "error"; message: string };

let field: ImpactDensityField | undefined;
const worker = self as unknown as DedicatedWorkerGlobalScope;

worker.onmessage = ({ data }: MessageEvent<ImpactDensityRequest>) => {
  try {
    if (data.kind === "initialize") {
      field?.dispose();
      field = new ImpactDensityField(
        data.materials,
        data.volumes,
        data.smoothingLength,
        data.gridSpacing,
        data.crustReference,
        data.trackMotion,
      );
    } else if (data.kind === "debris") {
      const flight = integrateImpactDebris(data.seeds, data.durationHours);
      worker.postMessage({ kind: "debris", flight } satisfies ImpactDensityResponse, [
        flight.frames.buffer,
        flight.stop.buffer,
        flight.heat.buffer,
      ]);
    } else {
      if (!field) throw new Error("Missing impact density model");
      const geometry = field.build(data);
      worker.postMessage(
        { kind: "geometry", id: data.id, ...geometry } satisfies ImpactDensityResponse,
        [
          geometry.positions.buffer,
          geometry.normals.buffer,
          geometry.state.buffer,
          geometry.velocity.buffer,
          ...(geometry.skin ? [geometry.skin.buffer] : []),
          ...(geometry.mercurySkin ? [geometry.mercurySkin.buffer] : []),
          ...(geometry.motionSecondary ? [geometry.motionSecondary.buffer] : []),
          ...(geometry.motionBinding && geometry.motionOrigin
            ? [geometry.motionBinding.buffer, geometry.motionOrigin.buffer]
            : []),
        ],
      );
    }
  } catch (error) {
    worker.postMessage({
      kind: "error",
      message: error instanceof Error ? error.message : "Density reconstruction failed",
    } satisfies ImpactDensityResponse);
  }
};
