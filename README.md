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

If the backend runs somewhere else, click the API address at the bottom of the login card (or of
the sidebar) and enter it. It is remembered in the browser.

## What you can test

| Log in as | You get |
|---|---|
| Platform owner | Organisations: create, edit, suspend, reactivate, archive |
| Super Admin | Organisation dashboard, profile, users, designations with the tick-box permission editor, permission catalog, temples, donation categories, reports across temples, audit log, and every temple screen |
| Temple Admin | Every screen of their temple |
| Staff (Munim Saab, Bhandari, Koshadhyaksh, Mukhya Pujari, Pujari) | Only the screens their designation allows |
| Devotee (Rahul) | Public website, follow temples, personal campaigns, pledges, hall requests, volunteering, notifications |
| Nobody (link on the login screen) | The public website: temples, campaigns with donor wall and pledge form, events, halls |

Temple screens: dashboard, profile and gallery, admins, enabled designations, staff, shifts,
attendance register, monthly sheet, QR and settings, leave, stock items, categories, movements,
vendors, purchases, assets, expenses, events and registrations, campaigns, devotee requests,
donation categories, halls and slots, booking requests, volunteers, devotees, reports (with Excel
download) and the audit log.

Things that help when testing:

- **API log** (bottom right): every call with its status and error code; click a row to see the
  request and the response.
- **Errors are shown as the backend sends them**, for example `403 PERMISSION_DENIED` or
  `409 HALL_SLOT_TAKEN`, so you can check the rules.
- **Show pages I cannot open**: staff can tick this in the sidebar to open screens they have no
  permission for and see the 403.
- **Each browser tab has its own login.** Open two tabs to be the Super Admin in one and a Pujari in
  the other: change the Pujari's permissions in the first tab and the second tab follows on its
  next click, without logging in again.
- **Phone logins** show the one-time code automatically while the backend has `OTP_DEV_MODE=true`.
- Edit forms send only the fields you changed.
- A campaign share link (`/org/temples/temple/campaigns/campaign`) opens the campaign page here.

## Files

```
index.html      page shell
styles.css      the saffron and cream theme
serve.js        tiny static server (no dependencies)
js/api.js       HTTP client: token, one automatic refresh, error envelope, request log
js/ui.js        elements, toasts, modals, value formatting, generated forms
js/engine.js    generic list pages, form pages and row actions
js/modules.js   every screen as configuration (fields, columns, actions)
js/pages.js     dashboards, reports, attendance tools, public website
js/app.js       login, navigation, temple switcher, routing
```

To add a screen for a new backend module, add one entry to `PAGES` in `js/modules.js`.

This console is for testing and demos. It keeps the access token in the browser tab's session
storage.
