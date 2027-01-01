import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { stackOrg } from './stack-fixture';

// Phase 3 exit criterion 3: every stack page at 390 px, light and dark, has no sideways page scroll, and an automated
// axe scan (@axe-core/playwright, D-056) reports no violations. A scan, not an audit: it checks what axe's rules check.
test.use({ viewport: { width: 390, height: 844 } });

for (const colorScheme of ['light', 'dark'] as const) {
  test(`stack pages at 390 px, ${colorScheme}`, async ({ page, context }, info) => {
    const org = await stackOrg({ tools: true, assist: true });
    await org.signIn(context, 'ana.ruiz@example.com', 'admin');
    await page.emulateMedia({ colorScheme });

    const check = async (name: string, path: string, title: string) => {
      if (path) await page.goto(`${org.base}${path === '/' ? '' : path}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page, `${name}: document title`).toHaveTitle(`${title} · stackline`); // review 2026-12-15, item 10
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${name}: page width`).toBeLessThanOrEqual(390);
      await page.screenshot({ path: info.outputPath(`${name}.png`), fullPage: true });
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect.soft(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`), name).toEqual([]);
    };

    await check('dashboard', '/', 'Stack dashboard');
    await check('inventory', '/tools', 'Inventory');
    await check('tool', '/tools/sendquill', 'Tool');
    await expect(page.getByRole('heading', { name: /^Renewal brief draft/ })).toContainText(/fake model|template/);
    await check('calendar', '/calendar', 'Renewal calendar');
    await check('scenario', '/scenario?remove=sendquill', 'Consolidation scenario');
    await check('import', '/import', 'Import');
    // The two help lists are closed by default, so scan and measure them open as well (D-096).
    await page.getByText('Accepted values, column by column').click();
    await page.getByText(/^Capability ids \(/).click();
    await expect(page.getByText('in double quotes').first()).toBeVisible();
    await check('import-help-open', '', 'Import');
    await page.getByLabel('Or paste CSV text').fill('Vendor,Product,Capabilities,Owner Email,Renewal Date,Notice Days,Notice Basis,Annual Cost,Licence Model,Auto Renew\nExample,Tool,podcasting,,2027-07-01,30,calendar,100,flat,no\n');
    await page.getByRole('button', { name: 'Preview' }).click();
    await expect(page.getByRole('heading', { name: 'Preview' })).toBeVisible();
    await check('import-preview', '', 'Import');
    await check('settings', '/settings', 'Configuration');
    // Review 2026-12-15, item 9 (PRD 4.3): the retired reference tool shows no deadline and no findings.
    await check('tool-retired', '/tools/ferrowick', 'Tool');
    await expect(page.getByText('Retired: no findings are computed for this tool.')).toBeVisible();
    await expect(page.getByText('Notice deadline')).toHaveCount(0);
    await expect(page.getByText('Business days left')).toHaveCount(0);
  });
}
