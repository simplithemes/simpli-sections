import db from "../db.server";
export async function readFunnel(shop, start, end) {
  const [row] = await db.$queryRaw`
 SELECT COUNT(DISTINCT sessionId) AS sessions,
 COUNT(DISTINCT CASE WHEN kind='product_viewed' THEN sessionId END) AS productViews,
 COUNT(DISTINCT CASE WHEN kind='product_added_to_cart' THEN sessionId END) AS carts,
 COUNT(DISTINCT CASE WHEN kind='checkout_started' THEN sessionId END) AS checkouts,
 COUNT(DISTINCT CASE WHEN kind='checkout_completed' THEN sessionId END) AS completed,
 COUNT(DISTINCT CASE WHEN kind='experience_impression' THEN sessionId END) AS exposed
 FROM VisitorEvent WHERE shop=${shop} AND occurredAt>=${start} AND occurredAt<${end}`;
  return Object.fromEntries(
    Object.entries(row).map(([k, v]) => [k, Number(v)]),
  );
}
