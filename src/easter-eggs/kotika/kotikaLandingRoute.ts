export const KOTIKA_LANDING_PATH = "/easter-eggs/kotika";
export const ATLAS_PATH = "/lab/solar";

function withSearch(path: string, search: string) {
  if (!search) return path;
  return `${path}${search.startsWith("?") ? search : `?${search}`}`;
}

export function createKotikaLandingHref(search = "") {
  return withSearch(KOTIKA_LANDING_PATH, search);
}

export function createAtlasReturnHref(search = "") {
  return withSearch(ATLAS_PATH, search);
}
