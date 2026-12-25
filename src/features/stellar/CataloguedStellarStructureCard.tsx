import type { CataloguedStellarStructure } from "./cataloguedStellarSystemTypes";
import { STELLAR_CATALOGUE_LIMITATIONS } from "./stellarSystemTargets";

export function CataloguedStellarStructureCard({
  structure,
}: {
  structure: CataloguedStellarStructure;
}) {
  const { descriptor, topology } = structure;
  const nodes = new Map(topology?.nodes.map((node) => [node.id, node]) ?? []);
  const renderNode = (nodeId: string, visited = new Set<string>()): React.ReactNode => {
    const node = nodes.get(nodeId);
    if (!node || visited.has(nodeId)) return null;
    const next = new Set([...visited, nodeId]);
    const children = topology?.orbits.filter((orbit) => orbit.centreId === nodeId) ?? [];
    return (
      <li key={nodeId}>
        {node.name}
        <ul>
          {children.map((orbit) => (
            <li key={orbit.id}>
              <span>
                {orbit.geometry.kind === "unknown"
                  ? "Unknown geometry"
                  : orbit.geometry.kind === "projected-separation"
                    ? "Projected separation"
                    : "Catalogue orbit"}
              </span>
              <ul>{renderNode(orbit.orbiterId, next)}</ul>
            </li>
          ))}
        </ul>
      </li>
    );
  };
  return (
    <>
      <p>{descriptor.summary}</p>
      <p className="object-fact" data-testid="stellar-structure-only">
        Catalogue structure only · spatial navigation unavailable
      </p>
      <ul aria-label="Spatial navigation limitations">
        {descriptor.capabilities?.reasons.map((reason) => (
          <li key={reason}>{STELLAR_CATALOGUE_LIMITATIONS[reason] ?? reason}</li>
        ))}
      </ul>
      <dl>
        {descriptor.cataloguedCompactObjectCount !== undefined ? (
          <div>
            <dt>Reported compact components</dt>
            <dd>{descriptor.cataloguedCompactObjectCount}</dd>
          </div>
        ) : (
          <div>
            <dt>Reported stellar components</dt>
            <dd>{descriptor.cataloguedStarCount}</dd>
          </div>
        )}
        <div>
          <dt>Hierarchy</dt>
          <dd>{descriptor.capabilities?.topology ?? "unresolved"}</dd>
        </div>
      </dl>
      {structure.facts?.length ? (
        <dl>
          {structure.facts.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {topology ? (
        <ul aria-label="Known stellar hierarchy">{renderNode(topology.rootNodeId)}</ul>
      ) : (
        <>
          <p>
            {descriptor.capabilities?.topology === "unresolved"
              ? "The catalogue does not resolve a unique hierarchy. Published components and pair relations are listed without inventing a barycentre tree."
              : "Published catalogue data remain available for inspection without an invented spatial reconstruction."}
          </p>
          <ul aria-label="Published stellar components">
            {structure.components.map((component) => (
              <li key={component.id + component.label}>
                {component.name} · {component.kind}
              </li>
            ))}
          </ul>
          <ul aria-label="Published stellar relations">
            {structure.relations.map((relation, index) => (
              <li key={index}>
                {relation.primary} + {relation.secondary} · parent {relation.parent}
              </li>
            ))}
          </ul>
        </>
      )}
      <p>
        <a href={descriptor.sourceUrl} target="_blank" rel="noreferrer">
          Catalogue source ↗
        </a>
      </p>
    </>
  );
}
