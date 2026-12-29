import { register } from "@shopify/web-pixels-extension";
register(({ analytics, browser, settings, init, customerPrivacy }) => {
  let allowed = init.customerPrivacy.analyticsProcessingAllowed;
  let session;
  const storageKey = "simpli:pixel_session";
  async function getSession() {
    const stored = await browser.sessionStorage.getItem(storageKey);
    if (stored) return stored;
    const id = crypto.randomUUID();
    if (allowed) await browser.sessionStorage.setItem(storageKey, id);
    return id;
  }
  customerPrivacy.subscribe("visitorConsentCollected", (event) => {
    allowed = event.customerPrivacy.analyticsProcessingAllowed;
    if (!allowed) {
      session = undefined;
      browser.sessionStorage.removeItem(storageKey).catch(() => {});
    }
  });
  async function send(event) {
    try {
      if (!allowed) return;
      session ||= getSession();
      const sessionId = await session;
      if (!allowed) return;
      const impression = event.name === "simpli:experience_impression";
      await fetch(settings.endpoint, {
        method: "POST",
        credentials: "omit",
        keepalive: true,
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({
          key: settings.key,
          id: event.id,
          sessionId,
          kind: impression ? "experience_impression" : event.name,
          placement: impression ? event.customData?.placement : null,
          experiment: impression ? event.customData?.experiment : null,
          variant: impression ? event.customData?.variant : null,
          orderId:
            settings.attribution === "on" && event.name === "checkout_completed"
              ? event.data?.checkout?.order?.id
              : undefined,
          occurredAt: event.timestamp,
        }),
      });
    } catch {
      session = undefined;
    }
  }
  for (const kind of [
    "page_viewed",
    "product_viewed",
    "collection_viewed",
    "search_submitted",
    "product_added_to_cart",
    "product_removed_from_cart",
    "cart_viewed",
    "checkout_started",
    "checkout_completed",
    "simpli:experience_impression",
  ])
    analytics.subscribe(kind, send);
});
