export const kinds = [
  "page_viewed",
  "product_viewed",
  "collection_viewed",
  "search_submitted",
  "product_added_to_cart",
  "product_removed_from_cart",
  "cart_viewed",
  "checkout_started",
  "checkout_completed",
  "experience_impression",
];
export function parseEvent(input, now = Date.now()) {
  const id = /^[a-zA-Z0-9_.:-]{1,128}$/;
  if (
    !input ||
    !kinds.includes(input.kind) ||
    typeof input.id !== "string" ||
    !id.test(input.id) ||
    typeof input.sessionId !== "string" ||
    !/^[0-9a-f-]{36}$/i.test(input.sessionId) ||
    typeof input.key !== "string" ||
    !/^[a-f0-9]{64}$/.test(input.key)
  )
    throw Error("Invalid event.");
  const occurredAt = new Date(input.occurredAt);
  if (
    typeof input.occurredAt !== "string" ||
    !Number.isFinite(+occurredAt) ||
    +occurredAt > now + 60000 ||
    +occurredAt < now - 86400000
  )
    throw Error("Event outside ingestion window.");
  return {
    eventId: input.id,
    sessionId: input.sessionId,
    kind: input.kind,
    experiment:
      input.kind === "experience_impression" &&
      typeof input.experiment === "string" &&
      /^[a-f0-9-]{36}$/.test(input.experiment)
        ? input.experiment
        : null,
    variant:
      input.kind === "experience_impression" &&
      ["control", "treatment"].includes(input.variant)
        ? input.variant
        : null,
    placement: ["index", "product", "cart", "collection", "page"].includes(
      input.placement,
    )
      ? input.placement
      : null,
    occurredAt,
  };
}
