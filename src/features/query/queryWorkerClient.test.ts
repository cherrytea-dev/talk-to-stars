import { afterEach, describe, expect, it, vi } from "vitest";
import { planetCountQuery, type QueryResult } from "./queryEngine";
import { QueryWorkerClient, type QueryWorkerPort } from "./queryWorkerClient";

class FakeWorker implements QueryWorkerPort {
  onmessage: QueryWorkerPort["onmessage"] = null;
  onerror: QueryWorkerPort["onerror"] = null;
  postMessage = vi.fn();
  terminate = vi.fn();
  reply(requestId: number, result: QueryResult) {
    this.onmessage?.({ data: { requestId, result } } as MessageEvent);
  }
}

afterEach(() => vi.useRealTimers());

describe("query worker lifecycle", () => {
  it("cancels old work and ignores its late replies while applying a newer result", async () => {
    const workers: FakeWorker[] = [];
    const client = new QueryWorkerClient(() => {
      const worker = new FakeWorker();
      workers.push(worker);
      return worker;
    });
    const old = client.run(planetCountQuery());
    const oldRejected = expect(old).rejects.toMatchObject({ name: "AbortError" });
    const oldId = workers[0].postMessage.mock.calls[0][0].requestId;
    const next = client.run(planetCountQuery(5));
    expect(workers[0].terminate).toHaveBeenCalledOnce();
    workers[0].reply(oldId, { totalMatched: 99 } as QueryResult);
    const nextId = workers[1].postMessage.mock.calls[0][0].requestId;
    workers[1].reply(nextId, { totalMatched: 1 } as QueryResult);
    await expect(next).resolves.toMatchObject({ totalMatched: 1 });
    await oldRejected;
    client.dispose();
  });

  it("terminates on timeout and can recover with a new worker", async () => {
    vi.useFakeTimers();
    const worker = new FakeWorker();
    const factory = vi.fn(() => worker);
    const client = new QueryWorkerClient(factory, 50);
    const running = client.run(planetCountQuery());
    const timedOut = expect(running).rejects.toMatchObject({ code: "TIMEOUT" });
    await vi.advanceTimersByTimeAsync(51);
    await timedOut;
    expect(worker.terminate).toHaveBeenCalledOnce();
    const next = client.run(planetCountQuery());
    worker.reply(worker.postMessage.mock.calls[1][0].requestId, {} as QueryResult);
    await next;
    expect(factory).toHaveBeenCalledTimes(2);
    client.dispose();
  });

  it("supports AbortSignal and rejects work after disposal", async () => {
    const worker = new FakeWorker();
    const client = new QueryWorkerClient(() => worker);
    const controller = new AbortController();
    const running = client.run(planetCountQuery(), { signal: controller.signal });
    const cancelled = expect(running).rejects.toMatchObject({ name: "AbortError" });
    controller.abort();
    await cancelled;
    expect(worker.terminate).toHaveBeenCalledOnce();
    client.dispose();
    await expect(client.run(planetCountQuery())).rejects.toMatchObject({ code: "DISPOSED" });
  });

  it("does not disturb a running query when an invalid replacement is rejected", async () => {
    const worker = new FakeWorker();
    const client = new QueryWorkerClient(() => worker);
    const running = client.run(planetCountQuery());
    expect(() => client.run({ sql: "drop table systems" })).toThrow();
    expect(worker.terminate).not.toHaveBeenCalled();
    worker.reply(worker.postMessage.mock.calls[0][0].requestId, {} as QueryResult);
    await running;
    client.dispose();
  });
});
