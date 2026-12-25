import { describe, expect, it } from "vitest";
import { DynamicDrawUsage } from "three/webgpu";

import { createDynamicInstancedVec3Attribute } from "./dynamicInstancedAttribute";

describe("createDynamicInstancedVec3Attribute", () => {
  it("marks dynamic vec3 data as per-instance", () => {
    const array = new Float32Array(6);

    const { attribute, node } = createDynamicInstancedVec3Attribute(array);
    const attributeNode = node as unknown as {
      value: unknown;
      attribute: { isInstancedBufferAttribute?: boolean } | null;
      usage: number;
      instanced: boolean;
    };

    expect(attribute.array).toBe(array);
    expect(attribute.isInstancedBufferAttribute).toBe(true);
    expect(attributeNode.value).toBe(attribute);
    expect(attributeNode.attribute).toBe(attribute);
    expect(attributeNode.attribute?.isInstancedBufferAttribute).toBe(true);
    expect(attributeNode.usage).toBe(DynamicDrawUsage);
    expect(attributeNode.instanced).toBe(true);
  });
});
