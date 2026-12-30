import { Form, useSearchParams } from "react-router";
export function ReportFilter() {
  const [params] = useSearchParams();
  return (
    <Form method="get">
      <label>
        Period (UTC){" "}
        <select name="period" defaultValue={params.get("period") || "7"}>
          {Object.entries({
            today: "Today",
            yesterday: "Yesterday",
            7: "Last 7 days",
            30: "Last 30 days",
            90: "Last 90 days",
            custom: "Custom dates",
          }).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>{" "}
      <label>
        From{" "}
        <input
          type="date"
          name="from"
          defaultValue={params.get("from") || ""}
        />
      </label>{" "}
      <label>
        Through{" "}
        <input type="date" name="to" defaultValue={params.get("to") || ""} />
      </label>
      {["host", "shop", "embedded"].map(
        (k) =>
          params.has(k) && (
            <input key={k} type="hidden" name={k} value={params.get(k)} />
          ),
      )}{" "}
      <button>Apply</button>
    </Form>
  );
}
