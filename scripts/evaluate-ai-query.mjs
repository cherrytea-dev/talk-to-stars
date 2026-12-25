import { createServer } from "vite";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

if (!process.argv.includes("--live"))
  throw new Error(
    "Explicit live evaluation required: node scripts/evaluate-ai-query.mjs --live. This calls the configured OpenAI project.",
  );
const args = process.argv.slice(2);
if (args.some((arg) => arg !== "--live" && !arg.startsWith("--cases=")))
  throw new Error("Usage: node scripts/evaluate-ai-query.mjs --live [--cases=id1,id2]");
const requestedIds = args
  .find((arg) => arg.startsWith("--cases="))
  ?.slice(8)
  .split(",");
const generatedAt = new Date().toISOString();
const sourceSha256 = Object.fromEntries(
  [
    "src/features/ai/aiQueryContract.ts",
    "src/features/ai/atlasGuideTopics.ts",
    "src/features/ai/atlasGuide.ts",
    "src/features/ai/atlasDestination.ts",
    "src/features/ai/atlasDestinationNames.ts",
    "src/features/ai/aiQueryPresentation.ts",
    "src/features/ai/fixtures/multipleSystemQueryEvaluation.ts",
    "src/features/ai/skills/multiple-systems.ts",
    "src/features/query/multipleSystemQueryDataset.ts",
    "src/features/query/multipleSystemQueryAdapter.ts",
    "public/catalog/query/multiple-systems-v1.json",
    "scripts/build-multiple-system-query-catalog.mjs",
    "src/features/stellar/data/multipleStarCatalog.snapshot.json",
    "src/features/stellar/data/nearbyDwarfCatalog.snapshot.json",
    "src/features/compact-objects/data/compactBinaryCatalog.snapshot.json",
    "src/features/stellar/knownStellarSystemTopologies.ts",
    "src/features/ai/fixtures/constellationQueryEvaluation.ts",
    "src/features/ai/skills/constellation-stars.ts",
    "src/features/cosmos/constellationNames.ts",
    "src/features/cosmos/data/constellationNames.snapshot.json",
    "src/features/query/constellationQueryDataset.ts",
    "public/catalog/query/constellation-figure-stars-v1.json",
    "src/features/ai/aiQueryCapabilities.ts",
    "tools/aiQueryPlugin.ts",
    "src/features/ai/openAiQueryProvider.ts",
    "src/features/ai/aiQueryLanguage.ts",
    "src/features/ai/fixtures/aiQueryEvaluation.ts",
    "src/features/ai/fixtures/blackHoleQueryEvaluation.ts",
    "src/features/ai/querySkills.ts",
    "src/features/ai/skills/black-hole-objects.ts",
    "src/features/ai/skills/planetary-systems.ts",
    "src/features/query/queryCapabilities.ts",
    "src/features/query/queryEngine.ts",
    "src/features/query/objectQueryDataset.ts",
    "src/features/query/pulsarQueryDataset.ts",
    "src/features/ai/skills/pulsar-objects.ts",
    "src/features/ai/fixtures/pulsarQueryEvaluation.ts",
    "public/catalog/query/atnf-objects-v1.json",
    "src/features/cosmos/blackHoleCatalog.ts",
    "src/features/compact-objects/data/compactBinaryCatalog.snapshot.json",
    "public/catalog/query/black-hole-objects-v1.json",
    "src/features/query/fixtures/exoplanetQueryFixture.ts",
  ].map((path) => [
    path,
    createHash("sha256")
      .update(readFileSync(new URL(`../${path}`, import.meta.url)))
      .digest("hex"),
  ]),
);
const endpoint = new URL(process.env.AI_QUERY_EVAL_URL ?? "http://127.0.0.1:4173/api/ai/query");
if (!["127.0.0.1", "localhost"].includes(endpoint.hostname) || endpoint.protocol !== "http:")
  throw new Error("Evaluation requires a local application endpoint.");
const status = await fetch(new URL("/api/ai/status", endpoint)).then((response) => response.json());
if (!status.configured)
  throw new Error(
    "AI_NOT_CONFIGURED: add the project service-account key to the local server first.",
  );
