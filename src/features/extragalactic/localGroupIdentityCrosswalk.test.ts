import { describe, expect, it } from "vitest";

import { LOCAL_GROUP_CATALOGUE_RECORDS_BY_ID } from "./localGroupCatalogSnapshot";
import {
  LOCAL_GROUP_IDENTITY_BY_ATLAS_ID,
  LOCAL_GROUP_IDENTITY_CROSSWALK,
  LOCAL_GROUP_IDENTITY_CROSSWALK_SNAPSHOT,
} from "./localGroupIdentityCrosswalk";

describe("Local Group identity crosswalk", () => {
  it("joins six curated identities through stable IDs", () => {
    expect(LOCAL_GROUP_IDENTITY_CROSSWALK).toHaveLength(6);
    expect(LOCAL_GROUP_IDENTITY_BY_ATLAS_ID.size).toBe(6);
    expect(new Set(LOCAL_GROUP_IDENTITY_CROSSWALK.map((entry) => entry.identifiers.pgc)).size).toBe(
      6,
    );
    expect(
      LOCAL_GROUP_IDENTITY_CROSSWALK.every((entry) =>
        LOCAL_GROUP_CATALOGUE_RECORDS_BY_ID.has(entry.localGroupRecordId),
      ),
    ).toBe(true);
  });

  it("forbids name-only joins and exposes reviewed centre offsets", () => {
    expect(LOCAL_GROUP_IDENTITY_CROSSWALK_SNAPSHOT.policy.nameOnlyJoin).toBe("forbidden");
    expect(
      LOCAL_GROUP_IDENTITY_CROSSWALK.every(
        (entry) =>
          entry.match.method === "curated-pgc-with-position-validation" &&
          entry.match.nameOnlyMatchAllowed === false,
      ),
    ).toBe(true);
    expect(LOCAL_GROUP_IDENTITY_CROSSWALK_SNAPSHOT.summary).toMatchObject({
      accepted: 6,
      acceptedWithCentreOffset: 2,
      forbiddenNameOnlyMatches: 6,
    });
  });

  it("keeps extended-object centre disagreements explicit", () => {
    const smallMagellanicCloud = LOCAL_GROUP_IDENTITY_BY_ATLAS_ID.get("small-magellanic-cloud");
    const ngc6822 = LOCAL_GROUP_IDENTITY_BY_ATLAS_ID.get("ngc-6822");

    expect(smallMagellanicCloud).toMatchObject({
      identifiers: { pgc: 3085, nedPreferredName: "Small Magellanic Cloud" },
      match: { reviewState: "accepted-extended-object-centre-offset" },
    });
    expect(smallMagellanicCloud?.match.largestCentreOffsetArcsec).toBeGreaterThan(100);
    expect(ngc6822).toMatchObject({
      identifiers: { pgc: 63616, nedPreferredName: "NGC 6822" },
      match: { reviewState: "accepted-extended-object-centre-offset" },
    });
    expect(ngc6822?.match.largestCentreOffsetArcsec).toBeGreaterThan(50);
  });
});
