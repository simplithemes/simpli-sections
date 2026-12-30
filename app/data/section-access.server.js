export const UNLIMITED_PLAN_NAME = "Simpli Sections — Unlimited Access";
const marker = "__all_access__";

export async function readSectionAccess(admin) {
  const response = await admin.graphql(`#graphql
    query SectionAccess {
      shop {
        id
        myshopifyDomain
        metafield(namespace: "simpli_sections", key: "unlocked_sections") {
          value
          compareDigest
        }
      }
      currentAppInstallation { activeSubscriptions { id name status test } }
    }
  `);
  const result = await response.json();
  const shop = result.data?.shop;
  const activeSubscriptions =
    result.data?.currentAppInstallation?.activeSubscriptions;
  if (
    result.errors?.length ||
    !shop?.id ||
    !Array.isArray(activeSubscriptions) ||
    !Object.hasOwn(shop, "metafield") ||
    (shop.metafield &&
      (typeof shop.metafield.value !== "string" ||
        !shop.metafield.compareDigest))
  ) {
    throw new Error(
      "Shopify could not confirm section access. Reload to try again.",
    );
  }
  const unlocked = (shop.metafield?.value ?? "")
    .split(",")
    .map((handle) => handle.trim())
    .filter(Boolean);
  // The original library recognizes historical plan names containing "Unlimited".
  const hasActiveSubscription = activeSubscriptions.some(
    (sub) =>
      sub?.status?.trim().toUpperCase() === "ACTIVE" &&
      sub.name?.toLowerCase().includes("unlimited"),
  );
  return {
    shop: shop.myshopifyDomain,
    shopId: shop.id,
    digest: shop.metafield?.compareDigest ?? null,
    unlocked,
    activeSubscriptions,
    hasActiveSubscription,
    hasUnlimitedPlan: hasActiveSubscription || unlocked.includes(marker),
  };
}

export async function reconcileSectionAccess(admin) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const access = await readSectionAccess(admin);
    const { hasActiveSubscription, unlocked } = access;
    const handles = new Set(unlocked);
    const changed = handles.has(marker) !== hasActiveSubscription;
    if (hasActiveSubscription) handles.add(marker);
    else handles.delete(marker);
    access.unlocked = [...handles].sort();
    access.hasUnlimitedPlan = hasActiveSubscription;
    if (!changed) return access;

    const response = await admin.graphql(
      `#graphql
      mutation SyncSectionAccess($fields: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $fields) { userErrors { code message } }
      }
    `,
      {
        variables: {
          fields: [
            {
              ownerId: access.shopId,
              namespace: "simpli_sections",
              key: "unlocked_sections",
              // A delimiter encodes zero handles in the legacy CSV without a blank metafield value.
              type: "single_line_text_field",
              value: access.unlocked.join(",") || ",",
              compareDigest: access.digest,
            },
          ],
        },
      },
    );
    const result = await response.json();
    const errors = result.data?.metafieldsSet?.userErrors;
    if (!result.errors?.length && Array.isArray(errors)) {
      if (!errors.length) return access;
      if (
        attempt === 0 &&
        errors.every((error) => error.code === "STALE_OBJECT")
      )
        continue;
    }
    throw new Error(
      "Shopify could not update section access. Reload to try again.",
    );
  }
}
