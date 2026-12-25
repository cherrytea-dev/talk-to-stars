import { QUERY_FIELDS } from "../query/queryCapabilities";
import { chatLanguage } from "./aiQueryLanguage";
import {
  AI_QUERY_INSTRUCTIONS,
  AI_QUERY_RESPONSE_SCHEMA,
  AiQueryError,
  parseAiQueryPlan,
  type AiQueryPlan,
  type AiQueryRequest,
} from "./aiQueryContract";

const internalReplyTerms = [
  ...new Set(
    Object.values(QUERY_FIELDS)
      .flatMap((fields) => Object.keys(fields))
      .filter((field) => field.includes("_")),
  ),
  "lastConfirmedQuery",
  "QuerySpec",
  "ResultSet",
  "schemaVersion",
].map((term) => term.toLowerCase());

/** A standalone threshold refinement retains the previous scalar field. */
function thresholdRepair(request: AiQueryRequest, plan: AiQueryPlan): string | undefined {
  const previous = request.previousQuery?.where;
  if (!previous || !("value" in previous) || typeof previous.value !== "number") return;
  const match = request.message.trim().match(
    /^(?:(?:and )?now |(?:а )?теперь )?(at least|at most|no more than|no fewer than|хотя бы|не менее|не более|как минимум|как максимум)\s+(?:с\s+)?[\p{L}\d-]+[.!?]?$/iu,
  );
  if (!match) return;
  const operator = /^(at least|no fewer than|хотя бы|не менее|как минимум)$/iu.test(match[1])
    ? "gte"
    : "lte";
  const where = plan.kind === "query" ? plan.query.where : undefined;
  if (where && "field" in where && where.field === previous.field && where.op !== operator) {
    return `The current follow-up sets an inclusive bound on the previous numeric field. Use ${operator} and the new threshold. An equality or strict bound changes which rows qualify.`;
  }
}

/** A galaxy comparison with an explicit metric must not prompt again for that metric. */
function galaxyMetricRepair(message: string, plan: AiQueryPlan): string | undefined {
  if (plan.kind !== "clarification") return;
  const galaxySearch = /^(?:(?:show|find|list|покажи|найди)\s+)?(?:galaxies\b|галактики(?=\s))/iu;
  const relative = /\btimes\b|\bthan\b|\brelative to\b|\sраз(?:а|ов)?\s|\sчем\s/iu;
  const metric = /\b(?:mass|diameter|luminosity)\b|(?:^|\s)(?:масс|диаметр|светимост)\p{L}*/iu;
  if (galaxySearch.test(message.trim()) && relative.test(message) && metric.test(message)) {
    return "This galaxy comparison explicitly names the measurement as well as the comparison. Galaxy queries are unavailable. Return unsupported with that source limitation instead of asking the user to select the measurement again.";
  }
}

export interface AiQueryProvider {
  plan(request: AiQueryRequest, signal: AbortSignal): Promise<AiQueryPlan>;
}

/** Server-only: never import the provider or its credential into the browser. */
export function createOpenAiQueryProvider(options: {
  apiKey: string;
  model: string;
  fetch?: typeof fetch;
}): AiQueryProvider {
  const transport = options.fetch ?? globalThis.fetch;
  return {
    async plan(request, signal) {
      let diagnostic: string | undefined;
      const responseLanguage = chatLanguage(
        request.message,
        request.history.filter((turn) => turn.role === "user").at(-1)?.content,
      );
      for (let attempt = 0; attempt < 2; attempt++) {
        signal.throwIfAborted();
        const response = await transport("https://api.openai.com/v1/responses", {
          method: "POST",
          signal,
          headers: {
            Authorization: `Bearer ${options.apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: options.model,
            store: false,
            max_output_tokens: 2000,
            ...(options.model.startsWith("gpt-4.1") ? { temperature: 0 } : {}),
            tools: [],
            instructions: AI_QUERY_INSTRUCTIONS,
            input: [
              {
                role: "user",
                content: JSON.stringify({
                  responseLanguage,
                  lastConfirmedQuery: request.previousQuery,
                  recentConversation: request.history,
                  ...(diagnostic ? { validationDiagnostic: diagnostic } : {}),
                }),
              },
              { role: "user", content: request.message },
            ],
            text: {
              format: {
                type: "json_schema",
                name: "atlas_query_plan_v1",
                strict: true,
                schema: AI_QUERY_RESPONSE_SCHEMA,
              },
            },
          }),
        });
        if (!response.ok) {
          const code =
            response.status === 401
              ? "AI_AUTHENTICATION"
              : response.status === 403
                ? "AI_FORBIDDEN"
                : response.status === 429
                  ? "AI_LIMIT_REACHED"
                  : "AI_UPSTREAM_ERROR";
          throw new AiQueryError(
            code,
            `OpenAI request failed (HTTP ${response.status}). Check the server's key, project permissions and limits.`,
            502,
          );
        }
        const bytes = await response.arrayBuffer();
        if (bytes.byteLength > 128 * 1024)
          throw new AiQueryError("INVALID_AI_PLAN", "AI response exceeds its size budget.", 502);
        const payload = JSON.parse(new TextDecoder().decode(bytes)) as {
          status?: string;
          output?: { type?: string; content?: { type?: string; text?: string }[] }[];
        };
        if (payload.status !== "completed")
          throw new AiQueryError(
            "AI_INCOMPLETE",
            "OpenAI did not complete the query plan. Try a narrower question.",
            502,
          );
        const content = (payload.output ?? [])
          .filter((item) => item.type === "message")
          .flatMap((item) => item.content ?? []);
        if (content.some((item) => item.type === "refusal"))
          throw new AiQueryError(
            "AI_REFUSAL",
            "The model declined this request. The previous query is retained.",
            422,
          );
        const output = content
          .filter((item) => item.type === "output_text")
          .map((item) => item.text ?? "")
          .join("");
        try {
          const plan = parseAiQueryPlan(JSON.parse(output), request.previousQuery);
          diagnostic = thresholdRepair(request, plan) ?? galaxyMetricRepair(request.message, plan);
          if (diagnostic) continue;
          const prose =
            plan.kind === "clarification"
              ? plan.question
              : plan.kind === "unsupported"
                ? plan.reason
                : null;
          if (
            prose !== null &&
            (responseLanguage === "ru" ? !/[а-яё]/i.test(prose) : /[а-яё]/i.test(prose))
          ) {
            diagnostic = `The previous natural-language reply used the wrong language. Write the question/reason and every option/alternative in ${responseLanguage === "ru" ? "Russian" : "English"}; preserve the intended outcome and scientific conditions.`;
            continue;
          }
          const userText =
            plan.kind === "clarification"
              ? [plan.question, ...plan.options].join(" ")
              : plan.kind === "unsupported"
                ? [plan.reason, ...plan.alternatives].join(" ")
                : "";
          if (internalReplyTerms.some((term) => userText.toLowerCase().includes(term))) {
            diagnostic =
              "The public reply contains internal schema identifiers. Use brief plain-language astronomical criteria, without field names, AST or planning narration. Re-evaluate whether clarification is necessary: a complete question naming another population switches domains without confirmation. Preserve every scientific condition.";
            continue;
          }
          return plan;
        } catch {
          diagnostic =
            "The previous output failed plan/QuerySpec validation. Return a valid supported plan; do not invent fields, operators, sources or result values.";
        }
      }
      throw new AiQueryError(
        "INVALID_AI_PLAN",
        "The model returned an invalid query plan twice. The previous query is retained.",
        502,
      );
    },
  };
}
