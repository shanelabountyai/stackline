-- stackline Phase 2 (PHASE-2-PLAN 2.1, 2.2). The billing tables the template migrations still create are left alone (D-006).

-- CreateTable
CREATE TABLE "StackPerson" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "StackPerson_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StackTool" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "vendor" TEXT NOT NULL,
    "product" TEXT NOT NULL,
    "retired" BOOLEAN NOT NULL DEFAULT false,
    "capabilities" TEXT[],
    "ownerId" UUID,
    "licenceModel" TEXT NOT NULL,
    "seatsPurchased" INTEGER,
    "seatsAssigned" INTEGER,
    "seatsActive" INTEGER,
    "renewalDate" DATE NOT NULL,
    "noticeDays" INTEGER NOT NULL,
    "noticeBasis" TEXT NOT NULL,
    "autoRenew" BOOLEAN NOT NULL,
    "annualCostCents" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StackTool_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StackIntegration" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "fromToolId" UUID NOT NULL,
    "toToolId" UUID NOT NULL,
    "label" TEXT NOT NULL,

    CONSTRAINT "StackIntegration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StackDecision" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "seq" INTEGER NOT NULL,
    "toolId" UUID NOT NULL,
    "renewalDate" DATE NOT NULL,
    "kind" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "actorPersonId" UUID,
    "actorUserId" UUID NOT NULL,
    "actorRole" TEXT NOT NULL,
    "at" DATE NOT NULL,
    "supersedes" INTEGER,
    "recordedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StackDecision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StackImportBatch" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "sha256" TEXT NOT NULL,
    "rowCount" INTEGER NOT NULL,
    "actorUserId" UUID NOT NULL,
    "committedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StackImportBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StackConfigVersion" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "doc" JSONB NOT NULL,
    "sha256" TEXT NOT NULL,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StackConfigVersion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StackPerson_orgId_email_key" ON "StackPerson"("orgId", "email");

-- CreateIndex
CREATE UNIQUE INDEX "StackTool_orgId_slug_key" ON "StackTool"("orgId", "slug");

-- CreateIndex
CREATE INDEX "StackIntegration_orgId_idx" ON "StackIntegration"("orgId");

-- CreateIndex
CREATE INDEX "StackDecision_toolId_idx" ON "StackDecision"("toolId");

-- CreateIndex
CREATE UNIQUE INDEX "StackDecision_orgId_seq_key" ON "StackDecision"("orgId", "seq");

-- CreateIndex
CREATE UNIQUE INDEX "StackConfigVersion_orgId_kind_version_key" ON "StackConfigVersion"("orgId", "kind", "version");

-- AddForeignKey
ALTER TABLE "StackPerson" ADD CONSTRAINT "StackPerson_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Org"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StackTool" ADD CONSTRAINT "StackTool_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Org"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StackTool" ADD CONSTRAINT "StackTool_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "StackPerson"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StackIntegration" ADD CONSTRAINT "StackIntegration_fromToolId_fkey" FOREIGN KEY ("fromToolId") REFERENCES "StackTool"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StackIntegration" ADD CONSTRAINT "StackIntegration_toToolId_fkey" FOREIGN KEY ("toToolId") REFERENCES "StackTool"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StackDecision" ADD CONSTRAINT "StackDecision_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Org"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StackDecision" ADD CONSTRAINT "StackDecision_toolId_fkey" FOREIGN KEY ("toolId") REFERENCES "StackTool"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StackImportBatch" ADD CONSTRAINT "StackImportBatch_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Org"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StackConfigVersion" ADD CONSTRAINT "StackConfigVersion_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Org"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Closed code sets (CLAUDE.md rule 5): the engine's types, held by the database too.
ALTER TABLE "StackTool" ADD CONSTRAINT "StackTool_licenceModel_check" CHECK ("licenceModel" IN ('per_seat', 'flat'));
ALTER TABLE "StackTool" ADD CONSTRAINT "StackTool_noticeBasis_check" CHECK ("noticeBasis" IN ('calendar', 'business'));
ALTER TABLE "StackTool" ADD CONSTRAINT "StackTool_money_check" CHECK ("annualCostCents" >= 0);
ALTER TABLE "StackDecision" ADD CONSTRAINT "StackDecision_kind_check" CHECK ("kind" IN ('keep', 'renegotiate', 'cut'));
ALTER TABLE "StackDecision" ADD CONSTRAINT "StackDecision_seq_check" CHECK ("seq" >= 1);

-- Decisions and configuration versions are append-only (CLAUDE.md rule 4). UPDATE is always refused. DELETE is let
-- through only once the org row is gone: the cascade of a deleted org (src/core/tenancy/delete.ts). TRUNCATE is left
-- alone (row triggers do not fire on it), as for AuditEvent, so tests can still empty the tables.
CREATE FUNCTION stack_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM "Org" WHERE id = OLD."orgId") THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME;
END;
$$;

CREATE TRIGGER "StackDecision_append_only"
  BEFORE UPDATE OR DELETE ON "StackDecision"
  FOR EACH ROW EXECUTE FUNCTION stack_append_only();

CREATE TRIGGER "StackConfigVersion_append_only"
  BEFORE UPDATE OR DELETE ON "StackConfigVersion"
  FOR EACH ROW EXECUTE FUNCTION stack_append_only();
