// Shell: login, navigation, temple switcher, routing, API log.
import { api, on, store } from './api.js';
import { loadOptions, openForm, renderFormPage, renderList } from './engine.js';
import { PAGES } from './modules.js';
import { site } from './pages.js';
import { dateTime, h, jsonView, modal, personName, toast, toastError } from './ui.js';

const root = document.getElementById('app');
const app = { me: null, temples: [], templeId: sessionStorage.getItem('jt.temple'), showLocked: false };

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
    templeId: app.templeId,
    T: `/temples/${app.templeId}`,
    orgSlug: app.me?.organization?.slug || localStorage.getItem('jt.orgSlug') || 'demo-jain-trust',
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
    const data = await api('GET', '/temples', { query: { pageSize: 100 } });
    app.temples = data.items.map((t) => ({ id: t.id, name: t.name, slug: t.slug }));
  } else {
    app.temples = app.me.memberships.map((m) => ({ id: m.templeId, name: m.templeName, slug: m.templeSlug }));
  }
  if (!app.temples.some((t) => t.id === app.templeId)) setTemple(app.temples[0]?.id || null);
}

function defaultRoute(ctx) {
  if (ctx.role === 'PLATFORM_OWNER') return 'p/platform-orgs';
  if (ctx.role === 'SUPER_ADMIN') return 'p/org-dashboard';
  if (ctx.role === 'DEVOTEE') return 'site';
  return app.templeId && ctx.can('temple.view') ? 'p/temple-dashboard' : 'p/my-attendance';
}

