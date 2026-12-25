import { authorMode } from "../app/authorMode";
import { useEffect, useState } from "react";
import { DESI_EDR_EPOVIZ_SOURCE } from "../features/cosmology/cosmologicalSurveyContract";
import type { DesiEdrBinaryTracer } from "../features/cosmology/desiEdrBinaryPack";
import { loadObservedDesiSurvey } from "../features/cosmology/observedDesiSurvey";
import { buildQuasarFields, type QuasarField } from "../features/cosmology/quasarFields";
import "./quasarLab.css";

function OpticalField({ record }: { record: DesiEdrBinaryTracer }) {
  const [failed, setFailed] = useState(false);
  const position = new URLSearchParams({
    ra: String(record.raDegrees),
    dec: String(record.decDegrees),
    layer: "ls-dr9",
  });
  return (
    <figure className="quasar-image">
      <a
        href={`https://www.legacysurvey.org/viewer/?${position}&zoom=16`}
        target="_blank"
        rel="noreferrer"
      >
        {failed ? (
          <span>Image unavailable · Open sky viewer ↗</span>
        ) : (
          <img
            width="128"
            height="128"
            alt="Optical sky field centred on the selected DESI target"
            src={`https://www.legacysurvey.org/viewer/jpeg-cutout?${position}&size=128&pixscale=0.262&bands=grz`}
            onError={() => setFailed(true)}
          />
        )}
      </a>
      <figcaption>
        Legacy Surveys DR9 · g/r/z
        <br />
        33.5″ field · target at centre
      </figcaption>
    </figure>
  );
}

function FieldChart({
  field,
  index,
  select,
}: {
  field: QuasarField;
  index: number;
  select: (index: number) => void;
}) {
  const scale = 224 / field.radius;
  const selected = field.points[index];
  return (
    <svg
      className="quasar-chart"
      viewBox="-256 -256 512 512"
      aria-label={`Quasar sky map, DESI field ${field.id}`}
      role="img"
      onClick={(event) => {
        const chart = event.currentTarget;
        const matrix = chart.getScreenCTM();
        if (!matrix) return;
        const click = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
        let nearest = -1;
        let best = 9 / matrix.a;
        field.points.forEach((point, i) => {
          const distance = Math.hypot(point.x * scale - click.x, point.y * scale - click.y);
          if (distance < best) {
            nearest = i;
            best = distance;
          }
        });
        if (nearest >= 0) select(nearest);
      }}
    >
      <path className="quasar-grid" d="M-229,0h458 M0,-229v458" />
      <text y="-237" textAnchor="middle">
        N
      </text>
      <text x="-249" y="4">
        E
      </text>
      {field.points.map(({ record, x, y }) => (
        <circle
          key={record.targetId}
          cx={x * scale}
          cy={y * scale}
          r="2.1"
          fill={`hsl(${195 + (100 * record.redshift) / 3.5} 78% 72%)`}
        />
      ))}
      <g transform={`translate(${selected.x * scale} ${selected.y * scale})`}>
        <circle className="quasar-cursor" r="7.5" />
      </g>
      <path className="quasar-scale" d={`M-225,235v5h${Math.tan(Math.PI / 180) * scale}v-5`} />
      <text x="-225" y="230">
        1° at centre
      </text>
    </svg>
  );
}

