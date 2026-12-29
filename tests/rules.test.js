import test from "node:test";
import assert from "node:assert/strict";
import { evaluate, validRule } from "../app/adaptive/audience-rules.js";
test("nested groups are deterministic and missing values do not satisfy negative conditions", () => {
  const neq = { field: "source", operator: "notEquals", value: "email" };
  const rule = {
    mode: "all",
    rules: [
      neq,
      {
        mode: "any",
        rules: [{ field: "campaign", operator: "contains", value: "rose" }],
      },
    ],
  };
  assert.ok(validRule(rule));
  assert.equal(evaluate(rule, { campaign: "rosemary" }), false);
  assert.equal(evaluate(rule, { source: "meta", campaign: "Rosemary" }), true);
  assert.equal(evaluate({ ...neq, operator: "missing" }, {}), true);
  assert.equal(validRule({ ...neq, operator: "between", value: "1," }), false);
});
