/**
 * Constellation figures are distant scene geometry, not interface chrome.
 * They read the populated depth buffer so planets, moons and other nearer
 * opaque bodies occlude lines, endpoint sprites and constellation labels.
 */
export const CONSTELLATION_DEPTH_POLICY = {
  depthTest: true,
  depthWrite: false,
} as const;
