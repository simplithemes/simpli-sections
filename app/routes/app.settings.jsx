import {
  Form,
  useLoaderData,
  useActionData,
  Link,
  useLocation,
} from "react-router";
import { authenticate } from "../shopify.server";
import { categories } from "../adaptive/layout";
import { readConfig, writeConfig } from "../adaptive/config.server";
function guard() {
  if (process.env.SIMPLI_ADAPTIVE_ENABLED !== "true")
    throw new Response(null, { status: 404 });
}
export async function loader({ request }) {
  const { admin, session } = await authenticate.admin(request);
  guard();
  const [config, response] = await Promise.all([
    readConfig(admin, "brand"),
    admin.graphql(`#graphql
 query OnboardingCatalog{shop{name currencyCode primaryDomain{host}}
 products(first:5){nodes{title featuredImage{url} variants(first:1){nodes{title price}}}}
 collections(first:5){nodes{title}}}`),
  ]);
  const { data } = await response.json();
  const embed =
    "https://" +
    session.shop +
    "/admin/themes/current/editor?context=apps&activateAppId=" +
    encodeURIComponent(process.env.SHOPIFY_API_KEY + "/adaptive_runtime");
  return { embed, profile: config.draft || {}, digest: config.digest, ...data };
}
export async function action({ request }) {
  const { admin } = await authenticate.admin(request);
  guard();
  const form = await request.formData();
  const category = form.get("category"),
    accent = form.get("accent"),
    voice = form.get("voice");
  if (
    !categories.includes(category) ||
    typeof accent !== "string" ||
    !/^#[0-9a-f]{6}$/i.test(accent) ||
    typeof voice !== "string" ||
    voice.length > 400
  )
    return { message: "Invalid brand settings." };
  const config = await readConfig(admin, "brand");
  if ((config.digest || "") !== form.get("digest"))
    return { message: "Settings changed. Reload and try again." };
  const errors = await writeConfig(admin, "brand", config, {
    category,
    accent,
    voice,
  });
  return { message: errors[0]?.message || "Brand settings saved." };
}
export default function Settings() {
  const { embed, profile, digest, shop, products, collections } =
      useLoaderData(),
    result = useActionData(),
    { search } = useLocation();
  return (
    <s-page heading="Store setup">
      <s-section heading={shop.name}>
        <p>
          {shop.primaryDomain.host} · {shop.currencyCode}
        </p>
        <p>
          Catalog sample:{" "}
          {products.nodes.map((x) => x.title).join(", ") || "No products"}
        </p>
        <p>
          Collections:{" "}
          {collections.nodes.map((x) => x.title).join(", ") || "No collections"}
        </p>
      </s-section>
      <s-section heading="Brand configuration">
        <Form method="post">
          <input type="hidden" name="digest" value={digest || ""} />
          <label>
            Starting design{" "}
            <select name="category" defaultValue={profile.category}>
              {categories.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>{" "}
          <label>
            Accent{" "}
            <input
              type="color"
              name="accent"
              defaultValue={profile.accent || "#263e36"}
            />
          </label>{" "}
          <label>
            Brand voice{" "}
            <input name="voice" maxLength={400} defaultValue={profile.voice} />
          </label>{" "}
          <button>Save brand settings</button>
        </Form>
        <p role="status">{result?.message}</p>
      </s-section>
      <s-section heading="Activate your storefront">
        <ol>
          <li>
            <a href={embed} target="_top">
              Enable the personalization app embed
            </a>{" "}
            and save the theme.
          </li>
          <li>
            <Link to={"/app/builder" + search}>
              Select and customize a layout
            </Link>
            , then publish it.
          </li>
          <li>
            Use Add placement in theme editor, choose its position and save the
            theme. If the template is at its section limit, open an existing
            Apps section and choose Add block → Apps → Adaptive page.
          </li>
          <li>
            <Link to={"/app/analytics" + search}>Configure tracking</Link> to
            start measuring consented visits.
          </li>
        </ol>
      </s-section>
      <s-section heading="Privacy">
        <Link to={"/app/privacy" + search}>Customer data requests</Link>
      </s-section>
    </s-page>
  );
}
