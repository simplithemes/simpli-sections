# Adaptive storefront verification

## Local results

| Check | Result |
| --- | --- |
| npm run setup | Prisma Client generated; original session migration and six additive feature migrations applied to an isolated SQLite database. |
| npm test | 20 passing tests. Includes schema/template validation, tenant isolation, legacy session preservation, event deduplication, updated/refunded receipts, cancelled receipts, audience rules, deterministic experiment bucketing, unknown consent, feature limits and AI output rejection. |
| npm run test:integration | Production bundle plus one passing HTTP integration test using the actual React Router handler, the Shopify webhook verifier and a temporary SQLite database. Tests request sizes, reporting keys, session caps, shop spoofing, duplicate events, invalid signatures, repeated redaction and cascaded deletion. |
| npm run typecheck | Passed. The repository's TypeScript configuration also permits JavaScript. |
| shopify app build | Pixel and theme extension bundled. Theme Check reports one unreferenced legacy stars snippet. |
| Runtime size | 5,764 bytes packaged, 2,131 bytes gzip, excluding optional recommendation modules and pixel. |
| Dependency audit | After compatible upgrades, npm audit --omit=dev reported 12 high and 3 moderate advisories. No critical advisories remained in that scan. A further matched React Router upgrade encountered npm peer resolution conflicts. |
| Repository lint | Passed after adding component prop validation and keyboard support to the section preview. |
| Theme and checkout E2E | The standoutb configuration started successfully and the local /health endpoint returned ok. Shopify granted read_customer_events, read_products and write_pixels. Verified homepage publication and placement in the active theme. A â‚¹10 gift card checkout completed through the Shopify Test Payment Gateway. Simpli Analytics and the preview database each showed one checkout start and one completion. Both database events shared one session. A second test order for the Inventory Not Tracked Snowboard received Standard shipping to Bengaluru and a simulated payment confirmation. The backend then held two starts and two completions across two checkout sessions. Order and refund webhooks require protected customer data approval. |
| OpenAI provider | Structured output validation and provider failure tested locally. A real recommendation requires a configured server-side model, key, job allowance and running worker. |

## Dawn preview measurements

On standoutb, three consecutive desktop visits per condition used the same unpublished Dawn theme, campaign, browser and measurement button. The adaptive page block was absent for the first three visits and present for the next three. The rosemary hero rendered on all three enabled visits. The original Dawn homepage was restored after testing.

| Median measurement | Block absent | Block present |
| --- | ---: | ---: |
| Largest contentful paint | 744 ms | 700 ms |
| Load event end | 1,031 ms | 898 ms |
| Cumulative layout shift through the sample | 0.001 | 0.001 |
| Measured button interaction duration | 40 ms | 40 ms |
| Resource timing entries by sample time | 113 | 119 |
| Adaptive page JS and CSS resources | 0 | 2 |

These sequential preview samples share a browser cache. They establish functional rendering and a lab baseline. Mobile field INP, broader interaction coverage and an independent comparison of the site-wide embed remain open.

## MVP acceptance coverage

| Acceptance items | Current evidence and outstanding verification |
| --- | --- |
| 1, 22. Open existing app and access sections | Same repository, registration and extension UID. Flag-off entry opens the existing library. Local regression tests cover current and legacy Unlimited subscriptions, cancellation, individual purchases, concurrent updates and incomplete Shopify responses. A signed uninstall test verifies shop-scoped session cleanup and tracking disablement. Shopify Admin confirmed uninstall on standoutb, then listed Simpli Sections among installed apps after reinstall through the CLI preview. A signed HTTP regression replays the original uninstall event after a simulated reinstall and verifies the new session and tracking stay active. A subsequent distinct uninstall still clears access. On standoutb the reinstalled app had no active subscription. Shopify displayed the no-bill test notice and accepted approval for Unlimited Access. The shared billing reconciliation and library access reader ran against the real installation through Shopify CLI. Readback showed ACTIVE, test=true, the all-access marker, and one individual section. Verified the embedded Billing page on the dedicated Railway staging service. The signed-in standoutb admin displayed the active Unlimited plan and confirmed that all current premium sections were unlocked. |
| 2â€“3. Onboard and integrate | Catalog/brand setup, embed activation, placement link and pixel registration implemented. Completed onboarding, enabled the pixel and saved the homepage placement on standoutb. |
| 4â€“6, 20â€“21. Select, edit, publish, rollback and disable | Ten template starting points, five page types, responsive preview, draft recovery, revision checks, bounded history and unpublish. Publishing transport tested with an isolated adapter. Published the homepage and verified the rendered result on standoutb. On the active standoutb theme, published a second campaign heading, restored the original, disabled the placement and republished the original. Fresh storefront requests confirmed all four states. Immediately after a change, a reload could still render the previous version. |
| 7â€“12. Target audiences and product content | New, returning, campaign and custom all/any rules, deterministic hero priority, product/collection selection and labelled sample drafts. Rule and consent paths tested locally. Verified campaign, returning and consent-withdrawal behavior on standoutb. |
| 13â€“15. Impressions, cart events and purchases | Extension impression publication, strict pixel, ingestion and optional signed webhook reconciliation implemented. The development-store test purchase reached the thank-you page. A separate theme cart test recorded one product view, add, cart view and removal. Order receipt reconciliation still requires approval. |
| 16â€“17. Experiment and results | One 50/50 hero comparison per publication, stable assignments, exposure-to-checkout reporting and descriptive intervals. Statistical stopping, SRM alerts and multi-arm tests remain open. |
| 18â€“19. Generate and review AI suggestions | Tenant-scoped queue, bounded section-order suggestion, approve to draft and reject implemented. Live provider and merchant flow pending. |

## Release prerequisites and remaining work

Use a staff-accessible development store, a staging backend and test checkout. Test Dawn and one more installed Online Store 2.0 theme. Capture same-store, same-page LCP, INP, CLS, requests and runtime with embed off and on. Pixel activation and consent withdrawal passed on standoutb. Verify refunds, cancellations, currency grouping, Shopify rate limits, inventory changes and graceful failure. Theme CLI packaging does not exercise these paths.

Remaining engineering includes scheduled publication, complete reusable component management, deeper recommendation ranking and merchant exclusions, full variant and selling-plan regression coverage, historical audience-size estimation, complete multi-arm statistics, wider AI copy-generation workflows, AI cost accounting, production database conversion, shared rate limiting, aggregate rollups and tested Railway backup/restore. The staging pilot is feature-gated; the seven-phase product and its end-to-end acceptance criteria remain incomplete.

## Reopen the standoutb billing preview

The dedicated Railway service deploys the follow-up branch and stores its SQLite database on its own volume. Set `SIMPLI_BILLING_TEST_SHOP=standoutb.myshopify.com` there to keep billing in test mode for this shop. From the repository, start the Shopify CLI preview with the hosted origin.

```sh
shopify app dev --config standoutb --store standoutb.myshopify.com --tunnel-url https://simpli-standoutb-staging-production.up.railway.app:54887
```

Open [Billing on standoutb](https://admin.shopify.com/store/standoutb/apps/simpli-sections/app/billing) in Shopify Admin.
