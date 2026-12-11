// The demo's fixed "today" and scenario, shared by seed.ts (D-069) and demo-numbers.ts (D-073).
export const DEMO_AS_OF = '2027-03-01';
export const DEMO_SCENARIO = ['sendquill'] as const;
export const DEMO_DECISION = { toolId: 'sendquill', kind: 'renegotiate', reason: 'Ask for 15 fewer seats at renewal' } as const;
