# Adaptive storefront verification

## Local results

| Check | Result |
| --- | --- |
| npm run setup | Prisma Client generated; original session migration and five additive feature migrations applied to an isolated SQLite database. |
| npm test | 16 passing tests. Includes schema/template validation, tenant isolation, legacy session preservation, event deduplication, updated/refunded receipts, cancelled receipts, audience rules, deterministic experiment bucketing, unknown consent, feature limits and AI output rejection. |
| npm run test:integration | Production bundle plus one passing HTTP integration test using the actual React Router handler, the Shopify webhook verifier and a temporary SQLite database. Tests request sizes, reporting keys, session caps, shop spoofing, duplicate events, invalid signatures, repeated redaction and cascaded deletion. |
| npm run typecheck | Passed. The repository's TypeScript configuration also permits JavaScript. |
| shopify app build | Pixel and theme extension bundled. Theme Check reports one unreferenced legacy stars snippet. |
| Runtime size | 5,764 bytes packaged, 2,131 bytes gzip, excluding optional recommendation modules and pixel. |
| Dependency audit | After compatible upgrades, npm audit --omit=dev reported 12 high and 3 moderate advisories. No critical advisories remained in that scan. A further matched React Router upgrade encountered npm peer resolution conflicts. |
| Repository lint | Passed after adding component prop validation and keyboard support to the section preview. |
| Theme and checkout E2E | The standoutb configuration started successfully and the local /health endpoint returned ok. Shopify granted read_customer_events, read_products and write_pixels. Verified homepage publication and placement in the active theme. Checkout E2E remains pending. Order and refund webhooks require protected customer data approval. |
| OpenAI provider | Structured output validation and provider failure tested locally. A real recommendation requires a configured server-side model, key, job allowance and running worker. |

## MVP acceptance coverage

| Acceptance items | Current evidence and outstanding verification |
| --- | --- |
| 1, 22. Open existing app and access sections | Same repository, registration and extension UID. Flag-off entry opens the existing library. Live reinstall and legacy billing regression pending. |
| 2–3. Onboard and integrate | Catalog/brand setup, embed activation, placement link and pixel registration implemented. Completed onboarding, enabled the pixel and saved the homepage placement on standoutb. |
| 4–6, 20–21. Select, edit, publish, rollback and disable | Ten template starting points, five page types, responsive preview, draft recovery, revision checks, bounded history and unpublish. Publishing transport tested with an isolated adapter. Published the homepage and verified the rendered result on standoutb. Live rollback remains pending. |
| 7–12. Target audiences and product content | New, returning, campaign and custom all/any rules, deterministic hero priority, product/collection selection and labelled sample drafts. Rule and consent paths tested locally. Verified campaign, returning and consent-withdrawal behavior on standoutb. |
| 13–15. Impressions, cart events and purchases | Extension impression publication, strict pixel, ingestion and optional signed webhook reconciliation implemented. No live conversion asserted. |
| 16–17. Experiment and results | One 50/50 hero comparison per publication, stable assignments, exposure-to-checkout reporting and descriptive intervals. Statistical stopping, SRM alerts and multi-arm tests remain open. |
| 18–19. Generate and review AI suggestions | Tenant-scoped queue, bounded section-order suggestion, approve to draft and reject implemented. Live provider and merchant flow pending. |

## Release prerequisites and remaining work

Use a staff-accessible development store, a staging backend and test checkout. Test Dawn and one more installed Online Store 2.0 theme. Capture same-store, same-page LCP, INP, CLS, requests and runtime with embed off and on. Pixel activation and consent withdrawal passed on standoutb. Verify refunds, cancellations, currency grouping, Shopify rate limits, inventory changes and graceful failure. Theme CLI packaging does not exercise these paths.

Remaining engineering includes scheduled publication, complete reusable component management, deeper recommendation ranking and merchant exclusions, full variant and selling-plan regression coverage, historical audience-size estimation, complete multi-arm statistics, wider AI copy-generation workflows, AI cost accounting, production database conversion, shared rate limiting, aggregate rollups and tested Railway backup/restore. The staging pilot is feature-gated; the seven-phase product and its end-to-end acceptance criteria remain incomplete.
