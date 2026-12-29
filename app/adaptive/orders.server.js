import { createHmac } from "node:crypto";
export function orderReference(shop, id) {
  const match = String(id ?? "").match(
    /^(?:gid:\/\/shopify\/Order\/)?([1-9][0-9]{0,24})$/,
  );
  if (!match) return null;
  return createHmac("sha256", process.env.SHOPIFY_API_SECRET)
    .update(shop + "|" + match[1])
    .digest("hex");
}
export async function summarizeReceipts(db, shop, start, end) {
  return db.$queryRaw`
 SELECT r.currency, ROUND(SUM(CAST(r.amount AS NUMERIC)),4) AS amount,COUNT(*) AS orders
 FROM OrderReceipt r
 WHERE r.shop=${shop} AND r.processedAt>=${start} AND r.processedAt<${end} AND r.cancelled=0
 AND EXISTS(SELECT 1 FROM VisitorEvent c WHERE c.shop=r.shop AND c.orderRef=r.orderRef
 AND c.kind='checkout_completed' AND EXISTS(SELECT 1 FROM VisitorEvent e
 WHERE e.shop=c.shop AND e.sessionId=c.sessionId AND e.kind='experience_impression'
 AND e.occurredAt<=c.occurredAt AND e.occurredAt>=c.occurredAt-86400000))
 GROUP BY r.currency`;
}

export async function saveReceipt(db, shop, orderRef, order) {
  const money = order.netPaymentSet.presentmentMoney;
  await db.$executeRaw`
 INSERT INTO OrderReceipt(shop,orderRef,processedAt,sourceUpdatedAt,amount,currency,cancelled)
 SELECT ${shop},${orderRef},${new Date(order.processedAt)},${new Date(order.updatedAt)},${money.amount},${money.currencyCode},${!!order.cancelledAt}
 WHERE NOT EXISTS(SELECT 1 FROM ErasedOrder WHERE shop=${shop} AND orderRef=${orderRef})
 ON CONFLICT(shop,orderRef) DO UPDATE SET sourceUpdatedAt=excluded.sourceUpdatedAt,
 amount=excluded.amount,currency=excluded.currency,cancelled=excluded.cancelled
 WHERE excluded.sourceUpdatedAt>=OrderReceipt.sourceUpdatedAt`;
}