async function startSession(tokens) {
  store.session = { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
  await refreshMe();
  await refreshTemples();
  const ctx = makeCtx();
  const current = location.hash.replace(/^#\/?/, '');
  if (!current || !routeAllowed(current, ctx)) location.hash = `#/${defaultRoute(ctx)}`;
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
  const orgSlugPw = h('input', { type: 'text', placeholder: 'Only if your email is in several organisations' });
  const loginPassword = () =>
    run(async () => {
      const body = { email: email.value.trim(), password: password.value };
      if (orgSlugPw.value.trim()) body.orgSlug = orgSlugPw.value.trim();
      await startSession(await api('POST', '/auth/login', { body, auth: false }));
    });

  // phone code
  const orgSlug = h('input', { type: 'text', value: localStorage.getItem('jt.orgSlug') || 'demo-jain-trust' });
  const phone = h('input', { type: 'tel', placeholder: '+919999900001 or 10 digits' });
  const code = h('input', { type: 'text', placeholder: '6-digit code', inputMode: 'numeric' });
  const firstName = h('input', { type: 'text', placeholder: 'For a new number' });
  const lastName = h('input', { type: 'text', placeholder: 'Optional' });
  const accept = h('input', { type: 'checkbox' });
  const otpNote = h('small', { class: 'muted' }, 'A new phone number creates a devotee account (name and terms needed).');
  const requestCode = () =>
    run(async () => {
      localStorage.setItem('jt.orgSlug', orgSlug.value.trim());
      const res = await api('POST', '/auth/otp/request', { body: { orgSlug: orgSlug.value.trim(), phone: phone.value.trim() }, auth: false });
      if (res.devCode) {
        code.value = res.devCode;
        otpNote.textContent = 'Development mode: the code was filled in for you.';
      } else otpNote.textContent = 'Code sent. Enter it below.';
    });
  const verifyCode = () =>
    run(async () => {
      const body = { orgSlug: orgSlug.value.trim(), phone: phone.value.trim(), code: code.value.trim() };
      if (firstName.value.trim()) body.firstName = firstName.value.trim();
      if (lastName.value.trim()) body.lastName = lastName.value.trim();
      if (accept.checked) body.acceptTerms = true;
      await startSession(await api('POST', '/auth/otp/verify', { body, auth: false }));
    });

  const field = (label, input) => h('div', { class: 'field wide' }, h('span', { class: 'field-label' }, label), input);
  const panes = {
    password: h('div', { class: 'form-grid' },
      field('Email', email), field('Password', password), field('Organisation slug (optional)', orgSlugPw),
      h('div', { class: 'field wide' }, h('button', { class: 'btn block', onClick: loginPassword }, 'Log in')),
      h('div', { class: 'field wide' }, h('span', { class: 'field-label' }, 'Demo accounts (one click)'),
        h('div', { class: 'chips' }, DEMO_PASSWORD.map(([label, e, p]) => h('button', {
          class: 'chip pick',
          onClick: () => {
            email.value = e;
            password.value = p;
            loginPassword();
          },
        }, label))))),
    phone: h('div', { class: 'form-grid' },
      field('Organisation slug', orgSlug), field('Phone', phone),
      h('div', { class: 'field wide' }, h('button', { class: 'btn ghost block', onClick: requestCode }, 'Send code')),
      field('Code', code),
      h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'First name'), firstName),
      h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Last name'), lastName),
      h('div', { class: 'field wide' }, h('label', { class: 'check' }, accept, h('span', {}, 'I accept the terms (new accounts)')), otpNote),
      h('div', { class: 'field wide' }, h('button', { class: 'btn block', onClick: verifyCode }, 'Verify and log in')),
      h('div', { class: 'field wide' }, h('span', { class: 'field-label' }, 'Demo phones (one click)'),
        h('div', { class: 'chips' }, DEMO_PHONE.map(([label, p]) => h('button', {
          class: 'chip pick',
          onClick: async () => {
            phone.value = p;
            await requestCode();
            if (code.value) verifyCode();
          },
        }, label))))),
  };
  [email, password, orgSlugPw].forEach((el) => el.addEventListener('keydown', (e) => e.key === 'Enter' && loginPassword()));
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

  const apiBase = h('button', { class: 'link', onClick: changeApiBase }, store.base);
  root.replaceChildren(
    h('div', { class: 'login' },
      h('aside', { class: 'login-brand' },
        h('div', { class: 'brand-top' }, logo(), h('span', {}, 'Jain Temple Management')),
        h('h1', {}, 'One place for every temple of the trust'),
        h('p', {}, 'Staff and attendance, stock and assets, expenses, events, campaigns and pledges, hall bookings, volunteers and reports.'),
        h('ul', {}, ['Tick-box permissions per staff title', 'QR attendance with geo-fence', 'Personal campaigns with temple approval', 'Hall requests without double booking'].map((x) => h('li', {}, x))),
        h('small', {}, 'Phase 1 test console')),
      h('main', { class: 'login-main' },
        h('div', { class: 'login-card' },
          h('h2', {}, 'Welcome'), h('p', { class: 'muted' }, 'Log in to test the platform.'),
          tabs, pane, error,
          h('div', { class: 'login-foot' },
            h('button', { class: 'link', onClick: () => (location.hash = '#/site', renderShell()) }, 'Browse the public website without logging in'),
            h('span', { class: 'muted small' }, 'API: ', apiBase))))),
  );
}

function changeApiBase() {
  const value = prompt('Address of the backend API', store.base);
  if (value) {
    store.base = value;
    location.reload();
  }
}

// ---- navigation --------------------------------------------------------------------------
const hasPerm = (page, ctx) => !page.perm || [page.perm].flat().some((key) => ctx.can(key));

/** 'show' | 'locked' (visible only with "show locked") | 'hide'. */
function visibility(page, ctx) {
  if (!ctx.me) return 'hide';
  if (page.roles && !page.roles.includes(ctx.role)) return 'hide';
  switch (page.scope) {
    case 'platform':
      return ctx.role === 'PLATFORM_OWNER' ? 'show' : 'hide';
    case 'org':
      return ctx.role === 'SUPER_ADMIN' ? 'show' : 'hide';
    case 'me':
      return ctx.role === 'PLATFORM_OWNER' ? 'hide' : 'show';
    case 'temple':
      if (!['SUPER_ADMIN', 'TEMPLE_ADMIN', 'STAFF'].includes(ctx.role) || !app.templeId) return 'hide';
      return hasPerm(page, ctx) ? 'show' : 'locked';
    default:
      return 'hide';
  }
}

