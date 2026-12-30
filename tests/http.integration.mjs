import { test } from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { mkdtemp, rm, readFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHmac } from "node:crypto";
import { createRequestHandler } from "react-router";
test("built request handler enforces reporting keys, size limits, idempotency and authenticated redaction", async () => {
  const directory = await mkdtemp(join(tmpdir(), "simpli-http-"));
  const db = new PrismaClient({
    datasourceUrl:
      "file:" + join(directory, "http.sqlite").replaceAll("\\", "/"),
  });
  try {
    const migrations = new URL("../prisma/migrations/", import.meta.url);
    for (const name of (await readdir(migrations, { withFileTypes: true }))
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort()) {
      const sql = await readFile(
        new URL(name + "/migration.sql", migrations),
        "utf8",
      );
      for (const statement of sql.split(";").filter((s) => s.trim()))
        await db.$executeRawUnsafe(statement);
    }
    Object.assign(process.env, {
      SHOPIFY_API_KEY: "test-key",
      SHOPIFY_API_SECRET: "test-secret",
      SHOPIFY_APP_URL: "https://test.invalid",
      SIMPLI_ADAPTIVE_ENABLED: "true",
    });
    globalThis.prismaGlobal = db;
    const build = await import("../build/server/index.js");
    const handle = createRequestHandler(build, "test");
    const post = (path, body, headers = {}) =>
      handle(
        new Request("https://test.invalid" + path, {
          method: "POST",
          headers: { "Content-Type": "text/plain", ...headers },
          body,
        }),
      );
    const shop = "isolated-test.myshopify.com",
      key = "a".repeat(64);
    const event = {
      key,
      id: "test-event",
      sessionId: "c".repeat(36),
      kind: "checkout_completed",
      occurredAt: new Date().toISOString(),
    };
    assert.equal((await post("/events", JSON.stringify(event))).status, 403);
    await db.trackingInstallation.create({
      data: { shop, key, enabled: true, sessionLimit: 1 },
    });
    assert.equal((await post("/events", "x".repeat(2049))).status, 413);
    for (let i = 0; i < 2; i++)
      assert.equal(
        (
          await post(
            "/events",
            JSON.stringify({ ...event, shop: "another-shop" }),
          )
        ).status,
        204,
      );
    assert.deepEqual(
      (await db.visitorEvent.findMany()).map((e) => e.shop),
      [shop],
    );
    assert.equal(
      (
        await post(
          "/events",
          JSON.stringify({
            ...event,
            id: "over-limit",
            sessionId: "d".repeat(36),
          }),
        )
      ).status,
      204,
    );
    assert.equal(await db.visitorEvent.count(), 1);
    const body = JSON.stringify({ shop_domain: shop, shop_id: 11 });
    const headers = {
      "Content-Type": "application/json",
      "X-Shopify-Topic": "shop/redact",
      "X-Shopify-Shop-Domain": shop,
      "X-Shopify-API-Version": "2026-04",
      "X-Shopify-Webhook-Id": "test-delivery",
    };
    assert.equal(
      (
        await post("/webhooks", body, {
          ...headers,
          "X-Shopify-Hmac-Sha256": "invalid",
        })
      ).status,
      401,
    );
    assert.equal(await db.visitorEvent.count(), 1);
    headers["X-Shopify-Hmac-Sha256"] = createHmac("sha256", "test-secret")
      .update(body)
      .digest("base64");
    const oldSession = {
      id: "offline_" + shop,
      shop,
      state: "old",
      accessToken: "fixture",
    };
    const otherShop = "untouched.myshopify.com";
    await db.session.createMany({
      data: [
        oldSession,
        { ...oldSession, shop: otherShop, id: "offline_" + otherShop },
      ],
    });
    const uninstallHeaders = {
      ...headers,
      "X-Shopify-Topic": "app/uninstalled",
      "X-Shopify-Webhook-Id": "uninstall-delivery",
      "X-Shopify-Event-Id": "first-uninstall",
    };
    assert.equal(
      (await post("/webhooks/app/uninstalled", body, uninstallHeaders)).status,
      200,
    );
    assert.equal(await db.session.count({ where: { shop } }), 0);
    assert.equal(await db.session.count({ where: { shop: otherShop } }), 1);
    assert.equal(
      (await db.trackingInstallation.findUniqueOrThrow({ where: { shop } }))
        .enabled,
      false,
    );
    await db.session.create({
      data: {
        ...oldSession,
        state: "reinstalled",
        accessToken: "fresh-fixture",
      },
    });
    await db.trackingInstallation.update({
      where: { shop },
      data: { enabled: true },
    });
    const replay = {
      ...uninstallHeaders,
      "X-Shopify-Webhook-Id": "retry-delivery",
    };
    assert.equal(
      (await post("/webhooks/app/uninstalled", body, replay)).status,
      200,
    );
    assert.equal(
      (await db.trackingInstallation.findUniqueOrThrow({ where: { shop } }))
        .enabled,
      true,
    );
    assert.equal(
      (await db.session.findUniqueOrThrow({ where: { id: oldSession.id } }))
        .state,
      "reinstalled",
    );
    const secondUninstall = {
      ...uninstallHeaders,
      "X-Shopify-Event-Id": "second-uninstall",
      "X-Shopify-Webhook-Id": "second-delivery",
    };
    assert.equal(
      (await post("/webhooks/app/uninstalled", body, secondUninstall)).status,
      200,
    );
    assert.equal(await db.session.count({ where: { shop } }), 0);
    assert.equal(await db.uninstallReceipt.count({ where: { shop } }), 2);
    for (let i = 0; i < 2; i++)
      assert.equal((await post("/webhooks", body, headers)).status, 200);
    assert.equal(await db.uninstallReceipt.count({ where: { shop } }), 0);
    assert.equal(await db.visitorEvent.count(), 0);
  } finally {
    await db.$disconnect();
    await rm(directory, { recursive: true, force: true });
  }
});
