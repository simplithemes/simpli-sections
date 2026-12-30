export async function recordEvent(db, shop, event) {
  const period = event.occurredAt.toISOString().slice(0, 7);
  return db.$transaction(async (tx) => {
    const installation = await tx.trackingInstallation.findUnique({
      where: { shop },
    });
    if (!installation?.enabled) return "disabled";
    if (
      event.orderRef &&
      (await tx.erasedOrder.findUnique({
        where: { shop_orderRef: { shop, orderRef: event.orderRef } },
      }))
    )
      return "ignored";
    const eventKey = { shop_eventId: { shop, eventId: event.eventId } };
    const session = { shop, period, sessionId: event.sessionId };
    if (
      !(await tx.meteredSession.findUnique({
        where: { shop_period_sessionId: session },
      }))
    ) {
      // Shopify can replay an event after the pixel session changes.
      if (await tx.visitorEvent.findUnique({ where: eventKey, select: { id: true } }))
        return "accepted";
      const used = await tx.meteredSession.count({ where: { shop, period } });
      if (used >= installation.sessionLimit) return "over-limit";
      await tx.meteredSession.create({ data: session });
    }
    await tx.visitorEvent.upsert({
      where: eventKey,
      create: { ...event, shop },
      update: {},
    });
    return "accepted";
  });
}
