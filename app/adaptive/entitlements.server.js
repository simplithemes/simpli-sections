import { resolveEntitlements } from "./entitlements";
export async function entitlements(admin) {
  const response = await admin.graphql(`#graphql
   query AdaptiveEntitlements {currentAppInstallation{activeSubscriptions{name status}}}`);
  const { data } = await response.json();
  const requested = Number(process.env.SIMPLI_AI_MONTHLY_JOBS || 0);
  const aiCap =
    Number.isSafeInteger(requested) && requested >= 0 ? requested : 0;
  return resolveEntitlements(data.currentAppInstallation.activeSubscriptions, {
    aiCap,
    pilot: process.env.SIMPLI_STAGING_PILOT === "true",
    mapping: JSON.parse(process.env.SIMPLI_PLAN_MAPPING || "{}"),
  });
}
