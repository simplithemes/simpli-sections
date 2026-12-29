import test from "node:test";
import assert from "node:assert/strict";
import { readConfig, writeConfig } from "../app/adaptive/config.server.js";
test("draft and publication are conditionally written in one mutation on the authenticated installation", async () => {
  let fields;
  const admin = {
    graphql: async (query, { variables }) => {
      if (query.includes("mutation")) {
        fields = variables.fields;
        return Response.json({ data: { metafieldsSet: { userErrors: [] } } });
      }
      return Response.json({
        data: {
          currentAppInstallation: {
            id: "gid://shopify/AppInstallation/1",
            draft: null,
            live: null,
          },
        },
      });
    },
  };
  const config = await readConfig(admin, "index");
  await writeConfig(
    admin,
    "index",
    config,
    { history: [] },
    { enabled: false },
  );
  assert.deepEqual(
    fields.map((f) => [f.ownerId, f.key, f.compareDigest]),
    [
      [config.id, "index_draft", null],
      [config.id, "index_live", null],
    ],
  );
});
test("returns Shopify compare-and-set errors and only writes the draft on save", async () => {
  const admin = {
    graphql: async (_, args) => {
      assert.equal(args.variables.fields.length, 1);
      assert.equal(args.variables.fields[0].compareDigest, "revision");
      return Response.json({
        data: { metafieldsSet: { userErrors: [{ message: "Stale digest" }] } },
      });
    },
  };
  assert.deepEqual(
    await writeConfig(
      admin,
      "product",
      { id: "shop", digest: "revision" },
      {},
      undefined,
    ),
    [{ message: "Stale digest" }],
  );
});
