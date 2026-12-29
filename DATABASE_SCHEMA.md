# Data ownership and lifecycle
Session is the original Prisma model. Its access and refresh tokens remain sensitive. The repository uses a local SQLite file. Verify encryption, backup policy, volume persistence and restore capability in Railway before production rollout.

TrackingInstallation uses the authenticated shop domain as its primary key and holds one public pixel reporting key and an ingestion switch. VisitorEvent references that installation and is uniquely keyed by shop plus Shopify event ID. It contains a pseudonymous tab session, timestamp, kind, optional placement, experiment and variant. Indexes cover tenant/time, tenant/session and retention. Deleting the installation cascades to its events. Shopify customer IDs, checkout payloads and email addresses are excluded.

OptimizationJob is scoped by shop, records the layout digest, section types, aggregate event counts, proposal, state and token consumption. The worker prunes raw events and jobs older than 90 days hourly while running. The shop-redact handler removes the tenant's records. Uninstall disables ingestion, cancels queued/running jobs and clears sessions.

Shopify app-data metafields in simpli_adaptive store draft, bounded publication history and live page configuration. The separate brand and audiences drafts are admin configuration. The original simpli_sections namespace continues to hold existing purchases.


OrderReceipt holds a tenant-scoped digest, currency, decimal amount, cancellation state and source timestamp. Signed Shopify updates replace the current amount only for an equal or newer source revision. ErasedOrder protects redacted orders against delayed delivery for 91 days. PrivacyExport holds an authenticated merchant report for up to 30 days. MeteredSession counts a session once per UTC calendar month. All of these tables use per-shop keys. The retention worker must be running.

SESSION_ENCRYPTION_KEY enables authenticated encryption of session access and refresh tokens on subsequent writes. Use a 32-byte randomly generated base64 key stored in Railway secrets. The adapter reads existing plaintext sessions for migration. Keep encrypted backups of the key and use a compatible decrypting application for rollback after enabling encryption.
