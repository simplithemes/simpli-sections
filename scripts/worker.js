import { PrismaClient } from "@prisma/client";
import { setTimeout as delay } from "node:timers/promises";
import { suggestOrder } from "../app/adaptive/optimization.js";
const db = new PrismaClient();
let running = true;
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => {
    running = false;
  });
async function processJob() {
  if (
    process.env.SIMPLI_ADAPTIVE_ENABLED !== "true" ||
    !process.env.OPENAI_API_KEY ||
    !process.env.OPENAI_MODEL
  )
    return false;
  const job = await db.optimizationJob.findFirst({
    where: { state: "queued" },
    orderBy: { createdAt: "asc" },
  });
  if (!job) return false;
  const claimed = await db.optimizationJob.updateMany({
    where: { id: job.id, state: "queued" },
    data: { state: "running" },
  });
  if (!claimed.count) return true;
  try {
    const { types, counts } = JSON.parse(job.snapshot);
    const recommendation = await suggestOrder(types, counts, process.env);
    await db.optimizationJob.updateMany({
      where: { id: job.id, state: "running" },
      data: {
        state: "review",
        result: JSON.stringify(recommendation.order),
        tokens: recommendation.tokens,
      },
    });
  } catch {
    await db.optimizationJob.updateMany({
      where: { id: job.id, state: "running" },
      data: { state: "failed" },
    });
  }
  return true;
}
let cleaned = 0;
try {
  do {
    if (Date.now() - cleaned >= 3600000) {
      await db.visitorEvent.deleteMany({
        where: { occurredAt: { lt: new Date(Date.now() - 90 * 86400000) } },
      });
      await db.optimizationJob.deleteMany({
        where: { createdAt: { lt: new Date(Date.now() - 90 * 86400000) } },
      });
      await db.optimizationJob.updateMany({
        where: {
          state: "running",
          updatedAt: { lt: new Date(Date.now() - 300000) },
        },
        data: { state: "failed" },
      });
      await db.orderReceipt.deleteMany({
        where: { processedAt: { lt: new Date(Date.now() - 90 * 86400000) } },
      });
      await db.privacyExport.deleteMany({
        where: { createdAt: { lt: new Date(Date.now() - 30 * 86400000) } },
      });
      await db.erasedOrder.deleteMany({
        where: { createdAt: { lt: new Date(Date.now() - 91 * 86400000) } },
      });
      await db.meteredSession.deleteMany({
        where: {
          period: {
            lt: new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 7),
          },
        },
      });
      cleaned = Date.now();
    }
    const worked = await processJob();
    if (process.argv.includes("--once")) break;
    if (!worked) await delay(3000);
  } while (running);
} finally {
  await db.$disconnect();
}
