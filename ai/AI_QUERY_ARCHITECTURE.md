# Shared AI query core and domain skills

Status: agreed implementation direction, 2026-11-27. The language convention is effective. The shared registry, planetary, black-hole, pulsar/ATNF and constellation-figure skills are implemented. Constellation queries add typed set membership for sky-figure endpoints; see [the coverage contract](../project/CONSTELLATION_QUERY_CONTRACT.md). Source-backed multiple-system counts and known remnant/substellar presence now use the shared projection and all-ties numeric extrema; see [the count contract](../project/MULTIPLE_SYSTEM_QUERY_CONTRACT.md). Detailed hierarchy-shape, planet/component-measurement joins and pulsar membership remain planned.

## Atlas chat v1

The conversation has one planner and three execution paths. An explicit visit to a registered destination alias compiles locally. Other questions enter one structured planning call with up to six recent turns and the last confirmed scientific query. The server and browser validate the outcome. Greetings, clarification and unsupported requests keep their existing presentation.

| User intent                                                                                                              | Plan                                                   | Application-owned result                                                                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Discover object types, ask whether they are real, choose a scenic or unusual stop, list spacecraft, or read a definition | `guide(topic)`                                         | A reviewed RU/EN answer keyed by a registered topic. Articles link to their sources. Recommendations offer local targets. The spacecraft list comes from the Solar catalogue.                     |
| Find a named star, show a named object, or fly to a destination                                                          | `destination(action, targetType, mention, searchName)` | Navigator resolves catalogue identities, including lazy stellar records. Find returns choices. A supported explicit show/flight command with one exact, navigable identity can start an approach. |
| Filter, compare, count or refine a scientific population                                                                 | `query`                                                | Domain skills, QuerySpec validation, the Worker and its pinned ResultSet supply the answer and table.                                                                                             |

A recommendation leaves the camera in place. Buttons carry locally resolved target IDs directly to Atlas navigation. A translated or guessed search name can suggest matches. Automatic movement requires the user's complete destination phrase to resolve through a catalogue name or a reviewed alias, including common inflections. Ambiguity, partial matches, missing geometry and unknown names are surfaced in chat. The camera confirms selection before the chat reports success. Guide turns preserve the last confirmed query and its permalink.

To add a definition, register its topic in `atlasGuideTopics.ts` and supply both localized entries and a primary reference in `atlasGuide.ts`. Use the same topic for paraphrases and inflections. Add scientific selection capabilities through the query registry and executor. Evaluate routes and resolved identities separately from response language. The guide and destination fixtures in `aiQueryEvaluation.ts` run through the same bounded live evaluation as the scientific queries.

## Decision and order

Extend the existing QuerySpec validator, Worker executor and ResultSet contract. A small domain-module contract now accompanies the first working black-hole object queries. Use that slice to establish the reusable boundary, then add pulsar objects and multiple-system queries. Implement physical-system membership queries after their identity and completeness contracts exist.

Do not build a general autonomous agent framework before the first domain works. Do not add one prompt branch or one skill per acceptance case. A domain skill covers a family of questions; a case verifies one behavior. A case can exercise several skills, such as black-hole selection plus distance filtering and follow-up.

The existing implementation already provides a shared core for planetary systems. Its current limitation is the scientific schema and supported entities, not the absence of a SQL engine. A SQL editor can later compile into the same validated query representation.

## Boundaries

| Layer                      | Responsibility                                                                                   | Authority                                                            |
| -------------------------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| Scientific source adapters | Produce typed objects, systems, measurements, relationships, provenance and coverage             | Pinned source records and reviewed identity/measurement policies     |
| Capability registry        | Describe executable entities, fields, types, units, operators, relationships and source policies | Implemented adapters, validator and executor contracts               |
| Domain skills              | Explain domain interpretation, examples, clarification triggers and limitations                  | Trusted, versioned application content constrained by the registry   |
| AI planner                 | Interpret the original question and propose a supported structured plan                          | No execution authority; output requires validation                   |
| Query core                 | Validate, execute, deduplicate, aggregate, paginate and retain evidence                          | Deterministic application code                                       |
| Presentation               | Show results, localized explanations and an expandable operation trace                           | ResultSet and verified execution metadata                            |
| Evaluation cases           | Check intent, plan, result identity, boundaries and response language                            | Fixed fixtures/source oracles; separate regression and held-out sets |

