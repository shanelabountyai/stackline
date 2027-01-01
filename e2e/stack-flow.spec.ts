import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { stackOrg } from './stack-fixture';

// Phase 3 exit criteria 1 and 2 (IMPLEMENTATION_PLAN), against the production build. The expected figures are the
// golden cases' (PRD 4.3, 7.3, 9.1, 9.2, 11.2), with "now" pinned to 2027-03-01.

const IM: string = JSON.parse(readFileSync('fixtures/golden/import.json', 'utf8')).file;

test('an admin imports the IM file, fixes it and commits; a tool owner decides and the status becomes decided', async ({ page, context }) => {
  const org = await stackOrg({ tools: false });
  await org.signIn(context, 'ana.ruiz@example.com', 'admin');
  await page.goto(`${org.base}/import`);
  const box = page.getByLabel('Or paste CSV text');
  const commit = page.getByRole('button', { name: 'Commit import' });

  await box.fill(IM);
  await page.getByRole('button', { name: 'Preview' }).click();
  await expect(page.getByText('9 data rows · 6 with errors · 3 warnings · 3 would be added')).toBeVisible();
  await expect(commit).toBeDisabled();
  // Review 2026-12-15 item 10 (WCAG 4.1.3, D-094): the preview's result is announced by a polite live region.
  const live = page.locator('#import-live');
  await expect(live).toHaveAttribute('aria-live', 'polite');
  await expect(live).toHaveText('Preview: 9 data rows, 6 with errors, 3 warnings, 3 would be added.');
  // Item 11 (D-093): each problem is a sentence with its code beside it.
  await expect(page.getByText('Not a real date written as YYYY-MM-DD or M/D/YYYY, from 2000 to 2099.')).toBeVisible();

  // The fix: keep the header and the three clean rows (lines 2 to 4).
  await box.fill(IM.split('\n').slice(0, 4).join('\n') + '\n');
  await page.getByRole('button', { name: 'Preview' }).click();
  await expect(page.getByText('3 data rows · 0 with errors')).toBeVisible();
  await commit.click();
  await expect(page.getByRole('status')).toHaveText('Imported 3 tool(s).');
  await expect(live).toHaveText('');

  await org.signIn(context, 'ben.okafor@example.com', 'member'); // owns Sendquill Mail
  await page.goto(`${org.base}/tools/sendquill-mail`);
  const head = page.locator('p.stk-head').first();
  await expect(head.locator('[data-status]')).toHaveAttribute('data-status', 'at_risk');
  await page.getByRole('radio', { name: 'renegotiate' }).check();
  await page.getByLabel(/^Reason/).fill('Ask for 15 fewer seats at renewal');
  await page.getByRole('button', { name: 'Record decision' }).click();
  await expect(head.locator('[data-status]')).toHaveAttribute('data-status', 'decided');
  await expect(page.getByRole('cell', { name: '#1 renegotiate' })).toBeVisible();
});

test('the dashboard, calendar and a scenario show the engines’ numbers for the reference org', async ({ page, context }) => {
  const org = await stackOrg({ tools: true });
  await org.signIn(context, 'dee.marsh@example.com', 'member');

  await page.goto(org.base);
  await expect(page.getByText('Viewing as of 2027-03-01')).toBeVisible();
  const tile = (name: string) => page.locator(`[data-count="${name}"]`);
  await expect(tile('overlap')).toHaveText('3overlapping capabilities · $153,600.00');
  await expect(tile('shelfware')).toHaveText('3shelfware flags · $36,840.00 idle seats');
  await expect(tile('renewal')).toHaveText('1renewals at risk or missed');
  await expect(tile('orphans')).toHaveText('2orphaned tools');

  await page.goto(`${org.base}/calendar`); // CAL-01
  await expect(page.getByText('Active tools renewing up to 2027-08-28: $93,600.00')).toBeVisible();
  for (const [month, total] of [['2027-04', '$18,000.00'], ['2027-05', '$24,000.00'], ['2027-06', '$51,600.00']]) {
    await expect(page.getByRole('heading', { name: `${month} · ${total}` })).toBeVisible();
  }
  await expect(page.locator('section[data-month]')).toHaveCount(3);

  await page.goto(`${org.base}/scenario`); // CS-01
  await page.getByRole('checkbox', { name: 'Mail', exact: true }).check();
  await page.getByRole('button', { name: 'Run scenario' }).click();
  await expect(page).toHaveURL(/remove=sendquill$/);
  const out = (name: string) => page.locator(`[data-out="${name}"]`);
  await expect(out('runRate')).toHaveText('$18,000.00');
  await expect(out('avoidable')).toHaveText('$18,000.00');
  await expect(out('lockedIn')).toHaveText('$0.00');
  await expect(out('broken')).toHaveText('Forms → Mail (list sign-ups)');
  await expect(out('retiredWith')).toHaveText('none');
  await expect(out('gaps')).toHaveText('none');
  await expect(out('overlapsAfter').getByRole('listitem')).toHaveCount(2);
});
