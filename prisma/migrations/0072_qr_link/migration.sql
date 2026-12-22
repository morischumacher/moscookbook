-- LOOP-3: printed QR codes. Additive: a new table, nothing existing changes.
CREATE TABLE "QrLink" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "targetId" INTEGER NOT NULL,
    "mode" TEXT NOT NULL,
    "shareToken" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QrLink_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "QrLink_code_key" ON "QrLink"("code");

CREATE UNIQUE INDEX "QrLink_kind_targetId_mode_shareToken_key" ON "QrLink"("kind", "targetId", "mode", "shareToken");
