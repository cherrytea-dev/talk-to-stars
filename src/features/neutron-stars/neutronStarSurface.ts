// Display colour shared by initial material creation and later Atlas mode changes.
export const NEUTRON_STAR_SURFACE_TINT = "#e8f1ff";

export const NEUTRON_STAR_SURFACE_VIEWS = {
  optical: { label: "Visible light", contrast: 0.1, edgeRadians: 0.08 },
  xray: { label: "X-ray model · NICER", contrast: 1, edgeRadians: 0.018 },
} as const;

export type NeutronStarSurfaceBand = keyof typeof NEUTRON_STAR_SURFACE_VIEWS;

export const J0030_SURFACE = {
  name: "J0030+0451",
  source: {
    label: "Riley et al. (2019) · NICER spot-and-crescent model",
    url: "https://doi.org/10.3847/2041-8213/ab481c",
  },
  description:
    "A small round spot and a narrow crescent in the southern spin hemisphere illustrate one fit to NICER X-ray pulses. The visible-light view uses faint, softened emission. Colour, contrast and absolute phase are illustrative.",
  // Spherical display approximation of the ST+PST morphology in Table 2.
  // Angles are radians about the spin axis. Longitude zero is arbitrary.
  spot: { colatitude: 2.23, longitude: 0, radius: 0.09 },
  crescent: { colatitude: 2.83, longitude: 2.53, radius: 0.46 },
  cutout: { colatitude: 2.91, longitude: 2.83, radius: 0.47 },
} as const;

export function getNeutronStarSurfaceStudy(name: string) {
  return name === J0030_SURFACE.name ? J0030_SURFACE : undefined;
}
