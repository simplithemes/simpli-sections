import {
  Outlet,
  useLoaderData,
  useRouteError,
  useLocation,
} from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { AppProvider } from "@shopify/shopify-app-react-router/react";
import { authenticate } from "../shopify.server";

import { readSectionAccess } from "../data/section-access.server";

export const loader = async ({ request }) => {
  const { admin } = await authenticate.admin(request);
  const { unlocked, hasUnlimitedPlan, activeSubscriptions } =
    await readSectionAccess(admin);

  return {
    adaptiveEnabled: process.env.SIMPLI_ADAPTIVE_ENABLED === "true",
    apiKey: process.env.SHOPIFY_API_KEY || "",
    unlocked,
    hasUnlimitedPlan,
    activeSubscriptions,
  };
};

export default function App() {
  const { apiKey, unlocked, hasUnlimitedPlan, adaptiveEnabled } =
    useLoaderData();
  const location = useLocation();
  const qs = location.search || "";

  return (
    <AppProvider embedded apiKey={apiKey}>
      <s-app-nav>
        <s-link href={`/app${qs}`}>Overview</s-link>
        {adaptiveEnabled && (
          <s-link href={`/app/builder${qs}`}>Storefront Builder</s-link>
        )}
        {adaptiveEnabled && (
          <s-link href={`/app/analytics${qs}`}>Analytics</s-link>
        )}
        {adaptiveEnabled && (
          <s-link href={`/app/optimizer${qs}`}>AI Optimizer</s-link>
        )}
        {adaptiveEnabled && (
          <s-link href={`/app/experiments${qs}`}>A/B Testing</s-link>
        )}
        {adaptiveEnabled && (
          <s-link href={`/app/settings${qs}`}>Settings</s-link>
        )}
        {adaptiveEnabled && (
          <s-link href={`/app/audiences${qs}`}>Audiences</s-link>
        )}
        {adaptiveEnabled && (
          <s-link href={`/app/manage/templates${qs}`}>Templates</s-link>
        )}
        {adaptiveEnabled && (
          <s-link href={`/app/manage/personalization${qs}`}>
            Personalization
          </s-link>
        )}
        {adaptiveEnabled && (
          <s-link href={`/app/manage/recommendations${qs}`}>
            Product Recommendations
          </s-link>
        )}
        <s-link href={`/app/sections${qs}`}>Existing Sections</s-link>
        <s-link href={`/app/billing${qs}`}>Billing</s-link>
        <s-link href={`/app/additional${qs}`}>My Sections</s-link>
      </s-app-nav>

      <Outlet context={{ unlocked, hasUnlimitedPlan, apiKey }} />
    </AppProvider>
  );
}

export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers = (headersArgs) => {
  return boundary.headers(headersArgs);
};
