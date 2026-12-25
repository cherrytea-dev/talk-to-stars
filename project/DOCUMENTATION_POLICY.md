# Documentation policy

## Purpose and placement

- Keep `README.md`, `CONTRIBUTING.md` and `AGENTS.md` at the repository root as entry points and contributor/agent instructions. The existing root `VISUAL_CONTRACT.md` remains authoritative; its path is also specified in repository guardrails.
- Put project architecture, operations, the backlog, implementation contracts, catalogue imports, source provenance and display models in `project/`.
- Put internal astronomy research and source-backed object knowledge in `knowledge/`. Sources and limits are essential. These files are not runtime catalogue records, published content or chat context unless a separate integration is explicitly designed and implemented.
- Put AI chat architecture, setup, capability/evaluation documentation and scientific question cases in `ai/`. The executable registry and engine govern capabilities.
- Keep historical investigations, evaluations and their measurements in `reports/`. Identify their date and preserve their historical context rather than silently updating past results.
- Keep asset-specific attribution, licenses and provenance with the assets where applicable. Retain all required notices and preserve public asset URLs.

## Separation and sources

Split a document when it contains substantial sections with different audiences or purposes that can evolve independently. For example, put source-backed facts about an object in a knowledge card and implementation, visual models and import steps in project documentation. Link the two. Do not split out a few contextual sentences merely to satisfy a folder boundary.

Avoid competing copies of scientific values. Identify the authoritative source or Atlas data record, preserve source references, units, uncertainties, epochs and limitations, and check repeated values against that source before publication. Explain model assumptions separately from observations. A directory move is not a new scientific review. See the [knowledge card format](../knowledge/README.md).

Keep AI documentation separate from astronomy content. A skill or document never adds executor support or makes a knowledge card available to the chat. Describe current capabilities and planned work distinctly; follow the [AI query architecture](../ai/AI_QUERY_ARCHITECTURE.md).

## Maintenance

Update relative links and any affected code, scripts, generated reports and public URLs when moving a document. Preserve existing source quotations, multilingual examples and historical measurements. Update section indexes when adding material. Use English for repository documentation and the language conventions in [AGENTS.md](../AGENTS.md).

Publishing knowledge cards or supplying them to AI requires a separate integration design covering source selection, attribution, freshness, and the relationship between narrative and catalogue query results.

## Current information and historical records

Keep the root README short and runnable. Use [project status](./PROJECT_STATUS.md) for current behaviour and limitations, the [backlog](./PRODUCT_BACKLOG.md) for open outcomes and [release history](../reports/release-history.md) for completed versions. Priorities can change without scheduling a release. Keep technical acceptance criteria with their domain contract. Link to evidence from the section index and preserve original measurements when summarising earlier work.
