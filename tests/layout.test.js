import test from "node:test";
import assert from "node:assert/strict";
import {
  categories,
  template,
  validateLayout,
} from "../app/adaptive/layout.js";
test("all template layouts round-trip through validation", () => {
  categories.forEach((_, i) =>
    assert.deepEqual(validateLayout(template(i)), template(i)),
  );
});
test("rejects unsupported schema, colour, component, malformed targeting and oversized content", () => {
  for (const edit of [
    (x) => (x.version = 2),
    (x) => (x.accent = "url(x)"),
    (x) => (x.sections[0].type = "script"),
    (x) => (x.sections[0].audience = "unknown"),
    (x) => (x.sections[0].audience = "Campaign"),
    (x) => (x.sections[0].body = "x".repeat(1201)),
  ]) {
    const layout = template(0);
    edit(layout);
    assert.throws(() => validateLayout(layout));
  }
});
test("discards fields outside the published schema", () => {
  const layout = template(0);
  layout.sections[0].html = "<script>";
  assert.deepEqual(validateLayout(layout), template(0));
});
