import { lazy, Suspense } from "react";

import { KOTIKA_LANDING_PATH } from "../easter-eggs/kotika/kotikaLandingRoute";
import { authorMode } from "./authorMode";
import { FlightLabPage } from "../labs/FlightLabPage";
import { VisualLabPage } from "../labs/VisualLabPage";

const QuasarLabPage = lazy(() => import("../labs/QuasarLabPage"));

const KotikaLandingPage = lazy(() =>
  import("../easter-eggs/kotika/KotikaLandingPage").then((module) => ({
    default: module.KotikaLandingPage,
  })),
);

export function App() {
  const path = window.location.pathname;

  if (path === "/" || path === "/lab/flight" || path === "/lab/solar") {
    return <FlightLabPage />;
  }

  if (
    authorMode &&
    (path === "/lab/visuals" || path === "/lab/cosmic-web" || path === "/lab/cosmological-survey")
  ) {
    return <VisualLabPage />;
  }

  if (path === "/lab/quasars") {
    return (
      <Suspense fallback={<main className="not-found">Loading quasar fields…</main>}>
        <QuasarLabPage />
      </Suspense>
    );
  }

  if (authorMode && path === KOTIKA_LANDING_PATH) {
    return (
      <Suspense
        fallback={
          <main className="not-found">
            <p className="eyebrow">PLANET KOTIKA</p>
            <h1>Landing…</h1>
          </main>
        }
      >
        <KotikaLandingPage />
      </Suspense>
    );
  }

  return (
    <main className="not-found">
      <p className="eyebrow">Talk to Stars</p>
      <h1>Unknown flight path</h1>
      <a href="/lab/solar">Return to Talk to Stars</a>
    </main>
  );
}
