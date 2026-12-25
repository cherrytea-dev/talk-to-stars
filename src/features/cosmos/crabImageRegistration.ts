import calibration from "./data/crabImageRegistration.json";

/** Derived display registration; original image astrometry and gas positions stay separate. */
export const CRAB_IMAGE_REGISTRATION = calibration;

/** Inverse of the photo plane's scale/offset, shared by gas colour lookup. */
export function getCrabPhotoUv(x: number, y: number): readonly [number, number] {
  return [
    (x - calibration.offsetField[0]) / calibration.scale + 0.5,
    0.5 - (y - calibration.offsetField[1]) / calibration.scale,
  ];
}
