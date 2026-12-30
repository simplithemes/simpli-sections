import { test } from "node:test";
import assert from "node:assert/strict";
import {
  readSectionAccess,
  reconcileSectionAccess,
  UNLIMITED_PLAN_NAME,
} from "../app/data/section-access.server.js";

function fixture(value, subscriptions) {
  return {
    data: {
      shop: {
        id: "gid://shopify/Shop/123",
        myshopifyDomain: "example.myshopify.com",
        metafield:
          value === null ? null : { value, compareDigest: "digest-" + value },
      },
      currentAppInstallation: { activeSubscriptions: subscriptions },
    },
  };
}

function responses(...results) {
  const writes = [];
  return {
    writes,
    async graphql(query, options) {
      if (options) writes.push(options.variables.fields[0]);
      assert.ok(results.length, "unexpected GraphQL call");
      return Response.json(results.shift());
    },
  };
}
const success = { data: { metafieldsSet: { userErrors: [] } } };
test("current and legacy active plans keep their marker without a billing write", async () => {
  for (const name of [
    UNLIMITED_PLAN_NAME,
    "Unlimited Sections",
    "Simpli Sections Unlimited (annual)",
  ]) {
    const admin = responses(
      fixture("hero,__all_access__", [{ name, status: "ACTIVE" }]),
    );
    const result = await reconcileSectionAccess(admin);
    assert.equal(result.hasUnlimitedPlan, true);
    assert.deepEqual(result.unlocked, ["__all_access__", "hero"]);
    assert.equal(admin.writes.length, 0);
  }
});
test("billing retries a concurrent purchase against the fresh digest", async () => {
  const plan = [{ name: UNLIMITED_PLAN_NAME, status: "ACTIVE" }];
  const admin = responses(
    fixture(null, plan),
    { data: { metafieldsSet: { userErrors: [{ code: "STALE_OBJECT" }] } } },
    fixture("banner", plan),
    success,
  );
  await reconcileSectionAccess(admin);
  assert.deepEqual(
    admin.writes.map(({ compareDigest, value }) => [compareDigest, value]),
    [
      [null, "__all_access__"],
      ["digest-banner", "__all_access__,banner"],
    ],
  );
});
test("lapsed subscriptions lose the marker and retain individual purchases", async () => {
  for (const remaining of ["banner", ""]) {
    const original = ["__all_access__", remaining].filter(Boolean).join(",");
    const admin = responses(
      fixture(original, [{ name: UNLIMITED_PLAN_NAME, status: "CANCELLED" }]),
      success,
    );
    const result = await reconcileSectionAccess(admin);
    assert.equal(result.hasUnlimitedPlan, false);
    const persisted = await readSectionAccess(
      responses(fixture(admin.writes[0].value, [])),
    );
    assert.equal(persisted.hasUnlimitedPlan, false);
    assert.deepEqual(persisted.unlocked, remaining ? [remaining] : []);
  }
});
test("incomplete Shopify responses cannot revoke entitlements", async () => {
  const admin = responses({
    data: {
      shop: fixture("__all_access__", []).data.shop,
      currentAppInstallation: null,
    },
  });
  await assert.rejects(reconcileSectionAccess(admin), /could not confirm/);
  assert.equal(admin.writes.length, 0);
});
