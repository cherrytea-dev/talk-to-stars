import { gaiaBinaries } from "../compact-objects/gaiaDormant";
import { GAIA14_ID } from "../stellar/gaia14";

interface Discovery {
  date: string;
  title: string;
  status: string;
  summary: string;
  source: string;
  url: string;
  targets?: { id: string; name?: string; period?: number }[];
  lens?: number;
}

export const discoveries: Discovery[] = [
  {
    date: "2026-12-11",
    title: "PDS 70",
    status: "Confirmed planet",
    summary:
      "Inside a nursery of dust and gas, Gaia found a third giant. Watch PDS 70 e orbit in the gap between the star and the outer pair. Disk colours and texture are illustrative.",
    source: "NASA Exoplanet Archive",
    url: "https://exoplanetarchive.ipac.caltech.edu/overview/PDS%2070",
    targets: [{ id: "nea:system:pds 70", period: 865 }],
  },
  {
    date: "2026-12-11",
    title: "Gaia-14 AB b",
    status: "Confirmed planet",
    summary:
      "Two suns circle each other every 34.54 days. Their giant companion takes 1,344 days to orbit both stars.",
    source: "Gaia Collaboration",
    url: "https://arxiv.org/abs/2612.06171",
    targets: [{ id: GAIA14_ID, period: 34.5442 }],
  },
  {
    date: "2026-12-09",
    title: "MG B2016+112",
    status: "Dual active nuclei",
    summary:
      "A foreground galaxy magnifies two active nuclei just 175 pc apart in projection. Compare the lensed view with an illustrative source model.",
    source: "Chandra",
    url: "https://chandra.cfa.harvard.edu/press/26_releases/press_120926.html",
    lens: 1,
  },
  {
    date: "2026-12-03",
    title: "Gaia BH27",
    status: "Preprint",
    summary:
      "A magnetic white dwarf traces a 16.3-year orbit around a dark companion of 8.88 solar masses, about 422 light-years away.",
    source: "El-Badry et al.",
    url: "https://arxiv.org/abs/2612.05617",
    targets: [{ id: "gaia-bh27-system", period: 5945 }],
  },
  {
    date: "2026-12-02",
    title: "Dormant black holes",
    status: "23 candidates",
    summary:
      "Follow the visible star around its unseen companion. Compare BH4’s short orbit with BH15’s inferred dark mass of 37.4 Suns. Each lens assumes a black hole.",
    source: "Gaia DR4",
    url: "https://arxiv.org/abs/2612.04279",
    targets: gaiaBinaries
      .filter((r) => r.confidence === "candidate")
      .map((r) => ({ name: r.name, id: r.id + "-system", period: r.periodDays! })),
  },
  {
    date: "2026-11-12",
    title: "Euclid strong lenses",
    status: "Survey release",
    summary:
      "Euclid’s new sample includes 15,072 high-confidence candidates. Try the alignment behind an earlier Euclid discovery, the Einstein ring of NGC 6505.",
    source: "Euclid ECLIPSE",
    url: "https://arxiv.org/abs/2611.15883",
    lens: 0,
  },
  {
    date: "2026-10-27",
    title: "2026 ED138",
    status: "Dwarf planet candidate",
    summary:
      "Rubin traced a bright world beyond Neptune. Its orbit tilts more than 24° from the ecliptic.",
    source: "Rubin Observatory",
    url: "https://rubinobservatory.org/news/rubin-first-dwarf-planet-candidate",
    targets: [{ id: "2026-ed138" }],
  },
];
