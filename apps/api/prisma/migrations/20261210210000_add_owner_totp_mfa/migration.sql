CREATE TYPE "OwnerMfaStatus" AS ENUM ('PENDING', 'ENABLED');

CREATE TABLE "OwnerMfaCredential" (
    "firebaseUid" TEXT NOT NULL,
    "encryptedSecret" TEXT NOT NULL,
    "status" "OwnerMfaStatus" NOT NULL DEFAULT 'PENDING',
    "pendingExpiresAt" TIMESTAMP(3),
    "failedAttempts" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "lastAcceptedStep" BIGINT NOT NULL DEFAULT -1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "OwnerMfaCredential_pkey" PRIMARY KEY ("firebaseUid")
);

CREATE INDEX "OwnerMfaCredential_status_pendingExpiresAt_idx"
    ON "OwnerMfaCredential"("status", "pendingExpiresAt");
CREATE INDEX "OwnerMfaCredential_lockedUntil_idx"
    ON "OwnerMfaCredential"("lockedUntil");