function routeAllowed(route, ctx) {
  const [kind, id] = route.split('/');
  if (kind === 'site') return true;
  const page = PAGES.find((p) => p.id === id);
  return kind === 'p' && !!page && visibility(page, ctx) !== 'hide';
}

function sidebar(ctx, activeId) {
  const groups = new Map();
  for (const page of PAGES) {
    const state = visibility(page, ctx);
    if (state === 'hide' || (state === 'locked' && !app.showLocked)) continue;
    if (!groups.has(page.group)) groups.set(page.group, []);
    groups.get(page.group).push({ page, locked: state === 'locked' });
  }
  const templeGroups = new Set(PAGES.filter((p) => p.scope === 'temple').map((p) => p.group));
  const nav = [];
  let templeHeaderDone = false;
  for (const [group, items] of groups) {
    if (templeGroups.has(group) && !templeHeaderDone) {
      templeHeaderDone = true;
      nav.push(h('div', { class: 'temple-pick' },
        h('span', { class: 'nav-group' }, 'Working in temple'),
        h('select', {
          onChange: (e) => {
            setTemple(e.target.value);
            render();
            renderShell();
          },
        }, app.temples.map((t) => h('option', { value: t.id, selected: t.id === app.templeId }, t.name)))));
    }
    nav.push(h('div', { class: 'nav-group' }, group));
    for (const { page, locked } of items) {
      nav.push(h('a', { class: `nav-link ${page.id === activeId ? 'active' : ''} ${locked ? 'locked' : ''}`, href: `#/p/${page.id}`, title: locked ? `You lack: ${[page.perm].flat().join(' or ')}` : '' }, page.title, locked ? ' 🔒' : ''));
    }
  }
  nav.push(h('div', { class: 'nav-group' }, 'Website'), h('a', { class: `nav-link ${activeId === 'site' ? 'active' : ''}`, href: '#/site' }, 'Public website'));

  const canHaveLocked = ['TEMPLE_ADMIN', 'STAFF'].includes(ctx.role);
  return h('aside', { class: 'sidebar' },
    h('div', { class: 'brand' }, logo(), h('div', {}, h('b', {}, 'Temple Console'), h('small', {}, ctx.me?.organization?.name || 'Platform'))),
    h('nav', {}, nav),
    h('div', { class: 'side-foot' },
      canHaveLocked ? h('label', { class: 'check small' }, h('input', {
        type: 'checkbox',
        checked: app.showLocked,
        onChange: (e) => {
          app.showLocked = e.target.checked;
          renderShell();
        },
      }), h('span', {}, 'Show pages I cannot open (to test 403)')) : null,
      h('span', { class: 'muted small' }, 'API: ', h('button', { class: 'link', onClick: changeApiBase }, store.base))));
}

