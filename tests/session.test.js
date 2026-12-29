import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { protectRow } from "../app/adaptive/session-storage.server.js";
test("session tokens round-trip with authenticated tenant context and legacy sessions remain readable", () => {
  const key = randomBytes(32).toString("base64"),
    row = {
      id: "offline_a",
      shop: "a",
      accessToken: "sample",
      refreshToken: "refresh",
    };
  const encrypted = protectRow(row, "seal", key);
  assert.notEqual(encrypted.accessToken, row.accessToken);
  assert.deepEqual(protectRow(encrypted, "open", key), row);
  assert.deepEqual(protectRow(row, "open", key), row);
  assert.throws(() => protectRow({ ...encrypted, shop: "b" }, "open", key));
  assert.throws(() => protectRow(encrypted, "open", null));
});
