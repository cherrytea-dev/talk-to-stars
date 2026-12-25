import { validateQuerySpec } from "../query/queryEngine";
import {
  AiQueryError,
  confirmedAiScope,
  parseAiQueryPlan,
  type AiQueryPlan,
  type AiQueryRequest,
} from "./aiQueryContract";

export interface AiQueryStatus {
  configured: boolean;
  provider: "openai";
  model: string;
}

async function responseObject(response: Response): Promise<Record<string, unknown>> {
  let value: unknown;
  try {
    value = await response.json();
  } catch {
    throw new AiQueryError(
      "AI_UNAVAILABLE",
      "AI backend returned an invalid response. Manual filters still work.",
    );
  }
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new AiQueryError(
      "AI_UNAVAILABLE",
      "AI backend returned an invalid response. Manual filters still work.",
    );
  return value as Record<string, unknown>;
}

export async function fetchAiQueryStatus(signal: AbortSignal): Promise<AiQueryStatus> {
  const response = await fetch("/api/ai/status", { signal });
  if (!response.ok)
    throw new AiQueryError(
      "AI_UNAVAILABLE",
      "AI backend is unavailable. Manual filters still work.",
    );
  const data = await responseObject(response);
  if (
    typeof data.configured !== "boolean" ||
    data.provider !== "openai" ||
    typeof data.model !== "string"
  )
    throw new AiQueryError(
      "AI_UNAVAILABLE",
      "AI backend is unavailable. Manual filters still work.",
    );
  return { configured: data.configured, provider: "openai", model: data.model };
}

export async function translateAiQuery(
  input: AiQueryRequest,
  signal: AbortSignal,
): Promise<AiQueryPlan> {
  const response = await fetch("/api/ai/query", {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await responseObject(response);
  if (!response.ok)
    throw new AiQueryError(
      typeof data.code === "string" ? data.code : "AI_UNAVAILABLE",
      typeof data.message === "string" ? data.message : "AI translation failed.",
      response.status,
    );
  const plan = data.plan as Record<string, unknown> | undefined;
  if (plan?.kind === "query") {
    if (Object.keys(plan).some((key) => key !== "kind" && key !== "query"))
      throw new AiQueryError("INVALID_AI_PLAN", "Invalid query response.");
    const query = validateQuerySpec(plan.query);
    const expectedScope = confirmedAiScope(query.from, input.previousQuery);
    if (query.scope.datasets[0] !== expectedScope.datasets[0])
      throw new AiQueryError("INVALID_AI_PLAN", "AI tried to change the confirmed catalogue.");
    if (query.scope.snapshotId !== expectedScope.snapshotId)
      throw new AiQueryError("INVALID_AI_PLAN", "AI tried to change the confirmed snapshot.");
    return { kind: "query", query };
  }
  return parseAiQueryPlan({ schemaVersion: 1, outcome: plan }, input.previousQuery);
}
