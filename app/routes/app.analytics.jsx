import { entitlements } from "../adaptive/entitlements.server";
import { randomBytes } from "node:crypto";
import { Form, useLoaderData, useActionData } from "react-router";
import { authenticate } from "../shopify.server";
import { summarizeReceipts } from "../adaptive/orders.server";
import { readFunnel } from "../adaptive/reporting.server";
import { reportingWindow } from "../adaptive/reporting";
import { ReportFilter } from "../adaptive/report-filter";
import db from "../db.server";
function guard() {
  if (process.env.SIMPLI_ADAPTIVE_ENABLED !== "true")
    throw new Response(null, { status: 404 });
}
export async function loader({ request }) {
  const { session } = await authenticate.admin(request);
  guard();
  let range;
  try {
    range = reportingWindow(new URL(request.url).searchParams);
  } catch (error) {
    throw new Response(error.message, { status: 400 });
  }
  const where = {
    shop: session.shop,
    occurredAt: { gte: range.start, lt: range.end },
  };
  const [tracking, counts, funnel] = await Promise.all([
    db.trackingInstallation.findUnique({
      where: { shop: session.shop },
      select: { enabled: true, sessionLimit: true },
    }),
    db.visitorEvent.groupBy({ by: ["kind"], where, _count: true }),
    readFunnel(session.shop, range.start, range.end),
  ]);
  const receipts = await summarizeReceipts(
    db,
    session.shop,
    range.start,
    range.end,
  );
  return {
    receipts: receipts.map((r) => ({
      currency: r.currency,
      amount: Number(r.amount),
      orders: Number(r.orders),
    })),
    used: await db.meteredSession.count({
      where: {
        shop: session.shop,
        period: new Date().toISOString().slice(0, 7),
      },
    }),
    limit: tracking?.sessionLimit || 0,
    enabled: !!tracking?.enabled,
    counts,
    sessions: funnel.sessions,
  };
}
export async function action({ request }) {
  const { admin, session } = await authenticate.admin(request);
  guard();
  const intent = (await request.formData()).get("intent");
  if (intent === "disable") {
    await db.trackingInstallation.updateMany({
      where: { shop: session.shop },
      data: { enabled: false },
    });
    return { message: "Event ingestion disabled." };
  }
  if (intent !== "enable") throw new Response(null, { status: 400 });
  const access = await entitlements(admin);
  if (!access.sessions)
    return {
      message: "Enable a plan or staging pilot before activating analytics.",
    };
  const row = await db.trackingInstallation.upsert({
    where: { shop: session.shop },
    create: { shop: session.shop, key: randomBytes(32).toString("hex") },
    update: {},
  });
  const response = await admin
    .graphql(
      `#graphql
    query CurrentPixel { webPixel { id } }`,
    )
    .catch((error) => {
      const errors = error.body?.errors?.graphQLErrors;
      const missing = (entry) =>
        entry.extensions?.code === "NO_WEB_PIXEL_FOUND" ||
        entry.message === "No web pixel was found for this app.";
      if (errors?.length ? errors.every(missing) : missing(error))
        return null;
      throw error;
    });
  const pixel = response && (await response.json()).data?.webPixel;
  const settings = {
    endpoint: new URL("/events", process.env.SHOPIFY_APP_URL).href,
    attribution: process.env.SIMPLI_ORDER_ATTRIBUTION === "true" ? "on" : "off",
    key: row.key,
  };
  const result = pixel
    ? await admin.graphql(
        `#graphql
    mutation ConfigurePixel($id:ID!,$pixel:WebPixelInput!){webPixelUpdate(id:$id,webPixel:$pixel){userErrors{message}}}`,
        { variables: { id: pixel.id, pixel: { settings } } },
      )
    : await admin.graphql(
        `#graphql
    mutation ActivatePixel($pixel:WebPixelInput!){webPixelCreate(webPixel:$pixel){userErrors{message}}}`,
        { variables: { pixel: { settings } } },
      );
  const errors = Object.values((await result.json()).data)[0].userErrors;
  if (errors.length) return { message: errors.map((e) => e.message).join(" ") };
  await db.trackingInstallation.update({
    where: { shop: session.shop },
    data: { enabled: true, sessionLimit: access.sessions },
  });
  return { message: "Tracking enabled." };
}
export default function Analytics() {
  const { used, limit, receipts, enabled, counts, sessions } = useLoaderData();
  const result = useActionData();
  return (
    <s-page heading="Storefront analytics">
      <s-section heading="Tracking">
        {enabled && (
          <p>
            This month: {used} of {limit} tracked sessions.{" "}
            {used >= limit ? "Additional sessions will resume next month." : ""}
          </p>
        )}
        <Form method="post">
          <button name="intent" value={enabled ? "disable" : "enable"}>
            {enabled ? "Disable ingestion" : "Activate Shopify pixel"}
          </button>
        </Form>
        <p role="status">{result?.message}</p>
      </s-section>
      <s-section heading="Recorded events">
        <ReportFilter />
        {counts.length ? (
          <>
            <p>Tracked sessions: {sessions}</p>
            <table>
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Count</th>
                </tr>
              </thead>
              <tbody>
                {counts.map((c) => (
                  <tr key={c.kind}>
                    <td>{c.kind}</td>
                    <td>{c._count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : (
          <p>No events recorded in this period.</p>
        )}
      </s-section>
      <s-section heading="Net receipts from exposed sessions">
        {receipts.length ? (
          receipts.map((r) => (
            <p key={r.currency}>
              {r.currency} {r.amount} across {r.orders} matched orders
            </p>
          ))
        ) : (
          <p>No matched order receipts in this period.</p>
        )}
      </s-section>
    </s-page>
  );
}
