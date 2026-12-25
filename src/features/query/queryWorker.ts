/// <reference lib="webworker" />
import {
  MULTIPLE_SYSTEM_QUERY_DATASET_ID,
  validateMultipleSystemQueryDataset,
} from "./multipleSystemQueryDataset";

import {
  CONSTELLATION_QUERY_DATASET_ID,
  validateConstellationQueryDataset,
} from "./constellationQueryDataset";

import {
  executeQuery,
  QueryError,
  validateQuerySpec,
  type ExecutableDatasetId,
  type ExecutableQueryDataset,
} from "./queryEngine";
import { QUERY_DATASET_ID, validateQueryDataset } from "./queryDataset";

import { validatePulsarQueryDataset } from "./pulsarQueryDataset";
import { BLACK_HOLE_QUERY_DATASET_ID, PULSAR_QUERY_DATASET_ID } from "./queryCapabilities";
import { validateObjectQueryDataset } from "./objectQueryDataset";

declare const self: DedicatedWorkerGlobalScope;

const datasets = new Map<ExecutableDatasetId, Promise<ExecutableQueryDataset>>();
async function loadDataset(datasetId: ExecutableDatasetId) {
  const file =
    datasetId === MULTIPLE_SYSTEM_QUERY_DATASET_ID
      ? "multiple-systems-v1.json"
      : datasetId === CONSTELLATION_QUERY_DATASET_ID
        ? "constellation-figure-stars-v1.json"
        : datasetId === PULSAR_QUERY_DATASET_ID
          ? "atnf-objects-v1.json"
          : datasetId === BLACK_HOLE_QUERY_DATASET_ID
            ? "black-hole-objects-v1.json"
            : datasetId === QUERY_DATASET_ID
              ? "planetary-systems-v1.json"
              : "exoplanets-v1.json";
  const response = await fetch(`${import.meta.env.BASE_URL}catalog/query/${file}`);
  if (!response.ok)
    throw new QueryError(
      "DATASET_UNAVAILABLE",
      `Local query catalogue returned HTTP ${response.status}.`,
    );
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength > 5 * 1024 * 1024)
    throw new QueryError(
      "DATASET_UNAVAILABLE",
      "Local catalogue exceeds the browser query budget.",
    );
  const data: unknown = JSON.parse(new TextDecoder().decode(bytes));
  if (datasetId === MULTIPLE_SYSTEM_QUERY_DATASET_ID) validateMultipleSystemQueryDataset(data);
  else if (datasetId === BLACK_HOLE_QUERY_DATASET_ID) validateObjectQueryDataset(data);
  else if (datasetId === PULSAR_QUERY_DATASET_ID) validatePulsarQueryDataset(data);
  else if (datasetId === CONSTELLATION_QUERY_DATASET_ID) validateConstellationQueryDataset(data);
  else validateQueryDataset(data);
  const pack = data as ExecutableQueryDataset;
  if (pack.datasetId !== datasetId)
    throw new QueryError("DATASET_UNAVAILABLE", "Local catalogue identity mismatch.");
  const content = new TextEncoder().encode(JSON.stringify({ ...pack, snapshotId: "pending" }));
  const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", content))]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  if (pack.snapshotId !== `${pack.datasetId}@sha256:${hash}`)
    throw new QueryError("DATASET_UNAVAILABLE", "Local query catalogue checksum failed.");
  return pack;
}

self.addEventListener(
  "message",
  async (event: MessageEvent<{ requestId: number; query: unknown; cursor?: string }>) => {
    const { requestId, query, cursor } = event.data;
    try {
      const spec = validateQuerySpec(query);
      const datasetId = spec.scope.datasets[0];
      if (!datasets.has(datasetId))
        datasets.set(
          datasetId,
          loadDataset(datasetId).catch((error) => {
            datasets.delete(datasetId);
            throw error;
          }),
        );
      const result = await executeQuery(spec, await datasets.get(datasetId)!, cursor);
      self.postMessage({ requestId, result });
    } catch (error) {
      const diagnostic =
        error instanceof QueryError
          ? error
          : new QueryError(
              "EXECUTOR_FAILED",
              error instanceof Error ? error.message : "Local query failed.",
            );
      self.postMessage({
        requestId,
        error: { code: diagnostic.code, message: diagnostic.message, path: diagnostic.path },
      });
    }
  },
);
