import { recordEvent } from "../adaptive/ingestion.server";
import { orderReference } from "../adaptive/orders.server";
import db from "../db.server";
import { parseEvent } from "../adaptive/events";
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "no-store",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};
const reply = (status) => new Response(null, { status, headers });
const buckets = new Map();
function accept(key, limit) {
  const minute = Math.floor(Date.now() / 60000);
  const bucket = buckets.get(key);
  if (!bucket || bucket.minute !== minute) {
    buckets.set(key, { minute, count: 1 });
    return true;
  }
  return ++bucket.count <= limit;
}
export function loader() {
  return reply(405);
}
export async function action({ request }) {
  if (request.method === "OPTIONS") return reply(204);
  if (request.method !== "POST") return reply(405);
  if (process.env.SIMPLI_ADAPTIVE_ENABLED !== "true") return reply(404);
  if (!accept("all", 12000)) return reply(429);
  const reader = request.body?.getReader();
  if (!reader) return reply(400);
  const chunks = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > 2048) {
      await reader.cancel();
      return reply(413);
    }
    chunks.push(value);
  }
  let input, event;
  try {
    input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    event = parseEvent(input);
  } catch {
    return reply(400);
  }
  const installation = await db.trackingInstallation.findUnique({
    where: { key: input.key },
  });
  if (!installation?.enabled) return reply(403);
  if (!accept(installation.shop, 1200)) return reply(429);
  if (
    process.env.SIMPLI_ORDER_ATTRIBUTION === "true" &&
    event.kind === "checkout_completed"
  )
    event.orderRef = orderReference(installation.shop, input.orderId);
  const status = await recordEvent(db, installation.shop, event);
  return reply(status === "disabled" ? 403 : 204);
}
