export interface CosmicBackgroundSample {
  id: string;
  name: string;
  note: string;
  textureUrl: string;
  aspectRatio: number;
  presentation?: "sky-globe";
  status:
    | "Observed field"
    | "Observed all-sky composition"
    | "Observed catalogue rendering"
    | "Observed + modelled catalogue rendering"
    | "Derived reconstruction";
  sourceLabel: string;
  sourceUrl?: string;
  credit: string;
  licence: string;
}

export const COSMIC_BACKGROUND_SAMPLES: readonly CosmicBackgroundSample[] = [
  {
    id: "cosmic-background-euclid",
    name: "Euclid Deep Field South",
    note: "28.1 deg² observed field",
    textureUrl: "/assets/cosmic-background-lab/euclid-deep-field-south.jpg",
    aspectRatio: 16 / 9,
    status: "Observed field",
    sourceLabel: "ESA · Euclid Deep Field South",
    sourceUrl: "https://www.esa.int/ESA_Multimedia/Images/2025/03/Euclid_Deep_Field_South_preview",
    credit: "ESA/Euclid/Euclid Consortium/NASA; J.-C. Cuillandre, E. Bertin and G. Anselmi",
    licence: "CC BY 4.0 INT or ESA Standard Licence",
  },
  {
    id: "cosmic-background-hubble",
    name: "Hubble Ultra Deep Field",
    note: "3 arcmin observed field",
    textureUrl: "/assets/cosmic-background-lab/hubble-ultra-deep-field.jpg",
    aspectRatio: 1,
    status: "Observed field",
    sourceLabel: "NASA · Hubble Ultra Deep Field",
    sourceUrl: "https://science.nasa.gov/asset/hubble/hubble-ultra-deep-field/",
    credit: "NASA, ESA, S. Beckwith and the HUDF Team (STScI), and B. Mobasher (STScI)",
    licence: "NASA media guidelines; credit retained",
  },
  {
    id: "cosmic-background-2mass",
    name: "2MASS Infrared Universe",
    note: "XSC + PSC all-sky composition",
    textureUrl: "/assets/cosmic-background-lab/2mass-infrared-universe.jpg",
    aspectRatio: 2,
    status: "Observed all-sky composition",
    sourceLabel: "NASA/IPAC · 2MASS all-sky",
    sourceUrl: "https://irsa.ipac.caltech.edu/data/2MASS/docs/releases/allsky/doc/sec2_3c2a.html",
    credit: "2MASS/T. H. Jarrett, J. Carpenter and R. Hurt; IPAC/Caltech and UMass",
    licence: "NASA public-domain media; attribution retained",
  },
  {
    id: "cosmic-background-2mass-xsc-observed",
    name: "2MASS XSC observed",
    note: "151,051 real sources · Ks < 12.5 · |b| > 10°",
    textureUrl: "/assets/cosmic-background-lab/2mass-xsc-observed.png",
    aspectRatio: 2,
    presentation: "sky-globe",
    status: "Observed catalogue rendering",
    sourceLabel: "NASA/IPAC · 2MASS XSC",
    sourceUrl: "https://irsa.ipac.caltech.edu/data/2MASS/ExtSrc/overview.html",
    credit: "2MASS/UMass/IPAC-Caltech/NASA/NSF",
    licence: "2MASS public data; attribution retained",
  },
  {
    id: "cosmic-background-2mass-xsc-modelled",
    name: "2MASS XSC modelled",
    note: "151,051 observed + 29,707 modelled · fills |b| < 10°",
    textureUrl: "/assets/cosmic-background-lab/2mass-xsc-modelled.png",
    aspectRatio: 2,
    presentation: "sky-globe",
    status: "Observed + modelled catalogue rendering",
    sourceLabel: "NASA/IPAC · 2MASS XSC + model completion",
    sourceUrl: "https://irsa.ipac.caltech.edu/data/2MASS/ExtSrc/overview.html",
    credit: "2MASS/UMass/IPAC-Caltech/NASA/NSF; model completion by Talk to Stars",
    licence: "2MASS public data + project-generated model layer",
  },
  {
    id: "cosmic-background-derived",
    name: "Derived galaxy soup",
    note: "240k near-isotropic marks · cube-map sky",
    textureUrl: "/assets/cosmic-background-lab/derived-deep-galaxy-bake.png",
    aspectRatio: 2,
    presentation: "sky-globe",
    status: "Derived reconstruction",
    sourceLabel: "Talk to Stars deterministic bake",
    credit: "Generated locally; no catalogued objects",
    licence: "Project asset",
  },
] as const;
