export function reportingWindow(params, now = new Date()) {
  const mode = params.get("period") || "7";
  const midnight = new Date(now);
  midnight.setUTCHours(0, 0, 0, 0);
  const day = 86400000;
  if (mode === "today")
    return { start: midnight, end: new Date(+midnight + day), mode };
  if (mode === "yesterday")
    return { start: new Date(+midnight - day), end: midnight, mode };
  if (mode === "custom") {
    const get = (k) => {
      const raw = params.get(k);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(raw || "")) return NaN;
      const d = new Date(raw + "T00:00:00Z");
      return Number.isFinite(+d) && d.toISOString().slice(0, 10) === raw
        ? +d
        : NaN;
    };
    const start = get("from"),
      end = get("to") + day;
    if (!Number.isFinite(start + end) || start >= end || end - start > 90 * day)
      throw Error("Select a valid date range of up to 90 days.");
    return { start: new Date(start), end: new Date(end), mode };
  }
  const days = ["7", "30", "90"].includes(mode) ? Number(mode) : 7;
  return {
    start: new Date(+midnight - (days - 1) * day),
    end: new Date(+midnight + day),
    mode: String(days),
  };
}
export function wilson(successes, total) {
  if (!total) return null;
  const z = 1.959964,
    p = successes / total,
    d = 1 + (z * z) / total;
  const center = (p + (z * z) / (2 * total)) / d,
    half =
      (z * Math.sqrt((p * (1 - p)) / total + (z * z) / (4 * total * total))) /
      d;
  return [Math.max(0, center - half), Math.min(1, center + half)];
}
