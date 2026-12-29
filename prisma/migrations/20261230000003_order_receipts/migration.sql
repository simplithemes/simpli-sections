ALTER TABLE "VisitorEvent" ADD COLUMN "orderRef" TEXT;
CREATE INDEX "VisitorEvent_shop_orderRef_idx" ON "VisitorEvent"("shop","orderRef");
CREATE TABLE "OrderReceipt" (
 "shop" TEXT NOT NULL, "orderRef" TEXT NOT NULL, "processedAt" DATETIME NOT NULL,
 "sourceUpdatedAt" DATETIME NOT NULL, "amount" TEXT NOT NULL, "currency" TEXT NOT NULL,
 "cancelled" BOOLEAN NOT NULL, PRIMARY KEY("shop","orderRef"),
 FOREIGN KEY("shop") REFERENCES "TrackingInstallation"("shop") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "OrderReceipt_shop_processedAt_idx" ON "OrderReceipt"("shop","processedAt");
CREATE TABLE "PrivacyExport" (
 "shop" TEXT NOT NULL,"requestId" TEXT NOT NULL,"report" TEXT NOT NULL,"createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY("shop","requestId")
);
