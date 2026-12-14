// Orphans (PRD 8.2): an active tool with no active owner.
import { activeTools, byId, type Person, type Tool } from './inventory';

export type OrphanCode = 'no_owner' | 'owner_unknown' | 'owner_inactive';

export function orphanCode(tool: Tool, people: readonly Person[]): OrphanCode | null {
  if (tool.ownerId === null) return 'no_owner';
  const p = people.find((x) => x.id === tool.ownerId);
  if (!p) return 'owner_unknown';
  return p.active ? null : 'owner_inactive';
}

export function orphans(tools: readonly Tool[], people: readonly Person[]): { toolId: string; code: OrphanCode }[] {
  const out: { toolId: string; code: OrphanCode }[] = [];
  for (const t of [...activeTools(tools)].sort(byId)) {
    const code = orphanCode(t, people);
    if (code) out.push({ toolId: t.id, code });
  }
  return out;
}
