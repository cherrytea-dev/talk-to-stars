export const AUTHOR_MODE_KEY = "space-travel:author-mode";

export function readAuthorMode() {
  try {
    return "window" in globalThis && globalThis.localStorage.getItem(AUTHOR_MODE_KEY) === "on";
  } catch {
    return false;
  }
}

// Catalogues and their indexes are built once per document. Switching modes
// reloads the document so the renderer and Navigator use the same membership.
export const authorMode = readAuthorMode();
