import { phenomenaForObject, relatedReplay } from "../features/replay/eventDiscovery";
import type { EventReplay } from "../features/replay/eventReplay";

type Play = (id: string) => void;

export function ObjectPhenomena({ id, onPlay }: { id: string; onPlay: Play }) {
  const entries = phenomenaForObject(id);
  if (!entries.length) return null;
  return (
    <section className="object-phenomena" aria-label="Explore phenomena">
      <h3>Explore phenomena</h3>
      {entries.map(({ event, context, destination }) => (
        <button
          key={event.id}
          type="button"
          className="phenomenon-card"
          onClick={() => onPlay(event.id)}
        >
          {event.setting?.preview && <img src={event.setting.preview} alt="" />}
          <span>
            <strong>
              <span aria-hidden="true">▶ </span>
              {event.title}
            </strong>
            <small>
              {event.comparison && event.comparison.options.length + " scenarios · "}
              {event.setting?.durationLabel}
              {destination && " · Fly to " + destination}
            </small>
            <span>
              {context.map((line) => (
                <span className="phenomenon-context" key={line}>
                  {line}
                </span>
              ))}
            </span>
          </span>
        </button>
      ))}
    </section>
  );
}

export function RelatedReplay({ event, onPlay }: { event: EventReplay; onPlay: Play }) {
  const next = relatedReplay(event.id);
  if (!next) return null;
  return (
    <button
      className="related-replay"
      type="button"
      onClick={() => onPlay(next.id)}
      title={next.subject}
    >
      <span aria-hidden="true">▶ </span>
      {next.setting && next.comparison
        ? "Compare " + next.comparison.options.length + " passes"
        : next.subject}
    </button>
  );
}