function FieldExplorer({ fields, total }: { fields: QuasarField[]; total: number }) {
  const [fieldIndex, setFieldIndex] = useState(0);
  const [index, setIndex] = useState(() => Math.floor(fields[0].points.length / 2));
  const field = fields[fieldIndex];
  const record = field.points[index].record;
  const count = fields.reduce((sum, item) => sum + item.points.length, 0);
  return (
    <>
      <div className="quasar-layout">
        <section className="quasar-field" aria-label="Survey field">
          <div className="quasar-bar">
            <label>
              Survey field{" "}
              <select
                value={fieldIndex}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setFieldIndex(next);
                  setIndex(Math.floor(fields[next].points.length / 2));
                }}
              >
                {fields.map((item, i) => (
                  <option key={item.id} value={i}>
                    Rosette {item.id}
                  </option>
                ))}
              </select>
            </label>
            <span>{field.points.length.toLocaleString()} QSO tracers</span>
          </div>
          <FieldChart field={field} index={index} select={setIndex} />
          <div className="quasar-legend">
            <span>Redshift z</span>
            <span>0</span>
            <i />
            <span>3.5</span>
          </div>
        </section>
        <section className="quasar-card" aria-label="Selected quasar">
          <p className="eyebrow">DESI TARGETID</p>
          <h2>{record.targetId}</h2>
          <label>
            Catalogue target{" "}
            <select value={index} onChange={(event) => setIndex(Number(event.target.value))}>
              {field.points.map(({ record: target }, i) => (
                <option key={target.targetId} value={i}>
                  {target.targetId} · z {target.redshift.toFixed(4)}
                </option>
              ))}
            </select>
          </label>
          <dl>
            <dt>RA / Dec · ICRS</dt>
            <dd>
              {record.raDegrees.toFixed(5)}° / {record.decDegrees.toFixed(5)}°
            </dd>
            <dt>Spectroscopic z</dt>
            <dd>{record.redshift.toFixed(5)}</dd>
            <dt>Comoving distance · DESI model</dt>
            <dd>{Math.hypot(record.xGlyr, record.yGlyr, record.zGlyr).toFixed(3)} Glyr</dd>
            <dt>Lookback time · Planck 2018 model</dt>
            <dd>{record.lookbackTimeGyr.toFixed(3)} Gyr</dd>
          </dl>
          <OpticalField key={record.targetId} record={record} />
          <a
            href={`https://www.legacysurvey.org/viewer/desi-spectrum/edr/targetid${record.targetId}`}
            target="_blank"
            rel="noreferrer"
          >
            Open observed spectrum ↗
          </a>
        </section>
      </div>
      <footer>
        {count.toLocaleString()} of {total.toLocaleString()} catalogue QSO tracers across{" "}
        {fields.length} observed fields. The map uses a deterministic display sample. Each dot marks
        a sky position. Colour encodes redshift and dot size is fixed.{" "}
        <a href={DESI_EDR_EPOVIZ_SOURCE.documentationUrl}>DESI EDR VAC v1.0</a> ·{" "}
        <a href="/assets/cosmological-survey/ATTRIBUTION.md">Credits</a>
        {authorMode && (
          <> · <a href="/lab/visuals?group=cosmological-survey&amp;tracer=QSO">View the 3D survey map ↗</a></>
        )}
      </footer>
    </>
  );
}

export default function QuasarLabPage() {
  const [data, setData] = useState<{ fields: QuasarField[]; total: number }>();
  const [error, setError] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    void loadObservedDesiSurvey(abort.signal)
      .then((survey) => {
        if (abort.signal.aborted) return;
        const fields = buildQuasarFields(survey);
        if (!fields.length) throw new Error("Empty DESI QSO sample");
        setData({ fields, total: survey.manifest.summary.sourceCounts.QSO });
      })
      .catch(() => {
        if (!abort.signal.aborted) setError(true);
      });
    return () => abort.abort();
  }, []);
  return (
    <main className="quasar-lab">
      <article>
        <header>
          <div>
            <p className="eyebrow">DESI EARLY DATA RELEASE</p>
            <h1>Quasar fields</h1>
          </div>
          {authorMode && (
            <a href="/lab/visuals?group=quasars">Open the 3C 273 accretion disk in 3D ↗</a>
          )}
          <a href="/lab/solar">Talk to Stars ↗</a>
        </header>
        {data ? (
          <FieldExplorer fields={data.fields} total={data.total} />
        ) : (
          <p role="status">{error ? "Unable to read the DESI catalogue." : "Loading catalogue…"}</p>
        )}
      </article>
    </main>
  );
}
