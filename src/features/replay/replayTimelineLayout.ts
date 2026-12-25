import type { ReplayMilestone } from "./replayDirector";

export const REPLAY_SLIDER_STEPS = 1_000_000;

/** Evenly space event dates, keeping the replay bounds as scale anchors. */
export function replayTimeAnchors(
  milestones: readonly ReplayMilestone[],
  startMs: number,
  endMs: number,
) {
  const times = milestones
    .map(({ timeMs }) => Math.max(startMs, Math.min(endMs, timeMs)))
    .sort((a, b) => a - b);
  if (times[0] !== startMs) times.unshift(startMs);
  if (times.at(-1) !== endMs) times.push(endMs);
  return times;
}

export function getReplayProgress(timeMs: number, anchors: readonly number[]) {
  if (anchors.length < 2) return 0;
  const time = Math.max(anchors[0], Math.min(anchors[anchors.length - 1], timeMs));
  const index = Math.min(
    anchors.length - 2,
    Math.max(0, anchors.findIndex((anchor) => anchor >= time) - 1),
  );
  const duration = anchors[index + 1] - anchors[index];
  return (index + (duration ? (time - anchors[index]) / duration : 0)) / (anchors.length - 1);
}

export function getReplayTime(progress: number, anchors: readonly number[]) {
  if (anchors.length < 2) return anchors[0] ?? 0;
  const position = Math.max(0, Math.min(1, progress)) * (anchors.length - 1);
  const index = Math.min(anchors.length - 2, Math.floor(position));
  return Math.round(anchors[index] + (position - index) * (anchors[index + 1] - anchors[index]));
}

export function layoutReplayMilestones(
  milestones: readonly ReplayMilestone[],
  anchors: readonly number[],
) {
  let nextAnchor = 0;
  return [...milestones]
    .sort((a, b) => a.timeMs - b.timeMs)
    .map((milestone) => {
      while (nextAnchor < anchors.length - 1 && anchors[nextAnchor] < milestone.timeMs)
        nextAnchor++;
      const progress = anchors.length > 1 ? nextAnchor / (anchors.length - 1) : 0;
      nextAnchor++;
      return { milestone, progress };
    });
}
