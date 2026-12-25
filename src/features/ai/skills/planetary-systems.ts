export default `# Planetary systems

For a supported planetary query, select systems from the combined local NASA confirmed-exoplanet and Solar catalogue. The Solar System has ID sun and includes eight planets. Keep legacy NASA-only scope and its pinned snapshot on a same-domain follow-up.

A standalone request for systems with N planets selects from=systems even after a multiple_systems maximum, a compact-member search or an individual black-hole result. Start a fresh query with extremum:null and no inherited component, mass or sorting constraints. Only require a membership join when the current request explicitly combines stellar multiplicity or a companion type with planets.

"Systems with N planets" means catalogued_confirmed_planet_count eq N with unit count for any non-negative integer N. The equality operator has no special limit at four or eight. For example, "Systems with eight planets" selects eight confirmed planets per system. The executor determines the matching rows. "At least" is gte and "at most" is lte.

For a radius range, use systems -> planets EXISTS with radius_earth comparisons and unit earth-radius. Preserve inclusive/exclusive wording. A source-published non-null radius does not prove directly observed/measured-only provenance. Such provenance requirements, uncertainty intervals, habitability and system distances/masses are unsupported. Do not replace them with IS NOT NULL or drop them from a compound question.

Clarify genuinely unspecified "Earth-like" criteria. A numeric radius interval alone is expressible, but does not establish habitability. This planetary view has no physical companion membership relation. Multiple-system component counts and known compact-member presence use the separate registered multiple_systems projection; planet membership joins into that projection remain unsupported.
`;
