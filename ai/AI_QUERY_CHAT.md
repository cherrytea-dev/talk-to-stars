# OpenAI query chat setup and pilot scope

> The early stage D pilot in [the query plan](./QUERY_AI_PLAN.md) was tested with live OpenAI calls. It passed **32/32 evaluation cases**, including all 28 critical cases, and a Chromium flow using the real Worker and catalogue. `AI-002` is complete. The [live report](../reports/ai-query-live-2026-11-27.md) records the measurements, fixes and evaluation limits.

## Recommended account

The application uses a dedicated OpenAI Project, `space-atlas-dev`, the `atlas-query-dev` service account and its API key. Production will need a separate project and credential. The service account belongs to the project, giving the application a credential lifecycle independent of a developer's personal key. [OpenAI API keys and service accounts](https://developers.openai.com/api/docs/guides/api-keys)

To create Responses, the key needs the `api.responses.write` scope and the corresponding effective permissions for the service account owner. Keep the administrative key used for resource management outside the application. Enable the selected model in the project's access policy. [Create a scoped service-account key](https://developers.openai.com/api/reference/resources/admin/subresources/organization/subresources/projects/subresources/service_accounts/subresources/api_keys/methods/create)

Configure spend alerts and a separate monthly hard spend limit on the project. Alerts notify the owner. The hard limit returns 429 when recorded spending reaches the threshold, with a possible small overage while enforcement takes effect. The project owner chooses the amount. [OpenAI spend limits](https://developers.openai.com/api/docs/guides/spend-limits)

## Local setup

Create a project and service account in your API Platform account and store the key in `.env.local`.

```dotenv
OPENAI_API_KEY=<service-account-project-key>
OPENAI_MODEL=gpt-4.1-mini
```

See [.env.example](../.env.example). In the pilot checkout the key was already configured in a Git-ignored `.env.local` with permissions `0600`. Setup preserves that file's contents. Keep the key out of chat, URLs and variables prefixed with `VITE_`.

`gpt-4.1-mini` is a configurable default for the first connection and has documented Structured Outputs support. The initial regression set scored 32/32 on plan type and result IDs. This development measurement does not establish independent accuracy or an optimal model. [Model documentation](https://developers.openai.com/api/docs/models/gpt-4.1-mini)

After changing the server environment, restart Vite if it has not restarted automatically. Open **Talk to Stars** beside **Navigator**, or select it from the Panels menu. GET `/api/ai/status` provides configuration, provider and model metadata. A configured status indicates the presence of a server credential. Authenticating with OpenAI requires a separate live request.

The live smoke test used «Системы с четырьмя подтверждёнными планетами» to obtain a pinned ResultSet of 82 systems. The follow-up «А теперь хотя бы с пятью» returned 45 systems in the current combined catalogue (44 in the historical NASA-only set). Clarifying «галактики в 500 раз больше Млечного Пути» preserves the previous table. The executor supplies the counts and sources.

## Architecture

[The shared AI query architecture](./AI_QUERY_ARCHITECTURE.md) describes the extension plan for the core and its domain skills. The first implementation connects planetary systems and black-hole objects to the same registry, validator and executor. Querying the physical composition of systems with black holes was still pending at this stage. AI instructions and canonical evaluation criteria are maintained in English. User inputs and responses retain their own language.

```text
AI chat → POST /api/ai/query
    → bounded server context + capability manifest
    → OpenAI Responses / strict structured output
    → draft → existing QuerySpec validator
    → browser validation → existing Worker executor
    → shared ResultSet / table / select / fly-to
```

The server can return a scientific query, registry help, clarification, an unsupported reason, a guide topic or a named destination. Guide and destination turns use the [Atlas chat v1 routes](./AI_QUERY_ARCHITECTURE.md#atlas-chat-v1). For a greeting alone or a question such as «что ты умеешь», the model selects capabilities. The application builds the text and examples from the executable registry, including available fields and relations. This preserves the confirmed query without running a search. A greeting accompanying a specific search is handled as a search. For a query, the model chooses an allowed `from` and supplies where/orderBy/limit. The application selects the columns and local-only dataset for that entity. A follow-up on the same topic inherits the last confirmed snapshot. An explicit switch to another entity selects its fixed dataset. Arbitrary source or snapshot changes are rejected. The complete previous confirmed AST and up to six recent text messages support follow-ups and clarifications. The prompt requires conditions to be retained and live evaluation checks that behavior. A valid AST alone does not establish correct interpretation of the question.

The model receives no catalogue rows, renderer API, SQL, file-reading tools or arbitrary URL access. For successful queries, the application generates counts from the real ResultSet. Free-form model text explains unsupported scenarios and asks clarifying questions. The planner clarifies an ambiguous galactic quantity, but galaxy query execution remains unsupported.

Queries and AI chat use the same Worker. Cancellation aborts the HTTP call and any Worker query already running. Leaving AI chat cancels the active AI operation. A late reply cannot replace a newer selection. Errors, clarifications and unsupported outcomes preserve the last successful table. Switching between Talk to Stars and Navigator preserves the conversation and shared result in memory until reload. The URL contains the executed QuerySpec and omits the conversation and credentials.

User and Atlas messages appear in separate chat bubbles. Each successful reply has its own result card. Historical rows retain their entity for select/fly after a topic change. Planetary systems and black holes use a shared compact table with a Fly button. A black-hole row expands to show additional measurements. Chat initially shows eight rows. Show more reveals the next eight, including further pages from the same pinned query, without changing the current context. The main reply gives the ResultSet count and explains incomplete data. The initially collapsed “How this answer was produced” trace shows actual operations, criteria, catalogue retrieval date, count of records that could not be evaluated and the verifiable QuerySpec. It records operations and evidence. Talk to Stars has one vertical chat history scroller that accommodates the table and expanded trace. The header, tabs and composer beneath the history stay visible. Enter sends, Shift+Enter inserts a line break and IME composition does not submit. If the user is reading an earlier message, a new response leaves their scroll position intact and is available through New reply. Chat omits the connection/provider details and range/share footer. The manual Queries tab retains its controls.

The trace also gives technical error details alongside a user-facing failure message. These trace details are excluded from conversation history sent to the model.

## Server boundary and budgets

Vite dev and preview and the [Cloud Run function](../tools/aiChat.ts) use the [same HTTP handler](../tools/aiQueryHandler.ts). Vite reads the incoming request stream. Google Functions Framework supplies the buffered request body.

Run `pnpm build:ai-function` from the repository root before packaging the backend. The deployable source directory is `functions/ai-chat`, the runtime is `nodejs24`, the HTTP entry point is `aiChat`, and the function uses generation 2. The upload contains the server bundle, package manifest and lockfile. To exercise the built function locally, run `pnpm --dir functions/ai-chat install --frozen-lockfile` followed by `pnpm --dir functions/ai-chat start`. Request `GET /api/ai/status` on port 8080 to check startup.

For the hosted chat, map the Secret Manager version to the runtime variable `OPENAI_API_KEY` and set `AI_PUBLIC_ORIGIN=https://stars.cherrytea.dev`. `OPENAI_MODEL` optionally selects the model. Route `/api/ai/**` from Firebase Hosting to the function, preserving the path. The origin check supports the Hosting proxy. Public access controls and a shared spending quota are separate from the per-instance request limit below.

- The Vite environment loader reads the key on the server. Credentials are excluded from the browser bundle and endpoint responses.
- POST requires JSON and a matching Origin when present. GET status makes no model call.
- The limits are 2,000 characters per message, six messages of history, 32 KiB per request body and 20,000 characters per model plan.
- Each process allows two concurrent translations. The server deadline is 20 s and the browser deadline is 25 s.
- Each call allows up to 2,000 output tokens. An invalid plan permits one repair, for a maximum of two calls per question. HTTP, authentication and permission errors, refusals and incomplete outputs are not retried automatically.
- The server validates schema and semantics, and the browser validates again. Unknown fields, invalid units, arbitrary SQL and snapshot changes are rejected.
- `store:false` disables storage of the Response for subsequent retrieval. Provider logs and retention are separate considerations.
- The server excludes raw provider error bodies, credentials, questions and conversations from logs. The client receives a bounded diagnostic code and message.

The Responses API uses `text.format` with a JSON schema in strict mode. Required fields and closed objects are explicit. The schema constrains structure, while the semantic validator checks meaning. [OpenAI Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses) and [Responses reference](https://developers.openai.com/api/reference/resources/responses/methods/create)

## Verification and limits

Offline tests cover schema and draft validation, pinning, units, history roles, one repair, authentication and permission errors, refusals, incomplete outputs, cancellation, body sizes and enforcement of the deadline even before the request body finishes arriving. The client independently rejects a fabricated field or switched snapshot.

The Chromium E2E with a **mock provider** exercises manual query → AI query → expand trace → follow-up → switch between Talk to Stars and Navigator views → clarification → unsupported → provider failure → return to Queries. It computes results with the real Worker and pack. Scientific planning uses the configured provider. Direct visit commands for registered destination aliases compile locally. This E2E checks the application workflow rather than measuring the model's interpretation.

At this stage, [aiQueryEvaluation.ts](../src/features/ai/fixtures/aiQueryEvaluation.ts) contains 102 Russian/English questions: 72 retained cases, 28 pulsar cases and two full galaxy follow-up dialogues. Criteria and expected semantics are maintained in English. Inputs and user-facing answers retain their original language. Coverage includes typos, exact/inclusive/strict boundaries, radius ranges, null, NOT, sorting, follow-ups, aliases, population isolation and unsupported/injection cases. Historical reports for smaller sets retain their own prompt and source versions.

To repeat the full live evaluation:

```bash
node scripts/evaluate-ai-query.mjs --live
```

This command explicitly makes paid API calls through the configured local backend. The default endpoint is `http://127.0.0.1:4173/api/ai/query`. `AI_QUERY_EVAL_URL` accepts only local HTTP. The evaluation runs sequentially against a synthetic planetary fixture and a pinned black-hole pack. Fixture data and names do not represent astronomical facts. The output records the requested model alias, source SHA-256, plans, expected/actual kinds, IDs, latency per case and pass rate, with the key excluded. Use `--cases=id1,id2` to rerun a subset. Its `fullGatePassed` is always false.

The gate requires at least 95% of all cases and 100% of critical cases. On 27 November 2026 the final complete run passed 32/32 (28/28 critical), with a median of 1,408 ms and p95 of 2,022 ms. The initial 29/32 run exposed semantic errors that were fixed before the complete rerun. The set was used for prompt tuning, so these numbers measure regression coverage. Language accuracy is scored separately from the gate. One English question received a Russian response.

The opt-in Chromium test `ATLAS_AI_LIVE=1 pnpm exec playwright test tests/e2e/ai-catalogue-chat-live.spec.ts --project=chromium` exercises the real model → Worker → NASA pack. It verifies 82 systems with four planets, a follow-up yielding 45 systems with at least five, and preservation of the table after clarification and unsupported outcomes. Without the variable, the test is skipped and incurs no paid calls. Broader multi-turn coverage, language quality and independent evaluation remain in `AI-001`.

## Solar System coverage

New queries use `atlas-planetary-systems`, combining NASA exoplanets with eight local Solar System planets. A question about eight planets runs as an ordinary AST and returns two rows, Solar System and KOI-351. The executor includes the Sun through its catalogue record. The trace gives the NASA retrieval date and local source revision separately. An old pinned NASA-only query retains its coverage. **Search all local systems** creates a new query without replacing the saved version. The 32/32 result and timings in the live report apply to its earlier pinned configuration. Separate source/executor and browser regression tests cover the expanded population.

## Black-hole object domain

The English modules in `src/features/ai/skills/` provide domain interpretation rules. Their typed manifest declares required executable fields and linked case IDs; it does not add tools or bypass validation. Both modules are supplied within one bounded planning call. The response schema derives field/unit enums from the same registry used by the validator.

Examples: “Звёздные чёрные дыры тяжелее 20 масс Солнца” returns Cygnus X-1 and Gaia BH3 from the current pinned pack; “А теперь только ближе 1 кпк” retains the mass/class criteria and returns Gaia BH3. A separate “Чёрные дыры ближе 1 кпк” returns Gaia BH1 and Gaia BH3. Mass filters use selected catalogue point estimates; rows disclose uncertainty notes, distance basis and references. No uncertainty-interval guarantee or physical companion relation is implied.

The pre-pulsar regression contained 74 RU/EN questions: the original 32, 34 black-hole/domain/clarification/gap cases, and eight greeting/help/mixed-intent cases. Domain cases include eight implicit switches with saved results, prior conversation and an earlier unnecessary clarification. Evaluation checks exact matching IDs, required scalar constraints (including strict boundaries), requested ordering and coarse response-language detection for the new non-query cases. Unrequested row order is not a semantic failure. This remains a development regression set, not a held-out accuracy benchmark. Detailed live results are recorded in [the domain evaluation report](../reports/ai-query-domains-live-2026-11-27.md).

For the current GPT-4.1 family, planning uses `temperature: 0` to reduce sampling variance; this is not a determinism guarantee. Other configured models retain their provider default rather than receiving a potentially unsupported parameter. The current message follows older context in the provider input. The application supplies the RU/EN response language explicitly and checks the primary clarification/unsupported text; a language repair shares the existing maximum of two calls, rather than adding a new call budget. See [OpenAI Responses sampling parameters](https://developers.openai.com/api/reference/resources/responses/methods/create).

## Standalone questions after a saved query

A complete question naming another astronomical population selects that population directly. A previously executed planetary-system query does not require the user to say “objects” or “new topic” before asking about black holes. Contextual refinements such as “now only closer than 1 kpc” retain the previous constraints; a new population starts a fresh compatible query. The live browser regression now primes a real planetary table before sending the exact bare black-hole question.

Clarification and unsupported prose must be brief and use physical criteria in ordinary language. The provider rejects internal field/AST identifiers in these public replies and uses the existing bounded repair attempt; it does not publish planning narration as an answer. Query details remain in the expandable trace. This validation shares the same maximum of two provider calls with language/schema repair.

The follow-up evaluation is recorded in [the domain-transition report](../reports/ai-query-domain-transition-2026-11-27.md). The historical 58/58 report describes the previous prompt revision and is retained unchanged.

## Conversational result cards and dynamic help

The greeting/help outcome, registry-derived descriptions, shared compact result cards and single-scroller dialogue are verified in [the dialogue report](../reports/ai-chat-dialogue-live-2026-11-27.md). The final expanded regression passed 74/74 cases, including all 70 critical. Earlier 32/58/66-case reports retain their historical prompt/source scope. A later release-candidate browser run exposed model variability on a multi-turn galaxy comparison; its failure and the untagged release decision are recorded in the same report.

## Chat interface language

Reusable interface copy is English regardless of the user's message language: the initial **What can you do?** action, composer placeholder, status/error messages, **How this answer was produced**, **Validated query**, and all trace steps, labels, criteria descriptions, date formatting and coverage notes. Scientific source values and user-supplied identifiers remain unchanged. Conversational answers, clarifications and dynamic capability explanations continue to follow the user's language.

## Pulsar object queries

The `pulsar-objects` English skill enables the registered ATNF projection through the same strict plan/compiler and Worker. Examples: “Pulsars with spin periods below 10 ms”, “Of those, only closer than 1 kpc”, and “Which pulsars spin faster than 500 Hz?”. The dynamic help advertises the new executable fields automatically. Pulsar result cards use the same three-column layout and Fly action, with period in milliseconds and expandable source/distance evidence. Trace UI stays English; the answer follows the user language.

The current development regression contains 102 RU/EN cases: 72 retained cases (the two former unsupported pulsar questions are superseded), 28 pulsar cases and two exact-context galaxy-comparison regressions after help and planetary follow-ups. Large unranked populations compare all matching IDs across Worker-equivalent pages, so an unrequested sort cannot cause a false first-page mismatch. Counts, scalar constraints and requested ordering are scored separately. Historical 74-case reports retain their original prompt/source scope. Source policy and unsupported membership/radius/radio-only requests are documented in [PULSAR_QUERY_CONTRACT.md](../project/PULSAR_QUERY_CONTRACT.md).

The final pulsar development gate passed **102/102** (98 critical), with eight affected Chromium flows including live OpenAI. The two ATNF views enforce scientific population semantics in the compiler; the full source remains separately accessible. Source hashes, implementation findings and verification are recorded in [the pulsar report](../reports/ai-pulsar-objects-live-2026-11-27.md).

The earlier candidate failed a shared K-source label check and the planetary dialogue about a galaxy comparison. Its measurements are preserved in the [candidate report](../reports/pulsar-release-candidate-2026-11-27.md). For `0.29.0`, all six live browser scenarios passed. The full 158-case AI evaluation on `e42a21b` passed 154 cases. The four failing cases covered a named galaxy mass comparison, an ambiguous black-hole size comparison, ATNF navigation availability and black-hole membership in a four-component system. The agreed final run on `aa0380a` repeated those four and passed all four. The full-gate metric is specific to a single run. See [release verification](../project/PROJECT_STATUS.md).

## Constellation figure stars

The development chat now supports bright stars of the 88 existing Western constellation figures, with shared multilingual names in chat and Navigator. The new `constellation_stars` projection uses 691 distinct HIP identities, typed `contains` membership and individual distances. Highlight constellation orients Earth's sky; Fly visits an individual star. Coverage is explicitly figure endpoints rather than all stars within official IAU boundaries. Source policy, reproducibility and acceptance cases are in [CONSTELLATION_QUERY_CONTRACT.md](../project/CONSTELLATION_QUERY_CONTRACT.md). The corpus now has 118 cases; the focused live measurement covers the new cases and retained domain controls, and does not claim a full 118-case gate.

## Multiple systems and all maximum ties

The development `multiple_systems` view adds source-reported outer component counts, separate identified leaves and typed counts/presence. The user-selected default includes brown dwarfs alongside ordinary stars and remnants. A shared numeric `extremum` computes max/min after filters and before pagination, retaining every tie. Source coverage, incomplete classification and unsupported joins are defined in [MULTIPLE_SYSTEM_QUERY_CONTRACT.md](../project/MULTIPLE_SYSTEM_QUERY_CONTRACT.md). Earlier development reports retain their original prompt/source scope; new cases and dialogue measurements are recorded separately.
