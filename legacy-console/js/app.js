// Shell: login, home ("what I can do"), menu, temple switcher, routing.
import { api, on, store } from './api.js';
import { allowed, loadOptions, openForm, renderFormPage, renderList, rightsOf } from './engine.js';
import { PAGES } from './modules.js';
import { site } from './pages.js';
import { dateTime, h, jsonView, modal, personName, toast, toastError } from './ui.js';

const root = document.getElementById('app');
const app = { me: null, temples: [], templeId: sessionStorage.getItem('jt.temple'), openGroups: new Set() };

const DEMO_PASSWORD = [
  ['Platform owner', 'owner@platform.local', 'Owner@12345'],
  ['Super Admin', 'superadmin@demojaintrust.org', 'SuperAdmin@123'],
  ['Temple Admin', 'admin.parshwanath@demojaintrust.org', 'TempleAdmin@123'],
  ['Munim Saab', 'munim@demojaintrust.org', 'Staff@1234'],
  ['Bhandari', 'bhandari@demojaintrust.org', 'Staff@1234'],
  ['Koshadhyaksh', 'kosh@demojaintrust.org', 'Staff@1234'],
];
const DEMO_PHONE = [
  ['Mukhya Pujari', '+919900000001'],
  ['Pujari', '+919900000002'],
  ['Devotee Rahul', '+919999900001'],
];
const ROLE_NAMES = { PLATFORM_OWNER: 'Platform owner', SUPER_ADMIN: 'Super Admin', TEMPLE_ADMIN: 'Temple Admin', STAFF: 'Staff', DEVOTEE: 'Devotee' };

const logo = () =>
  h('span', {
    class: 'logo-mark',
    html: '<svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true"><path d="M24 3l4 9h-8l4-9zm-7 11h14l3 8H14l3-8zm-6 10h26v4H11v-4zm2 6h22v12H13V30zm8 3v9h6v-9h-6z" fill="currentColor"/></svg>',
  });

// ---- context handed to every page ---------------------------------------------------
function makeCtx() {
  const role = app.me?.user.role;
  const membership = app.me?.memberships.find((m) => m.templeId === app.templeId);
  const all = role === 'SUPER_ADMIN' || role === 'PLATFORM_OWNER';
  const perms = new Set(membership?.permissions || []);
  const ctx = {
    me: app.me,
    role,
    membership,
    templeId: app.templeId,
    T: `/temples/${app.templeId}`,
    orgSlug: app.me?.organization?.slug || localStorage.getItem('jt.orgSlug') || 'demo-jain-trust',
    /** Does the user hold this permission at the current temple? */
    can: (key) => all || perms.has(key),
    api,
    go,
    openTemple: (id) => {
      setTemple(id);
      go('p/temple-dashboard');
    },
    refreshMe: async () => {
      await refreshMe();
      renderShell();
    },
    refreshTemples: async () => {
      await refreshTemples();
      renderShell();
    },
    loadOptions: (source, dep) => loadOptions(ctx, source, dep),
    loadPermissionGroups: async () => (await api('GET', '/permissions', { query: { pageSize: 100 } })).items,
    upload: (file, purpose, withTemple) => {
      const form = new FormData();
      form.append('file', file);
      form.append('purpose', purpose);
      if (withTemple && app.templeId && ['SUPER_ADMIN', 'TEMPLE_ADMIN', 'STAFF'].includes(role)) form.append('templeId', app.templeId);
      return api('POST', '/files', { form });
    },
  };
  return ctx;
}

function go(route) {
  if (location.hash === `#/${route}`) render();
  else location.hash = `#/${route}`;
}

function setTemple(id) {
  app.templeId = id;
  if (id) sessionStorage.setItem('jt.temple', id);
  else sessionStorage.removeItem('jt.temple');
}

// ---- session --------------------------------------------------------------------------
async function refreshMe() {
  app.me = await api('GET', '/auth/me');
}

async function refreshTemples() {
  const role = app.me.user.role;
  if (role === 'SUPER_ADMIN') {
    const data = await api('GET', '/temples', { query: { pageSize: 100, isActive: true } });
    app.temples = data.items.map((t) => ({ id: t.id, name: t.name, slug: t.slug }));
  } else {
    app.temples = app.me.memberships.map((m) => ({ id: m.templeId, name: m.templeName, slug: m.templeSlug }));
  }
  if (!app.temples.some((t) => t.id === app.templeId)) setTemple(app.temples[0]?.id || null);
}

