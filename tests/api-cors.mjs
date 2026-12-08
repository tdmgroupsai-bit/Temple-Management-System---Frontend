// CORS check without a browser. Sends the same cross-origin requests the website sends
// (Origin: http://localhost:5173) and verifies that the backend answers each one with the right
// Access-Control-Allow-Origin header, that preflights allow the methods and headers the site uses,
// and that an origin that is not on the list is refused.
//
//   node tests/api-cors.mjs            (reads the API address from .env.local / .env, or API_URL)
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const fromEnvFile = (name) => {
  for (const file of ['.env.local', '.env']) {
    const path = root + file;
    if (!existsSync(path)) continue;
    const line = readFileSync(path, 'utf8').split('\n').find((l) => l.startsWith(name + '='));
    if (line) return line.slice(name.length + 1).trim();
  }
};
const API = (process.env.API_URL || fromEnvFile('VITE_API_URL') || 'http://localhost:3000').replace(/\/+$/, '');
const ORIGIN = process.env.SITE_URL || 'http://localhost:5173';
const ORG = fromEnvFile('VITE_ORG_SLUG') || 'demo-jain-trust';

let checks = 0;
const problems = [];
const fail = (text) => problems.push(text);

async function call(method, path, { token, body, origin = ORIGIN } = {}) {
  const headers = { Origin: origin };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(API + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const type = res.headers.get('content-type') || '';
  return { status: res.status, allow: res.headers.get('access-control-allow-origin'), data: type.includes('json') ? await res.json() : null, res };
}

/** A cross-origin call must succeed and carry the CORS header for this website. */
async function expectOk(method, path, opts) {
  checks++;
  const r = await call(method, path, opts);
  if (r.status >= 400) fail(`${method} ${path} → ${r.status} ${r.data?.code ?? ''}`);
  if (r.allow !== ORIGIN) fail(`${method} ${path} → Access-Control-Allow-Origin is "${r.allow}", expected "${ORIGIN}"`);
  return r.data;
}

/** The browser asks first (OPTIONS) before PATCH/PUT/DELETE or a JSON/authorised request. */
async function expectPreflight(method, path) {
  checks++;
  const res = await fetch(API + path, {
    method: 'OPTIONS',
    headers: { Origin: ORIGIN, 'Access-Control-Request-Method': method, 'Access-Control-Request-Headers': 'authorization,content-type' },
  });
  const methods = res.headers.get('access-control-allow-methods') || '';
  const headers = (res.headers.get('access-control-allow-headers') || '').toLowerCase();
  if (res.status !== 204 && res.status !== 200) fail(`preflight ${method} ${path} → ${res.status}`);
  if (res.headers.get('access-control-allow-origin') !== ORIGIN) fail(`preflight ${method} ${path} → origin not allowed`);
  if (!methods.includes(method)) fail(`preflight ${method} ${path} → method not allowed (${methods})`);
  if (!headers.includes('authorization') || !headers.includes('content-type')) fail(`preflight ${method} ${path} → headers not allowed (${headers})`);
}

const login = async (email, password) => (await expectOk('POST', '/auth/login', { body: { email, password } })).accessToken;

console.log(`API ${API}   website origin ${ORIGIN}\n`);

// ---- public endpoints --------------------------------------------------------------------------
await expectOk('GET', '/health');
await expectOk('GET', `/public/${ORG}`);
const temples = await expectOk('GET', `/public/${ORG}/temples`);
for (const t of temples.items) {
  const base = `/public/${ORG}/temples/${t.slug}`;
  await expectOk('GET', base);
  const campaigns = await expectOk('GET', `${base}/campaigns`);
  if (campaigns.items[0]) await expectOk('GET', `${base}/campaigns/${campaigns.items[0].slug}`);
  const events = await expectOk('GET', `${base}/events`);
  if (events.items[0]) await expectOk('GET', `${base}/events/${events.items[0].slug}`);
  const halls = await expectOk('GET', `${base}/halls`);
  if (halls.items[0]) await expectOk('GET', `${base}/halls/${halls.items[0].id}/availability`);
}
console.log(`public website     ok (${temples.items.length} published temple${temples.items.length === 1 ? '' : 's'})`);

// ---- platform owner ------------------------------------------------------------------------------
{
  // With PLATFORM_OWNER_LOGIN_KEY on the backend the owner signs in with that key (pass it as OWNER_LOGIN_KEY).
  const token = process.env.OWNER_LOGIN_KEY
    ? (await expectOk('POST', '/auth/owner/login', { body: { key: process.env.OWNER_LOGIN_KEY, email: 'owner@platform.local', password: 'Owner@12345' } })).accessToken
    : await login('owner@platform.local', 'Owner@12345');
  await expectOk('GET', '/auth/me', { token });
  const orgs = await expectOk('GET', '/platform/organizations', { token });
  if (orgs.items[0]) await expectOk('GET', `/platform/organizations/${orgs.items[0].id}`, { token });
  console.log('platform owner     ok');
}

// ---- super admin: every read the app makes ---------------------------------------------------------
{
  const token = await login('superadmin@demojaintrust.org', 'SuperAdmin@123');
  const get = (path) => expectOk('GET', path, { token });
  for (const path of ['/auth/me', '/org', '/org/users', '/org/donation-categories', '/org/dashboard', '/permissions', '/designations', '/audit-logs', '/me/profile', '/me/temples', '/me/campaigns', '/me/pledges', '/me/hall-bookings', '/me/event-registrations', '/me/volunteer', '/me/notifications', '/attendance/me']) await get(path);
  for (const report of ['attendance', 'stock', 'stock-movements', 'expenses', 'campaigns', 'hall-bookings']) await get(`/org/reports/${report}`);
  const designations = await get('/designations');
  if (designations.items[0]) await get(`/designations/${designations.items[0].id}`);

  const all = await get('/temples?pageSize=100');
  for (const temple of all.items) {
    const T = `/temples/${temple.id}`;
    for (const path of ['', '/admins', '/designations', '/dashboard', '/staff', '/shifts', '/attendance', '/attendance/settings', '/attendance/qr', '/attendance/monthly-sheet', '/leaves', '/inventory/categories', '/inventory/items', '/inventory/movements', '/vendors', '/purchases', '/assets', '/expense-categories', '/expenses', '/donation-categories', '/campaigns', '/campaign-requests', '/halls', '/hall-bookings', '/events', '/volunteers', '/devotees', '/audit-logs']) await get(T + path);
    for (const report of ['attendance', 'stock', 'stock-movements', 'expenses', 'campaigns', 'hall-bookings']) await get(`${T}/reports/${report}`);
    // One record of each kind, and the lists that hang off it.
    const first = async (path) => (await get(`${T}${path}?pageSize=1`)).items[0];
    const staff = await first('/staff');
    if (staff) await get(`${T}/staff/${staff.id}`);
    const item = await first('/inventory/items');
    if (item) await get(`${T}/inventory/items/${item.id}/movements`);
    const vendor = await first('/vendors');
    if (vendor) await get(`${T}/vendors/${vendor.id}`);
    const purchase = await first('/purchases');
    if (purchase) await get(`${T}/purchases/${purchase.id}`);
    const asset = await first('/assets');
    if (asset) {
      await get(`${T}/assets/${asset.id}`);
      await get(`${T}/assets/${asset.id}/verifications`);
    }
    const expense = await first('/expenses');
    if (expense) await get(`${T}/expenses/${expense.id}`);
    const campaign = await first('/campaigns');
    if (campaign) {
      await get(`${T}/campaigns/${campaign.id}`);
      await get(`${T}/campaigns/${campaign.id}/pledges`);
      await get(`${T}/campaigns/${campaign.id}/volunteers`);
    }
    const hall = await first('/halls');
    if (hall) {
      await get(`${T}/halls/${hall.id}`);
      await get(`${T}/halls/${hall.id}/slots`);
      await get(`${T}/halls/${hall.id}/availability`);
    }
    const event = await first('/events');
    if (event) {
      await get(`${T}/events/${event.id}`);
      await get(`${T}/events/${event.id}/registrations`);
    }
  }
  console.log(`super admin        ok (${all.items.length} temples, every list, report and detail read)`);

  // The token pair: refresh (rotates) and logout, as the site does them.
  const pair = await expectOk('POST', '/auth/login', { body: { email: 'superadmin@demojaintrust.org', password: 'SuperAdmin@123' } });
  const next = await expectOk('POST', '/auth/refresh', { body: { refreshToken: pair.refreshToken } });
  await expectOk('POST', '/auth/logout', { body: { refreshToken: next.refreshToken } });
  console.log('token refresh      ok (refresh, then logout)');

  // ---- preflights for every kind of write the site sends -----------------------------------------
  const T = `/temples/${all.items[0].id}`;
  const writes = [
    ['POST', '/auth/login'], ['POST', '/auth/otp/request'], ['POST', '/auth/otp/verify'], ['POST', '/auth/change-password'], ['POST', '/files'],
    ['POST', '/temples'], ['PATCH', T], ['PATCH', `${T}/publish`], ['PUT', `${T}/designations`], ['DELETE', `${T}/admins/x`], ['DELETE', `${T}/images/x`],
    ['POST', `${T}/staff`], ['PATCH', `${T}/staff/x/deactivate`], ['POST', `${T}/attendance/manual`], ['POST', `${T}/attendance/qr/rotate`], ['PATCH', `${T}/attendance/settings`],
    ['POST', '/attendance/check-in'], ['PATCH', `${T}/leaves/x/approve`], ['POST', `${T}/inventory/movements`], ['POST', `${T}/purchases`], ['POST', `${T}/assets/x/verifications`],
    ['DELETE', `${T}/expenses/x`], ['PATCH', `${T}/expenses/x/approve`], ['POST', `${T}/campaigns/x/approve`], ['PATCH', `${T}/campaigns/x/status`], ['PATCH', `${T}/pledges/x`],
    ['PATCH', `${T}/hall-bookings/x/approve`], ['PATCH', `${T}/events/x/publish`], ['PATCH', `${T}/volunteers/x`], ['PUT', '/designations/x/permissions'],
    ['PATCH', '/org'], ['POST', '/org/super-admins'], ['PATCH', '/me/profile'], ['PUT', '/me/volunteer'], ['POST', '/me/campaigns'], ['DELETE', '/me/temples/x/follow'],
    ['PATCH', '/me/notifications/read-all'], ['POST', `/public/${ORG}/temples/x/campaigns/y/pledges`], ['DELETE', '/platform/organizations/x'],
  ];
  for (const [method, path] of writes) await expectPreflight(method, path);
  console.log(`preflights         ok (${writes.length} POST / PATCH / PUT / DELETE routes)`);
}

// ---- staff and devotee: the phone-code login path ----------------------------------------------------
for (const [who, phone] of [['staff (Pujari)', '+919900000002'], ['devotee', '+919999900001']]) {
  const sent = await expectOk('POST', '/auth/otp/request', { body: { orgSlug: ORG, phone } });
  if (!sent.devCode) {
    console.log(`${who.padEnd(18)} skipped (OTP_DEV_MODE is off, no code in the response)`);
    continue;
  }
  const session = await expectOk('POST', '/auth/otp/verify', { body: { orgSlug: ORG, phone, code: sent.devCode } });
  const me = await expectOk('GET', '/auth/me', { token: session.accessToken });
  for (const path of ['/me/profile', '/me/temples', '/me/pledges', '/me/notifications']) await expectOk('GET', path, { token: session.accessToken });
  console.log(`${who.padEnd(18)} ok (${me.user.firstName}, ${me.memberships.length} temple membership${me.memberships.length === 1 ? '' : 's'})`);
}

// ---- an origin that is not on the list must not be allowed --------------------------------------------
{
  checks++;
  const r = await call('GET', '/health', { origin: 'http://evil.example' });
  if (r.allow === 'http://evil.example' || r.allow === '*') fail(`another origin was allowed (Access-Control-Allow-Origin: ${r.allow}). Set CORS_ORIGINS in the backend's .env.`);
  else console.log('other origins      refused (no Access-Control-Allow-Origin for http://evil.example)');
}

console.log(`\n${checks} checks.`);
if (problems.length) {
  console.log(`${problems.length} problem(s):`);
  for (const p of problems) console.log('  - ' + p);
  process.exit(1);
}
console.log('All cross-origin calls are allowed for this website, and only for it.');
