export type EventId = "eclipse" | "giant" | "jet" | "heat" | "comet" | "impact" | "nursery";

export interface EventStory {
  id: EventId;
  title: string;
  headline: string;
  date: string;
  source: string;
  url: string;
  status: string;
  summary: string;
  model: string;
  atlasId?: string;
  systemId?: string;
  views: readonly string[];
  moments: readonly [number, string][];
  color: string;
}

export const EARTH = "Observe from Earth";
export const TOUR = "Fly through";
export const events: EventStory[] = [
  {
    id: "impact",
    title: "Planetary collisions",
    headline: "From rock to stardust",
    date: "2026-10-01",
    source: "Webb",
    url: "https://science.nasa.gov/missions/webb/nasas-webb-provides-crash-course-on-planet-shattering-collisions/",
    status: "Possible origin",
    color: "#ff9967",
    summary:
      "Webb found silica-rich dust around young stars. Could a collision between Mars-sized worlds have made it?",
    model:
      "Webb observed the dust. This reconstruction follows one possible impact and pulls back as debris spreads around the star. Sizes and elapsed time are compressed.",
    views: ["Orbit", "Overhead"],
    moments: [
      [0, "Approach"],
      [0.28, "Contact"],
      [0.43, "Ejecta"],
      [0.92, "Debris disk"],
    ],
  },
  {
    id: "giant",
    title: "Betelgeuse",
    headline: "Inside a red supergiant’s wake",
    date: "2026-07-28",
    source: "ESO",
    url: "https://www.eso.org/public/news/eso2611/",
    status: "Companion detected",
    color: "#ffab69",
    atlasId: "hip-27989",
    summary:
      "A faint companion ploughs through the outer atmosphere of Betelgeuse, trailing a dense wake of gas.",
    model:
      "ESO imaged the likely companion. Hubble spectra trace its wake. This six-year orbit is illustrative, with an enlarged companion and a modelled gas plume.",
    views: ["Orbit", EARTH, "Overhead"],
    moments: [
      [0, "Emergence"],
      [0.25, "In front"],
      [0.5, "Limb"],
      [0.75, "Behind"],
    ],
  },
  {
    id: "heat",
    title: "HD 80606 b",
    headline: "A furnace for a day",
    date: "2026-06-16",
    source: "Webb",
    url: "https://science.nasa.gov/missions/webb/nasas-webb-catches-exoplanet-getting-roasted/",
    status: "Preliminary results",
    color: "#ffc370",
    atlasId: "nea:planet:hd 80606 b",
    systemId: "wds:system:09227+5036:ab",
    summary:
      "Follow a giant planet through its closest approach. Webb measured a temperature jump of about 610 °C.",
    model:
      "Six days of a 111.44-day orbit. The temperature rise is scaled to Webb’s preliminary result. Heating delay, cloud changes and colour are illustrative. Sizes are exaggerated.",
    views: ["Follow planet", "Orbit"],
    moments: [
      [0, "Inbound"],
      [0.5, "Periastron"],
      [0.52, "Hot phase"],
      [0.85, "Cooling"],
    ],
  },
  {
    id: "jet",
    title: "M87*",
    headline: "Apparently faster than light",
    date: "2026-06-15",
    source: "Chandra",
    url: "https://chandra.si.edu/photo/2026/m87/",
    status: "X-ray time series",
    color: "#bcadff",
    atlasId: "m87-star",
    summary:
      "Chandra tracked bright knots in the jet from 2012 to 2025. One appears to move at nearly five times the speed of light.",
    model:
      "A model knot travels at 0.985 c. Light travel time changes its apparent motion as you change the viewing angle. The jet shape, knot spacing and travel times are illustrative.",
    views: ["Side view", EARTH, TOUR],
    moments: [
      [0, "Launch"],
      [0.4, "Shock"],
      [0.84, "Outer jet"],
    ],
  },
  {
    id: "nursery",
    title: "WISPIT 2",
    headline: "Two worlds in the gaps",
    date: "2026-03-24",
    source: "ESO",
    url: "https://www.eso.org/public/news/eso2604/",
    status: "Forming planets",
    color: "#f2c99e",
    atlasId: "nea:system:wispit 2",
    summary:
      "Two young giants are clearing lanes in a disk of gas and dust. Fly between its rings to see both feeding streams.",
    model:
      "Circular orbits at 14 and 57 au around a 1.08 solar-mass star. Planet sizes are enlarged. The rings, phases, gas streams and colours are illustrative.",
    views: ["Orbit", "Overhead", TOUR],
    moments: [
      [0, "Start"],
      [0.25, "¼ orbit of b"],
      [0.5, "½ orbit of b"],
      [0.75, "¾ orbit of b"],
    ],
  },
  {
    id: "comet",
    title: "C/2025 K1 (ATLAS)",
    headline: "A comet comes apart",
    date: "2026-03-18",
    source: "Hubble",
    url: "https://science.nasa.gov/missions/hubble/nasas-hubble-unexpectedly-catches-comet-breaking-up/",
    status: "Observed breakup",
    color: "#86eaff",
    summary:
      "Hubble caught one fragment breaking again during three days of observations in November 2025.",
    model:
      "The initial breakup is inferred. The last three stops represent Hubble’s 8–10 November sequence. Fragment shapes, paths, depths and dust jets are reconstructed.",
    views: ["Orbit", EARTH, "Overhead"],
    moments: [
      [0, "Intact"],
      [0.8, "8 Nov"],
      [0.9, "9 Nov"],
      [1, "10 Nov"],
    ],
  },
  {
    id: "eclipse",
    title: "ASASSN-24fw",
    headline: "Nine months in shadow",
    date: "2026-02-12",
    source: "MNRAS",
    url: "https://doi.org/10.1093/mnras/staf2251",
    status: "Ring hypothesis",
    color: "#ffcf88",
    summary:
      "A star lost about 97% of its light. One explanation is a hidden companion with rings spanning 0.17 au in radius.",
    model:
      "A proposed ring system. The model light curve represents a roughly nine-month eclipse seen from Earth. Ring structure, separation and sizes are schematic.",
    views: ["Orbit", EARTH, TOUR],
    moments: [
      [0, "Before"],
      [0.22, "Ingress"],
      [0.5, "Minimum"],
      [0.83, "Egress"],
    ],
  },
];

