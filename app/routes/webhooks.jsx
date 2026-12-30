import { authenticate } from "../shopify.server";
import { orderReference } from "../adaptive/orders.server";
import db from "../db.server";

export async function action({ request }) {
  const { topic, shop, payload } = await authenticate.webhook(request);
  if (topic === "SHOP_REDACT") {
    await db.$transaction([
      db.uninstallReceipt.deleteMany({ where: { shop } }),
      db.session.deleteMany({ where: { shop } }),
      db.trackingInstallation.deleteMany({ where: { shop } }),
      db.privacyExport.deleteMany({ where: { shop } }),
      db.erasedOrder.deleteMany({ where: { shop } }),
      db.optimizationJob.deleteMany({ where: { shop } }),
    ]);
    return new Response();
  }
  if (!["CUSTOMERS_REDACT", "CUSTOMERS_DATA_REQUEST"].includes(topic))
    return new Response(null, { status: 404 });
  const orderIds =
    topic === "CUSTOMERS_REDACT"
      ? payload.orders_to_redact
      : payload.orders_requested;
  const refs = (orderIds || [])
    .map((id) => orderReference(shop, id))
    .filter(Boolean);
  await db.$transaction(async (tx) => {
    const where = { shop, orderRef: { in: refs } };
    const sessions = await tx.visitorEvent.findMany({
      where,
      select: { sessionId: true },
      distinct: ["sessionId"],
    });
    const sessionFilter = {
      shop,
      sessionId: { in: sessions.map((s) => s.sessionId) },
    };
    if (topic === "CUSTOMERS_REDACT") {
      for (const orderRef of refs)
        await tx.erasedOrder.upsert({
          where: { shop_orderRef: { shop, orderRef } },
          create: { shop, orderRef },
          update: {},
        });
      await tx.visitorEvent.deleteMany({ where: sessionFilter });
      await tx.meteredSession.deleteMany({ where: sessionFilter });
      await tx.orderReceipt.deleteMany({ where });
      const reports = await tx.privacyExport.findMany({
        where: { shop },
        select: { requestId: true, report: true },
      });
      for (const r of reports)
        if (JSON.parse(r.report).references.some((ref) => refs.includes(ref)))
          await tx.privacyExport.delete({
            where: { shop_requestId: { shop, requestId: r.requestId } },
          });
    } else {
      const requestId = String(payload.data_request.id);
      const events = await tx.visitorEvent.findMany({
        where: sessionFilter,
        select: { kind: true, occurredAt: true, placement: true },
      });
      const receipts = await tx.orderReceipt.findMany({
        where,
        select: {
          currency: true,
          amount: true,
          processedAt: true,
          cancelled: true,
        },
      });
      const report = JSON.stringify({ references: refs, events, receipts });
      await tx.privacyExport.upsert({
        where: { shop_requestId: { shop, requestId } },
        create: { shop, requestId, report },
        update: {},
      });
    }
  });
  return new Response();
}
