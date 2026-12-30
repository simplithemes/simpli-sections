import { Link, useLoaderData, useLocation } from "react-router";
import { authenticate } from "../shopify.server";
import { categories } from "../adaptive/layout";
import { themes } from "../adaptive/designs";
const pages = ["index", "product", "collection", "cart", "page"];
export async function loader({ request, params }) {
  const { admin } = await authenticate.admin(request);
  if (
    process.env.SIMPLI_ADAPTIVE_ENABLED !== "true" ||
    !["templates", "personalization", "recommendations"].includes(params.module)
  )
    throw new Response(null, { status: 404 });
  const query =
    "query ManagedPages {currentAppInstallation{" +
    pages
      .map(
        (p) =>
          p +
          ':metafield(namespace:"simpli_adaptive",key:"' +
          p +
          '_draft"){value}',
      )
      .join(" ") +
    "}}";
  const result = await admin.graphql(query);
  const { currentAppInstallation } = (await result.json()).data;
  return {
    module: params.module,
    configured: pages.flatMap((page) => {
      const doc = JSON.parse(currentAppInstallation[page]?.value || "null");
      return (doc?.layout?.sections || []).map((s) => ({
        page,
        type: s.type,
        title: s.title,
        audience: s.audience,
      }));
    }),
  };
}
export default function Manage() {
  const data = useLoaderData(),
    location = useLocation();
  function link(page, extra = {}) {
    const params = new URLSearchParams(location.search);
    params.set("page", page);
    for (const [k, v] of Object.entries(extra)) params.set(k, v);
    return "/app/builder?" + params;
  }
  if (data.module === "templates")
    return (
      <s-page heading="Templates">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))",
            gap: 16,
            padding: 16,
          }}
        >
          {themes.map((theme, i) => (
            <article
              key={theme.name}
              style={{
                padding: "32px 20px",
                borderRadius: 10,
                background: theme.surface,
                color: theme.ink,
                fontFamily: theme.font,
                textAlign: theme.align,
              }}
            >
              <h2>{categories[i]}</h2>
              <Link
                style={{ color: "inherit" }}
                to={link("index", { design: String(i) })}
              >
                Customize template
              </Link>
            </article>
          ))}
        </div>
      </s-page>
    );
  const recommendations = data.module === "recommendations";
  const matches = data.configured.filter((s) =>
    recommendations
      ? [
          "Related products",
          "Complementary products",
          "Recently viewed",
        ].includes(s.type)
      : s.audience !== "All visitors",
  );
  return (
    <s-page
      heading={recommendations ? "Product recommendations" : "Personalization"}
    >
      <s-section
        heading={
          recommendations
            ? "Recommendation placements"
            : "Audience-specific content"
        }
      >
        {matches.length ? (
          matches.map((s, i) => (
            <p key={i}>
              <Link to={link(s.page)}>{s.title}</Link> · {s.type} · {s.page} ·{" "}
              {s.audience}
            </p>
          ))
        ) : (
          <p>No matching sections are configured in your drafts.</p>
        )}
        <Link
          to={
            recommendations
              ? link("product", { add: "Related products" })
              : link("index", { add: "Hero" })
          }
        >
          {recommendations
            ? "Add a recommendation placement"
            : "Add a personalized hero"}
        </Link>
      </s-section>
    </s-page>
  );
}
