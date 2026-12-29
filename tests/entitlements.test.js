import test from "node:test";
import assert from "node:assert/strict";
import { resolveEntitlements } from "../app/adaptive/entitlements.js";
test("existing plans never migrate implicitly, approved plan mapping and caps apply centrally", () => {
  const subs = [{ name: "Unlimited", status: "ACTIVE" }];
  assert.equal(resolveEntitlements(subs).tier, "legacy");
  assert.equal(resolveEntitlements(subs, { pilot: true, aiCap: 2 }).aiJobs, 2);
  const settings = { mapping: { growth: ["Unlimited"] }, aiCap: 5 };
  assert.equal(resolveEntitlements(subs, settings).aiJobs, 5);
  assert.equal(
    resolveEntitlements([{ ...subs[0], status: "CANCELLED" }], settings).aiJobs,
    0,
  );
});
