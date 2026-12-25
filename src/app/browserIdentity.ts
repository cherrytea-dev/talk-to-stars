export function getFaviconHref(pathname: string) {
  return pathname === "/lab/quasars" ||
    pathname === "/lab/visuals" ||
    pathname === "/lab/cosmic-web" ||
    pathname === "/lab/cosmological-survey"
    ? "/favicon-lab.svg"
    : "/favicon-atlas.svg";
}

export function getDocumentTitle(pathname: string) {
  if (pathname === "/lab/quasars") return "Quasar fields · Talk to Stars";
  return pathname === "/lab/visuals" ||
    pathname === "/lab/cosmic-web" ||
    pathname === "/lab/cosmological-survey"
    ? "Visual Lab · Talk to Stars"
    : "Talk to Stars";
}

export function applyBrowserIdentity(pathname: string) {
  const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');

  if (favicon) {
    favicon.href = getFaviconHref(pathname);
  }

  document.title = getDocumentTitle(pathname);
}
