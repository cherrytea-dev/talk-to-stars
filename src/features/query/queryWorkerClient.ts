import { QueryError, validateQuerySpec, type QueryResult } from "./queryEngine";

interface WorkerReply {
  requestId: number;
  result?: QueryResult;
  error?: { code: string; message: string; path: string };
}
export interface QueryWorkerPort {
  onmessage: ((event: MessageEvent<WorkerReply>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  postMessage(value: unknown): void;
  terminate(): void;
}

/** One active query. Hard cancellation also stops parsing, sorting and in-flight dataset fetch. */
export class QueryWorkerClient {
  private worker?: QueryWorkerPort;
  private generation = 0;
  private pending?: { reject: (error: Error) => void; cleanup: () => void };
  private disposed = false;
  private factory: () => QueryWorkerPort;
  private timeoutMs: number;

  constructor(
    factory: () => QueryWorkerPort = () =>
      new Worker(new URL("./queryWorker.ts", import.meta.url), { type: "module" }),
    timeoutMs = 5000,
  ) {
    this.factory = factory;
    this.timeoutMs = timeoutMs;
  }

  run(
    input: unknown,
    options: { cursor?: string; signal?: AbortSignal } = {},
  ): Promise<QueryResult> {
    // Validate before cancelling so malformed edits cannot disturb an existing request.
    const query = validateQuerySpec(input);
    if (this.disposed)
      return Promise.reject(new QueryError("DISPOSED", "Query executor has been disposed."));
    if (options.signal?.aborted)
      return Promise.reject(new DOMException("Query cancelled.", "AbortError"));
    this.cancel();
    const requestId = ++this.generation;
    return new Promise((resolve, reject) => {
      let worker: QueryWorkerPort;
      try {
        worker = this.worker ??= this.factory();
      } catch (error) {
        reject(
          new QueryError(
            "EXECUTOR_FAILED",
            error instanceof Error ? error.message : "Worker could not start.",
          ),
        );
        return;
      }
      const abort = () => this.cancel();
      const timer = setTimeout(() => {
        if (requestId === this.generation)
          this.stop(
            new QueryError(
              "TIMEOUT",
              "The local query exceeded its time budget. Try again or narrow the criteria.",
            ),
          );
      }, this.timeoutMs);
      const cleanup = () => {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", abort);
      };
      this.pending = { reject, cleanup };
      options.signal?.addEventListener("abort", abort, { once: true });
      worker.onmessage = ({ data }) => {
        if (data.requestId !== requestId || requestId !== this.generation || !this.pending) return;
        cleanup();
        this.pending = undefined;
        if (data.error)
          reject(new QueryError(data.error.code, data.error.message, data.error.path));
        else if (data.result) resolve(data.result);
        else reject(new QueryError("EXECUTOR_FAILED", "Worker returned an invalid response."));
      };
      worker.onerror = () => {
        if (requestId === this.generation)
          this.stop(
            new QueryError(
              "EXECUTOR_FAILED",
              "The query worker stopped unexpectedly. Retry the query.",
            ),
          );
      };
      try {
        worker.postMessage({ requestId, query, cursor: options.cursor });
      } catch {
        this.stop(new QueryError("EXECUTOR_FAILED", "The query could not be sent to the worker."));
      }
    });
  }

  private stop(error: Error) {
    this.generation++;
    const pending = this.pending;
    this.pending = undefined;
    pending?.cleanup();
    this.worker?.terminate();
    this.worker = undefined;
    pending?.reject(error);
  }

  cancel() {
    if (this.pending) this.stop(new DOMException("Query cancelled.", "AbortError"));
  }
  dispose() {
    this.stop(new DOMException("Query executor closed.", "AbortError"));
    this.disposed = true;
  }
}
