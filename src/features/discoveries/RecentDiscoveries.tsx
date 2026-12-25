import { useState } from "react";
import { events, EARTH, type EventStory } from "./events";
import { DiscoveryPreview } from "./DiscoveryPreview";
import { EventPlayer } from "./EventPlayer";
import "./discoveries.css";

const featured = events.find((e) => e.id === "eclipse")!;
interface Announcement extends Pick<
  EventStory,
  "date" | "title" | "status" | "summary" | "url" | "source"
> {
  targets?: { id: string; name?: string; period?: number }[];
  lens?: number;
}

export function RecentDiscoveries({
  fly,
  ready,
  announcements = [],
  LensStudy,
}: {
  announcements?: readonly Announcement[];
  LensStudy?: React.ComponentType<{ initial: number; close: () => void }>;
  fly: (id: string, period?: number, systemId?: string) => Promise<boolean | undefined>;
  ready: boolean;
}) {
  const feed = [...announcements, ...events].sort((a, b) => b.date.localeCompare(a.date));
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState(false);
  const [lens, setLens] = useState<number>();
  const [event, setEvent] = useState<{ story: EventStory; initial: string }>();
  const [onlyEvents, setOnlyEvents] = useState(false);
  const [binary, setBinary] = useState(0);
  async function travel(target: string, period?: number, systemId?: string) {
    setBusy(target);
    setError(false);
    try {
      if (!(await fly(target, period, systemId))) setError(true);
    } catch {
      setError(true);
    } finally {
      setBusy(undefined);
    }
  }
  return (
    <section className="discovery-list" aria-label="Recent discoveries">
      <button
        className="discovery-feature"
        onClick={() => setEvent({ story: featured, initial: EARTH })}
      >
        <DiscoveryPreview id={featured.id} />
        <span>Discovery of the month</span>
        <strong>{featured.headline}</strong>
        <span>▶ Watch event · {featured.title}</span>
      </button>
      {announcements.length > 0 && (
        <nav aria-label="Discovery filter">
          <button aria-pressed={!onlyEvents} onClick={() => setOnlyEvents(false)}>
            All discoveries
          </button>
          <button aria-pressed={onlyEvents} onClick={() => setOnlyEvents(true)}>
            3D events · {events.length}
          </button>
        </nav>
      )}
      {error && <p role="alert">Flight unavailable. Try again once the atlas is ready.</p>}
      {(onlyEvents ? events : feed).map((entry) => {
        const story = "views" in entry ? entry : undefined;
        const targets = "targets" in entry ? entry.targets : undefined;
        const lensIndex = "lens" in entry ? entry.lens : undefined;
        const target = targets?.[targets.length > 1 ? binary : 0];
        const destination = story?.atlasId ?? target?.id;
        return (
          <article key={entry.title}>
            <header>
              <time dateTime={entry.date}>
                {new Date(entry.date).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  timeZone: "UTC",
                })}
              </time>
              <span>{entry.status}</span>
            </header>
            <div className="discovery-summary">
              <DiscoveryPreview id={story?.id ?? entry.title} />
              <div>
                <h4>{entry.title}</h4>
                <p>{entry.summary}</p>
              </div>
            </div>
            {targets && targets.length > 1 && (
              <select
                aria-label="Dormant black hole candidates"
                value={binary}
                onChange={(event) => setBinary(Number(event.target.value))}
              >
                {targets.map((t, i) => (
                  <option key={t.id} value={i}>
                    {t.name} · {t.period?.toFixed(1)} d
                  </option>
                ))}
              </select>
            )}
            <footer>
              <a href={entry.url} target="_blank" rel="noreferrer">
                {entry.source} ↗
              </a>
              {LensStudy && lensIndex !== undefined && (
                <button onClick={() => setLens(lensIndex)}>Explore lens</button>
              )}
              {story && (
                <button
                  className="discovery-watch"
                  aria-label={"Watch event " + entry.title}
                  onClick={() => setEvent({ story, initial: story.views[0] })}
                >
                  ▶ Watch event
                </button>
              )}
              {story?.views.includes(EARTH) && (
                <button
                  aria-label={EARTH + " " + entry.title}
                  onClick={() => setEvent({ story, initial: EARTH })}
                >
                  {EARTH}
                </button>
              )}
              {destination && (
                <button
                  disabled={!ready || !!busy}
                  aria-label={"Fly to " + (target?.name ?? entry.title)}
                  onClick={() => void travel(destination, target?.period, story?.systemId)}
                >
                  {busy === destination ? "Loading…" : target?.period ? "Fly & play →" : "Fly to →"}
                </button>
              )}
            </footer>
          </article>
        );
      })}
      {event && (
        <EventPlayer
          story={event.story}
          initial={event.initial}
          close={() => setEvent(undefined)}
          fly={
            ready && event.story.atlasId
              ? () => void travel(event.story.atlasId!, undefined, event.story.systemId)
              : undefined
          }
        />
      )}
      {LensStudy && lens !== undefined && (
        <LensStudy initial={lens} close={() => setLens(undefined)} />
      )}
    </section>
  );
}