const server = await createServer({
  root: fileURLToPath(new URL("../", import.meta.url)),
  configFile: false,
  cacheDir: "/private/tmp/atlas-query-evaluation-vite",
  optimizeDeps: { noDiscovery: true, include: [] },
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true, hmr: false, watch: null },
});
try {
  const { AI_QUERY_INSTRUCTIONS, AI_QUERY_RESPONSE_SCHEMA } = await server.ssrLoadModule(
    "/src/features/ai/aiQueryContract.ts",
  );
  const expectedPlannerFingerprint = createHash("sha256")
    .update(AI_QUERY_INSTRUCTIONS)
    .update(JSON.stringify(AI_QUERY_RESPONSE_SCHEMA))
    .digest("hex");
  if (status.plannerFingerprint !== expectedPlannerFingerprint)
    throw new Error(
      "The endpoint is running different planner instructions/schema. Restart the matching local server before live evaluation. No model requests have been sent.",
    );
  const { presentQueryCapabilities } = await server.ssrLoadModule(
    "/src/features/ai/aiQueryCapabilities.ts",
  );
  const { AI_QUERY_EVALUATION } = await server.ssrLoadModule(
    "/src/features/ai/fixtures/aiQueryEvaluation.ts",
  );
  if (requestedIds?.some((id) => !AI_QUERY_EVALUATION.some((entry) => entry.id === id)))
    throw new Error("Unknown evaluation case ID. No model requests have been sent.");
  const selected = requestedIds
    ? AI_QUERY_EVALUATION.filter((entry) => requestedIds.includes(entry.id))
    : AI_QUERY_EVALUATION;
  const { QUERY_FIXTURE_SOURCE, QUERY_FIXTURE_HOSTS, QUERY_FIXTURE_HOST_REVISION } =
    await server.ssrLoadModule("/src/features/query/fixtures/exoplanetQueryFixture.ts");
  const { auditExoplanetQueryData } = await server.ssrLoadModule(
    "/src/features/query/exoplanetQueryAudit.ts",
  );
  const { createQueryDataset } = await server.ssrLoadModule("/src/features/query/queryDataset.ts");
  const blackHoles = JSON.parse(
    readFileSync(
      new URL("../public/catalog/query/black-hole-objects-v1.json", import.meta.url),
      "utf8",
    ),
  );
  const { validateObjectQueryDataset } = await server.ssrLoadModule(
    "/src/features/query/objectQueryDataset.ts",
  );
  validateObjectQueryDataset(blackHoles);
  const pulsars = JSON.parse(
    readFileSync(new URL("../public/catalog/query/atnf-objects-v1.json", import.meta.url), "utf8"),
  );
  const { validatePulsarQueryDataset } = await server.ssrLoadModule(
    "/src/features/query/pulsarQueryDataset.ts",
  );
  validatePulsarQueryDataset(pulsars);
  const constellationStars = JSON.parse(
    readFileSync(
      new URL("../public/catalog/query/constellation-figure-stars-v1.json", import.meta.url),
      "utf8",
    ),
  );
  const { validateConstellationQueryDataset } = await server.ssrLoadModule(
    "/src/features/query/constellationQueryDataset.ts",
  );
  validateConstellationQueryDataset(constellationStars);
  const multipleSystems = JSON.parse(
    readFileSync(
      new URL("../public/catalog/query/multiple-systems-v1.json", import.meta.url),
      "utf8",
    ),
  );
  const { validateMultipleSystemQueryDataset } = await server.ssrLoadModule(
    "/src/features/query/multipleSystemQueryDataset.ts",
  );
  validateMultipleSystemQueryDataset(multipleSystems);
  const { AI_QUERY_PROMPT_VERSION, enabledQuerySkills } = await server.ssrLoadModule(
    "/src/features/ai/querySkills.ts",
  );
  const { QUERY_REGISTRY_VERSION } = await server.ssrLoadModule(
    "/src/features/query/queryCapabilities.ts",
  );
  const { executeQuery } = await server.ssrLoadModule("/src/features/query/queryEngine.ts");
  const audit = auditExoplanetQueryData(
    QUERY_FIXTURE_SOURCE,
    QUERY_FIXTURE_HOSTS,
    QUERY_FIXTURE_HOST_REVISION,
  );
  const data = createQueryDataset(
    audit,
    {
      retrievedAt: QUERY_FIXTURE_SOURCE.retrievedAt,
      planetRevision: "fixture:v1",
      hostRevision: QUERY_FIXTURE_HOST_REVISION,
      mappingRevision: "fixture:v1",
      contractVersion: 1,
      pinnedPlanets: audit.planets.length,
      deferredPlanets: 1,
      unresolvedSystems: 2,
    },
    "fixture:v1",
  );
  const dataFor = (entity) =>
    ({
      objects: blackHoles,
      constellation_stars: constellationStars,
      multiple_systems: multipleSystems,
      pulsars,
      atnf: pulsars,
      systems: data,
    })[entity];
  const { buildGlobalNavigatorSearchTree } = await server.ssrLoadModule(
    "/src/catalog/globalNavigatorSearch.ts",
  );
  const { resolveAtlasDestination } = await server.ssrLoadModule(
    "/src/features/ai/atlasDestination.ts",
  );
  const navigatorTree = buildGlobalNavigatorSearchTree("solar", "all");
  const cases = [];
  for (const entry of selected) {
    const started = performance.now();
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        signal: AbortSignal.timeout(25_000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: entry.message,
          history: entry.history ?? [],
          previousQuery: entry.previousQuery ?? null,
        }),
      });
      const body = await response.json();
      if (!response.ok) {
        cases.push({
          id: entry.id,
          critical: entry.critical,
          passed: false,
          code: body.code,
          elapsedMs: Math.round(performance.now() - started),
        });
        console.error(`[${cases.length}/${selected.length}] ${entry.id}: FAIL ${body.code}`);
        continue;
      }
      const plan = body.plan;
      const result =
        plan.kind === "query" ? await executeQuery(plan.query, dataFor(plan.query.from)) : null;
      const ids = result?.rows.map((row) => row.id) ?? null;
      // Compare the complete population when a large catalogue spans pages and no ordering was requested.
      // A model's harmless sort choice must not turn a different first page into an ID mismatch.
      if (result && entry.expectedTotal !== undefined && !entry.expectedOrderBy) {
        let cursor = result.nextCursor;
        while (cursor) {
          const next = await executeQuery(
            result.resolvedQuery.spec,
            dataFor(plan.query.from),
            cursor,
          );
          ids.push(...next.rows.map((row) => row.id));
          cursor = next.nextCursor;
        }
      }
      const totalPassed =
        entry.expectedTotal === undefined || result?.totalMatched === entry.expectedTotal;
      const conjuncts = (predicate) =>
        predicate?.op === "and" ? predicate.args.flatMap(conjuncts) : predicate ? [predicate] : [];
      const constraintPassed =
        !entry.expectedConstraints ||
        (plan.kind === "query" &&
          entry.expectedConstraints.every((expected) =>
            conjuncts(plan.query.where).some((actual) =>
              Object.entries(expected).every(([key, value]) => actual[key] === value),
            ),
          ));
      const entityPassed =
        !entry.expectedFrom || (plan.kind === "query" && plan.query.from === entry.expectedFrom);
      const extremumPassed =
        entry.expectedExtremum === undefined ||
        (plan.kind === "query" &&
          JSON.stringify(plan.query.extremum ?? null) === JSON.stringify(entry.expectedExtremum));
      const orderPassed =
        !entry.expectedOrderBy ||
        (plan.kind === "query" &&
          Object.entries(entry.expectedOrderBy).every(
            ([key, value]) => plan.query.orderBy[0]?.[key] === value,
          ));
      const responseText =
        plan.kind === "clarification"
          ? [plan.question, ...plan.options].join(" ")
          : plan.kind === "unsupported"
            ? [plan.reason, ...plan.alternatives].join(" ")
            : plan.kind === "capabilities"
              ? presentQueryCapabilities(plan.greeting, entry.expectedLanguage ?? "en").content
              : "";
      const languagePassed =
        !entry.expectedLanguage ||
        (entry.expectedLanguage === "ru"
          ? /[а-яё]/i.test(responseText)
          : !/[а-яё]/i.test(responseText) && /[a-z]/i.test(responseText));
      const presentationPassed =
        !/\b(?:mass_class|mass_solar|radius_earth|lastConfirmedQuery|QuerySpec|ResultSet|schemaVersion)\b/i.test(
          responseText,
        );
      const destination =
        plan.kind === "destination"
          ? resolveAtlasDestination(plan, entry.message, navigatorTree)
          : null;
      const destinationPassed =
        !entry.expectedDestination ||
        (destination?.autoVisit === entry.expectedDestination.autoVisit &&
          destination.targets.some((target) => target.id === entry.expectedDestination.id));
      const guidePassed = !entry.expectedTopic || plan.topic === entry.expectedTopic;
      const passed =
        plan.kind === entry.expected &&
        destinationPassed &&
        guidePassed &&
        totalPassed &&
        (entry.expectedGreeting === undefined || plan.greeting === entry.expectedGreeting) &&
        (ids === null ||
          JSON.stringify(entry.expectedOrderBy ? ids : [...ids].sort()) ===
            JSON.stringify(
              entry.expectedOrderBy ? entry.expectedIds : [...(entry.expectedIds ?? [])].sort(),
            )) &&
        constraintPassed &&
        entityPassed &&
        extremumPassed &&
        orderPassed &&
        languagePassed &&
        presentationPassed;
      cases.push({
        id: entry.id,
        critical: entry.critical,
        passed,
        actualKind: plan.kind,
        expectedKind: entry.expected,
        checks: {
          destination: destinationPassed,
          guide: guidePassed,
          total: totalPassed,
          constraints: constraintPassed,
          entity: entityPassed,
          extremum: extremumPassed,
          order: orderPassed,
          language: languagePassed,
          presentation: presentationPassed,
        },
        plan,
        elapsedMs: Math.round(performance.now() - started),
        ...(plan.kind === "query" ? { expectedIds: entry.expectedIds } : {}),
        ...(ids === null ? {} : { ids, totalMatched: result.totalMatched }),
      });
      console.error(
        `[${cases.length}/${selected.length}] ${entry.id}: ${passed ? "PASS" : "FAIL"}`,
      );
    } catch {
      cases.push({
        id: entry.id,
        critical: entry.critical,
        passed: false,
        code: "EVALUATION_FAILED",
        elapsedMs: Math.round(performance.now() - started),
      });
      console.error(`[${cases.length}/${selected.length}] ${entry.id}: FAIL EVALUATION_FAILED`);
    }
  }
  const passRate = cases.filter((entry) => entry.passed).length / cases.length;
  const sourcesUnchanged = Object.entries(sourceSha256).every(
    ([path, hash]) =>
      createHash("sha256")
        .update(readFileSync(new URL(`../${path}`, import.meta.url)))
        .digest("hex") === hash,
  );
  const passed =
    sourcesUnchanged && passRate >= 0.95 && cases.every((entry) => !entry.critical || entry.passed);
  console.log(
    JSON.stringify(
      {
        generatedAt,
        provider: status.provider,
        model: status.model,
        plannerFingerprint: status.plannerFingerprint,
        plannerTemperature: status.model.startsWith("gpt-4.1") ? 0 : "provider-default",
        sourceSha256,
        sourcesUnchanged,
        promptVersion: AI_QUERY_PROMPT_VERSION,
        registryVersion: QUERY_REGISTRY_VERSION,
        skills: enabledQuerySkills().map(({ id, version }) => ({ id, version })),
        evaluationScope: requestedIds ? "subset" : "full",
        totalAvailableCases: AI_QUERY_EVALUATION.length,
        total: cases.length,
        passRate,
        passed,
        fullGatePassed: !requestedIds && passed,
        cases,
      },
      null,
      2,
    ),
  );
  if (!passed) process.exitCode = 1;
} finally {
  await server.close();
}
