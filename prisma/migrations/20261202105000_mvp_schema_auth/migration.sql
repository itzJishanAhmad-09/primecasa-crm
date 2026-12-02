ALTER TYPE "Role" ADD VALUE 'MANAGER';

CREATE TYPE "ActivityType" AS ENUM ('NOTE', 'CALL', 'STAGE_CHANGE', 'ASSIGNMENT', 'FOLLOW_UP');
CREATE TYPE "FollowUpStatus" AS ENUM ('OPEN', 'COMPLETED', 'CANCELLED');

ALTER TABLE "User" ADD COLUMN "managerId" INTEGER;
CREATE INDEX "User_managerId_idx" ON "User"("managerId");
ALTER TABLE "User"
  ADD CONSTRAINT "User_managerId_fkey"
  FOREIGN KEY ("managerId") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Lead"
  ADD COLUMN "lostReason" TEXT,
  ADD COLUMN "createdById" INTEGER,
  ADD COLUMN "propertyId" INTEGER;
CREATE INDEX "Lead_createdById_idx" ON "Lead"("createdById");
CREATE INDEX "Lead_propertyId_idx" ON "Lead"("propertyId");
CREATE INDEX "Lead_source_idx" ON "Lead"("source");
CREATE INDEX "Lead_ownerId_stage_idx" ON "Lead"("ownerId", "stage");
ALTER TABLE "Lead"
  ADD CONSTRAINT "Lead_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Lead"
  ADD CONSTRAINT "Lead_propertyId_fkey"
  FOREIGN KEY ("propertyId") REFERENCES "Property"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "Activity" (
  "id" SERIAL NOT NULL,
  "leadId" INTEGER NOT NULL,
  "actorId" INTEGER,
  "type" "ActivityType" NOT NULL,
  "content" TEXT,
  "fromStage" TEXT,
  "toStage" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Activity_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Activity_leadId_createdAt_idx" ON "Activity"("leadId", "createdAt");
CREATE INDEX "Activity_actorId_idx" ON "Activity"("actorId");
ALTER TABLE "Activity"
  ADD CONSTRAINT "Activity_leadId_fkey"
  FOREIGN KEY ("leadId") REFERENCES "Lead"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Activity"
  ADD CONSTRAINT "Activity_actorId_fkey"
  FOREIGN KEY ("actorId") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "FollowUp" (
  "id" SERIAL NOT NULL,
  "leadId" INTEGER NOT NULL,
  "assignedToId" INTEGER,
  "createdById" INTEGER,
  "title" TEXT NOT NULL,
  "note" TEXT,
  "dueAt" TIMESTAMP(3) NOT NULL,
  "status" "FollowUpStatus" NOT NULL DEFAULT 'OPEN',
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "FollowUp_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "FollowUp_leadId_dueAt_idx" ON "FollowUp"("leadId", "dueAt");
CREATE INDEX "FollowUp_assignedToId_status_dueAt_idx" ON "FollowUp"("assignedToId", "status", "dueAt");
CREATE INDEX "FollowUp_status_dueAt_idx" ON "FollowUp"("status", "dueAt");
ALTER TABLE "FollowUp"
  ADD CONSTRAINT "FollowUp_leadId_fkey"
  FOREIGN KEY ("leadId") REFERENCES "Lead"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FollowUp"
  ADD CONSTRAINT "FollowUp_assignedToId_fkey"
  FOREIGN KEY ("assignedToId") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "FollowUp"
  ADD CONSTRAINT "FollowUp_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "Tag" (
  "id" SERIAL NOT NULL,
  "name" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Tag_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Tag_name_key" ON "Tag"("name");

CREATE TABLE "LeadTag" (
  "leadId" INTEGER NOT NULL,
  "tagId" INTEGER NOT NULL,
  CONSTRAINT "LeadTag_pkey" PRIMARY KEY ("leadId", "tagId")
);
CREATE INDEX "LeadTag_tagId_idx" ON "LeadTag"("tagId");
ALTER TABLE "LeadTag"
  ADD CONSTRAINT "LeadTag_leadId_fkey"
  FOREIGN KEY ("leadId") REFERENCES "Lead"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeadTag"
  ADD CONSTRAINT "LeadTag_tagId_fkey"
  FOREIGN KEY ("tagId") REFERENCES "Tag"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
