import { moduleExportTables } from '@/app/modules';
import type { ExportTable } from '@/core/tenancy/export';

// Clone-owned (v1.6.0), like org-hooks.ts: which tables a data export holds beyond the template's core ones
// (addendum §5). Add one entry per org-owned table, selecting only columns that are safe to hand over: never a
// sealed column, token hash or recovery code (INV-34 scans the output). Every query runs inside withOrg.
//   { name: 'Booking', rows: (tx, orgId) => tx.booking.findMany({ where: { orgId }, select: { id: true, startsAt: true } }) },
export const exportTables: readonly ExportTable[] = [
  ...moduleExportTables,
  // stackline (Phase 2). None holds a sealed column or a token hash.
  { name: 'StackPerson', rows: (tx, orgId) => tx.stackPerson.findMany({ where: { orgId }, orderBy: { email: 'asc' } }) },
  { name: 'StackTool', rows: (tx, orgId) => tx.stackTool.findMany({ where: { orgId }, orderBy: { slug: 'asc' } }) },
  { name: 'StackIntegration', rows: (tx, orgId) => tx.stackIntegration.findMany({ where: { orgId }, orderBy: { id: 'asc' } }) },
  { name: 'StackDecision', rows: (tx, orgId) => tx.stackDecision.findMany({ where: { orgId }, orderBy: { seq: 'asc' } }) },
  { name: 'StackImportBatch', rows: (tx, orgId) => tx.stackImportBatch.findMany({ where: { orgId }, orderBy: { committedAt: 'asc' } }) },
  { name: 'StackConfigVersion', rows: (tx, orgId) => tx.stackConfigVersion.findMany({ where: { orgId }, orderBy: [{ kind: 'asc' }, { version: 'asc' }] }) },
];

// An org-owned table left out on purpose, with the reason. INV-34 fails on any model with an orgId column that is in
// neither list, so a new table cannot silently drop out of every export.
export const exportSkipped: Readonly<Record<string, string>> = {};
