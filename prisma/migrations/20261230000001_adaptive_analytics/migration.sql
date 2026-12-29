CREATE TABLE "TrackingInstallation" (
  "shop" TEXT NOT NULL PRIMARY KEY,
  "key" TEXT NOT NULL UNIQUE,
  "enabled" BOOLEAN NOT NULL DEFAULT false
);
CREATE TABLE "VisitorEvent" (
  "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "shop" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "sessionId" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "placement" TEXT,
  "occurredAt" DATETIME NOT NULL,
  CONSTRAINT "VisitorEvent_shop_fkey" FOREIGN KEY ("shop") REFERENCES "TrackingInstallation" ("shop") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "VisitorEvent_shop_eventId_key" ON "VisitorEvent"("shop","eventId");
CREATE INDEX "VisitorEvent_shop_occurredAt_idx" ON "VisitorEvent"("shop","occurredAt");
CREATE INDEX "VisitorEvent_shop_sessionId_idx" ON "VisitorEvent"("shop","sessionId");
CREATE INDEX "VisitorEvent_occurredAt_idx" ON "VisitorEvent"("occurredAt");