```text
Original user question + last confirmed query + bounded conversation
    -> shared instructions + relevant domain skills + executable capabilities
    -> AI structured plan: query | capabilities | clarification | unsupported
    -> semantic validation -> existing executor -> evidence-bearing ResultSet
    -> response in the user's language + table + expandable factual trace
```

The `capabilities` outcome handles greetings and chat help without a query. The application composes its localized answer and examples from executable registry labels and relations; it does not trust model-written capability claims. Help preserves the last confirmed query. Greetings attached to an astronomy request follow the scientific planning path.

Domain selection is context assembly, not permission to execute. Initially the small set of enabled modules can be supplied together within the existing budget; add selective loading when measured context size requires it. A separate model-based router or additional model call is not required for the first slice. Mixed-domain requests retain all requested conditions or return a clear limitation; they must not silently become a simpler query.

## What a domain skill contains

An application query skill is a reviewed package of interpretation rules and linked capabilities. It is not a Codex skill installed on the developer's computer. Markdown can hold its English instructions; a typed manifest describes its executable dependencies and versions.

Proposed package contents:

- A stable ID, version and a short English purpose.
- Required entity, field, operator, relationship and source-policy IDs.
- Domain definitions: what constitutes an object, system, selected measurement or population.
- Ambiguity rules, unknown/completeness rules and unsupported conditions.
- A few representative positive, negative and follow-up examples.
- Links to regression case IDs and independently maintained acceptance fixtures.

For example, the planned `black-hole-objects` skill explains mass class, selected mass estimates, activity and distance basis. Its first version requires the object projection and implemented scalar filters. It explicitly does not support physical companion membership merely because an object has `hostGalaxyId` or a navigation frame.

A later `compact-object-systems` module can require reviewed membership relations and a system-boundary policy. A pulsar object module can require a versioned classification policy without requiring companion-graph support. Keep these requirements explicit rather than activating every related feature together.

## Shared contracts to implement

### Executable capabilities

Use one typed registry as the source for validator rules, planner-visible capabilities and field descriptions. Do not maintain a separate prose list that advertises unimplemented fields to the model. Source coverage is distinct from operator support: the executor may understand a field while a particular snapshot has no usable values for it.

Each enabled capability identifies its entity, field or relation, value type, canonical unit, permitted operators, null behavior, scientific definition and required policy/source version. Read only scientific values; display radii, shader activity and animation speed cannot fill missing measurements.

Keep a skill's prose rules distinct from enforceable constraints. Units, strict boundaries, ID resolution, membership types, distinct counts and snapshot scope require deterministic checks and execution logic. A prompt is not their implementation.

### Queries and rows

Extend QuerySpec and ResultSet with typed object/system rows while preserving existing planetary queries and historical snapshot links. New entities, fields and `lt`/`gt` require schema/validator/executor support together. Existing `query | clarification | unsupported` outcomes remain sufficient for the first slice; the unsupported explanation describes a source gap when the requested evidence is missing.

Planetary systems, black-hole objects and pulsar objects use the same execution pipeline with different projections. System queries require canonical memberships and an explicit outer/inner boundary. Sharing a galaxy, a naming prefix or a renderer container never supplies that relationship.

Keep unknown measurements and unknown membership distinct from zero or known absence. Counts describe the selected source population and complete matching ResultSet before page limits; they do not claim a census of the Universe. Navigation availability is independent of scientific selection.

### Evidence and language

The executor remains the source of result counts, IDs, measurements and coverage. The model may explain supported interpretations and limitations. For the first slice, retain evidence-based localized presentation; an extra LLM call to translate or summarize results is not required.

All model instructions, domain-skill rules, capability descriptions, canonical evaluation intents, rubrics and expected semantics are authored in English. User-facing answers follow the user's language, including clarification options and unsupported explanations. Preserve original questions and conversation language in context. Canonical IDs, thresholds, operators, units and references never undergo prose translation.

Maintain multilingual evaluation inputs. English-only inputs cannot verify Russian understanding. The existing RU/EN questions remain unchanged, while the domain corpus's canonical acceptance criteria are now English. Project planning and historical reports also use English prose, preserving original evaluation dialogue and measurements.

Record schema, skill, prompt, registry and source-policy versions with evaluation runs; record relevant execution versions in the factual trace. Keep dialogue and credentials out of query permalinks. The trace shows operations and evidence, not private model reasoning.

### External data

Local sources remain the default. Missing coverage can select an approved source adapter only when that adapter implements the required scientific fields and identity rules within the configured query scope and budgets. A skill does not provide arbitrary fetch tools or URLs.

