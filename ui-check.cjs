const assert = require('node:assert/strict');

async function checkMill(page) {
  page.setDefaultTimeout(8000);
  await page.goto('http://127.0.0.1:4177');
  await page.getByLabel('Username', { exact: true }).fill('mill');
  await page.getByLabel('Password', { exact: true }).fill('sample-mill-1');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('heading', { name: /Good / }).waitFor();
  const modules = ['Sales', 'Quotations', 'Purchase', 'Dispatch', 'Quality', 'Stock', 'Mill', 'Maintenance', 'Masters', 'Expenses', 'Vehicles', 'Employees', 'Plant position', 'Reports', 'Users', 'Settings'];
  for (const name of modules) {
    await page.locator('.nav-item').filter({ hasText: name }).click();
    assert.equal(await page.locator('.page-head h1').textContent(), name);
    if (!['Plant position', 'Reports', 'Settings'].includes(name)) assert.equal(await page.locator('.lookup').count(), 1);
  }
  await page.locator('.nav-item').filter({ hasText: 'Mill' }).click();
  assert((await page.locator('tbody tr').first().innerText()).includes('Completed'));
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
  // Phase 2: business tax profile, quotations, stock controls, payroll, expenses and maintenance.
  assert.match(await page.locator('.business-panel').innerText(), /24ABCDE1234F1Z5/);
  await page.getByRole('button', { name: 'Business details', exact: true }).click();
  assert.equal(await page.getByLabel('GSTIN · 15 letters or numbers').inputValue(), '24ABCDE1234F1Z5');
  assert.equal(await page.getByLabel('Invoice prefix').inputValue(), 'KD');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.locator('.nav-item').filter({ hasText: 'Quotations' }).click();
  assert.match(await page.locator('.content').innerText(), /Open quotations/);
  assert((await page.locator('.content').innerText()).includes('Order'));
  assert((await page.locator('.content').innerText()).includes('Quotation'));
  await page.locator('.tools').getByRole('button', { name: 'New quotation' }).click();
  assert.equal(await page.locator('.sale-line').count(), 1);
  await page.locator('.sale-line select').selectOption({ index: 1 });
  await page.locator('.sale-line input').nth(0).fill('2');
  await page.locator('.sale-line input').nth(1).fill('42');
  assert.match(await page.locator('.tax-summary').innerText(), /Quotation total/);
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  const orderRow = page.locator('tbody tr').filter({ has: page.locator('.pill', { hasText: /^Order$/ }) }).first();
  await orderRow.getByRole('button', { name: 'Record advance', exact: true }).click();
  assert((await page.locator('.modal-body').innerText()).includes('balance before advance'));
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  const quoteRow = page.locator('tbody tr').filter({ has: page.locator('.pill', { hasText: /^Quotation$/ }) }).first();
  await quoteRow.getByRole('button', { name: 'Convert to order', exact: true }).click();
  assert((await page.locator('.modal-body').innerText()).includes('Advance received'));
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.locator('.nav-item').filter({ hasText: 'Stock' }).click();
  for (const heading of ['Low stock alerts', 'Finished lots · expiry & FEFO', 'Stock ledger']) {
    assert(await page.getByRole('heading', { name: heading }).isVisible());
  }
  const stockText = await page.locator('.content').innerText();
  assert(stockText.includes('Production output'));
  assert(stockText.includes('Sale'));
  await page.locator('.nav-item').filter({ hasText: 'Expenses' }).click();
  await page.getByLabel('Through date').fill('2026-12-18');
  const expenseText = await page.locator('.content').innerText();
  assert(expenseText.includes('Category'));
  assert(expenseText.includes('Unpaid'));
  const expenseDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV', exact: true }).first().click();
  const expenseDownload = await expenseDownloadPromise;
  assert.equal(expenseDownload.suggestedFilename(), 'expenses-register.csv');
  await page.locator('.nav-item').filter({ hasText: 'Employees' }).click();
  assert(await page.getByRole('heading', { name: 'Payroll payments' }).isVisible());
  assert(await page.locator('tbody tr').filter({ hasText: 'Former worker' }).getByText('Exited', { exact: true }).isVisible());
  await page.locator('tbody tr').filter({ hasText: 'Sample worker' }).getByRole('button', { name: 'Record exit', exact: true }).waitFor();
  await page.locator('.nav-item').filter({ hasText: 'Maintenance' }).click();
  assert.match(await page.locator('.content').innerText(), /Open jobs/);
  const maintenanceRow = page.locator('tbody tr').filter({ hasText: 'Mill roller' }).first();
  const completeJob = maintenanceRow.getByRole('button', { name: 'Complete', exact: true });
  if (await completeJob.count()) {
    await completeJob.click();
    await page.locator('.modal-foot').getByRole('button', { name: /Complete/ }).click();
  }
  await page.locator('tbody tr').filter({ hasText: 'Mill roller' }).getByText('Completed', { exact: true }).waitFor();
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
  await page.locator('tbody tr').first().getByRole('button', { name: 'Pay supplier', exact: true }).click();
  assert.match(await page.locator('.modal-body').innerText(), /Outstanding payable ₹/);
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.locator('tbody tr').first().getByRole('button', { name: 'Reject receipt', exact: true }).click();
  assert((await page.locator('.modal-body').innerText()).includes('Receipt lot'));
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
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
  for (const name of ['Top expenses', 'Top selling parties']) {
    assert(await page.getByRole('heading', { name }).isVisible());
  }
  await page.getByLabel('Report period').selectOption('3m');
  assert.match(await page.locator('.stat-label').first().textContent(), /Sales · Last 3 months/);
  await page.getByLabel('Report period').selectOption('range');
  await page.getByLabel('From date').fill('2026-12-01');
  await page.getByLabel('To date').fill('2026-12-18');
  assert.match(await page.locator('.stat-label').first().textContent(), /Sales · 2026-12-01 to 2026-12-18/);
  await page.getByLabel('Report period').selectOption('month');
  await page.getByLabel('Through date').fill('2026-12-18');
  await page.locator('.nav-item').filter({ hasText: 'Plant position' }).click();
  await page.getByLabel('Report period').selectOption('6m');
  assert(await page.getByRole('heading', { name: /Sales planner/ }).isVisible());
  assert.match(await page.locator('.planner-grid').innerText(), /required per day/i);
  await page.getByLabel('Report period').selectOption('month');
  await page.getByLabel('Through date').fill('2026-12-18');
  await page.locator('.nav-item').filter({ hasText: 'Reports' }).click();
  for (const name of ['Profit & loss', 'Stock value report']) {
    assert(await page.getByRole('heading', { name, exact: true }).isVisible());
  }
  const reportText = await page.locator('.reports-page').innerText();
  assert(reportText.includes('Finished Food Value'));
  assert(reportText.includes('Raw Material Value'));
  assert(reportText.includes('Net profit'));
  await page.getByLabel('Report period').selectOption('3m');
  assert(await page.getByRole('heading', { name: 'Month by month' }).isVisible());
  await page.getByLabel('Report period').selectOption('month');
  await page.locator('.nav-item').filter({ hasText: 'Vehicles' }).click();
  await page.getByLabel('Through date').fill('2026-12-18');
  assert(await page.getByRole('heading', { name: 'Vehicle expense report' }).isVisible());
  const fleetText = await page.locator('.vehicle-report-panel').innerText();
  assert(fleetText.includes('Diesel'));
  assert(fleetText.includes('Average mileage'));
  await page.getByLabel('Report period').selectOption('range');
  await page.getByLabel('From date').fill('2026-12-10');
  await page.getByLabel('To date').fill('2026-12-18');
  assert.match(await page.locator('.vehicle-report-panel').innerText(), /2026-12-10 to 2026-12-18/);
  await page.getByLabel('Report period').selectOption('month');
  await page.getByLabel('Through date').fill('2026-12-18');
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
  const settingsLayout = await page.evaluate(() => {
    const panel = document.querySelector('.settings-company-panel.update-hero');
    const actions = panel?.querySelector('.settings-license-actions');
    const status = panel?.querySelector('.update-status');
    return {
      panel: panel?.getBoundingClientRect().width || 0,
      actions: actions?.getBoundingClientRect().width || 0,
      buttons: [...(actions?.querySelectorAll('.btn') || [])].map((button) => button.getBoundingClientRect().width),
      status: status?.getBoundingClientRect().width || 0,
    };
  });
  assert(settingsLayout.buttons.length >= 2);
  assert(
    settingsLayout.buttons.every((width) => width > 60 && width < settingsLayout.panel * 0.75),
    `Settings action buttons should stay compact: ${JSON.stringify(settingsLayout)}`,
  );
  assert(settingsLayout.status > 0 && settingsLayout.status <= settingsLayout.panel);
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
    for (const name of ['Dashboard', 'Purchase', 'Sales', 'Quotations', 'Stock', 'Maintenance', 'Masters', 'Expenses', 'Dispatch', 'Vehicles', 'Employees', 'Plant position', 'Reports', 'Settings']) {
      if (width <= 760) {
        await page.getByRole('button', { name: 'Open navigation' }).click();
        await page.waitForTimeout(220);
      }
      await page.locator('.nav-item').filter({ hasText: name }).click();
      await page.waitForTimeout(230);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, `${name} overflows at ${width}px`);
      if (name === 'Settings') {
        await page.getByRole('button', { name: /Software updates/ }).click();
        const compact = await page.evaluate(() => {
          const panel = document.querySelector('.settings-company-panel');
          const button = panel?.querySelector('.settings-license-actions .btn');
          return {
            panel: panel?.getBoundingClientRect().width || 0,
            button: button?.getBoundingClientRect().width || 0,
          };
        });
        assert(
          compact.button > 60 && compact.button < compact.panel * 0.85,
          `Settings action button stretches at ${width}px: ${JSON.stringify(compact)}`,
        );
      }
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
