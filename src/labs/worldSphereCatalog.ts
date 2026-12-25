export interface WorldSphereVariant {
  id: "world-sphere-deep-galaxies" | "world-sphere-cmb" | "world-sphere-hybrid";
  name: string;
  note: string;
  scientificStatus: string;
}

export const WORLD_SPHERE_VARIANTS: readonly WorldSphereVariant[] = [
  {
    id: "world-sphere-deep-galaxies",
    name: "Extragalactic field",
    note: "no Galactic plane",
    scientificStatus: "Derived isotropic field of unresolved extragalactic marks",
  },
  {
    id: "world-sphere-cmb",
    name: "Planck CMB · quiet",
    note: "2018 map · grayscale",
    scientificStatus: "Observed microwave anisotropy map, recoloured for display",
  },
  {
    id: "world-sphere-hybrid",
    name: "CMB + extragalactic field",
    note: "layered L8 study",
    scientificStatus: "Display study combining observed CMB structure with derived galaxy marks",
  },
] as const;

export const PLANCK_CMB_SOURCE = {
  textureUrl: "/assets/world-sphere-lab/planck-cmb-legacy-2018.jpg",
  sourceLabel: "ESA · Planck Legacy 2018 CMB",
  sourceUrl:
    "https://www.esa.int/ESA_Multimedia/Images/2018/07/Planck_s_view_of_the_cosmic_microwave_background2",
  credit: "ESA/Planck Collaboration",
  licence: "ESA Standard Licence",
} as const;
