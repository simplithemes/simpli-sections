import { Link, useLoaderData } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
export async function loader({ request }) {
  const { session } = await authenticate.admin(request),
    shop = session.shop;
  const id = new URL(request.url).searchParams.get("request");
  if (id) {
    const record = await db.privacyExport.findUnique({
      where: { shop_requestId: { shop, requestId: id } },
    });
    if (!record) throw new Response(null, { status: 404 });
    const { events, receipts } = JSON.parse(record.report);
    return { id, events, receipts };
  }
  return {
    requests: await db.privacyExport.findMany({
      where: { shop },
      select: { requestId: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    }),
  };
}
export default function Privacy() {
  const data = useLoaderData();
  return (
    <s-page heading="Customer data requests">
      <s-section
        heading={data.id ? "Request " + data.id : "Reports for this store"}
      >
        {data.id ? (
          <>
            <p>
              Share this report with the verified requester through your store’s
              established privacy channel.
            </p>
            <pre>
              {JSON.stringify(
                { events: data.events, receipts: data.receipts },
                null,
                2,
              )}
            </pre>
          </>
        ) : data.requests.length ? (
          data.requests.map((r) => (
            <p key={r.requestId}>
              <Link to={"?request=" + encodeURIComponent(r.requestId)}>
                Request {r.requestId}
              </Link>
            </p>
          ))
        ) : (
          <p>No data requests are awaiting delivery.</p>
        )}
      </s-section>
    </s-page>
  );
}
