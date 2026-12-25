import { DynamicDrawUsage, InstancedBufferAttribute } from "three/webgpu";
import { instancedDynamicBufferAttribute } from "three/tsl";

/**
 * Creates a dynamic vec3 attribute that advances once per instance.
 *
 * three@0.186.1's `instancedDynamicBufferAttribute()` omits `setInstanced(true)`
 * for non-matrix attributes, so an instanced Sprite reads a different star
 * position for each quad vertex and stretches the vertices into triangles.
 */
export function createDynamicInstancedVec3Attribute(array: Float32Array) {
  const attribute = new InstancedBufferAttribute(array, 3).setUsage(DynamicDrawUsage);
  const node = instancedDynamicBufferAttribute<"vec3">(attribute, "vec3");
  return { attribute, node };
}
