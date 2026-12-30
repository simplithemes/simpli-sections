import { redirect, Link, useLoaderData, useLocation } from "react-router";
import { readFunnel } from "../adaptive/reporting.server";
import { reportingWindow } from "../adaptive/reporting";
import { ReportFilter } from "../adaptive/report-filter";
import { authenticate } from "../shopify.server";
export async function loader({ request }) {
  const { admin, session } = await authenticate.admin(request);
  if (process.env.SIMPLI_ADAPTIVE_ENABLED !== "true")
    return redirect("/app/sections" + new URL(request.url).search);
  const response = await admin.graphql(`#graphql
    query AdaptiveOverview {
      shop { name currencyCode primaryDomain {host} }
      currentAppInstallation {
        home: metafield(namespace:"simpli_adaptive",key:"index_live"){value}
        product: metafield(namespace:"simpli_adaptive",key:"product_live"){value}
        collection: metafield(namespace:"simpli_adaptive",key:"collection_live"){value}
        cart: metafield(namespace:"simpli_adaptive",key:"cart_live"){value}
        page: metafield(namespace:"simpli_adaptive",key:"page_live"){value}
        activeSubscriptions {name status}
      }
    }`);
  const { data } = await response.json();
  const { home, product, collection, cart, page, activeSubscriptions } =
    data.currentAppInstallation;
  const published = [home, product, collection, cart, page].filter(
    (field) => field && JSON.parse(field.value).enabled,
  ).length;
  let range;
  try {
    range = reportingWindow(new URL(request.url).searchParams);
  } catch (e) {
    throw new Response(e.message, { status: 400 });
  }
  const funnel = await readFunnel(session.shop, range.start, range.end);
  return {
    funnel,
    shop: data.shop,
    published,
    plans: activeSubscriptions
      .filter((x) => x.status === "ACTIVE")
      .map((x) => x.name),
  };
}
export default function Overview() {
  const { funnel, shop, published, plans } = useLoaderData();
  const { search } = useLocation();
  return (
    <s-page heading="Storefront overview">
      <s-section heading={shop.name}>
        <p>
          {shop.primaryDomain.host} · {shop.currencyCode}
        </p>
        <p>Published page layouts: {published}</p>
        <p>Active subscriptions: {plans.join(", ") || "None"}</p>
        <Link to={"/app/settings" + search}>Set up store and brand</Link> ·{" "}
        <Link to={"/app/builder" + search}>Open storefront builder</Link>
      </s-section>
      <s-section heading="Visitor analytics">
        <ReportFilter />
        {funnel.sessions ? (
          <dl>
            {Object.entries({
              "Tracked sessions": funnel.sessions,
              "Sessions with a placement impression": funnel.exposed,
              "Product-view sessions": funnel.productViews,
              "Add-to-cart rate":
                ((100 * funnel.carts) / funnel.sessions).toFixed(1) + "%",
              "Checkout-start sessions": funnel.checkouts,
              "Observed conversion rate":
                ((100 * funnel.completed) / funnel.sessions).toFixed(1) + "%",
            }).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p>No sessions recorded in this period.</p>
        )}
        <Link to={"/app/analytics" + search}>
          View tracked sessions and storefront events
        </Link>
      </s-section>
      <s-section heading="Section library">
        <Link to={"/app/sections" + search}>Browse existing sections</Link>
      </s-section>
    </s-page>
  );
}
