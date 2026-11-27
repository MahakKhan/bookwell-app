-- CreateTable
CREATE TABLE "UninstallFeedback" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "shopDomain" TEXT NOT NULL,
    "email" TEXT,
    "firstName" TEXT,
    "emailSentAt" TIMESTAMP(3),
    "reason" TEXT,
    "comment" TEXT,
    "submittedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UninstallFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UninstallFeedback_token_key" ON "UninstallFeedback"("token");

-- CreateIndex
CREATE INDEX "UninstallFeedback_shopDomain_idx" ON "UninstallFeedback"("shopDomain");

