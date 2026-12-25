/** Keeps the multi-megabyte audited host snapshot out of the initial application bundle. */
export async function loadExoplanetHostCatalog() {
  return import("./exoplanetHostCatalog");
}
