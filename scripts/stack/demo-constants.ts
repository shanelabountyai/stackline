// The demo's fixed "today" and scenario, shared by seed.ts (D-069) and demo-numbers.ts (D-073).
export const DEMO_AS_OF = '2027-03-01';
export const DEMO_SCENARIO = ['sendquill'] as const;
export const DEMO_DECISION = { toolId: 'sendquill', kind: 'renegotiate', reason: 'Ask for 15 fewer seats at renewal' } as const;
/** Reference people who sign in: their person rows take a template demo user's email, so the decision form finds them (D-068). */
export const DEMO_EMAIL: Readonly<Record<string, string>> = { 'p-ana': 'admin@acme.demo.test', 'p-ben': 'member@acme.demo.test' };
