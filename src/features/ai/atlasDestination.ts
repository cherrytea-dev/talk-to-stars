import {
  namedDestinationId,
  normalizeName as normalize,
  visitMention,
} from "./atlasDestinationNames";
import {
  searchGlobalNavigatorTree,
  getNavigatorEntityTypeLabel,
} from "../../catalog/globalNavigatorSearch";
import { findNavigatorTarget, type NavigatorNode } from "../../catalog/navigatorTree";
import { searchCataloguedStellarSystems } from "../stellar/cataloguedStellarSystem";
import { canNavigateStellarEntity } from "../stellar/stellarSystemTargets";
import type { ChatLanguage } from "./aiQueryLanguage";
import type { GuideReply, GuideTarget } from "./atlasGuide";
import type { DestinationPlan } from "./atlasGuideTopics";

function searchDestinations(tree: readonly NavigatorNode[], name: string, starOnly: boolean) {
  const systems = searchCataloguedStellarSystems(name);
  const added: NavigatorNode[] = systems.map((entity) => ({
    kind: "object",
    id: `stellar:object:${entity.id}`,
    entity,
    label: entity.name,
    children: [],
  }));
  const normalized = normalize(name);
  return searchGlobalNavigatorTree([...tree, ...added], name).flatMap(({ node }) => {
    const { entity } = node;
    const kind = getNavigatorEntityTypeLabel(entity);
    const isStar = "sourceId" in entity || ("type" in entity && entity.type === "star");
    const isSystem = "sourceLabel" in entity;
    if (starOnly && !isStar && !isSystem) return [];
    const names = [node.label, entity.name, ...(node.searchAliases ?? entity.aliases)];
    if ("sourceId" in entity) names.push(entity.sourceId, entity.designation);
    const exact = names.some((alias) => normalize(alias) === normalized);
    if (!exact && !names.some((alias) => normalize(alias).includes(normalized))) return [];
    return [
      {
        id: entity.id,
        label: node.label,
        kind,
        exact,
        certain:
          (!starOnly || isStar) &&
          !("identityMatch" in entity && entity.identityMatch === "ambiguous"),
        navigable: canNavigateStellarEntity(entity),
      },
    ];
  });
}

export function resolveAtlasDestination(
  plan: DestinationPlan,
  message: string,
  tree: readonly NavigatorNode[],
) {
  const explicit = visitMention(message);
  const phrase = explicit ?? plan.mention;
  const mention = normalize(phrase);
  const requested = !!explicit;
  const starOnly = plan.targetType === "star";
  const known = !starOnly && namedDestinationId(phrase);
  const local = known && findNavigatorTarget(tree, known);
  if (local) {
    const entity = local.node.entity;
    const target = {
      id: entity.id,
      label: local.node.label,
      navigable: canNavigateStellarEntity(entity),
    };
    return { targets: [target], autoVisit: requested && target.navigable };
  }
  let matches = searchDestinations(tree, phrase, starOnly);
  let grounded = requested;
  if (!matches.length && normalize(plan.searchName) !== mention) {
    matches = searchDestinations(tree, plan.searchName, starOnly);
    grounded = false;
  }
  const exact = matches.filter((match) => match.exact);
  // A bare Andromeda can denote the constellation or the galaxy.
  const ambiguousAndromeda = ["andromeda", "андромеда", "андромеду"].includes(mention);
  if (ambiguousAndromeda && !starOnly) {
    const targets = ["andromeda-galaxy", "constellation-and"].flatMap((id) => {
      const match = findNavigatorTarget(tree, id);
      return match
        ? [
            {
              id,
              label: match.node.label + " · " + getNavigatorEntityTypeLabel(match.node.entity),
              navigable: canNavigateStellarEntity(match.node.entity),
            },
          ]
        : [];
    });
    return { targets, autoVisit: false };
  }
  const candidates = exact.length ? exact : matches;
  const targets = candidates.slice(0, 6).map(({ id, label, kind, navigable }) => ({
    id,
    label: `${label} · ${kind}${candidates.some((other) => other.label === label && other.kind === kind && other.id !== id) ? " · " + id : ""}`,
    navigable,
  }));
  return {
    targets,
    autoVisit: grounded && exact.length === 1 && exact[0].certain && exact[0].navigable,
  };
}

export type VisitGuideTarget = (id: string, signal: AbortSignal) => Promise<boolean>;

export async function visitGuideTarget(
  target: GuideTarget,
  language: ChatLanguage,
  signal: AbortSignal,
  visit: VisitGuideTarget,
): Promise<GuideReply> {
  signal.throwIfAborted();
  const success = target.navigable && (await visit(target.id, signal));
  signal.throwIfAborted();
  const content = success
    ? language === "ru"
      ? `Показываю ${target.label}.`
      : `Showing ${target.label}.`
    : language === "ru"
      ? `Подлёт к ${target.label} сейчас недоступен.`
      : `Navigation to ${target.label} is currently unavailable.`;
  return { content };
}

export async function answerAtlasDestination(
  plan: DestinationPlan,
  message: string,
  tree: readonly NavigatorNode[],
  language: ChatLanguage,
  signal: AbortSignal,
  visit: VisitGuideTarget,
): Promise<GuideReply> {
  const { targets, autoVisit } = resolveAtlasDestination(plan, message, tree);
  if (autoVisit) return visitGuideTarget(targets[0], language, signal, visit);
  const ru = language === "ru";
  if (!targets.length)
    return {
      content: ru
        ? `В Навигаторе нет совпадения для «${plan.mention}». Попробуй другое имя или каталожное обозначение.`
        : `I couldn't find “${plan.mention}” in Navigator. Try another name or catalogue designation.`,
    };
  const intro = !targets.some((target) => target.navigable)
    ? ru
      ? "Нашёл запись в каталоге."
      : "I found a catalogue record."
    : ru
      ? "Вот что нашлось. Выбери цель для подлёта."
      : "Here are the matches. Choose a destination to visit.";
  return {
    content: [
      intro,
      ...targets.map(
        (target) =>
          target.label +
          (target.navigable ? "" : ru ? " (только запись в каталоге)" : " (catalogue record only)"),
      ),
    ].join("\n"),
    targets,
  };
}
