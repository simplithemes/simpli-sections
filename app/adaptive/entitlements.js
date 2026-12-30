export const tiers = Object.freeze({
  starter: {
    sessions: 10000,
    customAudiences: false,
    experiments: false,
    aiJobs: 0,
  },
  growth: {
    sessions: 50000,
    customAudiences: true,
    experiments: true,
    aiJobs: 10,
  },
  scale: {
    sessions: 200000,
    customAudiences: true,
    experiments: true,
    aiJobs: 50,
  },
});
export function resolveEntitlements(subscriptions, settings = {}) {
  const active = new Set(
    subscriptions.filter((x) => x.status === "ACTIVE").map((x) => x.name),
  );
  let selected = null;
  for (const tier of ["scale", "growth", "starter"]) {
    if ((settings.mapping?.[tier] || []).some((name) => active.has(name))) {
      selected = tier;
      break;
    }
  }
  // Staging pilots require an explicit operator opt-in, including a hard job cap.
  if (!selected)
    return {
      tier: "legacy",
      sessions: settings.pilot ? 10000 : 0,
      customAudiences: !!settings.pilot,
      experiments: !!settings.pilot,
      aiJobs: settings.pilot ? settings.aiCap : 0,
    };
  return {
    tier: selected,
    ...tiers[selected],
    aiJobs: Math.min(tiers[selected].aiJobs, settings.aiCap),
  };
}
