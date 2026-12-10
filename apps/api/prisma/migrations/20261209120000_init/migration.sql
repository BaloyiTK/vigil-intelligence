CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'DEACTIVATED');
CREATE TYPE "DevicePlatform" AS ENUM ('ANDROID', 'IOS');
CREATE TYPE "DeviceStatus" AS ENUM ('PENDING_ENROLLMENT', 'ACTIVE', 'LOST_OR_STOLEN', 'REVOKED', 'INACTIVE');
CREATE TYPE "IncidentStatus" AS ENUM ('OPEN', 'UNDER_REVIEW', 'RESOLVED', 'CLOSED');
CREATE TYPE "LocationSource" AS ENUM ('GNSS', 'NETWORK', 'FUSED', 'UNKNOWN');

CREATE TABLE "User" (
  "id" UUID NOT NULL,
  "email" TEXT NOT NULL,
  "displayName" TEXT NOT NULL,
  "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Device" (
  "id" UUID NOT NULL,
  "ownerId" UUID NOT NULL,
  "platform" "DevicePlatform" NOT NULL,
  "status" "DeviceStatus" NOT NULL DEFAULT 'PENDING_ENROLLMENT',
  "displayName" TEXT NOT NULL,
  "deviceKeyHash" TEXT,
  "enrollmentAt" TIMESTAMP(3),
  "lastSeenAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Device_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Incident" (
  "id" UUID NOT NULL,
  "createdById" UUID NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "status" "IncidentStatus" NOT NULL DEFAULT 'OPEN',
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "closedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Incident_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "IncidentDevice" (
  "incidentId" UUID NOT NULL,
  "deviceId" UUID NOT NULL,
  "linkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "IncidentDevice_pkey" PRIMARY KEY ("incidentId", "deviceId")
);
CREATE TABLE "LocationEvent" (
  "id" UUID NOT NULL,
  "deviceId" UUID NOT NULL,
  "latitude" DECIMAL(9,6) NOT NULL,
  "longitude" DECIMAL(9,6) NOT NULL,
  "accuracyMeters" DECIMAL(10,2),
  "altitudeMeters" DECIMAL(10,2),
  "speedMps" DECIMAL(10,2),
  "headingDegrees" DECIMAL(7,2),
  "source" "LocationSource" NOT NULL DEFAULT 'UNKNOWN',
  "capturedAt" TIMESTAMP(3) NOT NULL,
  "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "eventId" TEXT NOT NULL,
  CONSTRAINT "LocationEvent_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "EvidenceAsset" (
  "id" UUID NOT NULL,
  "incidentId" UUID NOT NULL,
  "uploadedById" UUID NOT NULL,
  "storageKey" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "contentType" TEXT NOT NULL,
  "byteSize" BIGINT NOT NULL,
  "sha256" TEXT NOT NULL,
  "capturedAt" TIMESTAMP(3),
  "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EvidenceAsset_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "AuditLog" (
  "id" UUID NOT NULL,
  "actorId" UUID,
  "action" TEXT NOT NULL,
  "resourceType" TEXT NOT NULL,
  "resourceId" TEXT,
  "metadata" JSONB,
  "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "User_status_idx" ON "User"("status");
CREATE UNIQUE INDEX "Device_deviceKeyHash_key" ON "Device"("deviceKeyHash");
CREATE INDEX "Device_ownerId_status_idx" ON "Device"("ownerId", "status");
CREATE INDEX "Device_lastSeenAt_idx" ON "Device"("lastSeenAt");
CREATE INDEX "Incident_createdById_status_idx" ON "Incident"("createdById", "status");
CREATE INDEX "Incident_startedAt_idx" ON "Incident"("startedAt");
CREATE INDEX "IncidentDevice_deviceId_idx" ON "IncidentDevice"("deviceId");
CREATE UNIQUE INDEX "LocationEvent_eventId_key" ON "LocationEvent"("eventId");
CREATE INDEX "LocationEvent_deviceId_capturedAt_idx" ON "LocationEvent"("deviceId", "capturedAt");
CREATE INDEX "LocationEvent_receivedAt_idx" ON "LocationEvent"("receivedAt");
CREATE UNIQUE INDEX "EvidenceAsset_storageKey_key" ON "EvidenceAsset"("storageKey");
CREATE INDEX "EvidenceAsset_incidentId_uploadedAt_idx" ON "EvidenceAsset"("incidentId", "uploadedAt");
CREATE INDEX "EvidenceAsset_uploadedById_idx" ON "EvidenceAsset"("uploadedById");
CREATE INDEX "AuditLog_actorId_occurredAt_idx" ON "AuditLog"("actorId", "occurredAt");
CREATE INDEX "AuditLog_resourceType_resourceId_idx" ON "AuditLog"("resourceType", "resourceId");
CREATE INDEX "AuditLog_occurredAt_idx" ON "AuditLog"("occurredAt");

ALTER TABLE "Device" ADD CONSTRAINT "Device_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Incident" ADD CONSTRAINT "Incident_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "IncidentDevice" ADD CONSTRAINT "IncidentDevice_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "Incident"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "IncidentDevice" ADD CONSTRAINT "IncidentDevice_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LocationEvent" ADD CONSTRAINT "LocationEvent_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EvidenceAsset" ADD CONSTRAINT "EvidenceAsset_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "Incident"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EvidenceAsset" ADD CONSTRAINT "EvidenceAsset_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
