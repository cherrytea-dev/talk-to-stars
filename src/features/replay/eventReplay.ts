import type { ReplayMilestone } from "./replayDirector";

import { encounterPace, encounterLabel, encounterKey, fixedEncounterViews } from "./tidalEncounter";

type Cue = [seconds: number, label: string, description: string, marker: ReplayMilestone["marker"]];

function event<Id extends string>(
  id: Id,
  title: string,
  subject: string,
  aliases: string,
  source: string,
  sourceUrl: string,
  note: string,
  views: string[],
  cues: Cue[],
  comparison?: {
    label: string;
    primary: string;
    alternate: string;
    cues: Cue[];
    extra?: { label: string; cues: Cue[] }[];
  },
  setting?: {
    anchor: string;
    preview?: string;
    durationLabel?: string;
    arrival: string;
    files: string[];
    legend?: typeof encounterKey;
    scales?: { view: number; label: string }[];
    pace?: (seconds: number, variant: number) => number;
    clock: (seconds: number, variant: number) => string;
  },
  observation?: { caption: string; source: string; url: string },
) {
  const markers = (steps: Cue[]): ReplayMilestone[] =>
    steps.map(([seconds, label, description, marker], index) => ({
      id: id + "-" + index,
      timeMs: seconds * 1000,
      label,
      description,
      marker,
      sourceUrl,
    }));
  const milestones = markers(cues);
  return {
    id,
    title,
    subject,
    aliases,
    views,
    milestones,
    source,
    sourceUrl,
    note,
    setting,
    observation,
    comparison: comparison && {
      label: comparison.label,
      options: [
        { label: comparison.primary, milestones },
        { label: comparison.alternate, milestones: markers(comparison.cues) },
        ...(comparison.extra ?? []).map((option) => ({
          label: option.label,
          milestones: markers(option.cues),
        })),
      ],
    },
    endTimeMs: milestones[milestones.length - 1].timeMs,
  };
}

// Presentation seconds, like the formation replay. The phases deliberately span
// very different physical timescales. None of these IDs is a catalogue body.
const encounterCues = (deep: boolean): Cue[] => [
  [
    0,
    "Approach",
    "The star follows the thin line. The tick on the distance bar marks the tidal radius.",
    "start",
  ],
  [12, "Tides", "The side closest to the hole accelerates more. The star stretches.", "flyby"],
  [
    30,
    "Pericentre",
    deep
      ? "The path loops around the hole. The star breaks up as it swings past."
      : "The star loses cohesion as it swings past the hole.",
    "crossing",
  ],
  [
    42,
    "Outbound",
    "Even the gas that will return is still moving away from the hole.",
    "separation",
  ],
  [
    50,
    "Stretching",
    deep
      ? "The first traces have reached the inner boundary. Most gas still travels outward."
      : "Different orbital speeds stretch the debris faster than it can regroup.",
    "separation",
  ],
  [
    68,
    "Turnaround",
    deep
      ? "Watch the inner tip turn back while the far end keeps moving away."
      : "The bound tip slows first. Even bound gas travels out before turning back.",
    "orbit",
  ],
  [
    74,
    "Return",
    deep
      ? "Returning gas can collide with debris still moving out."
      : "The bound tip swings around the hole while the far end keeps moving out.",
    "orbit",
  ],
  [78, "Day 30", "The bar now tracks how much gas remains within 100 AU of the hole.", "reference"],
  [
    94,
    "Outflow",
    deep
      ? "The stream feeds an expanding cloud. Watch the fraction inside 100 AU fall."
      : "Returning gas meets the outgoing flow and heats up.",
    "expansion",
  ],
  [105, "Spreading gas", "Gas outside 100 AU can still be bound to the black hole.", "orbit"],
  [
    120,
    "One year",
    deep
      ? "Most of the gas has spread beyond this view. Select 500 AU to see the outer stream."
      : "In this run only about 1% of the star has been accreted.",
    "reference",
  ],
];

