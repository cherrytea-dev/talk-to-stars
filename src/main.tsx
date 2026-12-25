import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./app/App";
import { AUTHOR_MODE_KEY, authorMode, readAuthorMode } from "./app/authorMode";
import { applyBrowserIdentity } from "./app/browserIdentity";
import "./app/styles.css";

applyBrowserIdentity(window.location.pathname);

window.addEventListener("storage", (event) => {
  if ((event.key === AUTHOR_MODE_KEY || event.key === null) && readAuthorMode() !== authorMode) {
    window.location.reload();
  }
});

const root = document.getElementById("root");

if (!root) {
  throw new Error("Missing #root element");
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