function topbar(ctx, title, subtitle) {
  const user = ctx.me?.user;
  const changePassword = () => openForm({
    title: 'Change my password', ctx, submitLabel: 'Change password',
    fields: [{ name: 'currentPassword', label: 'Current password', type: 'password', required: true }, { name: 'newPassword', label: 'New password', type: 'password', required: true, hint: 'At least 8 characters' }],
    onSubmit: async (values) => {
      const tokens = await api('POST', '/auth/change-password', { body: values });
      store.session = { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
      toast('Password changed. Other sessions were ended.');
    },
  });
  return h('header', { class: 'topbar' },
    h('div', {}, h('h1', {}, title), subtitle ? h('span', { class: 'muted' }, subtitle) : null),
    user
      ? h('div', { class: 'user' },
          h('div', { class: 'user-chip' }, h('span', { class: 'avatar' }, user.firstName.charAt(0)), h('div', {}, h('b', {}, personName(user)), h('small', {}, user.role.replace('_', ' ')))),
          h('button', { class: 'btn tiny ghost', title: 'Reload my permissions and temples', onClick: () => makeCtx().refreshMe().then(() => toast('Permissions reloaded')).catch(toastError) }, '⟳'),
          user.email ? h('button', { class: 'btn tiny ghost', onClick: changePassword }, 'Password') : null,
          h('button', { class: 'btn tiny ghost', onClick: logout }, 'Log out'))
      : h('div', { class: 'user' }, h('button', { class: 'btn small', onClick: showLogin }, 'Log in')));
}

// ---- API log (bottom right) ---------------------------------------------------------------
const logPanel = h('div', { class: 'log-panel hidden' });
const logButton = h('button', { class: 'log-button', onClick: () => (logPanel.classList.toggle('hidden'), paintLog()) }, 'API log');
function paintLog() {
  logButton.textContent = `API log · ${store.log.length}`;
  if (logPanel.classList.contains('hidden')) return;
  logPanel.replaceChildren(
    h('div', { class: 'log-head' }, h('b', {}, 'Recent API calls'), h('span', { class: 'muted small' }, 'click a row for the request and response'),
      h('button', { class: 'icon-btn', onClick: () => logPanel.classList.add('hidden') }, '✕')),
    h('div', { class: 'log-list' }, store.log.map((entry) => h('button', {
      class: 'log-row',
      onClick: () => modal({ title: `${entry.method} ${entry.path}`, wide: true, body: jsonView({ status: entry.status, time: dateTime(entry.at), durationMs: entry.ms, request: entry.request ?? null, response: entry.response }) }),
    }, h('span', { class: `status s${String(entry.status).charAt(0)}` }, entry.status || 'ERR'), h('span', { class: 'method' }, entry.method), h('span', { class: 'path' }, entry.path),
      entry.code ? h('span', { class: 'code' }, entry.code) : null, h('span', { class: 'muted small' }, `${entry.ms} ms`)))),
  );
}
on('log', paintLog);

// ---- shell + router --------------------------------------------------------------------------
let content = h('div');
function renderShell() {
  const ctx = makeCtx();
  const route = location.hash.replace(/^#\/?/, '');
  const [kind, id] = route.split('/');
  const page = kind === 'p' ? PAGES.find((p) => p.id === id) : null;
  const temple = app.temples.find((t) => t.id === app.templeId);
  const title = kind === 'site' ? 'Public website' : page?.title || 'Temple Console';
  const subtitle = kind === 'site' ? `What visitors see · organisation “${ctx.orgSlug}”` : page?.scope === 'temple' ? temple?.name : page?.group;
  content = h('div', { class: 'content' });
  root.replaceChildren(
    h('div', { class: `shell ${ctx.me ? '' : 'no-side'}` },
      ctx.me ? sidebar(ctx, kind === 'site' ? 'site' : id) : null,
      h('div', { class: 'main' }, topbar(ctx, title, subtitle), content)),
    logButton, logPanel);
  paintLog();
  renderContent(ctx, kind, route, page);
}

function renderContent(ctx, kind, route, page) {
  if (kind === 'site') return site(content, ctx, route.split('/').slice(1).map(decodeURIComponent));
  if (!page || visibility(page, ctx) === 'hide') {
    content.append(h('p', { class: 'empty' }, 'Choose a page from the menu.'));
    return;
  }
  if (page.scope === 'temple' && !app.templeId) {
    content.append(h('p', { class: 'empty' }, 'No temple yet. Create one under Organisation → Temples.'));
    return;
  }
  if (page.kind === 'list') renderList(content, page, ctx);
  else if (page.kind === 'form') renderFormPage(content, page, ctx);
  else page.render(content, ctx);
}

async function render() {
  if (!store.session) {
    if (location.hash.startsWith('#/site')) return renderShell();
    return showLogin();
  }
  if (!app.me) return boot();
  // Staff and temple admins: re-read permissions on every navigation, so changes made by the
  // Super Admin show up in the menu at once.
  if (['STAFF', 'TEMPLE_ADMIN'].includes(app.me.user.role)) {
    try {
      await refreshMe();
      await refreshTemples();
    } catch {
      // Session ended: the sessionEnd handler shows the login screen. Anything else (rate limit,
      // network): carry on with what we already know.
      if (!store.session) return;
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
      const ctx = makeCtx();
      const route = location.hash.replace(/^#\/?/, '');
      if (!route || !routeAllowed(route, ctx)) location.hash = `#/${defaultRoute(ctx)}`;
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

