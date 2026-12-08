# Temple Management: web app (frontend)

The website for the Jain Temple Management Platform backend (`Temple_Management_System`, next to this
folder). It is a separate project and talks to the backend only over HTTP, so the two are linked
through CORS.

**Stack:** React 19, Vite, TypeScript, Tailwind CSS 4, TanStack Query (server data and caching),
React Router, Zustand (session), Radix UI (dialogs, menus, tooltips), cmdk (Ctrl+K search), Motion
(animation), Sonner (toasts), Lucide icons. Light and dark themes.

The first version of this folder (a plain HTML/JS test console) is kept in `legacy-console/`.

## Run it

1. Start the backend (in `Temple_Management_System`):

   ```bash
   docker compose up -d
   npm run prisma:deploy
   npm run prisma:seed
   npm run start:dev          # http://localhost:3000
   ```

   Its `.env` must allow this website: `CORS_ORIGINS=http://localhost:5173`

2. Start this app:

   ```bash
   npm install
   npm run dev                # http://localhost:5173   (npm start does the same)
   ```

   The port is fixed at 5173 because that is the origin the backend allows. If 5173 is busy, Vite
   stops with an error instead of moving to another port.

3. Open http://localhost:5173 and click one of the demo accounts on the sign-in screen.

### Where the backend is

`.env` sets `VITE_API_URL` (default `http://localhost:3000`). To change it on one machine, put the
same key in `.env.local` (not committed). You can also change it in the browser: click the server
badge at the bottom of the sign-in screen.

On Windows, if the backend fails with `listen EACCES ... :3000`, Windows has reserved that port
(Hyper-V/Docker; see `netsh interface ipv4 show excludedportrange protocol=tcp`). Run the backend on
another port (`PORT=4000`) and set `VITE_API_URL=http://localhost:4000` in `.env.local`.

## Build

```bash
npm run build               # type check, then production files in dist/
npm run preview             # serve dist/ on http://localhost:5173
```

`dist/` is a static site. Any web server works; send unknown paths to `index.html` (the app uses
real URLs such as `/p/staff` and `/site/<temple>`).

## What is in it

| Who signs in | They get |
|---|---|
| Platform owner | Organisations |
| Super Admin | The whole trust: dashboard, profile, temples, designations and permissions, users, donation categories, reports, audit log; and every page of every temple |
| Temple Admin | Every page of their temple |
| Staff (Munim Saab, Bhandari, Koshadhyaksh, Mukhya Pujari, Pujari) | Only the pages and buttons their designation allows |
| Devotee | Their temples, campaigns, pledges, hall bookings, events, volunteering, notifications |
| Nobody | The public website: temples, darshan timings, campaigns with pledging, events with registration, hall availability |

Every list page works the same way: filters on top, the table, and per row the actions this user
may use (View details, Edit, Approve / Reject…, then Deactivate or Delete). A button appears only if
the user's role and designation allow it, and each page header shows what the user can do there.
The backend still checks every request; hiding a button is only for clarity.

Handy while testing:

- **Ctrl+K** searches every page you can open, switches temple and theme.
- **Server calls** (account menu): every request this tab sent, with what went and what came back.
- **Each browser tab has its own sign-in** unless you tick "Keep me signed in". Be the Super Admin in
  one tab and a Pujari in another; change the Pujari's permissions (Designations → Permissions) and
  the Pujari's menu follows within a few seconds of their next click.
- Phone sign-ins fill in the one-time code automatically while the backend has `OTP_DEV_MODE=true`.
- Campaign share links made by the backend (`/<org>/temples/<temple>/campaigns/<campaign>`) open the
  campaign page here.

## Tests

With the backend and `npm run dev` running:

```bash
npm run test:api            # CORS: every read the app makes, refresh/logout, preflights for every write, a foreign origin refused
npm run test:ui             # browser: signs in as all 9 demo roles, opens every page each can see, a full add/edit/deactivate round trip, the public website
npm run test:coverage       # every backend route is called somewhere in this app
```

`test:ui` uses the Edge or Chrome already installed (`BROWSER=chrome` to choose). It fails on any
JavaScript error, failed or refused request, 4xx/5xx answer, or missing CORS header, and saves
screenshots in `tests/output/`. It creates one vendor named "Smoke Vendor …" per run and leaves it
deactivated (the backend keeps vendors; there is no delete).

The backend allows 100 requests a minute per address. `test:ui` sends more than that; start the
backend with `THROTTLE_DISABLED=true` while running it.

## Security

What the app does to protect its users:

- **Content-Security-Policy** in every production build (`vite.config.ts`): scripts run only from
  this site (no inline script, no `eval`), and network calls go only to this site and the API the
  build was made for (`VITE_API_URL`). Build with the real API address, or its calls are blocked.
- **Links from data are checked** (`src/lib/safe.ts`): only `http(s)`, `mailto` and `tel` targets are
  used, so text saved by one user (a map link, say) cannot run code for another.
- **Files opened from the server**: only images and PDFs are shown in a tab; any other type is
  saved to disk.
- **The "Server calls" log** blanks out passwords, tokens and one-time codes.
- **Demo account buttons and the "change server" control exist only in `npm run dev`.** A normal
  `npm run build` contains neither the buttons nor the demo passwords. (`VITE_DEMO_ACCOUNTS=true`
  at build time brings the buttons back, for a demo site.)
- Slugs taken from the address bar are encoded before they become part of an API address.

The sign-in tokens are kept in the browser's session storage (local storage with "Keep me signed
in"), because the backend uses bearer tokens, not cookies. The policy above is what keeps a script
from reading them.

**When you host the built site**, make the web server send these headers (a `<meta>` tag cannot
forbid framing). Nginx:

```nginx
add_header X-Frame-Options "DENY" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "geolocation=(self), camera=(), microphone=(), payment=()" always;
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;   # HTTPS only
```

Serve it over HTTPS only, and list its exact address in the backend's `CORS_ORIGINS`.

## Files

```
src/
  main.tsx, App.tsx       providers and routes
  index.css               theme tokens (light and dark), Tailwind setup
  config/pages.tsx        every feature as configuration: path, rbac, columns, form, remove, actions
  config/sources.ts       where dropdown options come from (and the permission each needs)
  engine/                 the CRUD engine: ListView, FormPage, generated forms, actions, RBAC, dialogs
  pages/                  screens that are not plain lists: dashboards, reports, attendance tools,
                          volunteering, hall availability, sign-in, and the public website (site/)
  layout/                 app shell: sidebar, top bar, Ctrl+K palette, server-call log
  components/             buttons, badges, dialogs, value formatting, small charts
  lib/                    HTTP client (token, refresh, errors, log), session, formatting, theme
tests/                    api-cors, api-coverage, ui-smoke
legacy-console/           the earlier plain-JS test console
```

To add a feature, add one entry to `PAGES` in `src/config/pages.tsx`:

```tsx
{
  id: 'vendors', title: 'Vendors', one: 'vendor', group: 'Inventory', scope: 'temple', kind: 'list', icon: Store,
  about: 'Shops the temple buys from.',
  rbac: { view: 'purchase.view', add: 'vendor.manage', edit: 'vendor.manage', remove: 'vendor.manage' },
  path: '{T}/vendors', detail: true,
  columns: [col('name', 'Vendor'), col('phone', 'Phone')],
  form: [req(text('name', 'Name')), text('phone', 'Phone')],
  remove: 'flag',
}
```

The access token lives in the browser's session storage (local storage with "Keep me signed in").
