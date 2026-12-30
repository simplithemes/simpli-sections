import { Form, useLoaderData, useActionData } from "react-router";
import { authenticate } from "../shopify.server";
import { readConfig, writeConfig } from "../adaptive/config.server";
import { validateLayout } from "../adaptive/layout";
import { validateOrder } from "../adaptive/optimization";
import { entitlements } from "../adaptive/entitlements.server";
import db from "../db.server";
function guard() {
  if (process.env.SIMPLI_ADAPTIVE_ENABLED !== "true")
    throw new Response(null, { status: 404 });
}
export async function loader({ request }) {
  const { session } = await authenticate.admin(request);
  guard();
  const jobs = await db.optimizationJob.findMany({
    where: { shop: session.shop },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  return {
    ready: !!(process.env.OPENAI_API_KEY && process.env.OPENAI_MODEL),
    jobs: jobs.map((job) => {
      const snapshot = JSON.parse(job.snapshot);
      return {
        id: job.id,
        state: job.state,
        tokens: job.tokens,
        types: snapshot.types,
        counts: snapshot.counts,
        suggested: job.result
          ? JSON.parse(job.result).map((i) => snapshot.types[i])
          : null,
      };
    }),
  };
}
export async function action({ request }) {
  const { session, admin } = await authenticate.admin(request);
  guard();
  const shop = session.shop,
    form = await request.formData(),
    intent = form.get("intent");
  if (intent === "queue") {
    if (!process.env.OPENAI_API_KEY || !process.env.OPENAI_MODEL)
      return { message: "Configure the worker credentials and model." };
    const config = await readConfig(admin, "index");
    if (!config.draft?.layout || config.draft.layout.sections.length < 2)
      return { message: "Save a homepage draft with at least two sections." };
    const allowance = await entitlements(admin);
    const counts = await db.visitorEvent.groupBy({
      by: ["kind"],
      where: { shop, occurredAt: { gte: new Date(Date.now() - 7 * 86400000) } },
      _count: true,
    });
    const snapshot = JSON.stringify({
      digest: config.digest,
      types: config.draft.layout.sections.map((s) => s.type),
      counts,
    });
    const start = new Date();
    start.setUTCDate(1);
    start.setUTCHours(0, 0, 0, 0);
    return db.$transaction(async (tx) => {
      const used = await tx.optimizationJob.count({
        where: { shop, createdAt: { gte: start } },
      });
      if (used >= allowance.aiJobs)
        return { message: "Monthly AI job limit reached." };
      await tx.optimizationJob.create({ data: { shop, snapshot } });
      return { message: "Queued for the worker." };
    });
  }
  const id = String(form.get("id") || "");
  const job = await db.optimizationJob.findFirst({
    where: { id, shop, state: "review" },
  });
  if (!job) return { message: "Recommendation is unavailable." };
  if (intent === "reject") {
    await db.optimizationJob.updateMany({
      where: { id, shop, state: "review" },
      data: { state: "rejected" },
    });
    return { message: "Rejected." };
  }
  if (intent !== "approve") throw new Response(null, { status: 400 });
  const config = await readConfig(admin, "index"),
    snapshot = JSON.parse(job.snapshot);
  if (config.digest !== snapshot.digest)
    return { message: "Draft has changed. Generate a fresh recommendation." };
  const layout = validateLayout(config.draft.layout);
  const order = validateOrder(JSON.parse(job.result), layout.sections.length);
  const claimed = await db.optimizationJob.updateMany({
    where: { id, shop, state: "review" },
    data: { state: "applying" },
  });
  if (!claimed.count) return { message: "Recommendation already processed." };
  try {
    const errors = await writeConfig(admin, "index", config, {
      ...config.draft,
      layout: { ...layout, sections: order.map((i) => layout.sections[i]) },
    });
    if (errors.length) throw Error("Concurrent change.");
  } catch {
    await db.optimizationJob.updateMany({
      where: { id, shop, state: "applying" },
      data: { state: "review" },
    });
    return {
      message:
        "Could not update the draft. Refresh and review its current version.",
    };
  }
  await db.optimizationJob.updateMany({
    where: { id, shop, state: "applying" },
    data: { state: "approved" },
  });
  return { message: "Applied to the homepage draft." };
}
export default function Optimizer() {
  const { ready, jobs } = useLoaderData(),
    result = useActionData();
  return (
    <s-page heading="AI optimizer">
      <s-section heading="Homepage section order">
        <p>
          Review an alternative ordering based on your saved sections and seven
          days of aggregate event counts.
        </p>
        <Form method="post">
          <button name="intent" value="queue" disabled={!ready}>
            Generate recommendation
          </button>
        </Form>
        {!ready && <p>The AI provider has not been configured.</p>}
        <p role="status">{result?.message}</p>
      </s-section>
      {jobs.map((job) => (
        <s-section key={job.id} heading={"Section order · " + job.state}>
          <p>Current: {job.types.join(" → ")}</p>
          <p>
            Recorded events:{" "}
            {job.counts.map((c) => c.kind + " " + c._count).join(", ") ||
              "None"}
          </p>
          {job.suggested && <p>Suggested: {job.suggested.join(" → ")}</p>}
          {job.state === "review" && (
            <Form method="post">
              <input type="hidden" name="id" value={job.id} />
              <button value="approve" name="intent">
                Apply to draft
              </button>
              <button value="reject" name="intent">
                Reject
              </button>
            </Form>
          )}
        </s-section>
      ))}
    </s-page>
  );
}
