import { Link, useLoaderData, useLocation } from "react-router";
import { authenticate } from "../shopify.server";
import { wilson } from "../adaptive/reporting";
import db from "../db.server";
export async function loader({ request }) {
  const { session } = await authenticate.admin(request);
  if (process.env.SIMPLI_ADAPTIVE_ENABLED !== "true")
    throw new Response(null, { status: 404 });
  const rows = await db.$queryRaw`
   WITH exposure AS (
    SELECT experiment,sessionId,MIN(variant) AS variant,MIN(occurredAt) AS firstSeen
    FROM VisitorEvent WHERE shop=${session.shop} AND kind='experience_impression'
    AND experiment IS NOT NULL AND variant IS NOT NULL
    GROUP BY experiment,sessionId HAVING COUNT(DISTINCT variant)=1
   ) SELECT experiment,variant,COUNT(*) AS sessions,SUM(EXISTS(
    SELECT 1 FROM VisitorEvent AS c WHERE c.shop=${session.shop}
    AND c.sessionId=exposure.sessionId AND c.kind='checkout_completed'
    AND c.occurredAt>=exposure.firstSeen
   )) AS purchases FROM exposure GROUP BY experiment,variant ORDER BY experiment,variant`;
  return rows.map((x) => ({
    ...x,
    sessions: Number(x.sessions),
    purchases: Number(x.purchases),
  }));
}
export default function Experiments() {
  const rows = useLoaderData(),
    { search } = useLocation();
  return (
    <s-page heading="A/B testing">
      <s-section heading="Hero heading experiments">
        <p>
          Set a second hero heading in the builder and publish to start a 50/50
          test. Each publication starts a new cohort.
        </p>
        <Link to={"/app/builder" + search}>Configure a test</Link>
      </s-section>
      <s-section heading="Observed results">
        {rows.length ? (
          <table>
            <thead>
              <tr>
                {[
                  "Experiment",
                  "Variant",
                  "Exposed sessions",
                  "Sessions with a later checkout completion",
                  "Observed conversion",
                  "95% Wilson interval",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => (
                <tr key={x.experiment + x.variant}>
                  <td>{x.experiment}</td>
                  <td>{x.variant}</td>
                  <td>{x.sessions}</td>
                  <td>{x.purchases}</td>
                  <td>{((100 * x.purchases) / x.sessions).toFixed(1)}%</td>
                  <td>
                    {wilson(x.purchases, x.sessions)
                      .map((v) => (100 * v).toFixed(1) + "%")
                      .join(" – ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>No experiment exposures have been recorded.</p>
        )}
      </s-section>
    </s-page>
  );
}
