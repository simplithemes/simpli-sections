// Also imported by the admin validator and rule tests. This asset has no side effects.
export const fields = [
  "visit",
  "source",
  "medium",
  "campaign",
  "device",
  "language",
  "product",
  "referrer",
  "views",
];
export const operators = [
  "equals",
  "notEquals",
  "contains",
  "notContains",
  "greater",
  "less",
  "between",
  "exists",
  "missing",
  "oneOf",
];
export function evaluate(rule, signals) {
  if (rule.rules)
    return rule.mode === "all"
      ? rule.rules.every((r) => evaluate(r, signals))
      : rule.rules.some((r) => evaluate(r, signals));
  const actual = signals[rule.field],
    known = actual !== undefined && actual !== null && actual !== "";
  if (rule.operator === "missing") return !known;
  if (rule.operator === "exists") return known;
  if (!known) return false;
  const text = String(actual).toLowerCase(),
    target = rule.value.toLowerCase();
  const values = target.split(",").map((x) => x.trim());
  switch (rule.operator) {
    case "equals":
      return text === target;
    case "notEquals":
      return text !== target;
    case "contains":
      return text.includes(target);
    case "notContains":
      return !text.includes(target);
    case "oneOf":
      return values.includes(text);
    case "greater":
      return Number(actual) > Number(target);
    case "less":
      return Number(actual) < Number(target);
    case "between":
      return (
        Number(actual) >= Number(values[0]) &&
        Number(actual) <= Number(values[1])
      );
    default:
      return false;
  }
}
export function validRule(rule, depth = 0) {
  if (!rule || depth > 3) return false;
  if (rule.rules)
    return (
      ["all", "any"].includes(rule.mode) &&
      Array.isArray(rule.rules) &&
      rule.rules.length > 0 &&
      rule.rules.length <= 8 &&
      rule.rules.every((r) => validRule(r, depth + 1))
    );
  if (
    !fields.includes(rule.field) ||
    !operators.includes(rule.operator) ||
    typeof rule.value !== "string" ||
    rule.value.length > 100
  )
    return false;
  if (["exists", "missing"].includes(rule.operator)) return true;
  if (!rule.value.trim()) return false;
  if (["greater", "less", "between"].includes(rule.operator)) {
    const parts = rule.value.split(",");
    return (
      parts.length === (rule.operator === "between" ? 2 : 1) &&
      parts.every((v) => v.trim() && Number.isFinite(Number(v)))
    );
  }
  return true;
}

export function assignVariant(seed, experiment) {
  let value = 2166136261;
  for (const character of seed + "|" + experiment)
    value = Math.imul(value ^ character.charCodeAt(0), 16777619);
  return value >>> 0 < 2147483648 ? "control" : "treatment";
}
