import test from "node:test";
import assert from "node:assert/strict";
import { parseEvent } from "../app/adaptive/events.js";
import { validateOrder, suggestOrder } from "../app/adaptive/optimization.js";
const input = {
  kind: "checkout_completed",
  key: "1".repeat(64),
  id: "a",
  sessionId: "1".repeat(36),
  occurredAt: new Date().toISOString(),
  email: "private",
  order: "sensitive",
};
test("ingestion drops extraneous fields and rejects stale or unsupported events", () => {
  const event = parseEvent(input);
  assert.ok(!("email" in event || "key" in event || "order" in event));
  for (const change of [
    { kind: "fake" },
    { id: "" },
    { key: "invalid" },
    { occurredAt: "1990-01-01" },
  ])
    assert.throws(() => parseEvent({ ...input, ...change }));
});
test("optimizer accepts only a permutation and handles a provider outage", async () => {
  assert.deepEqual(validateOrder([1, 0], 2), [1, 0]);
  for (const order of [[1, 1], [-1, 0], [], ["1", 0]])
    assert.throws(() => validateOrder(order, 2));
  await assert.rejects(
    suggestOrder(
      ["Hero"],
      [],
      {},
      async () => new Response(null, { status: 503 }),
    ),
  );
});
