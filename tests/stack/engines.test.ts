import { describe, expect, it } from 'vitest';
import { FakeModel, briefTemplate, categorise, recordDecision, renewalBrief, renewalStatuses, scenario, shelfwareAll, type DecisionEntry } from '../../src/lib/stack';
import { cfg, ref } from './helpers';

describe('decisions', () => {
  const attempt = { toolId: 'pathwyre', renewalDate: '2027-05-03', kind: 'keep', reason: 'Still the only CMS we run' };
  it('an actor with no person never matches a tool with no owner', () => {
    expect(recordDecision([], attempt, { personId: null, role: 'member' }, ref.tools, '2027-03-01').code).toBe('NOT_ALLOWED');
    expect(recordDecision([], attempt, { personId: null, role: 'admin' }, ref.tools, '2027-03-01').code).toBe('ACCEPTED');
  });
  it('reaches UNKNOWN_TOOL and BAD_KIND, and never changes the trail it is given', () => {
    const trail: DecisionEntry[] = [];
    expect(recordDecision(trail, { ...attempt, toolId: 'nosuch' }, { personId: 'p-ana', role: 'admin' }, ref.tools, '2027-03-01').code).toBe('UNKNOWN_TOOL');
    expect(recordDecision(trail, { ...attempt, kind: 'pause' }, { personId: 'p-ana', role: 'admin' }, ref.tools, '2027-03-01').code).toBe('BAD_KIND');
    const r = recordDecision(Object.freeze(trail) as DecisionEntry[], attempt, { personId: 'p-ana', role: 'owner' }, ref.tools, '2027-03-01');
    expect(r.entry).toMatchObject({ seq: 1, reason: 'Still the only CMS we run', supersedes: null });
    expect(trail).toHaveLength(0);
  });
  it('a scorekeeper who owns the tool may decide; one who does not may not', () => {
    expect(recordDecision([], { ...attempt, toolId: 'leadmoss', renewalDate: '2027-06-01' }, { personId: 'p-dee', role: 'scorekeeper' }, ref.tools, '2027-03-01').code).toBe('ACCEPTED');
    expect(recordDecision([], { ...attempt, toolId: 'leadmoss', renewalDate: '2027-06-01' }, { personId: 'p-ben', role: 'scorekeeper' }, ref.tools, '2027-03-01').code).toBe('NOT_ALLOWED');
  });
});

describe('scenario', () => {
  it('a repeated id is DUPLICATE_IN_SCENARIO on its second entry; an empty list is valid', () => {
    expect(scenario(ref, ['sendquill', 'sendquill'], cfg, '2027-03-01').errors).toEqual([{ toolId: 'sendquill', code: 'DUPLICATE_IN_SCENARIO' }]);
    expect(scenario(ref, [], cfg, '2027-03-01').result).toEqual({
      annualRunRateCents: 0, avoidableCents: 0, lockedInCents: 0, broken: [], retiredWith: [], capabilityGaps: [], overlapsAfter: ['email-campaigns', 'forms-landing-pages', 'marketing-automation'],
    });
  });
});

describe('retired tools take part in nothing', () => {
  it('left out of renewal statuses and shelfware', () => {
    expect(renewalStatuses(ref.tools, [], cfg, '2027-03-01').map((s) => s.toolId)).not.toContain('ferrowick');
    expect(shelfwareAll(ref.tools, cfg.shelfware).map((s) => s.toolId)).not.toContain('ferrowick');
  });
});

describe('assist behind the fake', () => {
  it('non-JSON or non-object model output falls back to the template', () => {
    const m = new FakeModel([
      { task: 'categorise', input: 'Runs our webinars', output: 'webinars' },
      { task: 'categorise', input: 'Hosts landing pages', output: '["cms"]' },
    ]);
    expect(categorise('Runs our webinars', m, cfg.taxonomy, cfg.keywords)).toEqual({ capability: 'webinars', source: 'template' });
    expect(categorise('Hosts landing pages', m, cfg.taxonomy, cfg.keywords)).toEqual({ capability: 'forms-landing-pages', source: 'template' });
  });
  it('keywords match whole words only', () => {
    const none = new FakeModel([]);
    expect(categorise('Socialite guest lists', none, cfg.taxonomy, cfg.keywords).source).toBe('none');
    expect(categorise('Our WORKFLOWS, mostly', none, cfg.taxonomy, cfg.keywords).capability).toBe('marketing-automation');
  });
  it('a fixture brief is used only if it names the tool and fits 1,200 characters', () => {
    const ok = new FakeModel([{ task: 'brief', input: 'sendquill@2027-03-01', output: 'Draft for Sendquill Mail.' }]);
    expect(renewalBrief(ref, [], 'sendquill', cfg, ok, '2027-03-01')).toEqual({ text: 'Draft for Sendquill Mail.', source: 'fake_model' });
    const noName = new FakeModel([{ task: 'brief', input: 'sendquill@2027-03-01', output: 'Draft for sendquill mail.' }]);
    expect(renewalBrief(ref, [], 'sendquill', cfg, noName, '2027-03-01').source).toBe('template');
    const long = new FakeModel([{ task: 'brief', input: 'sendquill@2027-03-01', output: `Sendquill Mail ${'x'.repeat(1200)}` }]);
    expect(renewalBrief(ref, [], 'sendquill', cfg, long, '2027-03-01').source).toBe('template');
  });
  it('the template covers a flat orphan, missed and decided', () => {
    const t = briefTemplate(ref, [], 'pathwyre', cfg, '2027-04-05');
    expect(t).toContain('Owner: none');
    expect(t).toContain('(notice deadline passed)');
    expect(t).toContain('Annual cost $24,000.00.\n');
    expect(t).toContain('Findings: overlap in forms-landing-pages; no active owner.');
    const d: DecisionEntry = { seq: 1, toolId: 'brimlark', renewalDate: '2027-09-01', kind: 'cut', reason: 'Consolidate onto Mailorra', actorPersonId: 'p-ana', actorRole: 'admin', at: '2027-03-01', supersedes: null };
    const b = briefTemplate(ref, [d], 'brimlark', cfg, '2027-03-01');
    expect(b).toContain('Owner: Cy Lindqvist');
    expect(b).toContain('(decided: cut)');
    expect(b).toContain('Findings: overlap in marketing-automation; shelfware (inactive); no active owner.');
  });
});
