import test from "node:test";
import assert from "node:assert/strict";
import { reportingWindow, wilson } from "../app/adaptive/reporting.js";
import { assignVariant } from "../app/adaptive/audience-rules.js";
test("UTC date windows reject invalid calendar days and inverted ranges", () => {
  const now = new Date("2026-03-01T02:00:00Z");
  assert.equal(
    reportingWindow(
      new URLSearchParams("period=yesterday"),
      now,
    ).start.toISOString(),
    "2026-02-28T00:00:00.000Z",
  );
  for (const s of [
    "from=2026-02-30&to=2026-03-01",
    "from=2026-04-01&to=2026-03-01",
  ])
    assert.throws(() =>
      reportingWindow(new URLSearchParams("period=custom&" + s)),
    );
  assert.equal(wilson(0, 0), null);
  assert.ok(wilson(0, 5)[1] > 0.4);
});
test("experiment assignment is deterministic and supports both arms", () => {
  const values = Array.from({ length: 100 }, (_, i) =>
    assignVariant("visitor-" + i, "test"),
  );
  assert.deepEqual(new Set(values), new Set(["control", "treatment"]));
  assert.equal(values[42], assignVariant("visitor-42", "test"));
});
