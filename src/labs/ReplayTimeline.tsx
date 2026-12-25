import { type CSSProperties, type ReactNode } from "react";
import type { ReplayMilestone } from "../features/replay/replayDirector";
import {
  getReplayProgress,
  getReplayTime,
  replayTimeAnchors,
  layoutReplayMilestones,
  REPLAY_SLIDER_STEPS,
} from "../features/replay/replayTimelineLayout";

interface ReplayTimelineProps {
  startMs: number;
  endMs: number;
  timeMs: number;
  milestones: readonly ReplayMilestone[];
  formatTime?: (timeMs: number) => string;
  onSeek(timeMs: number): void;
}

export function ReplayTimeline({
  startMs,
  endMs,
  timeMs,
  milestones,
  formatTime,
  onSeek,
}: ReplayTimelineProps) {
  const anchors = replayTimeAnchors(milestones, startMs, endMs);
  const markers = layoutReplayMilestones(milestones, anchors);
  const progress = getReplayProgress(timeMs, anchors);
  return (
    <div className="replay-timeline" style={{ "--marker-count": markers.length } as CSSProperties}>
      <div className="replay-timeline-markers">
        {markers.map(({ milestone, progress: position }) => {
          const selected = Math.abs(timeMs - milestone.timeMs) < 1;
          const tooltipId = `replay-marker-${milestone.id}`;
          const tooltipAlignment = position < 0.32 ? "start" : position > 0.68 ? "end" : "center";
          return (
            <div
              key={milestone.id}
              className="replay-marker"
              data-tooltip-align={tooltipAlignment}
              style={
                {
                  "--marker-position": `${position * 100}%`,
                } as CSSProperties
              }
            >
              <button
                type="button"
                aria-label={milestone.label}
                aria-describedby={tooltipId}
                aria-current={selected ? "step" : undefined}
                onClick={() => onSeek(milestone.timeMs)}
              >
                <ReplayMarkerIcon marker={milestone.marker} />
              </button>
              <span className="replay-marker-tooltip" id={tooltipId} role="tooltip">
                <strong>{milestone.label}</strong>
                <time
                  dateTime={
                    formatTime
                      ? `PT${milestone.timeMs / 1000}S`
                      : new Date(milestone.timeMs).toISOString()
                  }
                >
                  {(formatTime ?? formatReplayDate)(milestone.timeMs)}
                </time>
                {milestone.description && <span>{milestone.description}</span>}
              </span>
            </div>
          );
        })}
      </div>
      <input
        className="replay-scrubber"
        type="range"
        min={0}
        max={REPLAY_SLIDER_STEPS}
        step={1}
        value={Math.round(progress * REPLAY_SLIDER_STEPS)}
        aria-label="Replay timeline"
        aria-valuetext={(formatTime ?? formatReplayDate)(timeMs)}
        data-testid="replay-timeline"
        style={{ "--replay-progress": `${progress * 100}%` } as CSSProperties}
        onChange={(event) => {
          const fraction = Number(event.currentTarget.value) / REPLAY_SLIDER_STEPS;
          const timestamp = getReplayTime(fraction, anchors);
          onSeek(timestamp);
        }}
      />
    </div>
  );
}

function formatReplayDate(timeMs: number) {
  const iso = new Date(timeMs).toISOString();
  return `${iso.slice(0, 10)} · ${iso.slice(11, 16)} UTC`;
}

function ReplayMarkerIcon({ marker }: { marker: ReplayMilestone["marker"] }) {
  const glyphs: Record<NonNullable<ReplayMilestone["marker"]>, ReactNode> = {
    start: <path d="M5 4v12m2-11h8l-2 3 2 3H7" />,
    flyby: (
      <>
        <circle cx="11" cy="10" r="3.3" />
        <path d="M3 13c0-5 5-9 10-10m-3 0h3v3" />
      </>
    ),
    crossing: <path d="M10 3v14m-7-7h14m-3-3 3 3-3 3" />,
    separation: <path d="M3 10h4m-2-2-2 2 2 2m12-2h-4m2-2 2 2-2 2M10 5v10" />,
    orbit: (
      <>
        <circle cx="10" cy="10" r="2" />
        <ellipse cx="10" cy="10" rx="8" ry="4" transform="rotate(-35 10 10)" />
      </>
    ),
    reference: <path d="M4 5h12v10H4zm2 7 3-3 2 2 2-2 3 3" />,
    expansion: <path d="M10 2v3m0 10v3M2 10h3m10 0h3M4.5 4.5l2 2m7 7 2 2m0-11-2 2m-7 7-2 2" />,
  };
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {glyphs[marker ?? "flyby"]}
    </svg>
  );
}
