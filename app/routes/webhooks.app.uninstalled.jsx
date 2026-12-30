import { authenticate } from "../shopify.server";
import db from "../db.server";

export const action = async ({ request }) => {
  const { shop, topic, eventId, webhookId } = await authenticate.webhook(request);

  console.log(`Received ${topic} webhook for ${shop}`);

  if (topic !== "APP_UNINSTALLED") return new Response(null, { status: 400 });
  const receiptId = eventId || webhookId;
  if (!receiptId) return new Response(null, { status: 400 });

  await db.$transaction(async (tx) => {
    // Claim the event and clean up in one transaction so failed deliveries can retry.
    const claimed = await tx.$executeRaw`
      INSERT INTO "UninstallReceipt" ("shop", "eventId") VALUES (${shop}, ${receiptId})
      ON CONFLICT ("shop", "eventId") DO NOTHING
    `;
    if (!claimed) return;
    await tx.trackingInstallation.updateMany({
      where: { shop },
      data: { enabled: false },
    });
    await tx.optimizationJob.updateMany({
      where: { shop, state: { in: ["queued", "running"] } },
      data: { state: "cancelled" },
    });
    await tx.session.deleteMany({ where: { shop } });
  });

  return new Response();
};
