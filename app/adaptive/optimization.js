export function validateOrder(order, length) {
  if (
    !Array.isArray(order) ||
    order.length !== length ||
    new Set(order).size !== length ||
    order.some((i) => !Number.isInteger(i) || i < 0 || i >= length)
  )
    throw Error("Invalid suggested ordering.");
  return order;
}
export async function suggestOrder(types, counts, env, transport = fetch) {
  const response = await transport("https://api.openai.com/v1/responses", {
    method: "POST",
    signal: AbortSignal.timeout(30000),
    headers: {
      Authorization: "Bearer " + env.OPENAI_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: env.OPENAI_MODEL,
      store: false,
      max_output_tokens: 500,
      instructions:
        "Suggest an alternative homepage section order for a merchant to review. Return a permutation of all zero-based section indices. Aggregate event counts are context only.",
      input: JSON.stringify({ types, counts }),
      text: {
        format: {
          type: "json_schema",
          name: "section_order",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["order"],
            properties: {
              order: { type: "array", items: { type: "integer" } },
            },
          },
        },
      },
    }),
  });
  if (!response.ok) throw Error("Provider unavailable.");
  const data = await response.json();
  const output = data.output
    ?.flatMap((item) => item.content || [])
    .find((item) => item.type === "output_text");
  if (data.status !== "completed" || !output)
    throw Error("Provider returned no recommendation.");
  return {
    order: validateOrder(JSON.parse(output.text).order, types.length),
    tokens: data.usage?.total_tokens || 0,
  };
}
