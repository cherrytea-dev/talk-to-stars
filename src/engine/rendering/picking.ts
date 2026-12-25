export interface ExactPick<T> {
  value: T;
  distance: number;
}

export interface ProxyPick<T> {
  value: T;
  centreDistance: number;
}

/**
 * A readable-size proxy may extend in front of a large body even when its body
 * is behind that body. Only let a proxy win when its centre is genuinely in
 * front of the first visible surface; otherwise preserve normal occlusion.
 */
export function choosePickCandidate<T>(exact: ExactPick<T> | undefined, proxies: ProxyPick<T>[]) {
  const nearestProxy = proxies.reduce<ProxyPick<T> | undefined>(
    (nearest, candidate) =>
      !nearest || candidate.centreDistance < nearest.centreDistance ? candidate : nearest,
    undefined,
  );
  if (!exact) return nearestProxy?.value;
  if (!nearestProxy) return exact.value;
  return nearestProxy.value === exact.value || nearestProxy.centreDistance <= exact.distance
    ? nearestProxy.value
    : exact.value;
}
