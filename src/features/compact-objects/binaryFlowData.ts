import type { MassTransferMechanism } from "./binaryMassTransfer";
import { FLOW_REFERENCES } from "./binaryFlowModel";
import { unzlibSync } from "three/addons/libs/fflate.module.js";

async function decode(mechanism: MassTransferMechanism) {
  const {
    default: { size, lower, upper, particles, samples },
  } = await FLOW_REFERENCES[mechanism].load();
  const bytes = Uint8Array.from(atob(samples), (c) => c.charCodeAt(0));
  const data = unzlibSync(bytes);
  if (data.length !== 2 * size[0] * size[1] * size[2])
    throw new Error("Invalid binary flow volume dimensions");
  return { data, size, lower, upper, particles };
}
const snapshots = new Map<MassTransferMechanism, ReturnType<typeof decode>>();
export function loadBinaryDensity(mechanism: MassTransferMechanism) {
  let pending = snapshots.get(mechanism);
  if (!pending) {
    pending = decode(mechanism).catch((error) => {
      snapshots.delete(mechanism);
      throw error;
    });
    snapshots.set(mechanism, pending);
  }
  return pending;
}
