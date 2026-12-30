import PropTypes from "prop-types";
import { entitlements } from "../adaptive/entitlements.server";
import { useState } from "react";
import { Form, useLoaderData, useActionData } from "react-router";
import { authenticate } from "../shopify.server";
import { readConfig, writeConfig } from "../adaptive/config.server";
import { fields, operators, validRule } from "../adaptive/audience-rules";
const guard = () => {
  if (process.env.SIMPLI_ADAPTIVE_ENABLED !== "true")
    throw new Response(null, { status: 404 });
};
export async function loader({ request }) {
  const { admin } = await authenticate.admin(request);
  guard();
  const config = await readConfig(admin, "audiences");
  return { items: config.draft?.items || [], digest: config.digest };
}
export async function action({ request }) {
  const { admin } = await authenticate.admin(request);
  guard();
  const config = await readConfig(admin, "audiences"),
    form = await request.formData();
  if (!(await entitlements(admin)).customAudiences)
    return {
      error: "Custom audiences require an enabled plan or staging pilot.",
    };
  if ((config.digest || "") !== form.get("digest"))
    return { error: "Audiences changed. Refresh before saving." };
  const name = String(form.get("name") || "").trim();
  if (!name || name.length > 40)
    return { error: "Choose an audience name of up to 40 characters." };
  let rule;
  try {
    rule = JSON.parse(form.get("rule"));
  } catch {
    return { error: "Invalid conditions." };
  }
  if (!validRule(rule))
    return { error: "Please check your audience conditions." };
  const items = [
    ...(config.draft?.items || []).filter((i) => i.name !== name),
    { name, rule },
  ];
  if (items.length > 30)
    return { error: "Maximum 30 custom audiences per store." };
  const errors = await writeConfig(admin, "audiences", config, { items });
  return { error: errors[0]?.message, message: "Audience saved." };
}
const condition = () => ({ field: "source", operator: "equals", value: "" });
function Rules({ rule, onChange }) {
  return rule.rules ? (
    <fieldset>
      <legend>Condition group</legend>
      <select
        aria-label="Group operator"
        value={rule.mode}
        onChange={(e) => onChange({ ...rule, mode: e.target.value })}
      >
        <option value="all">Match all</option>
        <option value="any">Match any</option>
      </select>
      {rule.rules.map((r, i) => (
        <div key={i}>
          <Rules
            rule={r}
            onChange={(next) =>
              onChange({
                ...rule,
                rules: rule.rules.map((v, j) => (j === i ? next : v)),
              })
            }
          />
          <button
            type="button"
            onClick={() =>
              onChange({ ...rule, rules: rule.rules.filter((_, j) => j !== i) })
            }
          >
            Remove
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          onChange({ ...rule, rules: [...rule.rules, condition()] })
        }
      >
        Add condition
      </button>
      <button
        type="button"
        onClick={() =>
          onChange({
            ...rule,
            rules: [...rule.rules, { mode: "any", rules: [condition()] }],
          })
        }
      >
        Add group
      </button>
    </fieldset>
  ) : (
    <>
      <select
        aria-label="Signal"
        value={rule.field}
        onChange={(e) => onChange({ ...rule, field: e.target.value })}
      >
        {fields.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      <select
        aria-label="Operator"
        value={rule.operator}
        onChange={(e) => onChange({ ...rule, operator: e.target.value })}
      >
        {operators.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      <input
        aria-label="Comparison value"
        value={rule.value}
        onChange={(e) => onChange({ ...rule, value: e.target.value })}
      />
    </>
  );
}
Rules.propTypes = {
  onChange: PropTypes.func.isRequired,
  rule: PropTypes.shape({
    mode: PropTypes.oneOf(["all", "any"]),
    rules: PropTypes.arrayOf(PropTypes.object),
    field: PropTypes.string,
    operator: PropTypes.string,
    value: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  }).isRequired,
};

export default function Audiences() {
  const { items, digest } = useLoaderData(),
    result = useActionData(),
    [name, setName] = useState(""),
    [rule, setRule] = useState({ mode: "all", rules: [condition()] });
  return (
    <s-page heading="Audiences">
      <s-section heading="Saved audiences">
        {items.map((i) => (
          <button
            key={i.name}
            onClick={() => {
              setName(i.name);
              setRule(i.rule);
            }}
          >
            {i.name}
          </button>
        ))}
        {!items.length && <p>Create a custom audience to target a section.</p>}
      </s-section>
      <s-section heading="Audience conditions">
        <Form method="post">
          <label>
            Name{" "}
            <input
              name="name"
              maxLength={40}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <Rules rule={rule} onChange={setRule} />
          <input name="digest" value={digest || ""} type="hidden" />
          <input name="rule" value={JSON.stringify(rule)} type="hidden" />
          <button>Save audience</button>
        </Form>
        <p role="status">{result?.error || result?.message}</p>
      </s-section>
    </s-page>
  );
}
