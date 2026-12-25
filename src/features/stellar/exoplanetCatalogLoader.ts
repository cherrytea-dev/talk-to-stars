/** Loads host identities, topology and planet admission data as one optional feature chunk. */
export async function loadExoplanetCatalog() {
  return Promise.all([
    import("./exoplanetHostCatalog"),
    import("./nasaExoplanetCatalog"),
    import("./admittedExoplanetCatalog"),
  ]).then(([hosts, planets, admitted]) => ({ hosts, planets, admitted }));
}

/** Loads network transport and the pure preview policy only when refresh UI asks for them. */
export async function loadExoplanetRefresh() {
  return Promise.all([import("./nasaExoplanetApi"), import("./exoplanetRefreshPolicy")]).then(
    ([api, policy]) => ({ api, policy }),
  );
}

/** Appearance evidence is independent from catalogue admission and only loads on demand. */
export function loadExoplanetAppearanceCatalog() {
  return import("./exoplanetAppearanceCatalog");
}
