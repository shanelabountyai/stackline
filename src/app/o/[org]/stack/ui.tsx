import Link from 'next/link';
import type { OrgCtx } from '@/core/authz/guards';
import { can } from '@/core/authz/permissions';
import { formatMoney } from '@/lib/stack';
import type { StackState } from '@/app/stack/store';

// Shared pieces of the stack pages (docs/stackline/DESIGN-BRIEF.md). Display only: every status, date and amount comes
// from the store and the engines; nothing here computes one (CLAUDE.md rules 3 and 7).

export const words = (s: string | null | undefined) => (s ? s.replaceAll('_', ' ') : '—');

// The glyph and colour add to the word; neither replaces it (brief 5.1).
const GLYPH: Record<string, string> = {
  ok: '●', at_risk: '◐', missed: '▲', decided: '✓', flagged: '◐', clear: '●', overlap: '◐', no_owner: '▲', owner_unknown: '▲', owner_inactive: '▲',
};
export function StatusPill({ status }: { status: string }) {
  return (
    <span className={`stk-pill stk-s-${status}`} data-status={status}>
      <span aria-hidden="true">{GLYPH[status] ?? '–'} </span>
      {words(status)}
    </span>
  );
}

export const Money = ({ cents }: { cents: number | null }) => <span className="stk-money">{cents === null ? '—' : formatMoney(cents)}</span>;

/** Names for display: tool slug → product, person id → name. */
export function namesOf(s: StackState) {
  const tools = new Map(s.inventory.tools.map((t) => [t.id, t.product]));
  const people = new Map(s.inventory.people.map((p) => [p.id, p.name]));
  return { tool: (id: string) => tools.get(id) ?? id, person: (id: string | null) => (id === null ? 'no owner' : (people.get(id) ?? 'unknown person')) };
}

export const ToolLink = ({ slug, id, name }: { slug: string; id: string; name: string }) => <Link href={`/o/${slug}/stack/tools/${id}`}>{name}</Link>;

const TABS = [
  ['', 'Dashboard', false],
  ['tools', 'Inventory', false],
  ['calendar', 'Calendar', false],
  ['scenario', 'Scenario', false],
  ['import', 'Import', true],
  ['settings', 'Configuration', true],
] as const;
export type Tab = (typeof TABS)[number][0];

/** The page frame: h1, stack tabs, and the as-of line (brief 4). */
export function StackPage({ ctx, s, current, title, children }: { ctx: OrgCtx; s: StackState; current: Tab; title: string; children: React.ReactNode }) {
  const illustrative = Object.values(s.raw).some((d) => (d as { illustrative?: unknown } | null)?.illustrative === true);
  return (
    <main>
      <nav aria-label="Stack" className="stk-tabs">
        {TABS.filter(([, , admin]) => !admin || can(ctx.role, 'org.update')).map(([path, label]) => (
          <Link key={path} href={`/o/${ctx.slug}/stack${path ? `/${path}` : ''}`} aria-current={path === current ? 'page' : undefined}>{label}</Link>
        ))}
        <span className="stk-chip stk-role">signed in as: {ctx.role}</span>
      </nav>
      <h1>{title}</h1>
      {s.pinned ? (
        <p className="stk-pinned">Viewing as of <time data-stack-now={s.now}>{s.now}</time> (pinned in configuration)</p>
      ) : (
        <p className="stk-note">As of <time data-stack-now={s.now}>{s.now}</time> · business days from the org&rsquo;s calendar</p>
      )}
      {children}
      {illustrative && <p className="stk-note">The rules in use are illustrative examples, not recommendations. Synthetic data only.</p>}
    </main>
  );
}
