import { authenticate } from "../shopify.server";
import { orderReference, saveReceipt } from "../adaptive/orders.server";
import db from "../db.server";
export async function action({ request }) {
  const { shop, topic, payload, admin } = await authenticate.webhook(request);
  if (
    ![
      "ORDERS_UPDATED",
      "ORDERS_PAID",
      "ORDERS_CANCELLED",
      "REFUNDS_CREATE",
    ].includes(topic)
  )
    return new Response(null, { status: 404 });
  if (
    process.env.SIMPLI_ORDER_ATTRIBUTION !== "true" ||
    process.env.SIMPLI_ADAPTIVE_ENABLED !== "true"
  )
    return new Response();
  const tracking = await db.trackingInstallation.findUnique({
    where: { shop },
  });
  if (!tracking?.enabled) return new Response();
  if (!admin) return new Response(null, { status: 503 });
  const id = topic === "REFUNDS_CREATE" ? payload.order_id : payload.id;
  const gid =
    (topic !== "REFUNDS_CREATE" && payload.admin_graphql_api_id) ||
    "gid://shopify/Order/" + String(id);
  const orderRef = orderReference(shop, gid);
  if (!orderRef) return new Response(null, { status: 400 });
  const response = await admin.graphql(
    `#graphql
 query ReconcileReceipt($id:ID!){order(id:$id){processedAt updatedAt cancelledAt netPaymentSet{presentmentMoney{amount currencyCode}}}}`,
    { variables: { id: gid } },
  );
  const order = (await response.json()).data?.order;
  if (!order || +new Date(order.processedAt) < Date.now() - 90 * 86400000)
    return new Response();
  await saveReceipt(db, shop, orderRef, order);
  return new Response();
}
