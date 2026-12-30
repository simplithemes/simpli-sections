# Migration guide
Keep the original Prisma session migration and Shopify billing records. The first additional migration creates isolated tracking and event tables. The second adds optional experiment fields and the optimization queue. The changes are additive. Existing installs start with the adaptive admin flag off. A merchant must explicitly place new blocks and enable tracking.

Rehearse using a restored staging database. Compare session and distinct shop counts, token expiry fields, Shopify activeSubscription IDs, purchased handles and legacy app-block rendering before and after. Protect the backup as a credential store. Deploy migrations before the application binary. Roll back application code by disabling adaptive processing, unpublishing adaptive placements and using the prior binary. Leave additive tables intact for recovery. Reconcile newer writes before any database restoration.

PostgreSQL requires a separate baseline, type conversion and verified data transfer. Changing the provider in schema.prisma is insufficient. No production database conversion has taken place.


Later additive migrations introduce order receipts, erasure tombstones and monthly usage. Before enabling token encryption, verify a restored test session opens with the correct key, survives a refresh and can be recovered from backup. A previous application without the decrypting adapter cannot directly use newly encrypted session rows.
