import { demoNames, makeDemo } from "../adaptive/demos";
import { entitlements } from "../adaptive/entitlements.server";
import { randomUUID } from "node:crypto";
import { useState, useEffect } from "react";
import {
  Form,
  useLoaderData,
  useActionData,
  useNavigation,
  Link,
  useLocation,
} from "react-router";
import { authenticate } from "../shopify.server";
import { readConfig, writeConfig } from "../adaptive/config.server";
import {
  audiences,
  categories,
  sectionTypes,
  template,
  validateLayout,
} from "../adaptive/layout";
import "../adaptive/builder.css";

function target(request) {
  if (process.env.SIMPLI_ADAPTIVE_ENABLED !== "true")
    throw new Response("Builder disabled", { status: 404 });
  const requested = new URL(request.url).searchParams.get("page");
  return ["index", "product", "collection", "cart", "page"].includes(requested)
    ? requested
    : "index";
}
export async function loader({ request }) {
  const { admin, session } = await authenticate.admin(request);
  const page = target(request);
  const [config, brand, segments] = await Promise.all([
    readConfig(admin, page),
    readConfig(admin, "brand"),
    readConfig(admin, "audiences"),
  ]);
  const catalogResponse = await admin.graphql(`#graphql
    query BuilderCatalog {products(first:40){nodes{handle title featuredImage{url}}} collections(first:40){nodes{handle title image{url}}}}`);
  const { data: catalog } = await catalogResponse.json();
  const starting = template(
    Math.max(0, categories.indexOf(brand.draft?.category)),
  );
  if (brand.draft?.accent) starting.accent = brand.draft.accent;
  const query = new URLSearchParams({
    template: page,
    addAppBlockId: process.env.SHOPIFY_API_KEY + "/adaptive_page",
    target: "newAppsSection",
  });
  const params = new URL(request.url).searchParams;
  const design = params.get("design"),
    addition = params.get("add");
  const chosen =
    categories[Number(design)] && design !== null
      ? template(Number(design))
      : null;
  const initial = chosen || config.draft?.layout || starting;
  const add = sectionTypes.includes(addition) && initial.sections.length < 24;
  const editorLayout = add
    ? {
        ...initial,
        sections: [
          ...initial.sections,
          {
            ...template(0).sections[0],
            type: addition,
            title: addition,
            audience:
              addition === "Hero" ? "Returning visitors" : "All visitors",
          },
        ],
      }
    : initial;
  return {
    editorLayout,
    shop: session.shop,
    requested: !!(chosen || add),
    selectedIndex: add ? editorLayout.sections.length - 1 : 0,
    page,
    catalog,
    custom: segments.draft?.items || [],
    starting,
    draft: config.draft,
    digest: config.digest,
    enabled: !!config.live?.enabled,
    activate:
      "https://" + session.shop + "/admin/themes/current/editor?" + query,
  };
}
export async function action({ request }) {
  const { admin } = await authenticate.admin(request);
  const page = target(request);
  const form = await request.formData();
  const config = await readConfig(admin, page);
  if ((config.digest || "") !== form.get("digest"))
    return { error: "Another editor saved changes. Reload before saving." };
  const intent = form.get("intent");
  if (!["save", "publish", "disable", "rollback"].includes(intent))
    return { error: "Unknown action." };
  if (intent === "disable") {
    const errors = await writeConfig(
      admin,
      page,
      config,
      config.draft || {
        layout: config.live?.layout || template(0),
        history: [],
      },
      { ...config.live, enabled: false },
    );
    return errors.length
      ? { error: errors[0].message }
      : { message: "Placement disabled." };
  }
  let layout;
  try {
    const raw = form.get("layout");
    if (typeof raw !== "string" || raw.length > 50000)
      throw Error("Layout too large.");
    layout = validateLayout(JSON.parse(raw));
  } catch (err) {
    return { error: err.message };
  }
  let history = config.draft?.history || [];
  let live;
  if (intent === "rollback") {
    if (!history.length) return { error: "No prior publication available." };
    layout = validateLayout(history.at(-1));
    history = history.slice(0, -1);
    live = {
      enabled: true,
      layout,
      experimentId: layout.experiment ? randomUUID() : null,
    };
  }
  if (intent === "publish") {
    const access = await entitlements(admin);
    if (layout.experiment && !access.experiments)
      return {
        error: "Experimentation requires an enabled plan or staging pilot.",
      };
    if (layout.sections.some((s) => s.rule) && !access.customAudiences)
      return {
        error: "Custom audiences require an enabled plan or staging pilot.",
      };
    if (config.live?.layout)
      history = [...history, config.live.layout].slice(-5);
    live = {
      enabled: true,
      layout,
      experimentId: layout.experiment ? randomUUID() : null,
    };
  }

  const errors = await writeConfig(
    admin,
    page,
    config,
    { layout, history },
    live,
  );
  return errors.length
    ? { error: errors[0].message }
    : {
        message: {
          save: "Draft saved.",
          publish: "Published.",
          disable: "Placement disabled.",
          rollback: "Previous publication restored.",
        }[intent],
      };
}
export default function Builder() {
  const data = useLoaderData();
  return (
    <Editor
      key={
        data.page +
        data.digest +
        (data.requested ? JSON.stringify(data.editorLayout) : "")
      }
    />
  );
}
function Editor() {
  const data = useLoaderData();
  const [layout, replaceLayout] = useState(data.editorLayout);
  const [restored, setRestored] = useState(false);
  const draftKey = "simpli:editor:" + data.shop + ":" + data.page;
  useEffect(() => {
    try {
      const cached = JSON.parse(sessionStorage.getItem(draftKey) || "null");
      if (
        !data.requested &&
        cached &&
        cached.digest === data.digest &&
        cached.layout?.version === 1
      )
        replaceLayout(cached.layout);
    } catch {
      /* Storage can be disabled in the embedded admin. */
    }
    setRestored(true);
  }, [draftKey, data.digest, data.requested]);
  useEffect(() => {
    if (!restored) return;
    const timer = setTimeout(() => {
      try {
        sessionStorage.setItem(
          draftKey,
          JSON.stringify({ digest: data.digest, layout }),
        );
      } catch {
        /* Manual saving remains available. */
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [restored, draftKey, data.digest, layout]);
  const [before, storeBefore] = useState([]),
    [after, storeAfter] = useState([]);
  function setLayout(next) {
    storeBefore([...before.slice(-39), layout]);
    storeAfter([]);
    replaceLayout(next);
  }
  function undo() {
    if (before.length) {
      storeAfter([layout, ...after]);
      replaceLayout(before.at(-1));
      storeBefore(before.slice(0, -1));
    }
  }
  function redo() {
    if (after.length) {
      storeBefore([...before, layout]);
      replaceLayout(after[0]);
      storeAfter(after.slice(1));
    }
  }
  const [index, select] = useState(data.selectedIndex);
  const [width, setWidth] = useState("100%");
  const [audience, setAudience] = useState("All visitors");
  const location = useLocation();
  const response = useActionData();
  const busy = useNavigation().state !== "idle";
  const sections = layout.sections;
  const selected = sections[index];
  const targets = [
    ...new Set([
      ...audiences,
      ...data.custom.map((i) => "Audience: " + i.name),
      ...sections.map((s) => s.audience),
    ]),
  ];
  function change(sections) {
    setLayout({ ...layout, sections });
  }
  function update(values) {
    change(sections.map((s, i) => (i === index ? { ...s, ...values } : s)));
  }
  function move(from, to) {
    if (from < 0 || from >= sections.length || to < 0 || to >= sections.length)
      return;
    const next = [...sections];
    next.splice(to, 0, next.splice(from, 1)[0]);
    change(next);
    select(to);
  }
  const nextPage = new URLSearchParams(location.search);
  nextPage.delete("design");
  nextPage.delete("add");
  const saveParams = new URLSearchParams(nextPage);
  saveParams.set("page", data.page);
  nextPage.set("page", data.page === "index" ? "product" : "index");
  return (
    <main className="adaptive">
      <h1>
        {
          {
            index: "Homepage",
            product: "Product page",
            collection: "Collection page",
            cart: "Cart",
            page: "Landing page",
          }[data.page]
        }{" "}
        builder
      </h1>
      <p>
        {data.enabled ? "Published" : "Unpublished"} ·{" "}
        {["index", "product", "collection", "cart", "page"]
          .filter((p) => p !== data.page)
          .map((p) => {
            const q = new URLSearchParams(nextPage);
            q.set("page", p);
            return (
              <Link key={p} style={{ marginRight: 8 }} to={"?" + q}>
                {p === "index" ? "Homepage" : p}
              </Link>
            );
          })}{" "}
        ·{" "}
        <a target="_top" href={data.activate}>
          Add placement in theme editor
        </a>
      </p>
      <button disabled={!before.length} onClick={undo}>
        Undo
      </button>{" "}
      <button disabled={!after.length} onClick={redo}>
        Redo
      </button>
      <div className="workspace">
        <aside>
          <h2>Structure</h2>
          <label>
            Apply template
            <select
              value=""
              onChange={(e) => {
                setLayout(template(Number(e.target.value)));
                select(0);
              }}
            >
              <option value="" disabled>
                Select a design
              </option>
              {categories.map((x, i) => (
                <option key={x} value={i}>
                  {x}
                </option>
              ))}
            </select>
          </label>
          <label>
            Load a test example
            <select
              value=""
              onChange={(e) => {
                setLayout(
                  makeDemo(Number(e.target.value), data.catalog.products.nodes),
                );
                select(0);
              }}
            >
              <option value="" disabled>
                Choose test configuration
              </option>
              {demoNames.map((name, i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          {sections.map((s, i) => (
            <button
              key={i}
              aria-pressed={index === i}
              draggable
              onDragStart={(e) =>
                e.dataTransfer.setData("text/plain", String(i))
              }
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) =>
                move(Number(e.dataTransfer.getData("text/plain")), i)
              }
              onClick={() => select(i)}
            >
              {i + 1}. {s.title}
            </button>
          ))}
          <button
            disabled={sections.length >= 24}
            onClick={() => {
              change([
                ...sections,
                {
                  ...template(0).sections[0],
                  type: "Story",
                  title: "New section",
                },
              ]);
              select(sections.length);
            }}
          >
            Add section
          </button>
        </aside>
        <article>
          <h2>Layout preview</h2>
          <label>
            Viewport
            <select value={width} onChange={(e) => setWidth(e.target.value)}>
              {["100%", "768px", "375px"].map((w, i) => (
                <option value={w} key={w}>
                  {["Desktop", "Tablet", "Mobile"][i]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Audience
            <select
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
            >
              {targets.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <div
            style={{
              background: layout.tokens?.surface,
              color: layout.tokens?.ink,
              fontFamily: layout.tokens?.font,
              textAlign: layout.tokens?.align,
              width,
              maxWidth: "100%",
              margin: "auto",
            }}
          >
            {sections.map(
              (s, i) =>
                (s.audience === "All visitors" || s.audience === audience) && (
                  <section
                    key={i}
                    style={{ borderTop: "4px solid " + layout.accent }}
                    tabIndex={0}
                    role="button"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        select(i);
                      }
                    }}
                    onClick={() => select(i)}
                  >
                    <small>{s.type}</small>
                    <h3>{s.title}</h3>
                    <p>{s.body}</p>
                    {["Products", "Collection", "Hero"].includes(s.type) &&
                      (s.type === "Collection"
                        ? data.catalog.collections.nodes
                        : data.catalog.products.nodes
                      )
                        .filter((item) =>
                          s.handle
                            ? item.handle === s.handle
                            : s.type !== "Hero",
                        )
                        .slice(0, 4)
                        .map((item) => (
                          <span
                            key={item.handle}
                            style={{ display: "inline-block", margin: 6 }}
                          >
                            {(item.featuredImage || item.image) && (
                              <img
                                width="80"
                                height="80"
                                style={{ objectFit: "cover" }}
                                src={(item.featuredImage || item.image).url}
                                alt=""
                              />
                            )}
                            {item.title}
                          </span>
                        ))}
                    {s.cta && <strong>{s.cta}</strong>}
                  </section>
                ),
            )}
          </div>
        </article>
        <aside>
          <h2>Section settings</h2>
          {selected && (
            <>
              <label>
                Type
                <select
                  value={selected.type}
                  onChange={(e) => update({ type: e.target.value, handle: "" })}
                >
                  {sectionTypes.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                Heading
                <input
                  maxLength={120}
                  value={selected.title}
                  onChange={(e) => update({ title: e.target.value })}
                />
              </label>
              <label>
                Content
                <textarea
                  maxLength={1200}
                  value={selected.body}
                  onChange={(e) => update({ body: e.target.value })}
                />
              </label>
              {["Products", "Hero", "Collection"].includes(selected.type) && (
                <label>
                  Catalog selection
                  <select
                    value={selected.handle || ""}
                    onChange={(e) => update({ handle: e.target.value })}
                  >
                    <option value="">Automatic</option>
                    {(selected.type === "Collection"
                      ? data.catalog.collections.nodes
                      : data.catalog.products.nodes
                    ).map((item) => (
                      <option value={item.handle} key={item.handle}>
                        {item.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Button label
                <input
                  maxLength={50}
                  value={selected.cta || ""}
                  onChange={(e) => update({ cta: e.target.value })}
                />
              </label>
              <label>
                Store path
                <input
                  value={selected.destination || ""}
                  onChange={(e) => update({ destination: e.target.value })}
                />
              </label>
              <label>
                Show to
                <select
                  value={selected.audience}
                  onChange={(e) =>
                    update({
                      audience: e.target.value,
                      rule: data.custom.find(
                        (i) => "Audience: " + i.name === e.target.value,
                      )?.rule,
                    })
                  }
                >
                  {targets.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              {selected.audience === "Campaign" && (
                <label>
                  UTM campaign
                  <input
                    value={selected.campaign}
                    maxLength={100}
                    onChange={(e) => update({ campaign: e.target.value })}
                  />
                </label>
              )}
              <button
                disabled={sections.length >= 24}
                onClick={() => {
                  change([
                    ...sections.slice(0, index + 1),
                    { ...selected },
                    ...sections.slice(index + 1),
                  ]);
                  select(index + 1);
                }}
              >
                Duplicate section
              </button>
              <button onClick={() => move(index, index - 1)}>Move up</button>
              <button onClick={() => move(index, index + 1)}>Move down</button>
              <button
                onClick={() => {
                  change(sections.filter((_, i) => i !== index));
                  select(0);
                }}
              >
                Remove
              </button>
            </>
          )}
          <label>
            <input
              type="checkbox"
              checked={!!layout.experiment}
              onChange={(e) =>
                setLayout({
                  ...layout,
                  experiment: e.target.checked ? { treatment: "" } : null,
                })
              }
            />
            Test a second hero heading
          </label>
          {layout.experiment && (
            <label>
              Treatment heading (50% traffic)
              <input
                maxLength={120}
                value={layout.experiment.treatment}
                onChange={(e) =>
                  setLayout({
                    ...layout,
                    experiment: { treatment: e.target.value },
                  })
                }
              />
            </label>
          )}
          <label>
            Accent colour
            <input
              type="color"
              value={layout.accent}
              onChange={(e) => setLayout({ ...layout, accent: e.target.value })}
            />
          </label>
        </aside>
      </div>
      <Form method="post" action={"/app/builder?" + saveParams}>
        <input type="hidden" name="digest" value={data.digest || ""} />
        <input type="hidden" name="layout" value={JSON.stringify(layout)} />
        {Object.entries({
          save: "Save draft",
          publish: "Publish",
          rollback: "Restore previous version",
          disable: "Disable placement",
        }).map(([value, label]) => (
          <button
            key={value}
            disabled={
              busy || (value === "rollback" && !data.draft?.history?.length)
            }
            name="intent"
            value={value}
          >
            {label}
          </button>
        ))}
      </Form>
      <p role="status">{response?.error || response?.message}</p>
    </main>
  );
}