export const EVENT_REPLAYS = [
  event(
    "tidal-encounter",
    "Death of a star",
    "Black hole · Tidal disruption · NGC 4945",
    "black hole star tidal disruption price tde spaghettification ngc4945 sgr a* sagittarius a* m32 приливный разрыв чёрная дыра черная дыра поглощение звезды",
    "Price et al. 2024 · Simulation data",
    "https://zenodo.org/records/11438154",
    "NGC 4945 provides an illustrative setting. Its central black hole has an estimated mass of 1.4 million Suns. This is a hypothetical encounter. The model uses a non-spinning black hole of 1 million solar masses and a solar-mass star. β is the tidal radius divided by nominal closest approach. The early trajectories are model estimates. The thin line extends the original orbit as a reference after disruption. The camera keeps its direction. After the pass the ruler grows to 70 AU and stays there as the debris expands beyond the frame. Select a ruler length to hold one scale, even if gas leaves the frame. The counter tracks gas particles removed inside 5 GM/c² in each simulation, outside the horizon at 2 GM/c². Time zero approximates closest approach from peak kinetic energy. From day 10 the orbit model blends into the first simulated gas distribution near day 30. The distance readout then follows the radius enclosing half the sampled gas. Between snapshots, radial mass profiles are interpolated and angular densities blended. The bar first compares separation with the tidal radius. From the first gas snapshot it measures the fraction of active gas samples within 100 AU. Gas outside this sphere need not have escaped. Brightness, widths and inner emission are illustrative.",
    [
      "Tour",
      "Orbital plane from above",
      "Edge on",
      "Follow the star",
      "Inner flow",
      ...fixedEncounterViews.map(({ label }) => "Fixed ruler · " + label),
    ],
    encounterCues(false),
    {
      label: "Encounter",
      primary: "Disruption · β = 1",
      alternate: "Deep pass · β = 5",
      cues: encounterCues(true),
      extra: [
        {
          label: "Wide flyby · β = 0.4",
          cues: [
            [
              0,
              "Approach",
              "Watch the distance bar. The tick marks the tidal radius where disruption becomes likely.",
              "start",
            ],
            [
              30,
              "Pericentre",
              "Even at closest approach the star stays 2.46 tidal radii away.",
              "crossing",
            ],
            [
              50,
              "Survival",
              "The star leaves intact. Its own gravity holds it together.",
              "separation",
            ],
            [
              78,
              "Day 30",
              "The intact star will leave the tour frame as it travels outward.",
              "reference",
            ],
            [
              120,
              "One year",
              "The star has travelled beyond the tour frame. Select 500 AU to find it again.",
              "reference",
            ],
          ],
        },
      ],
    },
    {
      anchor: "ngc-4945-black-hole",
      preview: "/assets/tidal/encounter.svg",
      durationLabel: "≈40 s",
      arrival: "NGC 4945 · illustrative setting",
      files: ["/assets/tidal/beta1.bin", "/assets/tidal/beta5.bin"],
      clock: encounterLabel,
      pace: encounterPace,
      legend: encounterKey,
      scales: fixedEncounterViews,
    },
  ),
  event(
    "at2019qiz",
    "Tidal disruption",
    "AT2019qiz · 2019 flare",
    "star black hole spaghettification tde приливный разрыв чёрная дыра",
    "ESO · AT2019qiz",
    "https://www.eso.org/public/news/eso2018/",
    "Astronomers observed a flare and an outflow in 2019. The observations are consistent with a partial disruption. This animation illustrates a possible encounter. The separate three-pass simulation uses similar masses and does not reconstruct AT2019qiz.",
    ["Tour", "Above disc", "Edge on"],
    [
      [
        0,
        "Flyby",
        "Astronomers saw a flare and gas flowing out in 2019. The star’s path is modelled.",
        "start",
      ],
      [5, "Tidal stretch", "Gravity pulls harder on the near side of the star.", "flyby"],
      [10, "Disruption", "The star separates into streams of gas.", "separation"],
      [15, "Fallback", "Some gas escapes. Bound gas curls back around the hole.", "orbit"],
      [23, "Hot disc", "Returning gas heats up and feeds a luminous disc.", "reference"],
    ],
    {
      label: "Closest approach",
      primary: "Close",
      alternate: "Wide",
      cues: [
        [
          0,
          "Wider flyby",
          "Compare an illustrative encounter at twice the minimum distance.",
          "start",
        ],
        [5, "Weaker tide", "The difference in gravity across the star is smaller.", "flyby"],
        [10, "Closest approach", "The star deforms slightly and stays intact.", "crossing"],
        [15, "Escape", "The star moves away intact.", "separation"],
        [23, "After the flyby", "No new stream of debris feeds the disc.", "reference"],
      ],
    },
    undefined,
    {
      caption: "AT2019qiz · Illustrative encounter",
      source: "Nicholl et al. · Flare and outflow",
      url: "https://academic.oup.com/mnras/article/499/1/482/5920142",
    },
  ),
  event(
    "v838-mon",
    "Light echo",
    "V838 Monocerotis · 2002",
    "v838 mon dust единорог световое эхо",
    "NASA / Hubble · Light echoes",
    "https://science.nasa.gov/mission/hubble/science/science-highlights/seeing-light-echoes/",
    "Hubble recorded an expanding pattern. This model uses stationary synthetic dust and one flash. Brightness follows the extra light path to a distant observer on the original sightline. Blue guides trace equal arrival times.",
    ["Tour", "Earth view", "Side view"],
    [
      [0, "Outburst", "A flash lights up the dust around V838 Mon.", "start"],
      [3, "First echo", "Scattered light reaches Earth after the direct flash.", "crossing"],
      [9, "Apparent expansion", "The bright rim moves across stationary dust.", "expansion"],
      [15, "Side view", "Blue curves join paths with the same delay to Earth.", "orbit"],
      [23, "Late echo", "Light from behind the star has farther to travel.", "reference"],
    ],
  ),
  event(
    "gw170817",
    "Neutron star merger",
    "GW170817 · Kilonova",
    "binary gravitational waves слияние нейтронных звёзд килоновая",
    "ESO · GW170817",
    "https://www.eso.org/public/news/eso1733/",
    "A model inspired by the gravitational wave detection and optical observations. The spirals illustrate the propagation of gravitational waves. The final orbits are slowed down and days of cooling are compressed. Ejecta and colours are illustrative. The remnant type is left open.",
    ["Tour", "Above orbit", "Side view"],
    [
      [0, "Inspiral", "Two neutron stars lose orbital energy to gravitational waves.", "start"],
      [6, "Last orbits", "The orbit shrinks and the stars circle faster.", "orbit"],
      [10, "Contact", "The stars touch. The merger ejects neutron-rich matter.", "crossing"],
      [12, "Ejecta", "Heavy elements form in the expanding debris.", "separation"],
      [15, "Blue kilonova", "Radioactive decay heats the fast, blue ejecta.", "expansion"],
      [22, "Red kilonova", "Over several days the light fades and reddens.", "reference"],
    ],
  ),
  event(
    "eclipse-2024",
    "Total solar eclipse",
    "Earth · 8 April 2024",
    "moon sun corona shadow затмение солнце луна",
    "Fred Espenak / NASA GSFC · Eclipse geometry",
    "https://eclipse.gsfc.nasa.gov/SEbeselm/SEbeselm2001/SE2024Apr08Tbeselm.html",
    "Approximate path from the shadow axis near greatest eclipse, 18:17 UT. Spherical Earth, enhanced shadow contrast, compressed distances in alignment view and a magnified sky near the centre line. The corona and timing of local contacts are illustrative.",
    ["Tour", "Alignment", "Earth", "Local sky"],
    [
      [0, "Alignment", "The Moon passes between Earth and the Sun.", "start"],
      [5, "Lunar shadow", "Only the dark centre of the shadow sees totality.", "crossing"],
      [10, "Partial eclipse", "From the path on Earth the Moon covers the Sun.", "flyby"],
      [14, "Totality", "The photosphere disappears and the corona emerges.", "reference"],
      [17, "First light", "Sunlight returns at the opposite limb.", "separation"],
      [23, "Departure", "The shadow continues northeast across Earth.", "orbit"],
    ],
  ),
];
export type EventReplay = (typeof EVENT_REPLAYS)[number];
export type EventReplayId = EventReplay["id"];

export function findEventReplay(id?: string | null) {
  return EVENT_REPLAYS.find((item) => item.id === id);
}

export function eventTimeline(item: EventReplay) {
  return {
    ...item,
    coverage: null,
    interpolation: undefined,
    formatTime: (timeMs: number) => (timeMs / 1000).toFixed(1) + " s",
    note: item.note + " The timeline shows replay seconds.",
  };
}
