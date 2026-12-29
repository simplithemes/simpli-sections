ALTER TABLE "VisitorEvent" ADD COLUMN "experiment" TEXT;
ALTER TABLE "VisitorEvent" ADD COLUMN "variant" TEXT;
CREATE TABLE "OptimizationJob" (
 "id" TEXT NOT NULL PRIMARY KEY, "shop" TEXT NOT NULL, "state" TEXT NOT NULL DEFAULT 'queued',
 "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" DATETIME NOT NULL,
 "snapshot" TEXT NOT NULL, "result" TEXT, "tokens" INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX "OptimizationJob_shop_createdAt_idx" ON "OptimizationJob"("shop","createdAt");
CREATE INDEX "OptimizationJob_state_createdAt_idx" ON "OptimizationJob"("state","createdAt");
