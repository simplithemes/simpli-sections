import { recordEvent } from "../app/adaptive/ingestion.server.js";
import {
  saveReceipt,
  summarizeReceipts,
} from "../app/adaptive/orders.server.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";
test("additive migrations preserve sessions, deduplicate per shop and cascade anonymous events on erasure", async () => {
  const directory = await mkdtemp(join(tmpdir(), "simpli-db-"));
  const db = new PrismaClient({
    datasourceUrl:
      "file:" + join(directory, "test.sqlite").replaceAll("\\", "/"),
  });
  try {
    const migrate = async (name) => {
      const sql = await readFile(
        new URL(
          "../prisma/migrations/" + name + "/migration.sql",
          import.meta.url,
        ),
        "utf8",
      );
      for (const statement of sql.split(";").filter((x) => x.trim()))
        await db.$executeRawUnsafe(statement);
    };
    await migrate("20240530213853_create_session_table");
    await db.session.create({
      data: {
        id: "local-test",
        shop: "a.test",
        state: "test",
        accessToken: "test-token",
      },
    });
    await migrate("20261230000001_adaptive_analytics");
    await migrate("20261230000002_experiments_ai");
    await migrate("20261230000003_order_receipts");
    await migrate("20261230000004_erasure");
    await migrate("20261230000005_usage");
    assert.equal(await db.session.count(), 1);
    const event = {
      eventId: "repeat",
      sessionId: "session",
      kind: "page_viewed",
      occurredAt: new Date(),
    };
    for (const shop of ["a.test", "b.test"]) {
      await db.trackingInstallation.create({ data: { shop, key: shop } });
      await db.visitorEvent.create({ data: { shop, ...event } });
    }
    await assert.rejects(
      db.visitorEvent.create({ data: { shop: "a.test", ...event } }),
      (e) => e.code === "P2002",
    );
    // A replay with a regenerated session ID must not consume another allowance.
    await db.trackingInstallation.update({
      where: { shop: "a.test" },
      data: { enabled: true, sessionLimit: 1 },
    });
    await recordEvent(db, "a.test", { ...event, sessionId: "retry" });
    assert.equal(await db.meteredSession.count({ where: { shop: "a.test" } }), 0);
    const fresh = { ...event, eventId: "new-event", sessionId: "new-session" };
    assert.equal(await recordEvent(db, "a.test", fresh), "accepted");
    assert.equal(await db.meteredSession.count({ where: { shop: "a.test" } }), 1);
    const shop = "a.test",
      now = new Date(),
      ref = "test-order";
    await db.visitorEvent.create({
      data: {
        shop,
        ...event,
        eventId: "impress",
        kind: "experience_impression",
      },
    });
    await db.visitorEvent.create({
      data: {
        shop,
        ...event,
        eventId: "purchase",
        kind: "checkout_completed",
        orderRef: ref,
      },
    });
    const receipt = (amount, when, cancelledAt = null) => ({
      processedAt: now,
      updatedAt: when,
      cancelledAt,
      netPaymentSet: { presentmentMoney: { amount, currencyCode: "USD" } },
    });
    await saveReceipt(db, shop, ref, receipt("29.99", now));
    const newer = new Date(+now + 1000);
    await saveReceipt(db, shop, ref, receipt("21.99", newer));
    await saveReceipt(db, shop, ref, receipt("29.99", now));
    const summary = await summarizeReceipts(
      db,
      shop,
      new Date(+now - 86400000),
      new Date(+now + 86400000),
    );
    assert.equal(Number(summary[0].amount), 21.99);
    assert.equal(Number(summary[0].orders), 1);
    await saveReceipt(db, shop, ref, receipt("21.99", newer, newer));
    assert.deepEqual(
      await summarizeReceipts(
        db,
        shop,
        new Date(+now - 86400000),
        new Date(+now + 86400000),
      ),
      [],
    );
    await db.trackingInstallation.delete({ where: { shop: "a.test" } });
    assert.equal(await db.visitorEvent.count({ where: { shop: "a.test" } }), 0);
    assert.equal(await db.visitorEvent.count({ where: { shop: "b.test" } }), 1);
  } finally {
    await db.$disconnect();
    await rm(directory, { recursive: true, force: true });
  }
});
