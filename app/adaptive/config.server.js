const namespace = "simpli_adaptive";
export async function readConfig(admin, page) {
  const response = await admin.graphql(
    `#graphql
    query AdaptiveConfiguration($draft: String!, $live: String!) {
      currentAppInstallation { id
        draft: metafield(namespace: "simpli_adaptive", key: $draft) { value compareDigest }
        live: metafield(namespace: "simpli_adaptive", key: $live) { value compareDigest }
      }
    }`,
    { variables: { draft: page + "_draft", live: page + "_live" } },
  );
  const { data } = await response.json();
  const installation = data.currentAppInstallation;
  return {
    id: installation.id,
    draft: JSON.parse(installation.draft?.value || "null"),
    live: JSON.parse(installation.live?.value || "null"),
    digest: installation.draft?.compareDigest ?? null,
    liveDigest: installation.live?.compareDigest ?? null,
  };
}
export async function writeConfig(admin, page, config, draft, live) {
  const field = (suffix, value, compareDigest) => ({
    ownerId: config.id,
    namespace,
    key: page + suffix,
    type: "json",
    value: JSON.stringify(value),
    compareDigest,
  });
  const fields = [field("_draft", draft, config.digest)];
  if (live !== undefined) fields.push(field("_live", live, config.liveDigest));
  const response = await admin.graphql(
    `#graphql
    mutation SaveAdaptiveConfiguration($fields: [MetafieldsSetInput!]!) {
      metafieldsSet(metafields: $fields) { userErrors { message } }
    }`,
    { variables: { fields } },
  );
  return (await response.json()).data.metafieldsSet.userErrors;
}