export const tau = 2 * Math.PI;
export const clamp = (x: number) => Math.min(1, Math.max(0, x));
export function ramp(a: number, b: number, x: number) {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
}
export const ringLight = (t: number) => 0.03 + 0.97 * ramp(0.25, 0.45, Math.abs(t - 0.5));
export const apparentSpeed = (degrees: number, beta = 0.985) => {
  const theta = (degrees * Math.PI) / 180;
  return (beta * Math.sin(theta)) / (1 - beta * Math.cos(theta));
};
// Solve Kepler's equation around the near passage, with the host at the focus.
export function passage(t: number) {
  const e = 0.93183,
    a = 0.4603;
  const mean = (tau * (t - 0.5) * 6) / 111.436765;
  let E = mean;
  for (let i = 0; i < 10; i++) E -= (E - e * Math.sin(E) - mean) / (1 - e * Math.cos(E));
  return {
    x: a * (Math.cos(E) - e),
    z: a * Math.sqrt(1 - e * e) * Math.sin(E),
    au: a * (1 - e * Math.cos(E)),
  };
}
export function heatRise(t: number) {
  const flux = (u: number) => (passage(0.5).au / passage(u).au) ** 2;
  const base = flux(0);
  return 610 * clamp((flux(t - 0.02) - base) / (1 - base)) ** 0.45;
}
export const outerYears = Math.sqrt(57 ** 3 / 1.08);
export function reading(id: EventId, t: number, angle: number, observed: boolean) {
  switch (id) {
    case "jet":
      return observed
        ? `${apparentSpeed(angle).toFixed(3)} c apparent · ${angle}°`
        : "0.985 c · physical";
    case "eclipse":
      return `${(100 * ringLight(t)).toFixed(1)}% light · Earth · ${(t * 10).toFixed(1)} mo`;
    case "heat":
      return `${Math.round((t - 0.5) * 144)} h · ${passage(t).au.toFixed(3)} au · +${Math.round(heatRise(t))} °C`;
    case "nursery":
      return `Year ${Math.round(t * outerYears)} · c 14 au / b 57 au`;
    case "giant":
      return `${(t * 6).toFixed(1)} yr · ${Math.round(360 * t)}°`;
    case "comet":
      return t < 0.8
        ? `Day ${(t * 10).toFixed(1)} · inferred`
        : `${Math.floor(10 * t)} Nov 2025 · Hubble`;
    case "impact":
      return t < 0.28
        ? "Approach"
        : t < 0.34
          ? "Impact flash"
          : t < 0.59
            ? "Molten ejecta"
            : "Orbital shear";
  }
}
