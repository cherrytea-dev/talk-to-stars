import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { QueryResult, QuerySpec } from "../query/queryEngine";
import { fetchAiQueryStatus, translateAiQuery, type AiQueryStatus } from "./aiQueryClient";
import { chatLanguage, presentQueryResult, type QueryTrace } from "./aiQueryPresentation";
import { presentQueryCapabilities } from "./aiQueryCapabilities";

import { presentAtlasGuide, type GuideReply, type GuideTarget } from "./atlasGuide";
import {
  answerAtlasDestination,
  visitGuideTarget,
  type VisitGuideTarget,
} from "./atlasDestination";
import type { NavigatorNode } from "../../catalog/navigatorTree";
import type { ChatLanguage } from "./aiQueryLanguage";

interface Turn extends GuideReply {
  language?: ChatLanguage;
  id: number;
  role: "user" | "assistant";
  options?: string[];
  trace?: QueryTrace;
  result?: QueryResult;
}
function ChatTrace({ trace }: { trace: QueryTrace }) {
  return (
    <details className="ai-query-trace">
      <summary>How this answer was produced</summary>
      <ol>
        {trace.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      {trace.facts && (
        <dl>
          {trace.facts.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {trace.query && (
        <details>
          <summary>Validated query</summary>
          <pre>{JSON.stringify(trace.query, null, 2)}</pre>
        </details>
      )}
    </details>
  );
}
export function AiQueryChat({
  previousQuery,
  onExecute,
  active,
  renderResult,
  navigatorTree,
  onVisitTarget,
  navigationReady,
}: {
  navigatorTree: readonly NavigatorNode[];
  onVisitTarget: VisitGuideTarget;
  navigationReady: boolean;
  previousQuery: QuerySpec | null;
  onExecute: (query: QuerySpec, signal: AbortSignal) => Promise<QueryResult | null>;
  renderResult: (result: QueryResult, busy: boolean) => ReactNode;
  active: boolean;
}) {
  const [status, setStatus] = useState<AiQueryStatus | null>(null);
  const [statusError, setStatusError] = useState(false);
  const [text, setText] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [newReply, setNewReply] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const conversation = useRef<HTMLDivElement | null>(null);
  const latestTurn = useRef<HTMLElement | null>(null);
  const input = useRef<HTMLTextAreaElement | null>(null);
  const followLatest = useRef(true);
  const sequence = useRef(0);

  useEffect(() => {
    if (!active) return;
    const request = new AbortController();
    let subscribed = true;
    void fetchAiQueryStatus(request.signal).then(
      (next) => {
        if (subscribed) {
          setStatus(next);
          setStatusError(false);
        }
      },
      () => {
        if (subscribed) setStatusError(true);
      },
    );
    return () => {
      subscribed = false;
      request.abort();
      controller.current?.abort();
    };
  }, [active]);
  useLayoutEffect(() => {
    const element = input.current;
    if (element) {
      element.style.height = "auto";
      element.style.height = `${Math.min(element.scrollHeight, 140)}px`;
    }
  }, [text]);
  useLayoutEffect(() => {
    const log = conversation.current;
    if (!active || !log || !followLatest.current) return;
    if (!busy && turns.at(-1)?.role === "assistant" && latestTurn.current)
      log.scrollTop +=
        latestTurn.current.getBoundingClientRect().top - log.getBoundingClientRect().top;
    else log.scrollTop = log.scrollHeight;
  }, [turns, busy, active]);

  function appendAssistant(turn: Omit<Turn, "id" | "role">) {
    const reply: Turn = { ...turn, role: "assistant", id: ++sequence.current };
    if (!followLatest.current) setNewReply(true);
    setTurns((current) => [...current, reply]);
  }
  async function send(override?: string, picked?: GuideTarget, replyLanguage?: ChatLanguage) {
    const message = (override ?? text).trim();
    if (!message || message.length > 2000 || busy || !status?.configured || !active) return;
    const language =
      replyLanguage ??
      chatLanguage(message, turns.filter((turn) => turn.role === "user").at(-1)?.content);
    const request = new AbortController();
    controller.current?.abort();
    controller.current = request;
    const timer = setTimeout(() => request.abort("timeout"), 25_000);
    followLatest.current = true;
    setNewReply(false);
    setBusy(true);
    setNotice("");
    setText("");
    const history = turns.slice(-6).map(({ role, content }) => ({ role, content }));
    const user: Turn = { role: "user", content: message, id: ++sequence.current };
    setTurns((current) => [...current.slice(-10), user]);
    try {
      if (picked) {
        const reply = await visitGuideTarget(picked, language, request.signal, onVisitTarget);
        if (!request.signal.aborted) appendAssistant(reply);
        return;
      }
      const plan = await translateAiQuery({ message, history, previousQuery }, request.signal);
      if (controller.current !== request || request.signal.aborted) return;
      if (plan.kind === "query") {
        const result = await onExecute(plan.query, request.signal);
        if (controller.current !== request || request.signal.aborted) return;
        if (!result)
          throw new Error("The query was not executed; the previous result is retained.");
        appendAssistant({ ...presentQueryResult(result, language), result });
      } else if (plan.kind === "guide") {
        appendAssistant({ ...presentAtlasGuide(plan.topic, language, navigatorTree), language });
      } else if (plan.kind === "destination") {
        const reply = await answerAtlasDestination(
          plan,
          message,
          navigatorTree,
          language,
          request.signal,
          onVisitTarget,
        );
        if (!request.signal.aborted) appendAssistant({ ...reply, language });
      } else if (plan.kind === "capabilities") {
        appendAssistant({
          ...presentQueryCapabilities(plan.greeting, language),
          trace: {
            steps: [
              "Listed capabilities from the current executable registry.",
              "No catalogue search was run.",
            ],
          },
        });
      } else if (plan.kind === "clarification") {
        appendAssistant({
          content: plan.question,
          options: plan.options,
          trace: {
            steps: ["The search criteria need clarification.", "No catalogue search was run."],
          },
        });
      } else {
        appendAssistant({
          content: plan.reason,
          options: plan.alternatives,
          trace: {
            steps: [
              "The request is outside current search capabilities.",
              "No catalogue search was run.",
            ],
          },
        });
      }
    } catch (reason) {
      if (controller.current === request) {
        if (request.signal.aborted)
          setNotice(
            request.signal.reason === "timeout"
              ? "The request timed out. Your previous results are retained."
              : "Request cancelled. Your previous results are retained.",
          );
        else
          appendAssistant({
            content:
              "I couldn't complete this request. Try again or open Queries to search manually. Your previous results are retained.",
            trace: {
              steps: ["The request failed. No new results were produced."],
              facts: [
                {
                  label: "Error",
                  value: reason instanceof Error ? reason.message : "AI request failed.",
                },
              ],
            },
          });
      }
    } finally {
      clearTimeout(timer);
      if (controller.current === request) {
        setBusy(false);
        if (input.current?.form?.contains(document.activeElement))
          input.current.focus({ preventScroll: true });
      }
    }
  }
  return (
    <section className="ai-query-chat" aria-label="AI catalogue chat">
      <div
        ref={conversation}
        className="ai-query-turns"
        role="log"
        aria-label="Query conversation"
        aria-live="polite"
        aria-busy={busy}
        onScroll={(event) => {
          const log = event.currentTarget;
          followLatest.current = log.scrollHeight - log.clientHeight - log.scrollTop < 48;
          if (followLatest.current) setNewReply(false);
        }}
      >
        {turns.length === 0 && (
          <div className="ai-query-empty">
            <h2>Ask the atlas</h2>
            {["Show me the stars in Orion", "Find systems with four planets", "What can you do?"].map(
              (question) => (
                <button
                  key={question}
                  type="button"
                  disabled={!status?.configured}
                  onClick={() => void send(question)}
                >
                  {question}
                </button>
              ),
            )}
          </div>
        )}
        {turns.map((turn, index) => (
          <article
            key={turn.id}
            ref={index === turns.length - 1 ? latestTurn : undefined}
            className={`ai-query-turn ai-query-turn--${turn.role}`}
          >
            <small className="ai-query-speaker">
              {turn.role === "user" ? "You" : "Talk to Stars"}
            </small>
            <p className="ai-query-content">{turn.content}</p>
            {turn.source && (
              <a href={turn.source} target="_blank" rel="noreferrer">
                {turn.language === "ru" ? "Подробнее на сайте NASA" : "Read more at NASA"}
              </a>
            )}
            {!!turn.targets?.some((target) => target.navigable) && (
              <div className="catalogue-query-actions ai-query-options">
                {turn.targets
                  .filter((target) => target.navigable)
                  .map((target) => {
                    const label =
                      turn.language === "ru" ? `Показать ${target.label}` : `Show ${target.label}`;
                    return (
                      <button
                        key={target.id}
                        type="button"
                        disabled={busy || !navigationReady || index !== turns.length - 1}
                        onClick={() => void send(label, target, turn.language)}
                      >
                        {label}
                      </button>
                    );
                  })}
              </div>
            )}
            {turn.result && renderResult(turn.result, busy)}
            {turn.trace && <ChatTrace trace={turn.trace} />}
            {!!turn.options?.length && (
              <div className="catalogue-query-actions ai-query-options">
                {turn.options.map((option) => (
                  <button
                    key={option}
                    type="button"
                    disabled={busy || !status?.configured || index !== turns.length - 1}
                    onClick={() => void send(option)}
                  >
                    {option}
                  </button>
                ))}
              </div>
            )}
          </article>
        ))}
        {busy && (
          <div className="ai-query-turn ai-query-turn--assistant ai-query-pending" role="status">
            <small className="ai-query-speaker">Talk to Stars</small>
            <p>Checking your request…</p>
          </div>
        )}
        {notice && <p role="status">{notice}</p>}
      </div>
      {newReply && (
        <button
          type="button"
          className="ai-query-new-reply"
          onClick={() => {
            followLatest.current = true;
            setNewReply(false);
            if (conversation.current && latestTurn.current)
              conversation.current.scrollBy({
                top:
                  latestTurn.current.getBoundingClientRect().top -
                  conversation.current.getBoundingClientRect().top,
                behavior: "smooth",
              });
          }}
        >
          New reply ↓
        </button>
      )}
      <form
        className="ai-query-composer"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <label>
          <span className="sr-only">Ask the catalogue</span>
          <textarea
            ref={input}
            aria-label="Ask the catalogue"
            maxLength={2000}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                void send();
              }
            }}
            placeholder="Write a message…"
            rows={2}
          />
        </label>
        <div className="catalogue-query-actions">
          <button type="submit" disabled={busy || !status?.configured || !text.trim()}>
            Send
          </button>
          {busy && (
            <button type="button" onClick={() => controller.current?.abort()}>
              Cancel
            </button>
          )}
        </div>
        {(statusError || (status && !status.configured)) && (
          <p role="alert" className="catalogue-query-error">
            Chat is unavailable. You can still search in Queries.
          </p>
        )}
      </form>
    </section>
  );
}