An empty local result is not sufficient reason to call an API. Previously downloaded raw catalogues, including the ATNF archive, are local data and can be normalized without a network call. Preserve the existing pinned result when an external query fails or produces incomplete evidence.

## Delivery sequence and gates

### 0. Establish the convention and baseline

This change records the architecture and language rules. Translate canonical domain acceptance criteria to English, retain all 82 RU/EN inputs and their 41 case IDs, and regenerate the inventory. Do not add the proposed cases to the active model evaluation or declare them supported.

### 1. Black-hole object queries through the shared core — implemented

First supported user questions:

- Show the black holes in our local catalogue.
- Find stellar-mass black holes with a selected mass greater than 20 solar masses.
- Show dormant black holes.
- Find black holes closer than 1 kiloparsec.
- Sort black holes by selected mass.

Implement a pinned local black-hole object projection, the minimum typed registry, object result rows, scalar filters and strict comparisons. Preserve source notes, uncertainty conventions, distance basis and navigation IDs. Connect one English domain skill to the existing AI provider and compiler, while keeping planetary queries working.

Gate: direct queries and AI-generated plans return identical fixture IDs; pinned catalogue controls match `BH-OBJ-01` through `BH-OBJ-05`. Include threshold-boundary and unknown-value fixtures, aliases, retained follow-up conditions and the clarification/data-gap behavior from `BH-OBJ-06/07`. The catalogue count of 31 is an oracle of the current pinned inventory, not a hard-coded answer; it includes the compact-binary objects already admitted by the application.

Done means these questions work in the chat with the shared table, final answer and factual trace. A registry document or a skill Markdown file alone does not complete the slice.

### 2. Pulsar objects and source-reported multiplicity — implemented

The registered `pulsars` and full-catalogue `atnf` projections reuse the same planner, validator, executor, Worker, result card and navigation contract. Its pinned ATNF pack keeps all 4,503 source records, selected scientific spin periods, derived reciprocal frequencies, adopted distances/methods and inspection-only rows. A versioned TYPE policy distinguishes broad rotation-powered/RRAT pulsars from AXP, XINS and uncertain/unrecognized classes. Both ATNF views share a fixed source pack; a compiler-enforced population default distinguishes broad pulsars from all source records. Each view preserves its follow-up snapshot; this is a named scientific view, not a second engine. Raw timing/distance tokens and shared source references remain available. See [the pulsar contract](../project/PULSAR_QUERY_CONTRACT.md).

The separate `multiple_systems` projection exposes source-reported component counts, distinct identified leaves, supported per-kind counts and independent classification/hierarchy completeness. Its default includes brown dwarfs by the user’s explicit preference. Do not label a reported count a complete physical companion census. `extremum` ranks filtered numeric values before pagination and retains every tie. Include boundary, null, classification and unit cases with each capability as it becomes enabled.

Gate: a second domain module uses the same planner/validator/executor without duplicating the pipeline; direct/AI result equivalence and planetary compatibility remain intact.

### 3. Systems containing compact objects

Normalize canonical component identities, typed membership/orbit relations, inner/outer system boundaries and completeness. Then support systems with black holes, systems with pulsars, double pulsars and verified companion types. Use reviewed crosswalks for controls such as V404 and J0737-3039A/B; never derive a graph from unchecked free text or count navigation descriptors as physical systems.

Gate: two pulsars can yield two object rows and one distinct system row. Partial membership cannot satisfy a strict known-absence condition. System counts remain stable across aliases, pagination and nesting.

### 4. Approved external adapters and broader language evaluation

Add external data only for a concrete source-backed gap. Expand regression and a separate held-out set as capabilities are enabled. Score outcome, semantic constraints, result IDs/counts, scope preservation and response language separately. Case count and paraphrase count are not independent accuracy measurements.

Keep current time, cost and repair budgets unless a measured use case justifies a separate change. Do not add a vector store, arbitrary tool loop or model-based routing stage as an implicit prerequisite.

## Related contracts

- [Current AI pilot and execution boundary](./AI_QUERY_CHAT.md)
- [Reference questions and interpretation](./QUERY_REFERENCE.md)
- [Scientific data contract](../project/QUERY_DATA_CONTRACT.md)
- [Domain cases and source inventory](./QUERY_CASES.md)
- [Task tracking: QUERY-005, QUERY-001 and AI-001](../project/PRODUCT_BACKLOG.md)
