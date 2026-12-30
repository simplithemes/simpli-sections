ALTER TABLE "TrackingInstallation" ADD COLUMN "sessionLimit" INTEGER NOT NULL DEFAULT 0;
CREATE TABLE "MeteredSession" (
 "shop" TEXT NOT NULL, "period" TEXT NOT NULL, "sessionId" TEXT NOT NULL,
 PRIMARY KEY("shop","period","sessionId"),
 FOREIGN KEY("shop") REFERENCES "TrackingInstallation"("shop") ON DELETE CASCADE ON UPDATE CASCADE
);
