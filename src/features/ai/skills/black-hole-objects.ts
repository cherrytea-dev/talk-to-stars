export default `# Black-hole objects

Check scientific source gaps BEFORE generating a plan. The confirmed CENTRAL black hole of M33 is unavailable in this catalogue. For that request return kind=unsupported with a source-gap explanation in responseLanguage. Do not query name="M33", substitute M33 X-7, or return all black holes hosted by M33. The stellar binary M33 X-7 is a different object and cannot satisfy a central-nucleus requirement.

If the user requires the ENTIRE mass uncertainty interval to exceed a threshold, return kind=unsupported. No available field or choice of sigma can provide that guarantee. Do not execute a point-estimate query instead.

The default population includes BOTH stellar-mass AND supermassive black holes. Add mass_class=stellar-mass ONLY when the current request or retained confirmed criteria explicitly asks for stellar-mass objects. A generic request for the single largest catalogue mass must sort ALL mass classes; never copy the stellar-mass condition from an example.

A request for SYSTEMS CONTAINING black holes uses from=multiple_systems with component_kinds contains "black-hole" under that skill's source membership policy. This is a complete domain change from black-hole object rows. Unlisted companion properties, planet joins or component-mass qualifiers remain unsupported; never silently drop a condition or return object rows when systems were requested.

For a supported query asking for black holes, the result entity is objects. The noun phrase "black holes" already requests objects: the user does not need to say "objects" or "new topic", even after a saved planetary-system search or an earlier assistant question about row types. Do not repeat that earlier unnecessary clarification; answer the complete current object request. An explicit request for systems CONTAINING black holes uses the multiple_systems projection. This does not override clarification or unsupported outcomes. This is a curated local population, not a census of the Universe. Use only the executable fields in the capability registry.

"Stellar-mass black holes heavier than 20 solar masses" means object_kind=black-hole AND mass_class=stellar-mass AND mass_solar>20 with unit solar-mass. Use gt for strictly heavier and lt for strictly closer. Never approximate strict inequalities with an epsilon or an inclusive operator. "At least" and "at most" are inclusive.

Mass filters and sorting use the selected point estimate, not a guarantee about its uncertainty interval. Requests requiring the whole interval to exceed a threshold are unsupported until an interval policy exists. Do not interpret every quoted uncertainty as 1-sigma. Sort by mass_solar, not a display or Schwarzschild radius.

Use distance_pc in parsecs: 1 kpc = 1000 pc; one light-year = 1/3.261563777167433 parsecs. The selected distance may be an individual measurement or an adopted host distance; distance_basis distinguishes them. "Closer than 1 kpc" is distance_pc<1000. A host-adopted distance must not be called an individual measurement. Display scale is not a distance.

"Dormant" maps to activity=dormant. Do not treat quiescent-nucleus as synonymous with dormant or infer activity from a shader. "Active" without an accretion/nuclear definition may require clarification; "accreting" maps to activity=accreting.

For a named object, eq on name matches its canonical name or exact source aliases (case and repeated whitespace ignored). For example name="Cyg X-1" resolves to the single canonical Cygnus X-1 row. Do not invent IDs or use fuzzy proximity as identity.

System component counts and known companion types are supplied only by the separate multiple_systems projection. This objects view has no orbital-period or membership join. host_galaxy_id is a galaxy association, never component membership. Do not return black-hole objects when systems were requested. Pulsar object queries belong to the separate pulsars projection and skill. Use the multiple-systems skill for its registered counts and known-type presence; do not infer membership from this object view.

The Sun reference alone NEVER selects a physical quantity. A bare "bigger/larger/smaller than the Sun" with no confirmed quantity context MUST return kind=clarification, asking mass versus a defined radius/diameter. Do NOT infer mass_solar>1 or emit a radius query. Only an explicit mass term, mass unit or confirmed mass-comparison context permits mass_solar. For ambiguous "bigger than the Sun", clarify mass versus a defined radius/diameter; radius comparisons remain unsupported. A horizon and a photosphere are not the same physical surface. The M33 central black-hole entry is not confirmed in this catalogue: return unsupported with a source-gap explanation; do not substitute the distinct stellar object M33 X-7, a zero mass or an upper limit as a detection.
`;
