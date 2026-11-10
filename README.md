# Jain Temple Console (frontend)

A simple web console for testing every module of the Jain Temple Management Platform backend
(`Temple_Management_System`). It is a separate project: plain HTML, CSS and JavaScript, no build
step and no dependencies. It talks to the backend only over HTTP, so the two are linked through CORS.

Theme: light saffron and cream.

## Run it

1. Start the backend (in `Temple_Management_System`):

   ```bash
   docker compose up -d
   npm run prisma:deploy
   npm run prisma:seed
   npm run start:dev          # http://localhost:3000
   ```

   In the backend's `.env`, allow this frontend:

   ```
   CORS_ORIGINS=http://localhost:5173
   ```

2. Start this console:

   ```bash
   npm start                  # http://localhost:5173   (same as: node serve.js)
   ```

   Another port: `node serve.js 8080` (then put that address in `CORS_ORIGINS`, and in the backend's
   `PUBLIC_WEB_BASE_URL` if you want campaign share links to open here).

3. Open http://localhost:5173 and click one of the demo accounts on the login screen.

If the backend runs somewhere else, click the server address at the bottom of the login card (or of
the menu) and enter it. It is remembered in the browser.

## How it works

Every feature is one page, and every page works the same way:

| | Button | What it sends |
|---|---|---|
| **View** | the table; click the first column for details | `GET` |
| **Add** | `+ Add …` above the table | `POST` |
| **Edit** | `Edit` on a row (only the fields you changed are sent) | `PATCH` |
| **Delete** | `Delete`, or `Deactivate` / `Cancel` / `Close` where the backend keeps the record | `DELETE` or `PATCH` |

Anything beyond these four (approve, reject, slots, pledges…) sits next to them or under **More**.

**Buttons follow the user's role and permissions (RBAC).** A button is shown only if the logged-in
user may use it, and a page appears in the menu only if the user may view it. The **Home** page
lists every feature the user has, with chips for what they can do there: green = allowed,
grey and struck through = the feature has it but this role does not.

About Delete: the backend removes records for good only in a few places (pending expenses, temple
admins, images, unfollowing a temple). Everywhere else it keeps the record and switches it off, so
the button says `Deactivate` (with `Reactivate` to undo), `Cancel`, `Close` or `Archive`. Some
features have no Add, Edit or Delete at all (audit log, stock entries, purchases); their pages show
only what exists.

## What you can test

| Log in as | You get |
|---|---|
| Platform owner | Organisations |
| Super Admin | The whole trust: organisation pages, and every page of every temple |
| Temple Admin | Every page of their temple |
| Staff (Munim Saab, Bhandari, Koshadhyaksh, Mukhya Pujari, Pujari) | Only the pages and buttons their designation allows |
| Devotee (Rahul) | Their own temples, campaigns, pledges, hall bookings, volunteering |
| Nobody (link on the login screen) | The public website |

Things that help when testing:

- **Each browser tab has its own login.** Be the Super Admin in one tab and a Pujari in another:
  change the Pujari's designation permissions in the first tab (Designations → Permissions), and
  the Pujari's pages and buttons follow on their next click, without logging in again.
- **Errors are shown as the backend sends them**, for example `409 HALL_SLOT_TAKEN`.
- **Server calls** (bottom of the menu): every request with its status; click one to see what was
  sent and what came back.
- **Phone logins** fill in the one-time code automatically while the backend has `OTP_DEV_MODE=true`.
- A campaign share link (`/org/temples/temple/campaigns/campaign`) opens the campaign page here.

## Files

```
index.html      page shell
styles.css      the saffron and cream theme
serve.js        tiny static server (no dependencies)
js/modules.js   every feature as configuration: path, rbac, columns, form, remove
js/engine.js    the CRUD engine: turns a feature into View / Add / Edit / Delete, checks RBAC
js/app.js       login, home, menu, temple switcher, routing
js/pages.js     the few pages that are not tables: dashboards, reports, attendance tools, public website
js/ui.js        elements, toasts, pop-ups, value formatting, generated forms
js/api.js       HTTP client: token, one automatic refresh, error envelope, request log
```

To add a feature, add one entry to `PAGES` in `js/modules.js`:

```js
{ id: 'vendors', title: 'Vendors', one: 'vendor', group: 'Inventory', scope: 'temple', kind: 'list',
  about: 'Shops the temple buys from.',
  rbac: { view: 'purchase.view', add: 'vendor.manage', edit: 'vendor.manage', remove: 'vendor.manage' },
  path: '{T}/vendors',
  columns: [col('name', 'Vendor'), col('phone', 'Phone')],
  form: [req(text('name', 'Name')), text('phone', 'Phone')],
  remove: 'flag' }
```

The backend is always the judge: hiding a button is only for clarity, and the API still checks
every request. This console is for testing and demos; it keeps the access token in the browser
tab's session storage.
