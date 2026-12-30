# Simpli Sections implementation plan

## Audit of fe189ae

React Router 7 file routes, React 18, Vite, App Bridge and Polaris serve the embedded app. The Shopify Node adapter authenticates admin requests and stores online and expiring offline sessions through Prisma 6. The only checked-in table is Session in prisma/dev.sqlite. The container runs migrations on startup. A Railway production URL is configured. Volume durability, backups, active install counts and current merchants' subscription counts cannot be inferred from source.

The catalog in app/data/sections.js, existing previews, entitlement checks, theme-editor links and 16 Liquid blocks are reusable. Shopify stores section unlocks in the shop metafield simpli_sections.unlocked_sections. The app queries activeSubscriptions and offers a USD 19 recurring unlimited subscription through appSubscriptionCreate. Billing currently synchronizes an unlimited marker on a GET. Preserve existing handles, approvals and subscriptions.

The server selects API 2025-10 while webhook configuration selects 2026-04. Existing scopes include read/write products and read/write themes. Verify actual operations, deployment environment overrides and SDK compatibility before releasing any scope or version changes. Shopify API key, secret, app URL, scopes and optional custom shop domain come from the environment. Never copy the production environment into a worktree.

The repository contains uninstall and scope handlers and a privacy endpoint which only logged payloads. The configuration lacks webhook subscriptions. Admin routes load Google Fonts and the root loads Shopify-hosted Inter. Several legacy blocks contain inline scripts. The test block loads packaged extension assets. No Web Pixel, visitor pipeline, aggregation worker or experiment store exists at baseline.

## Delivery sequence

1. Register compliance routes, remove privacy payload logging and keep merchant identity tied to authenticated sessions. Add isolated local tests.
2. Build a versioned merchant editor with draft, publish, rollback and disable. Store compact app-owned data against currentAppInstallation and access published configuration through Liquid. Use compare-and-set to prevent lost edits. Default shopper content renders on the server.
3. Add audience selection and consent-gated, packaged personalization. Test missing signals, storage denial and repeated visits.
4. Add a pixel and authenticated ingestion, followed by order reconciliation and consent withdrawal tests. Use tenant/event unique keys, bounded raw retention and currency-specific aggregates. Complete correlation verification on a development store before recording metrics.
5. Extend the builder and recommendation controls. Preserve native Shopify catalog and cart behavior. Add experiment exposure reporting before enabling winner publication.
6. Run AI jobs on a separate worker with merchant budgets and schema validation. Require approval for content.
7. Rehearse migrations and release on staging. Measure storefront payload, LCP, INP and CLS using equivalent themes and traffic scenarios.

## Database and release

Keep the current session provider for this increment. Before switching to PostgreSQL, inventory the actual Railway volume, create and restore an encrypted backup, validate record counts, refresh-token expiry and shop ownership in staging, pause writers, copy records, reconcile, then cut over. Keep the prior writer disabled and the backup available for rollback. A Prisma provider change alone cannot migrate live sessions. Introduce tenant-scoped event/assignment/order tables through additive migrations and retain idempotent deletion jobs. No production action is authorized by this branch.

Official references: [Theme extension configuration](https://shopify.dev/docs/apps/build/online-store/theme-app-extensions/configuration), [privacy webhooks](https://shopify.dev/docs/apps/build/compliance/privacy-law-compliance), [pixel sandbox](https://shopify.dev/docs/apps/build/marketing/pixels), [API version support](https://shopify.dev/docs/api/usage/versioning).


## Implementation and verification update

Read-only inspection of the original local SQLite database found two session rows for two shop domains. This is a development database count. Production merchant totals and billing history require authorized installation-level access. The existing CLI remembers standoutb.myshopify.com. The isolated preview requested its storefront password and a separate Admin API query reported insufficient staff access. Production was not used for testing.

The branch contains a versioned layout editor, five page types, ten template starting points, brand setup, a rule builder, consent-aware personalization, recommendation placements, pixel ingestion, monthly entitlements, cohort reporting, opt-in order reconciliation and an asynchronous section-order optimizer. An adaptive flag and a separate staging pilot control access. The original Section library, Shopify subscription implementation and extension identity are preserved. Review TESTING.md and the module documents for coverage and open acceptance criteria.
