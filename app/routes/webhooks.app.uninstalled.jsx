import { authenticate } from "../shopify.server";
import db from "../db.server";

export const action = async ({ request }) => {
  const { shop, topic } = await authenticate.webhook(request);

  console.log(`Received ${topic} webhook for ${shop}`);

  // Webhook requests can trigger multiple times and after an app has already been uninstalled.
  // If this webhook already ran, the session may have been deleted previously.
  await db.$transaction([
    db.trackingInstallation.updateMany({
      where: { shop },
      data: { enabled: false },
    }),
    db.optimizationJob.updateMany({
      where: { shop, state: { in: ["queued", "running"] } },
      data: { state: "cancelled" },
    }),
    db.session.deleteMany({ where: { shop } }),
  ]);

  return new Response();
};
