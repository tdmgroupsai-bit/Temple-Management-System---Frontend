// Browser smoke test. Signs in as every demo role through the real login screen, opens every page
// that role can see, and fails on: a JavaScript error, a failed API call, a CORS error, or an error
// panel on the page. Also walks the public website and one full add → edit → deactivate → reactivate
// round trip. Screenshots go to tests/output.
//
//   node tests/ui-smoke.mjs            (frontend on :5173 and backend running; uses installed Edge or Chrome)
//   SHOTS=all node tests/ui-smoke.mjs  (a screenshot of every page, not only the key ones)
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const SITE = process.env.SITE_URL || 'http://localhost:5173';
const OUT = new URL('./output/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const shot = (page, name, opts = {}) => page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, OUT)), ...opts });

// The backend's seed accounts (local development data only; the seed is refused in production).
const ROLES = [
  { key: 'owner', label: 'Platform owner', email: 'owner@platform.local', password: 'Owner@12345' },
  { key: 'superadmin', label: 'Super Admin', email: 'superadmin@demojaintrust.org', password: 'SuperAdmin@123' },
  { key: 'templeadmin', label: 'Temple Admin', email: 'admin.parshwanath@demojaintrust.org', password: 'TempleAdmin@123' },
  { key: 'munim', label: 'Munim Saab', email: 'munim@demojaintrust.org', password: 'Staff@1234' },
  { key: 'bhandari', label: 'Bhandari', email: 'bhandari@demojaintrust.org', password: 'Staff@1234' },
  { key: 'kosh', label: 'Koshadhyaksh', email: 'kosh@demojaintrust.org', password: 'Staff@1234' },
];
const KEY_SHOTS = new Set(['home', 'org-dashboard', 'temple-dashboard', 'staff', 'campaigns', 'designations', 'monthly-sheet', 'attendance-setup', 'reports', 'temple-profile', 'inventory-items', 'my-volunteer']);

const problems = [];
let pagesVisited = 0;
let apiCalls = 0;

const browser = await chromium.launch({ channel: process.env.BROWSER || 'msedge', headless: true }).catch(() => chromium.launch({ channel: 'chrome', headless: true }));

async function newSession(label) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.on('pageerror', (e) => problems.push(`[${label}] JS error on ${page.url()}: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    // A 4xx the page handles is reported separately below, with its path.
    if (/Failed to load resource/.test(text)) return;
    problems.push(`[${label}] console error on ${page.url()}: ${text.slice(0, 300)}`);
  });
  page.on('requestfailed', (r) => {
    if (r.failure()?.errorText.includes('ERR_ABORTED')) return;
    problems.push(`[${label}] request failed (${r.failure()?.errorText}): ${r.method()} ${r.url()}`);
  });
  page.on('response', (r) => {
    const url = r.url();
    if (!url.startsWith('http') || url.startsWith(SITE)) return; // blob: and the site's own files
    apiCalls++;
    if (r.status() >= 400) problems.push(`[${label}] ${r.status()} ${r.request().method()} ${new URL(url).pathname} (on ${new URL(page.url()).pathname})`);
    const origin = r.headers()['access-control-allow-origin'];
    if (origin !== SITE && origin !== '*' && !new URL(url).pathname.startsWith('/uploads/')) problems.push(`[${label}] missing CORS header on ${new URL(url).pathname}: ${origin}`);
  });
  return { context, page };
}

const settle = async (page) => {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(250);
};

async function signIn(page, role) {
  // The platform owner signs in at the private address when the backend has PLATFORM_OWNER_LOGIN_KEY.
  const ownerKey = process.env.OWNER_LOGIN_KEY;
  await page.goto(role.key === 'owner' && ownerKey ? `${SITE}/access/${ownerKey}` : `${SITE}/login`);
  await page.getByLabel('Email').fill(role.email);
  await page.getByLabel('Password').fill(role.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20_000 });
  await settle(page);
}

/** Opens the demo temple that has halls, campaigns and events (if this user can switch temples). */
async function openMainTemple(page) {
  const switcher = page.getByRole('button', { name: 'Switch temple' });
  if (!(await switcher.count())) return;
  await switcher.click();
  await page.getByRole('menuitem', { name: /Parshwanath/ }).click();
  await settle(page);
}

async function checkPage(page, label, name) {
  await settle(page);
  pagesVisited++;
  for (const text of ['Something went wrong', 'Cannot reach the server', 'You do not have access to this']) {
    if (await page.getByText(text, { exact: true }).count()) problems.push(`[${label}] "${text}" shown on ${name}`);
  }
}

// ---- every role, every page ---------------------------------------------------------------
for (const role of ROLES) {
  const { context, page } = await newSession(role.key);
  try {
    await signIn(page, role);
    await openMainTemple(page);
    await checkPage(page, role.key, 'home');
    if (role.key === 'superadmin' || role.key === 'devotee' || role.key === 'pujari') await shot(page, `${role.key}-home`, { fullPage: true });

    // Home lists every page this role can open.
    const ids = await page.locator('main a[href^="/p/"]').evaluateAll((links) => [...new Set(links.map((a) => a.getAttribute('href').slice(3)))]);
    console.log(`${role.label.padEnd(16)} ${ids.length} pages`);
    for (const id of ids) {
      await page.goto(`${SITE}/p/${id}`);
      await checkPage(page, role.key, id);
      if (new URL(page.url()).pathname !== `/p/${id}`) problems.push(`[${role.key}] /p/${id} redirected to ${new URL(page.url()).pathname}`);
      if (process.env.SHOTS === 'all' || (role.key === 'superadmin' && KEY_SHOTS.has(id)) || (role.key === 'devotee' && id === 'my-volunteer')) await shot(page, `${role.key}-${id}`, { fullPage: true });
    }
  } catch (e) {
    problems.push(`[${role.key}] ${e.message.split('\n')[0]}`);
    await shot(page, `FAIL-${role.key}`).catch(() => {});
  }
  await context.close();
}

// ---- CRUD round trip, as the Super Admin ----------------------------------------------------
{
  const { context, page } = await newSession('crud');
  try {
    await signIn(page, ROLES[1]);
    await openMainTemple(page);
    const name = `Smoke Vendor ${Date.now().toString().slice(-6)}`;
    await page.goto(`${SITE}/p/vendors`);
    await settle(page);
    await page.getByRole('button', { name: 'Add vendor' }).click();
    await page.getByLabel('Name').fill(name);
    await page.getByLabel('Contact person').fill('Test Person');
    await page.getByLabel('Phone').fill('9876543210');
    await shot(page, 'crud-add-form');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await page.getByText('Vendor added').waitFor({ timeout: 10_000 });
    const row = page.getByRole('row').filter({ hasText: name });
    await row.waitFor({ timeout: 10_000 });

    await row.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: 'Edit' }).click();
    await page.getByLabel('Contact person').fill('Edited Person');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await page.getByText('Changes saved').waitFor({ timeout: 10_000 });
    await row.filter({ hasText: 'Edited Person' }).waitFor({ timeout: 10_000 });

    await row.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: 'View details' }).click();
    await page.getByRole('dialog').getByText('Edited Person').waitFor({ timeout: 10_000 });
    await shot(page, 'crud-detail');
    await page.keyboard.press('Escape');

    await row.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: 'Deactivate' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Deactivate' }).click();
    await page.getByText('Deactivate: done').waitFor({ timeout: 10_000 });
    await row.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: 'Reactivate' }).click();
    await page.getByText('Reactivate: done').waitFor({ timeout: 10_000 });
    // Leave the test vendor switched off (the backend keeps vendors; there is no delete).
    await row.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: 'Deactivate' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Deactivate' }).click();
    await row.getByText('No', { exact: true }).waitFor({ timeout: 10_000 });
    console.log('CRUD round trip   add → edit → details → deactivate → reactivate → deactivate: ok');

    // Command palette and dark theme.
    await page.keyboard.press('Control+k');
    await page.getByPlaceholder('Search pages, temples, commands…').fill('expens');
    await shot(page, 'palette');
    await page.keyboard.press('Enter');
    await page.waitForURL(/\/p\/expenses$/, { timeout: 10_000 });
    await page.getByRole('button', { name: 'Switch theme' }).click();
    await page.goto(`${SITE}/p/temple-dashboard`);
    await settle(page);
    await shot(page, 'dark-temple-dashboard', { fullPage: true });
    await page.goto(`${SITE}/p/staff`);
    await settle(page);
    await shot(page, 'dark-staff', { fullPage: true });
  } catch (e) {
    problems.push(`[crud] ${e.message.split('\n')[0]}`);
    await shot(page, 'FAIL-crud').catch(() => {});
  }
  await context.close();
}

// The public pages need the demo temple on the website. If it is hidden, show it for the walk
// (through the Temple profile page) and hide it again afterwards.
async function setPublished(show) {
  const { context, page } = await newSession('publish');
  let changed = false;
  try {
    await signIn(page, ROLES[1]);
    await openMainTemple(page);
    await page.goto(`${SITE}/p/temple-profile`);
    await settle(page);
    const button = page.getByRole('button', { name: show ? 'Show on website' : 'Hide from website' });
    if (await button.count()) {
      await button.click();
      if (!show) await page.getByRole('dialog').getByRole('button', { name: 'Hide from website' }).click();
      await page.getByRole('button', { name: show ? 'Hide from website' : 'Show on website' }).waitFor({ timeout: 10_000 });
      changed = true;
    }
  } catch (e) {
    problems.push(`[publish] ${e.message.split('\n')[0]}`);
    await shot(page, 'FAIL-publish').catch(() => {});
  }
  await context.close();
  return changed;
}
const wasHidden = await setPublished(true);

// ---- public website, signed out ----------------------------------------------------------------
{
  const { context, page } = await newSession('public');
  try {
    await page.goto(`${SITE}/login`);
    await settle(page);
    await shot(page, 'login');
    await page.goto(`${SITE}/site`);
    await checkPage(page, 'public', 'site');
    await shot(page, 'site-home', { fullPage: true });
    await page.locator('main a[href^="/site/"]').filter({ hasText: 'Parshwanath' }).click();
    await checkPage(page, 'public', 'site temple');
    await shot(page, 'site-temple', { fullPage: true });
    for (const tab of ['Campaigns', 'Events', 'Halls']) {
      await page.getByRole('tab', { name: tab }).click();
      await checkPage(page, 'public', `site temple ${tab}`);
    }
    await shot(page, 'site-halls', { fullPage: true });
    await page.getByRole('button', { name: 'See availability' }).first().click();
    await page.getByRole('dialog').getByText('Free').first().waitFor({ timeout: 10_000 });
    await shot(page, 'site-availability');
    await page.keyboard.press('Escape');
    await page.getByRole('tab', { name: 'Campaigns' }).click();
    await settle(page);
    await page.locator('main a[href*="/c/"]').first().click();
    await checkPage(page, 'public', 'site campaign');
    await shot(page, 'site-campaign', { fullPage: true });
    // The share link made by the backend must open the same campaign page.
    const share = await page.locator('code').first().textContent();
    await page.goto(share.replace(/^https?:\/\/[^/]+/, SITE));
    await page.waitForURL(/\/site\/.+\/c\//, { timeout: 10_000 });
    await page.goBack().catch(() => {});
    await page.goto(`${SITE}/site`);
    await settle(page);
    await page.locator('main a[href^="/site/"]').filter({ hasText: 'Parshwanath' }).click();
    await page.getByRole('tab', { name: 'Events' }).click();
    await settle(page);
    const event = page.locator('main a[href*="/e/"]').first();
    if (await event.count()) {
      await event.click();
      await checkPage(page, 'public', 'site event');
      await shot(page, 'site-event', { fullPage: true });
    }
    // Phone layout.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${SITE}/site`);
    await settle(page);
    await shot(page, 'mobile-site', { fullPage: true });
    await page.goto(`${SITE}/login`);
    await settle(page);
    await shot(page, 'mobile-login', { fullPage: true });
    console.log('Public website    home → temple → tabs → availability → campaign → share link → event: ok');
  } catch (e) {
    problems.push(`[public] ${e.message.split('\n')[0]}`);
    await shot(page, 'FAIL-public').catch(() => {});
  }
  await context.close();
}

if (wasHidden) {
  await setPublished(false);
  console.log('Temple profile    show on website → hide from website (restored): ok');
}

await browser.close();
console.log(`\n${pagesVisited} page views, ${apiCalls} API responses checked.`);
if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of [...new Set(problems)]) console.log('  - ' + p);
  process.exit(1);
}
console.log('No problems found.');
