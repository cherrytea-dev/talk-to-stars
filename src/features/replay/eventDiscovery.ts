import { BLACK_HOLES_BY_ID, formatBlackHoleMass } from "../cosmos/blackHoleCatalog";
import { EVENT_REPLAYS, findEventReplay, type EventReplayId } from "./eventReplay";

// A launch surface does not change the event's destination or model parameters.
const connections: Partial<
  Record<
    EventReplayId,
    {
      comparisons: readonly string[];
      includeHost: boolean;
      modelMassSolar: number;
      illustration: EventReplayId;
    }
  >
> = {
  "tidal-encounter": {
    comparisons: ["sagittarius-a-star", "m32-black-hole"],
    includeHost: true,
    modelMassSolar: 1_000_000,
    illustration: "at2019qiz",
  },
};

export function phenomenaForObject(id: string) {
  return EVENT_REPLAYS.flatMap((event) => {
    const anchor = event.setting?.anchor;
    if (!anchor) return [];
    const connection = connections[event.id];
    const destination = BLACK_HOLES_BY_ID.get(anchor);
    const host = connection?.includeHost && destination?.blackHole.hostGalaxyId === id;
    if (id !== anchor && !host && !connection?.comparisons.includes(id)) return [];
    const source = host ? destination : BLACK_HOLES_BY_ID.get(id);
    const context =
      connection && source && destination
        ? [
            (host ? "Central black hole" : "Selected black hole") +
              " · " +
              formatBlackHoleMass(source.massSolar),
            "Simulation · " + formatBlackHoleMass(connection.modelMassSolar),
          ]
        : [event.subject];
    return [{ event, context, destination: destination?.blackHole.hostGalaxyName }];
  });
}

export function relatedReplay(id: EventReplayId) {
  for (const event of EVENT_REPLAYS) {
    const link = connections[event.id];
    if (!link) continue;
    if (event.id === id) return findEventReplay(link.illustration);
    if (id === link.illustration) return event;
  }
}
