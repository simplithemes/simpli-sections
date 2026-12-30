import { authenticate } from "../shopify.server";
import { entitlements } from "../adaptive/entitlements.server";
import db from "../db.server";
export async function action({ request }) {
  const { admin, shop, topic } = await authenticate.webhook(request);
  if (topic !== "APP_SUBSCRIPTIONS_UPDATE")
    return new Response(null, { status: 404 });
  if (!admin) return new Response();
  const plan = await entitlements(admin);
  await db.trackingInstallation.updateMany({
    where: { shop },
    data: { sessionLimit: plan.sessions },
  });
  return new Response();
}