async function startSession(tokens) {
  store.session = { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
  await refreshMe();
  await refreshTemples();
  location.hash = '#/home';
  renderShell();
}

async function logout() {
  const session = store.session;
  store.session = null;
  app.me = null;
  if (session?.refreshToken) api('POST', '/auth/logout', { body: { refreshToken: session.refreshToken }, auth: false }).catch(() => {});
  location.hash = '';
  showLogin();
}

on('sessionEnd', (data) => {
  if (!app.me && !store.session) return;
  store.session = null;
  app.me = null;
  toast(`Your session ended (${data?.code || '401'}). Please log in again.`, 'err');
  showLogin();
});

// ---- login ------------------------------------------------------------------------------
function showLogin() {
  const error = h('div');
  const fail = (e) => error.replaceChildren(h('div', { class: 'error-box' }, h('b', {}, `${e.status || ''} ${e.code || ''}`.trim()), h('span', {}, e.message)));
  const run = async (fn) => {
    error.replaceChildren();
    try {
      await fn();
    } catch (e) {
      fail(e);
    }
  };

  // password
  const email = h('input', { type: 'email', placeholder: 'you@example.org', autocomplete: 'username' });
  const password = h('input', { type: 'password', placeholder: 'Password', autocomplete: 'current-password' });
  const loginPassword = () => run(async () => startSession(await api('POST', '/auth/login', { body: { email: email.value.trim(), password: password.value }, auth: false })));

  // phone code
  const orgSlug = h('input', { type: 'text', value: localStorage.getItem('jt.orgSlug') || 'demo-jain-trust' });
  const phone = h('input', { type: 'tel', placeholder: '+919999900001 or 10 digits' });
  const code = h('input', { type: 'text', placeholder: '6-digit code', inputMode: 'numeric' });
  const firstName = h('input', { type: 'text', placeholder: 'Only for a new number' });
  const accept = h('input', { type: 'checkbox' });
  const otpNote = h('small', { class: 'muted' }, 'A new phone number creates a devotee account: give a name and accept the terms.');
  const requestCode = () =>
    run(async () => {
      localStorage.setItem('jt.orgSlug', orgSlug.value.trim());
      const res = await api('POST', '/auth/otp/request', { body: { orgSlug: orgSlug.value.trim(), phone: phone.value.trim() }, auth: false });
      if (res.devCode) {
        code.value = res.devCode;
        otpNote.textContent = 'Test mode: the code was filled in for you.';
      } else otpNote.textContent = 'Code sent. Enter it below.';
    });
  const verifyCode = () =>
    run(async () => {
      const body = { orgSlug: orgSlug.value.trim(), phone: phone.value.trim(), code: code.value.trim() };
      if (firstName.value.trim()) body.firstName = firstName.value.trim();
      if (accept.checked) body.acceptTerms = true;
      await startSession(await api('POST', '/auth/otp/verify', { body, auth: false }));
    });

  const field = (label, input) => h('div', { class: 'field wide' }, h('span', { class: 'field-label' }, label), input);
  const demo = (label, list, onPick) => h('div', { class: 'field wide' }, h('span', { class: 'field-label' }, label), h('div', { class: 'chips' }, list.map((item) => h('button', { class: 'chip pick', onClick: () => onPick(item) }, item[0]))));
  const panes = {
    password: h('div', { class: 'form-grid' },
      field('Email', email), field('Password', password),
      h('div', { class: 'field wide' }, h('button', { class: 'btn block', onClick: loginPassword }, 'Log in')),
      demo('Or pick a demo account', DEMO_PASSWORD, ([, e, p]) => {
        email.value = e;
        password.value = p;
        loginPassword();
      })),
    phone: h('div', { class: 'form-grid' },
      field('Organisation', orgSlug), field('Phone', phone),
      h('div', { class: 'field wide' }, h('button', { class: 'btn ghost block', onClick: requestCode }, 'Send code')),
      field('Code', code), field('First name', firstName),
      h('div', { class: 'field wide' }, h('label', { class: 'check' }, accept, h('span', {}, 'I accept the terms')), otpNote),
      h('div', { class: 'field wide' }, h('button', { class: 'btn block', onClick: verifyCode }, 'Verify and log in')),
      demo('Or pick a demo phone', DEMO_PHONE, async ([, p]) => {
        phone.value = p;
        await requestCode();
        if (code.value) verifyCode();
      })),
  };
  [email, password].forEach((el) => el.addEventListener('keydown', (e) => e.key === 'Enter' && loginPassword()));
  code.addEventListener('keydown', (e) => e.key === 'Enter' && verifyCode());

  const pane = h('div');
  const tabs = h('div', { class: 'tabs' });
  const show = (name) => {
    tabs.replaceChildren(
      h('button', { class: `tab ${name === 'password' ? 'active' : ''}`, onClick: () => show('password') }, 'Email and password'),
      h('button', { class: `tab ${name === 'phone' ? 'active' : ''}`, onClick: () => show('phone') }, 'Phone code'),
    );
    pane.replaceChildren(panes[name]);
    error.replaceChildren();
  };
  show('password');

  root.replaceChildren(
    h('div', { class: 'login' },
      h('aside', { class: 'login-brand' },
        h('div', { class: 'brand-top' }, logo(), h('span', {}, 'Jain Temple Management')),
        h('h1', {}, 'One place for every temple of the trust'),
        h('p', {}, 'Each person sees only what their role allows: view, add, edit and delete.'),
        h('ul', {}, ['Super Admin: the whole trust', 'Temple Admin: their temple', 'Staff: what their designation allows', 'Devotee: their own campaigns, pledges and bookings'].map((x) => h('li', {}, x))),
        h('small', {}, 'Phase 1 test console')),
      h('main', { class: 'login-main' },
        h('div', { class: 'login-card' },
          h('h2', {}, 'Welcome'), h('p', { class: 'muted' }, 'Log in to continue.'),
          tabs, pane, error,
          h('div', { class: 'login-foot' },
            h('button', { class: 'link', onClick: () => (location.hash = '#/site', renderShell()) }, 'See the public website without logging in'),
            h('span', { class: 'muted small' }, 'Server: ', h('button', { class: 'link', onClick: changeApiBase }, store.base)))))),
  );
}

function changeApiBase() {
  const value = prompt('Address of the backend server', store.base);
  if (value) {
    store.base = value;
    location.reload();
  }
}

// ---- who sees which page ------------------------------------------------------------------
function canSee(page, ctx) {
  if (!ctx.me) return false;
  if (page.roles && !page.roles.includes(ctx.role)) return false;
  switch (page.scope) {
    case 'platform':
      return ctx.role === 'PLATFORM_OWNER';
    case 'org':
      return ctx.role === 'SUPER_ADMIN';
    case 'me':
      return ctx.role !== 'PLATFORM_OWNER';
    case 'temple':
      return ['SUPER_ADMIN', 'TEMPLE_ADMIN', 'STAFF'].includes(ctx.role) && !!app.templeId && allowed(page.rbac?.view, ctx);
    default:
      return false;
  }
}

const visiblePages = (ctx) => PAGES.filter((p) => canSee(p, ctx));
const isTempleGroup = (group) => PAGES.some((p) => p.group === group && p.scope === 'temple');

function groupsOf(ctx) {
  const groups = new Map();
  for (const page of visiblePages(ctx)) {
    if (!groups.has(page.group)) groups.set(page.group, []);
    groups.get(page.group).push(page);
  }
  return groups;
}

/** The CRUD chips of a page. Green = you can; grey = the feature has it, but your role does not allow it. */
function rightsChips(page, ctx) {
  const r = rightsOf(page, ctx);
  const chip = (label, on) => (on === null ? null : h('span', { class: `right ${on ? 'on' : 'off'}`, title: on ? 'Allowed for you' : 'Not allowed for your role' }, label));
  return h('span', { class: 'rights' }, chip('View', true), chip('Add', r.add), chip('Edit', r.edit), chip(r.removeLabel || 'Delete', r.remove));
}

// ---- menu -----------------------------------------------------------------------------------
function sidebar(ctx, activeId) {
  const groups = groupsOf(ctx);
  const activeGroup = PAGES.find((p) => p.id === activeId)?.group;
  // Accordion: moving to another page opens that page's group and closes the rest.
  if (app.lastActive !== activeId) {
    app.lastActive = activeId;
    app.openGroups = new Set(activeGroup ? [activeGroup] : []);
  }
  const nav = [h('a', { class: `nav-link home ${activeId === 'home' ? 'active' : ''}`, href: '#/home' }, 'Home')];
  let templeHeaderDone = false;
  for (const [group, pages] of groups) {
    if (isTempleGroup(group) && !templeHeaderDone) {
      templeHeaderDone = true;
      nav.push(h('div', { class: 'temple-pick' },
        h('span', { class: 'nav-group-label' }, 'Temple'),
        h('select', {
          onChange: (e) => {
            setTemple(e.target.value);
            renderShell();
          },
        }, app.temples.map((t) => h('option', { value: t.id, selected: t.id === app.templeId }, t.name)))));
    }
    const open = app.openGroups.has(group);
    nav.push(h('button', {
      class: `nav-group ${open ? 'open' : ''}`,
      onClick: () => {
        open ? app.openGroups.delete(group) : app.openGroups.add(group);
        renderShell();
      },
    }, h('span', {}, group), h('span', { class: 'caret' }, open ? '▾' : '▸')));
    if (open) nav.push(...pages.map((page) => h('a', { class: `nav-link ${page.id === activeId ? 'active' : ''}`, href: `#/p/${page.id}` }, page.title)));
  }
  nav.push(h('a', { class: `nav-link home ${activeId === 'site' ? 'active' : ''}`, href: '#/site' }, 'Public website'));

  return h('aside', { class: 'sidebar' },
    h('div', { class: 'brand' }, logo(), h('div', {}, h('b', {}, 'Temple Console'), h('small', {}, ctx.me?.organization?.name || 'Platform'))),
    h('nav', {}, nav),
    h('div', { class: 'side-foot' },
      h('button', { class: 'link small', onClick: showApiLog }, `Server calls (${store.log.length})`),
      h('span', { class: 'muted small' }, 'Server: ', h('button', { class: 'link', onClick: changeApiBase }, store.base))));
}

function topbar(ctx, title, subtitle) {
  const user = ctx.me?.user;
  const changePassword = () => openForm({
    title: 'Change my password', ctx, submitLabel: 'Change password',
    fields: [{ name: 'currentPassword', label: 'Current password', type: 'password', required: true }, { name: 'newPassword', label: 'New password', type: 'password', required: true, hint: 'At least 8 characters' }],
    onSubmit: async (values) => {
      const tokens = await api('POST', '/auth/change-password', { body: values });
      store.session = { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
      toast('Password changed');
    },
  });
  return h('header', { class: 'topbar' },
    h('div', {}, h('h1', {}, title), subtitle ? h('span', { class: 'muted' }, subtitle) : null),
    user
      ? h('div', { class: 'user' },
          h('div', { class: 'user-chip' }, h('span', { class: 'avatar' }, user.firstName.charAt(0)), h('div', {}, h('b', {}, personName(user)), h('small', {}, ctx.membership?.designation?.name || ROLE_NAMES[user.role]))),
          user.email ? h('button', { class: 'btn tiny ghost', onClick: changePassword }, 'Password') : null,
          h('button', { class: 'btn tiny ghost', onClick: logout }, 'Log out'))
      : h('div', { class: 'user' }, h('button', { class: 'btn small', onClick: showLogin }, 'Log in')));
}

/** For testers: the calls made to the server, newest first. */
function showApiLog() {
  const rows = store.log.map((entry) => h('button', {
    class: 'log-row',
    onClick: () => modal({ title: `${entry.method} ${entry.path}`, wide: true, body: jsonView({ status: entry.status, time: dateTime(entry.at), request: entry.request ?? null, response: entry.response }) }),
  }, h('span', { class: `status s${String(entry.status).charAt(0)}` }, entry.status || 'ERR'), h('span', { class: 'method' }, entry.method), h('span', { class: 'path' }, entry.path),
    entry.code ? h('span', { class: 'code' }, entry.code) : null, h('span', { class: 'muted small' }, `${entry.ms} ms`)));
  modal({ title: 'Server calls', wide: true, body: [h('p', { class: 'muted small' }, 'Every request this page sent, newest first. Click one to see what was sent and what came back.'), h('div', { class: 'log-list' }, rows.length ? rows : h('p', { class: 'empty' }, 'No calls yet.'))] });
}

// ---- home: what I can do ----------------------------------------------------------------------
function home(content, ctx) {
  const user = ctx.me.user;
  const temple = app.temples.find((t) => t.id === app.templeId);
  const who = {
    PLATFORM_OWNER: 'You manage the organisations that use the platform.',
    SUPER_ADMIN: 'You can do everything in your trust, at every temple.',
    TEMPLE_ADMIN: temple ? `You can do everything at ${temple.name}.` : 'You are not attached to a temple yet.',
    STAFF: temple ? `At ${temple.name} you are ${ctx.membership?.designation?.name || 'staff'}. You see only what that designation allows.` : 'You are not attached to a temple yet.',
    DEVOTEE: 'You can follow temples, start personal campaigns, pledge, request halls and volunteer.',
  }[user.role];

  content.append(
    h('div', { class: 'hero-strip' },
      h('div', {}, h('h2', {}, `Namaste, ${user.firstName}`), h('span', { class: 'muted' }, who)),
      h('div', { class: 'legend' }, h('span', { class: 'muted small' }, 'On each card:'), h('span', { class: 'rights' }, ['View', 'Add', 'Edit'].map((x) => h('span', { class: 'right on' }, x))), h('span', { class: 'right off' }, 'Delete'), h('span', { class: 'muted small' }, 'green = you can · grey = your role cannot'))));

  const groups = groupsOf(ctx);
  if (!groups.size) content.append(h('p', { class: 'empty' }, 'Nothing is assigned to you yet.'));
  for (const [group, pages] of groups) {
    content.append(
      h('h3', { class: 'section-title' }, isTempleGroup(group) && temple ? `${group} · ${temple.name}` : group),
      h('div', { class: 'features' }, pages.map((page) => h('a', { class: 'feature', href: `#/p/${page.id}` }, h('b', {}, page.title), h('span', { class: 'muted small' }, page.about || ''), rightsChips(page, ctx)))));
  }
  content.append(
    h('h3', { class: 'section-title' }, 'Website'),
    h('div', { class: 'features' }, h('a', { class: 'feature', href: '#/site' }, h('b', {}, 'Public website'), h('span', { class: 'muted small' }, 'What visitors see: temples, campaigns, events and halls.'), h('span', { class: 'rights' }, h('span', { class: 'right on' }, 'View')))));
}

// ---- shell + router --------------------------------------------------------------------------
let content = h('div');
function renderShell() {
  const ctx = makeCtx();
  const route = location.hash.replace(/^#\/?/, '') || 'home';
  const [kind, id] = route.split('/');
  // A page the user may not view does not exist for them: they get Home instead.
  const found = kind === 'p' ? PAGES.find((p) => p.id === id) : null;
  const page = found && canSee(found, ctx) ? found : null;
  const temple = app.temples.find((t) => t.id === app.templeId);
  const title = kind === 'site' ? 'Public website' : page?.title || 'Home';
  const subtitle = kind === 'site' ? 'What visitors see' : page ? (page.scope === 'temple' ? temple?.name : page.group) : ROLE_NAMES[ctx.role];
  content = h('div', { class: 'content' });
  root.replaceChildren(
    h('div', { class: `shell ${ctx.me ? '' : 'no-side'}` },
      ctx.me ? sidebar(ctx, kind === 'site' ? 'site' : page ? page.id : 'home') : null,
      h('div', { class: 'main' }, topbar(ctx, title, subtitle), content)));

  if (kind === 'site') return site(content, ctx, route.split('/').slice(1).map(decodeURIComponent));
  if (!ctx.me) return showLogin();
  if (!page) return home(content, ctx);

  const body = h('div', { class: 'page-body' });
  content.append(h('div', { class: 'page-intro' }, h('span', {}, page.about || ''), h('span', { class: 'you-can' }, h('span', { class: 'muted small' }, 'You can:'), rightsChips(page, ctx))), body);
  if (page.kind === 'list') renderList(body, page, ctx);
  else if (page.kind === 'form') renderFormPage(body, page, ctx);
  else page.render(body, ctx);
}

async function render() {
  if (!store.session) {
    if (location.hash.startsWith('#/site')) return renderShell();
    return showLogin();
  }
  if (!app.me) return boot();
  // Staff and temple admins: re-read permissions on every page change, so a change made by the
  // Super Admin shows up at once.
  if (['STAFF', 'TEMPLE_ADMIN'].includes(app.me.user.role)) {
    try {
      await refreshMe();
      await refreshTemples();
    } catch {
      if (!store.session) return; // the session ended; the login screen is already shown
    }
  }
  renderShell();
}

async function boot() {
  // A campaign share link (/org/temples/temple/campaigns/campaign) opens the public campaign page.
  const share = location.pathname.match(/^\/([^/]+)\/temples\/([^/]+)\/campaigns\/([^/]+)\/?$/);
  if (share) {
    localStorage.setItem('jt.orgSlug', share[1]);
    history.replaceState(null, '', `/#/site/${share[2]}/c/${share[3]}`);
  }
  if (store.session) {
    try {
      await refreshMe();
      await refreshTemples();
      renderShell();
      return;
    } catch {
      store.session = null;
      app.me = null;
    }
  }
  if (location.hash.startsWith('#/site')) renderShell();
  else showLogin();
}

window.addEventListener('hashchange', render);
boot();
