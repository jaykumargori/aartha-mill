const assert = require('node:assert/strict');

async function checkMill(page) {
  page.setDefaultTimeout(8000);
  await page.goto('http://127.0.0.1:4177');
  await page.getByLabel('Username', { exact: true }).fill('mill');
  await page.getByLabel('Password', { exact: true }).fill('sample-mill-1');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('heading', { name: /Good / }).waitFor();
  const modules = ['Sales', 'Purchase', 'Dispatch', 'Quality', 'Stock', 'Mill', 'Masters', 'Expenses', 'Vehicles', 'Employees', 'Plant position', 'Users', 'Settings'];
  for (const name of modules) {
    await page.locator('.nav-item').filter({ hasText: name }).click();
    assert.equal(await page.locator('.page-head h1').textContent(), name);
    if (!['Plant position', 'Settings'].includes(name)) assert.equal(await page.locator('.lookup').count(), 1);
  }
  await page.locator('.nav-item').filter({ hasText: 'Mill' }).click();
  await page.locator('tbody tr').first().getByRole('button', { name: 'View', exact: true }).click();
  assert((await page.locator('.modal-body').innerText()).includes('Input lot'));
  await page.locator('.modal-foot').getByRole('button', { name: 'Close', exact: true }).click();
  await page.locator('.nav-item').filter({ hasText: 'Masters' }).click();
  assert(!(await page.locator('tbody').innerText()).includes('Bajra'));
  assert.match(await page.locator('tbody').innerText(), /₹/);
  assert.match(await page.locator('tbody tr').filter({ hasText: 'Electricity / kWh' }).innerText(), /₹8/);
  await page.locator('.tools').getByRole('button', { name: 'New master' }).click();
  await page.locator('.modal-body select').first().selectOption('Customer');
  await page.getByLabel('Name · use 30KG suffix for packs').fill('UI Delete Customer');
  await page.locator('.modal-foot').getByRole('button', { name: 'Save · New master', exact: true }).click();
  await page.locator('tbody tr').filter({ hasText: 'UI Delete Customer' }).waitFor();
  await page.locator('tbody tr').filter({ hasText: 'UI Delete Customer' }).getByRole('button', { name: 'Delete master', exact: true }).click();
  await page.locator('.modal-body').getByText('UI Delete Customer').waitFor();
  await page.locator('.modal-foot').getByRole('button', { name: 'Delete master', exact: true }).click();
  await page.locator('tbody tr').filter({ hasText: 'UI Delete Customer' }).waitFor({ state: 'detached' });
  await page.locator('.tools').getByRole('button', { name: 'New master' }).click();
  await page.locator('.modal-body select').first().selectOption('Customer');
  await page.getByLabel('Name · use 30KG suffix for packs').fill('Sample Mart');
  await page.locator('.modal-foot').getByRole('button', { name: 'Save · New master', exact: true }).click();
  await page.locator('.modal-body .form-error').waitFor();
  assert.match(await page.locator('.modal-body .form-error').innerText(), /already exists/i);
  await page.locator('.modal-foot').getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.locator('.nav-item').filter({ hasText: 'Sales' }).click();
  await page.locator('.lookup').fill('#14');
  assert.equal(await page.locator('tbody tr').count(), 1);
  await page.locator('.lookup').fill('');
  await page.locator('thead .sort').first().click();
  assert.equal(await page.locator('tbody tr td').first().textContent(), '#1');
  await page.getByLabel('Search all mill records').fill('Sample Mart');
  await page.locator('.results button').filter({ hasText: 'Customer · Sales' }).first().click();
  assert.equal(await page.locator('.lookup').inputValue(), 'Sample Mart');
  assert.equal(await page.locator('.page-head h1').textContent(), 'Sales');
  await page.locator('.lookup').fill('');
  assert(await page.locator('.tools').getByRole('button', { name: 'Sales order' }).isVisible());
  await page.locator('.tools').getByRole('button', { name: 'Sales order' }).click();
  assert.equal(await page.locator('dialog[open]').count(), 1);
  await page.getByRole('button', { name: '＋ Add product' }).click();
  assert.equal(await page.locator('.sale-line').count(), 2);
  assert.equal(await page.locator('.modal-body h3').textContent(), 'Net ₹0');
  await page.locator('.sale-line').nth(1).getByRole('button', { name: 'Remove line' }).click();
  assert.equal(await page.locator('.sale-line').count(), 1);
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  assert.equal(await page.locator('dialog').count(), 0);
  await page.locator('.nav-item').filter({ hasText: 'Purchase' }).click();
  await page.locator('tbody tr').first().getByRole('button', { name: 'View', exact: true }).click();
  assert((await page.locator('.modal-body').innerText()).includes('Receipt 1'));
  await page.locator('.modal-foot').getByRole('button', { name: 'Close', exact: true }).click();
  await page.locator('.nav-item').filter({ hasText: 'Sales' }).click();
  await page.locator('tbody tr').first().getByRole('button', { name: 'Invoice', exact: true }).click();
  assert((await page.locator('.invoice').innerText()).includes('Line discount'));
  await page.locator('.modal-foot').getByRole('button', { name: 'Close', exact: true }).click();
  await page.locator('.nav-item').filter({ hasText: 'Dispatch' }).click();
  if (!(await page.getByRole('button', { name: 'Deliver', exact: true }).count())) {
    await page.getByRole('button', { name: 'New dispatch', exact: false }).click();
    const dispatchFields = page.locator('.modal-body select');
    await dispatchFields.nth(0).selectOption({ index: 1 });
    await dispatchFields.nth(1).selectOption({ index: 1 });
    const dispatchInputs = page.locator('.modal-body input');
    await dispatchInputs.nth(0).fill('UI test driver');
    await dispatchInputs.nth(1).fill('0000000000');
    await dispatchInputs.nth(2).fill('UI-DISPATCH');
    await dispatchInputs.nth(3).fill('UI test destination');
    await page.getByRole('button', { name: 'Save · New dispatch' }).click();
    await page.getByRole('button', { name: 'Deliver', exact: true }).waitFor();
  }
  await page.getByRole('button', { name: 'Deliver', exact: true }).click();
  assert((await page.locator('.modal-body').innerText()).includes('does not issue it again'));
  await page.getByRole('button', { name: 'Confirm gate-out' }).click();
  await page.locator('.data-table tbody').getByText('Delivered', { exact: true }).first().waitFor();
  await page.locator('.nav-item').filter({ hasText: 'Quality' }).click();
  assert((await page.locator('.content').innerText()).includes('Receipt lots'));
  assert((await page.locator('.content').innerText()).includes('Released'));
  await page.locator('.nav-item').filter({ hasText: 'Dashboard' }).click();
  await page.getByRole('textbox', { name: 'Through date' }).fill('2026-12-18');
  assert.equal(await page.locator('.stat-value').first().textContent(), '₹99,560');
  for (const name of ['Revenue trajectory', 'Product sales mix', 'Customer channels', 'Monthly target']) {
    assert(await page.getByRole('heading', { name }).isVisible());
  }
  const hint = page.locator('.bar-column .chart-hint').last();
  await hint.focus();
  assert(await hint.locator('.hint-bubble').isVisible());
  assert((await hint.locator('.hint-bubble').innerText()).includes('Invoiced sales'));
  await page.locator('.nav-item').filter({ hasText: 'Settings' }).click();
  assert((await page.locator('.content').innerText()).includes('Local mode · this computer'));
  await page.getByRole('button', { name: /Backup & recovery/ }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download company backup' }).click();
  const backupDownload = await downloadPromise;
  assert(backupDownload.suggestedFilename().endsWith('.aartha-mill.json'));
  await page.getByRole('button', { name: /Software updates/ }).click();
  await page.getByRole('button', { name: 'Check for updates' }).click();
  await page.waitForFunction(() => document.querySelector('.update-status')?.textContent.includes('1.1.0'));
  assert((await page.locator('.update-status').innerText()).includes('1.1.0'));
  await page.locator('.nav-item').filter({ hasText: 'Dashboard' }).click();
  await page.locator('.trend-point foreignObject .chart-hint').last().hover();
  assert(await page.locator('.trend-point .hint-bubble').last().isVisible());
  await page.locator('.donut-legend button').first().focus();
  assert(await page.locator('.donut-legend .hint-bubble').first().isVisible());
  await page.locator('.metric .chart-hint').first().focus();
  assert(await page.locator('.metric .hint-bubble').first().isVisible());
  for (const width of [960, 768, 760, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    assert(await page.getByLabel('Search all mill records').isVisible());
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    if (width <= 760) {
      await page.getByRole('button', { name: 'Open navigation' }).click();
      await page.waitForTimeout(250);
      await page.locator('.nav-item').filter({ hasText: 'Mill' }).click();
      await page.waitForTimeout(250);
      assert.equal(await page.locator('.sidebar').evaluate(el => el.classList.contains('open')), false);
      const table = await page.locator('.table-wrap').evaluate(el => ({ width: el.clientWidth, scroll: el.scrollWidth }));
      assert(table.scroll > table.width, 'Mill register should scroll horizontally on small screens');
    }
    for (const name of ['Dashboard', 'Purchase', 'Dispatch', 'Vehicles', 'Employees', 'Plant position']) {
      if (width <= 760) {
        await page.getByRole('button', { name: 'Open navigation' }).click();
        await page.waitForTimeout(220);
      }
      await page.locator('.nav-item').filter({ hasText: name }).click();
      await page.waitForTimeout(230);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, `${name} overflows at ${width}px`);
    }
  }
  console.log('Mill browser UI passed: all modules, navigation, search, sorting, drawers, date filter, charts and responsive layouts');
}

module.exports = { checkMill };

if (require.main === module) {
  let chromium;
  try { chromium = require('playwright').chromium; }
  catch { chromium = require(process.env.PLAYWRIGHT_CORE || '/Users/jaykumargori/.npm/_npx/31e32ef8478fbf80/node_modules/playwright-core').chromium; }
  (async () => {
    const browser = await chromium.launch({ channel: 'chrome', headless: true });
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    try {
      await checkMill(page);
    } catch (error) {
      console.error(await page.locator('body').innerText());
      await page.screenshot({ path: '/Users/jaykumargori/Projects/Aartha/output/playwright/mill-test-failure.png', fullPage: true });
      throw error;
    } finally {
      await browser.close();
    }
  })().catch(error => { console.error(error); process.exitCode = 1; });
}
