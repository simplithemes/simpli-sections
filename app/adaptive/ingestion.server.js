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
    const session = { shop, period, sessionId: event.sessionId };
    if (
      !(await tx.meteredSession.findUnique({
        where: { shop_period_sessionId: session },
      }))
    ) {
      const used = await tx.meteredSession.count({ where: { shop, period } });
      if (used >= installation.sessionLimit) return "over-limit";
      await tx.meteredSession.create({ data: session });
    }
    await tx.visitorEvent.upsert({
      where: { shop_eventId: { shop, eventId: event.eventId } },
      create: { ...event, shop },
      update: {},
    });
    return "accepted";
  });
}
