// Screens that are not plain lists or forms: dashboards, reports, attendance tools, public website.
import { api, download, fileUrl } from './api.js';
import { errorBox, openForm, renderList, spinner } from './engine.js';
import { autoTable, badge, buildForm, dateTime, h, jsonView, labelize, modal, money, personName, toast, toastError } from './ui.js';

const stat = (label, value, tone = '') => h('div', { class: `stat ${tone}` }, h('span', { class: 'stat-value' }, value ?? '—'), h('span', { class: 'stat-label' }, label));
const card = (title, ...body) => h('section', { class: 'card' }, title ? h('h3', {}, title) : null, body);
const progress = (percent) => h('div', { class: 'progress' }, h('div', { class: 'progress-bar', style: `width:${Math.min(100, percent || 0)}%` }));
const pct = (pledged, goal) => (goal && Number(goal) > 0 ? Math.round((Number(pledged) / Number(goal)) * 1000) / 10 : null);
const thisMonth = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 7);

/** Loads data, then renders; shows the backend error (status + code) if the call fails. */
async function load(root, fetcher, render) {
  root.replaceChildren(spinner());
  try {
    const data = await fetcher();
    root.replaceChildren(...[render(data)].flat().filter(Boolean));
  } catch (error) {
    root.replaceChildren(errorBox(error));
  }
}

// ---- cells used by list pages -------------------------------------------------------
export function stockCell(row) {
  const low = row.reorderLevel !== null && Number(row.currentQuantity) <= Number(row.reorderLevel);
  return h('span', { class: low ? 'low-stock' : '' }, `${row.currentQuantity} ${row.unit}`, low ? h('span', { class: 'badge bad' }, 'LOW') : null);
}

export function billCell(row) {
  if (!row.billFile) return h('span', { class: 'muted' }, '—');
  return h('button', { class: 'link', onClick: () => download(`/files/${row.billFile.id}/download`).catch(toastError) }, 'Open bill');
}

// ---- dashboards ---------------------------------------------------------------------
export function templeDashboard(root, ctx) {
  load(root, () => api('GET', `${ctx.T}/dashboard`), (d) => {
    const out = [];
    if (d.attendance) {
      const a = d.attendance;
      out.push(card(`Attendance today (${d.date})`, h('div', { class: 'stats' },
        stat('Staff', a.totalStaff), stat('Present', a.present, 'good'), stat('Late', a.late, 'warn'), stat('Half day', a.halfDay, 'warn'),
        stat('Absent', a.absent, 'bad'), stat('On leave', a.onLeave), stat('Not marked', a.notMarked))));
    }
    if (d.pending || d.lowStockCount !== undefined) {
      const p = d.pending || {};
      out.push(card('Waiting for action', h('div', { class: 'stats' },
        'leaves' in p ? stat('Leave requests', p.leaves, p.leaves ? 'warn' : '') : null,
        'expenses' in p ? stat('Expenses', p.expenses, p.expenses ? 'warn' : '') : null,
        'campaignRequests' in p ? stat('Campaign requests', p.campaignRequests, p.campaignRequests ? 'warn' : '') : null,
        'hallBookings' in p ? stat('Hall bookings', p.hallBookings, p.hallBookings ? 'warn' : '') : null,
        'volunteerApplications' in p ? stat('Volunteer applications', p.volunteerApplications, p.volunteerApplications ? 'warn' : '') : null,
        d.lowStockCount !== undefined ? stat('Low-stock items', d.lowStockCount, d.lowStockCount ? 'bad' : 'good') : null)));
    }
    if (d.liveCampaigns) {
      out.push(card('Live campaigns', d.liveCampaigns.length
        ? d.liveCampaigns.map((c) => h('div', { class: 'row-item' },
            h('div', {}, h('b', {}, c.title), ' ', badge(c.type), h('div', { class: 'muted' }, `${money(c.pledgedAmount)} pledged${c.goalAmount ? ' of ' + money(c.goalAmount) : ''} · ${c.pledgeCount} pledges`)),
            c.goalAmount ? progress(pct(c.pledgedAmount, c.goalAmount)) : null))
        : h('p', { class: 'empty' }, 'No live campaigns.')));
    }
    if (d.upcomingEvents) {
      out.push(card('Events in the next 7 days', d.upcomingEvents.length
        ? d.upcomingEvents.map((e) => h('div', { class: 'row-item' }, h('div', {}, h('b', {}, e.title), ' ', badge(e.type), h('div', { class: 'muted' }, `${dateTime(e.startsAt)}${e.venue ? ' · ' + e.venue : ''}`))))
        : h('p', { class: 'empty' }, 'Nothing in the next 7 days.')));
    }
    if (!out.length) out.push(h('p', { class: 'empty' }, 'Your designation has no dashboard sections.'));
    out.push(h('p', { class: 'muted small' }, 'Each section appears only if you hold its permission.'));
    return out;
  });
}

export function orgDashboard(root, ctx) {
  load(root, () => api('GET', '/org/dashboard'), (d) => {
    const t = d.totals;
    return [
      card(`All temples (${d.date})`, h('div', { class: 'stats' },
        stat('Temples', t.temples), stat('Staff', t.staffCount), stat('Present today', t.presentToday, 'good'),
        stat('Attendance', t.todayAttendancePercent === null ? '—' : `${t.todayAttendancePercent}%`),
        stat('Pending approvals', t.pendingApprovals, t.pendingApprovals ? 'warn' : ''), stat('Low stock', t.lowStockCount, t.lowStockCount ? 'bad' : 'good'),
        stat('Live campaigns', t.liveCampaigns), stat('Pledged', money(t.pledgedTotal)))),
      card('By temple', h('div', { class: 'table-wrap' }, h('table', {},
        h('thead', {}, h('tr', {}, ['Temple', 'Staff', 'Present', 'Attendance', 'Pending', 'Low stock', 'Live campaigns', 'Pledged', ''].map((x) => h('th', {}, x)))),
        h('tbody', {}, d.temples.map((r) => h('tr', {},
          h('td', {}, h('b', {}, r.name), ' ', r.isActive ? null : badge('INACTIVE'), r.isPublished ? null : h('span', { class: 'badge plain' }, 'unpublished')),
          h('td', {}, r.staffCount), h('td', {}, r.presentToday), h('td', {}, r.todayAttendancePercent === null ? '—' : `${r.todayAttendancePercent}%`),
          h('td', {}, r.pendingApprovals), h('td', {}, r.lowStockCount), h('td', {}, r.liveCampaigns), h('td', {}, money(r.pledgedTotal)),
          h('td', {}, h('button', { class: 'btn tiny ok', onClick: () => ctx.openTemple(r.templeId) }, 'Open')))))))),
    ];
  });
}

export function permissionCatalog(root) {
  load(root, () => api('GET', '/permissions', { query: { pageSize: 100 } }), (d) => [
    h('p', { class: 'note' }, 'Permissions are defined in code and are read-only. Tick them per designation on the Designations page.'),
    h('div', { class: 'grid-2' }, d.items.map((g) => card(g.group, g.permissions.map((p) => h('div', { class: 'perm-row' }, h('code', {}, p.key), h('span', {}, p.label)))))),
  ]);
}

// ---- temple profile extras ----------------------------------------------------------
export function templeSummary(d) {
  return h('div', { class: 'hero-strip' },
    h('div', {}, h('h2', {}, d.name), h('span', { class: 'muted' }, [d.city, d.state].filter(Boolean).join(', ') || 'No address yet')),
    h('div', { class: 'chips' }, badge(d.sect), h('span', { class: `badge ${d.isPublished ? 'good' : 'plain'}` }, d.isPublished ? 'Published' : 'Not published'), h('span', { class: `badge ${d.isActive ? 'good' : 'bad'}` }, d.isActive ? 'Active' : 'Inactive')));
}

export function templeGallery(d, ctx, reload) {
  return card('Gallery', d.images.length
    ? h('div', { class: 'gallery' }, d.images.map((img) => h('figure', {},
        h('img', { src: fileUrl(img.file.url), alt: img.caption || 'Temple image' }),
        h('figcaption', {}, img.caption || '', ' ', h('button', {
          class: 'link danger',
          onClick: async () => {
            try {
              await api('DELETE', `${ctx.T}/images/${img.id}`);
              toast('Image removed');
              reload();
            } catch (error) {
              toastError(error);
            }
          },
        }, 'Remove')))))
    : h('p', { class: 'empty' }, 'No gallery images yet. Use “Add gallery image”.'));
}

// ---- reports --------------------------------------------------------------------------
const REPORTS = {
  attendance: { label: 'Attendance', filters: [{ name: 'month', label: 'Month', type: 'month', value: new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 7) }] },
  stock: { label: 'Stock', filters: [] },
  'stock-movements': { label: 'Stock movements', filters: [{ name: 'from', label: 'From', type: 'date' }, { name: 'to', label: 'To', type: 'date' }, { name: 'type', label: 'Type', type: 'select', options: ['IN_PURCHASE', 'IN_ADJUSTMENT', 'OUT_USAGE', 'OUT_BHOJANSHALA', 'OUT_DAMAGED', 'OUT_ADJUSTMENT'] }] },
  expenses: { label: 'Expenses', filters: [{ name: 'from', label: 'From', type: 'date' }, { name: 'to', label: 'To', type: 'date' }, { name: 'groupBy', label: 'Group by', type: 'select', options: ['category', 'month'] }, { name: 'status', label: 'Status', type: 'select', options: ['APPROVED', 'PENDING', 'REJECTED', 'ALL'] }] },
  campaigns: { label: 'Campaigns', filters: [{ name: 'status', label: 'Status', type: 'select', options: ['DRAFT', 'PENDING_APPROVAL', 'REJECTED', 'SCHEDULED', 'LIVE', 'PAUSED', 'CLOSED', 'CANCELLED'] }, { name: 'type', label: 'Type', type: 'select', options: ['TEMPLE', 'PERSONAL'] }] },
  'hall-bookings': { label: 'Hall bookings', filters: [{ name: 'from', label: 'From', type: 'date' }, { name: 'to', label: 'To', type: 'date' }] },
};

export function reports(root, ctx, scope) {
  const base = scope === 'org' ? '/org/reports' : `${ctx.T}/reports`;
  let current = 'attendance';
  let form;
  const filterBox = h('div');
  const result = h('div');
  const tabs = h('div', { class: 'tabs' });

  const run = async () => {
    result.replaceChildren(spinner());
    try {
      const data = await api('GET', `${base}/${current}`, { query: await form.values() });
      const hide = scope === 'org' ? [] : ['templeName'];
      const extra = Object.entries(data).filter(([k, v]) => Array.isArray(v) && k !== 'rows');
      result.replaceChildren(
        ...[
          data.summary ? card('Summary', jsonView(data.summary)) : null,
          card(`${REPORTS[current].label} (${data.rows.length} rows)`, autoTable(data.rows, { hide })),
          ...extra.map(([k, rows]) => card(`${labelize(k)} (${rows.length})`, autoTable(rows, { hide }))),
        ].filter(Boolean),
      );
    } catch (error) {
      result.replaceChildren(errorBox(error));
    }
  };
  const exportXlsx = async () => {
    try {
      await download(`${base}/${current}`, { ...(await form.values()), format: 'xlsx' }, `${current}-report.xlsx`);
    } catch (error) {
      toastError(error);
    }
  };
  const select = (name) => {
    current = name;
    tabs.replaceChildren(...Object.entries(REPORTS).map(([key, r]) => h('button', { class: `tab ${key === current ? 'active' : ''}`, onClick: () => select(key) }, r.label)));
    form = buildForm(REPORTS[name].filters, {}, ctx);
    form.el.classList.add('filters');
    filterBox.replaceChildren(h('div', { class: 'filter-bar' }, form.el,
      h('button', { class: 'btn small', onClick: run }, 'Run report'),
      h('button', { class: 'btn small ghost', onClick: exportXlsx, title: 'Needs report.export' }, '⬇ Excel')));
    run();
  };
  root.append(tabs, filterBox, result);
  select(current);
}

// ---- attendance tools -------------------------------------------------------------------
export function monthlySheet(root, ctx) {
  const month = h('input', { type: 'month', value: thisMonth() });
  const box = h('div');
  const run = () => load(box, () => api('GET', `${ctx.T}/attendance/monthly-sheet`, { query: { month: month.value } }), (d) => {
    if (!d.rows.length) return h('p', { class: 'empty' }, 'No staff for this month.');
    const codes = Object.values(d.codes);
    return h('div', { class: 'table-wrap' }, h('table', { class: 'sheet' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Staff'), d.days.map((day) => h('th', {}, day.slice(8))), codes.map((c) => h('th', { class: 'total' }, c)))),
      h('tbody', {}, d.rows.map((r) => h('tr', {},
        h('td', {}, h('b', {}, r.name), h('div', { class: 'muted small' }, r.designation || '')),
        d.days.map((day) => h('td', { class: `code ${r.days[day] || ''}` }, r.days[day] || '')),
        codes.map((c) => h('td', { class: 'total' }, r.totals[c])))))));
  });
  root.append(
    h('div', { class: 'filter-bar' }, h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Month'), month),
      h('button', { class: 'btn small', onClick: run }, 'Show'),
      h('button', { class: 'btn small ghost', onClick: () => download(`${ctx.T}/attendance/monthly-sheet`, { month: month.value, format: 'xlsx' }, `attendance-${month.value}.xlsx`).catch(toastError) }, '⬇ Excel')),
    h('p', { class: 'note' }, 'P present · L late · HD half day · A absent · OL on leave · H holiday'),
    box);
  run();
}

export function attendanceSetup(root, ctx) {
  const settingsBox = h('div');
  const qrBox = h('div');
  root.append(h('div', { class: 'grid-2' }, settingsBox, qrBox));

  const loadSettings = () => load(settingsBox, () => api('GET', `${ctx.T}/attendance/settings`), (s) => {
    const form = buildForm([
      { name: 'geoFenceEnabled', label: 'Geo-fence', type: 'checkbox', text: 'Staff must be near the temple to check in' },
      { name: 'geoFenceRadiusM', label: 'Radius (metres)', type: 'number' },
      { name: 'lateAfterMinutes', label: 'Late after (minutes past shift start)', type: 'number' },
      { name: 'halfDayAfterHours', label: 'Half day if fewer hours than', type: 'number' },
    ], s, ctx);
    return card('Attendance settings', form.el, h('div', { class: 'form-actions' }, h('button', {
      class: 'btn',
      onClick: async () => {
        try {
          const values = await form.values({ onlyChanged: true });
          if (!Object.keys(values).length) return toast('Nothing was changed', 'info');
          await api('PATCH', `${ctx.T}/attendance/settings`, { body: values });
          toast('Settings saved');
          loadSettings();
        } catch (error) {
          toastError(error);
        }
      },
    }, 'Save settings')), h('p', { class: 'muted small' }, 'The geo-fence needs the temple’s latitude and longitude (Profile page).'));
  });

  const loadQr = () => load(qrBox, async () => {
    const { payload } = await api('GET', `${ctx.T}/attendance/qr`);
    const png = await api('GET', `${ctx.T}/attendance/qr`, { query: { format: 'png' }, blob: true });
    return { payload, src: URL.createObjectURL(png) };
  }, ({ payload, src }) => card('Attendance QR',
    h('div', { class: 'qr' }, h('img', { src, alt: 'Attendance QR code' })),
    h('p', { class: 'muted small' }, 'Print this and place it at the temple. Staff scan it to check in and out.'),
    h('div', { class: 'copy-row' }, h('code', { id: 'qr-payload' }, payload), h('button', { class: 'btn tiny ghost', onClick: () => navigator.clipboard.writeText(payload).then(() => toast('Payload copied')) }, 'Copy')),
    h('div', { class: 'form-actions' },
      h('button', { class: 'btn ghost', onClick: () => download(`${ctx.T}/attendance/qr`, { format: 'png' }, 'attendance-qr.png').catch(toastError) }, '⬇ Download PNG'),
      h('button', {
        class: 'btn danger',
        onClick: async () => {
          try {
            await api('POST', `${ctx.T}/attendance/qr/rotate`);
            toast('New QR issued. The old one no longer works.');
            loadQr();
          } catch (error) {
            toastError(error);
          }
        },
      }, 'Rotate QR'))));

  loadSettings();
  loadQr();
}

export function myAttendance(root, ctx) {
  const form = buildForm([
    { name: 'qrPayload', label: 'QR payload', type: 'text', required: true, placeholder: 'JTA:<templeId>:<token>', wide: true, hint: 'In the real app the phone camera reads this from the printed QR. Copy it from Attendance → QR and settings.' },
    { name: 'latitude', label: 'Latitude', type: 'number', hint: 'Only needed when the geo-fence is on' },
    { name: 'longitude', label: 'Longitude', type: 'number' },
  ], {}, ctx);
  const listBox = h('div');
  let reload = () => {};
  const scan = (kind) => async () => {
    try {
      const record = await api('POST', `/attendance/${kind}`, { body: await form.values() });
      toast(`${kind === 'check-in' ? 'Checked in' : 'Checked out'}: ${record.status.replace('_', ' ')}`);
      reload();
    } catch (error) {
      toastError(error);
    }
  };
  const fillFromTemple = async () => {
    try {
      const { payload } = await api('GET', `${ctx.T}/attendance/qr`);
      form.el.querySelector('input[type=text]').value = payload;
    } catch (error) {
      toastError(error);
    }
  };
  root.append(
    card('Scan the temple QR', form.el, h('div', { class: 'form-actions' },
      h('button', { class: 'btn', onClick: scan('check-in') }, 'Check in'),
      h('button', { class: 'btn ghost', onClick: scan('check-out') }, 'Check out'),
      ctx.templeId && ctx.can('attendance.manage') ? h('button', { class: 'btn ghost', onClick: fillFromTemple }, 'Use this temple’s QR') : null)),
    h('h3', { class: 'section-title' }, 'My records this month'),
    listBox);
  reload = renderList(listBox, {
    path: '/attendance/me', detail: false,
    filters: [{ name: 'month', label: 'Month', type: 'month' }],
    columns: [{ key: 'date', label: 'Date' }, { key: 'temple.name', label: 'Temple' }, { key: 'checkInAt', label: 'Check-in' }, { key: 'checkOutAt', label: 'Check-out' }, { key: 'method', label: 'Method' }, { key: 'status', label: 'Status' }, { key: 'note', label: 'Note' }],
  }, ctx);
}

// ---- hall availability ---------------------------------------------------------------------
/** Month grid of AVAILABLE / BOOKED per slot. With `onPick`, available cells can be clicked. */
export function availabilityModal(ctx, path, hallName, { onPick } = {}) {
  const month = h('input', { type: 'month', value: thisMonth() });
  const box = h('div');
  const m = modal({ title: `Availability: ${hallName}`, wide: true, body: [h('div', { class: 'filter-bar' }, h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Month'), month)), box] });
  const run = () => load(box, () => api('GET', path, { query: { month: month.value } }), (d) => {
    if (!d.slots.length) return h('p', { class: 'empty' }, 'This hall has no active slots.');
    return h('div', { class: 'table-wrap' }, h('table', { class: 'sheet' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Date'), d.slots.map((s) => h('th', {}, s.name, h('div', { class: 'muted small' }, `${s.startTime}–${s.endTime}`))))),
      h('tbody', {}, d.days.map((day) => h('tr', {}, h('td', {}, day.date), day.slots.map((cell, i) => {
        const label = cell.status === 'BOOKED' ? 'Booked' : 'Free';
        const pending = cell.pendingCount ? ` · ${cell.pendingCount} pending` : '';
        const free = cell.status === 'AVAILABLE';
        return h('td', { class: `slot ${free ? 'free' : 'booked'}` }, free && onPick
          ? h('button', { class: 'link', onClick: () => onPick(day.date, d.slots[i], m) }, `${label}${pending} · request`)
          : `${label}${pending}`);
      }))))));
  });
  month.addEventListener('change', run);
  run();
}

// ---- volunteering (devotee) ------------------------------------------------------------------
export function myVolunteer(root, ctx) {
  load(root, () => api('GET', '/me/volunteer'), ({ profile }) => {
    const form = buildForm([
      { name: 'skills', label: 'Skills', type: 'tags', placeholder: 'Cooking, Photography' },
      { name: 'availability', label: 'Availability', type: 'text', placeholder: 'Weekends' },
    ], profile || {}, ctx);
    const save = async () => {
      try {
        const values = await form.values();
        await api('PUT', '/me/volunteer', { body: { skills: values.skills || [], availability: values.availability } });
        toast('Volunteer profile saved');
        await ctx.refreshMe();
        myVolunteer(root, ctx);
      } catch (error) {
        toastError(error);
      }
    };
    const withdraw = (campaignId) => async () => {
      try {
        await api('POST', `/me/volunteer/campaigns/${campaignId}/withdraw`);
        toast('Application withdrawn');
        myVolunteer(root, ctx);
      } catch (error) {
        toastError(error);
      }
    };
    return [
      card(profile ? 'My volunteer profile' : 'Become a volunteer', form.el, h('div', { class: 'form-actions' }, h('button', { class: 'btn', onClick: save }, profile ? 'Save' : 'Create profile')),
        h('p', { class: 'muted small' }, 'With a profile you can apply to temples and campaigns from their public pages.')),
      profile ? card('Temples', profile.temples.length
        ? profile.temples.map((t) => h('div', { class: 'row-item' }, h('div', {}, h('b', {}, t.temple.name)), badge(t.status)))
        : h('p', { class: 'empty' }, 'Not registered with any temple yet.')) : null,
      profile ? card('Campaign applications', profile.applications.length
        ? profile.applications.map((a) => h('div', { class: 'row-item' }, h('div', {}, h('b', {}, a.campaign.title), a.roleNote ? h('div', { class: 'muted' }, a.roleNote) : null), badge(a.status),
            ['APPLIED', 'APPROVED'].includes(a.status) ? h('button', { class: 'btn tiny danger', onClick: withdraw(a.campaign.id) }, 'Withdraw') : null))
        : h('p', { class: 'empty' }, 'No campaign applications yet.')) : null,
    ];
  });
}

// ---- public website ---------------------------------------------------------------------------
const OCCASIONS = ['BIRTHDAY', 'ANNIVERSARY', 'PUNYA_TITHI', 'FESTIVAL', 'GENERAL', 'OTHER'];
const loggedIn = (ctx) => ctx.me && ctx.role !== 'PLATFORM_OWNER';
const loginHint = () => h('p', { class: 'muted small' }, 'Log in (a devotee phone login works) to follow, pledge under your name, book halls and volunteer.');

function campaignCard(c, ctx, templeSlug) {
  return h('article', { class: 'tile', onClick: () => ctx.go(`site/${templeSlug}/c/${c.slug}`) },
    c.coverImageUrl ? h('img', { class: 'tile-img', src: fileUrl(c.coverImageUrl), alt: '' }) : h('div', { class: 'tile-img placeholder' }, '🪔'),
    h('div', { class: 'tile-body' },
      h('div', { class: 'chips' }, badge(c.status), c.category ? h('span', { class: 'chip' }, c.category) : null),
      h('h4', {}, c.title),
      c.startedBy ? h('div', { class: 'muted small' }, c.startedBy) : null,
      h('div', { class: 'muted' }, `${money(c.pledgedAmount)} pledged${c.goalAmount ? ' of ' + money(c.goalAmount) : ''}`),
      c.progressPercent !== null ? progress(c.progressPercent) : null,
      h('div', { class: 'muted small' }, `${c.pledgeCount} pledges${c.daysLeft !== null ? ` · ${c.daysLeft} days left` : ''}`)));
}

export function site(root, ctx, parts) {
  const base = `/public/${ctx.orgSlug}`;
  if (parts.length >= 3 && parts[1] === 'c') return siteCampaign(root, ctx, `${base}/temples/${parts[0]}`, parts[0], parts[2]);
  if (parts.length >= 1 && parts[0]) return siteTemple(root, ctx, `${base}/temples/${parts[0]}`, parts[0]);

  const search = h('input', { type: 'text', placeholder: 'Search temples by name or city' });
  const grid = h('div');
  const run = () => load(grid, () => api('GET', `${base}/temples`, { query: { q: search.value, pageSize: 100 } }), (d) => d.items.length
    ? h('div', { class: 'tiles' }, d.items.map((t) => h('article', { class: 'tile', onClick: () => ctx.go(`site/${t.slug}`) },
        t.coverImageUrl ? h('img', { class: 'tile-img', src: fileUrl(t.coverImageUrl), alt: '' }) : h('div', { class: 'tile-img placeholder' }, '🛕'),
        h('div', { class: 'tile-body' }, h('div', { class: 'chips' }, badge(t.sect)), h('h4', {}, t.name),
          h('div', { class: 'muted' }, [t.mulnayakBhagwan, t.city].filter(Boolean).join(' · ')), t.shortDescription ? h('p', { class: 'small' }, t.shortDescription) : null))))
    : h('p', { class: 'empty' }, 'No published temples match.'));
  search.addEventListener('keydown', (e) => e.key === 'Enter' && run());
  const head = h('div');
  root.append(head, h('div', { class: 'filter-bar' }, h('div', { class: 'field grow' }, search), h('button', { class: 'btn small', onClick: run }, 'Search')), grid);
  load(head, () => api('GET', base), (org) => h('div', { class: 'site-hero' },
    org.logoUrl ? h('img', { class: 'logo', src: fileUrl(org.logoUrl), alt: '' }) : null,
    h('div', {}, h('h2', {}, org.name), h('span', { class: 'muted' }, [org.city, org.state].filter(Boolean).join(', ') || 'Public website preview'))));
  run();
}

function siteTemple(root, ctx, base, slug) {
  load(root, () => api('GET', base), (t) => {
    const act = (label, fn, tone = 'ghost') => h('button', { class: `btn ${tone}`, onClick: () => fn().catch(toastError) }, label);
    const follow = async () => {
      await api('POST', `/me/temples/${t.id}/follow`);
      toast('You now follow this temple');
    };
    const volunteer = async () => {
      await api('POST', `/me/volunteer/temples/${t.id}`);
      toast('Volunteer application sent to the temple');
    };
    const startCampaign = async () => openForm({
      title: `Personal campaign at ${t.name}`, ctx, submitLabel: 'Send request',
      intro: 'Your request goes to the temple for approval. All money pledged goes to the temple trust.',
      fields: [
        { name: 'title', label: 'Title', type: 'text', required: true, hint: '5 to 120 characters' },
        { name: 'story', label: 'Story', type: 'textarea', required: true, hint: '50 to 5000 characters', rows: 5 },
        { name: 'occasion', label: 'Occasion', type: 'select', options: OCCASIONS, value: 'BIRTHDAY', required: true },
        { name: 'goalAmount', label: 'Goal amount (₹)', type: 'number' },
        { name: 'startDate', label: 'Start date', type: 'date', required: true },
        { name: 'endDate', label: 'End date', type: 'date' },
        { name: 'coverImageFileId', label: 'Cover image', type: 'file', purpose: 'CAMPAIGN_IMAGE', temple: false },
        { name: 'acceptTerms', label: 'Terms', type: 'checkbox', text: 'No commercial or political content; I accept the terms', required: true },
      ],
      onSubmit: async (values) => {
        await api('POST', '/me/campaigns', { body: { ...values, templeId: t.id } });
        toast('Request sent. Track it under My campaigns.');
      },
    });
    const registerFor = (event) => openForm({
      title: `Register: ${event.title}`, ctx, submitLabel: 'Register',
      initial: { name: ctx.me ? personName(ctx.me.user) : '', phone: ctx.me?.user.phone || '', attendees: 1 },
      fields: [
        { name: 'name', label: 'Name', type: 'text', required: true }, { name: 'phone', label: 'Phone', type: 'text', required: true },
        { name: 'attendees', label: 'Attendees', type: 'number', required: true }, { name: 'asVolunteer', label: 'Seva', type: 'checkbox', text: 'I want to help as a volunteer' },
      ],
      onSubmit: async (values) => {
        await api('POST', `${base}/events/${event.slug}/registrations`, { body: values });
        toast('Registered for the event');
      },
    });
    const requestHall = (hall) => availabilityModal(ctx, `${base}/halls/${hall.id}/availability`, hall.name, {
      onPick: loggedIn(ctx) ? (date, slot, m) => openForm({
        title: `Request ${hall.name}: ${slot.name} on ${date}`, ctx, submitLabel: 'Send request',
        fields: [
          { name: 'occasion', label: 'Occasion', type: 'select', options: OCCASIONS, value: 'OTHER', required: true },
          { name: 'purpose', label: 'Purpose', type: 'text' }, { name: 'guestCount', label: 'Guests', type: 'number' },
          { name: 'offeredDonationAmount', label: 'Offered donation (₹)', type: 'number' },
          { name: 'contactName', label: 'Contact name', type: 'text', hint: 'Defaults to your name' }, { name: 'contactPhone', label: 'Contact phone', type: 'text' },
        ],
        onSubmit: async (values) => {
          await api('POST', '/me/hall-bookings', { body: { ...values, hallId: hall.id, slotId: slot.id, bookingDate: date } });
          toast('Booking request sent. Track it under My hall bookings.');
          m.close();
        },
      }) : undefined,
    });

    return [
      h('button', { class: 'link', onClick: () => ctx.go('site') }, '‹ All temples'),
      h('div', { class: `site-hero big ${t.coverImageUrl ? 'has-cover' : ''}`, style: t.coverImageUrl ? `background-image:linear-gradient(rgba(74,44,10,.45),rgba(74,44,10,.55)),url(${fileUrl(t.coverImageUrl)})` : '' },
        h('div', {}, h('h2', {}, t.name), h('span', {}, [t.mulnayakBhagwan, t.city, t.state].filter(Boolean).join(' · ')), h('div', { class: 'chips' }, badge(t.sect)))),
      loggedIn(ctx)
        ? h('div', { class: 'form-actions' }, act('♥ Follow', follow, ''), t.allowPersonalCampaigns ? act('Start a personal campaign', startCampaign) : null, act('Volunteer here', volunteer))
        : loginHint(),
      h('div', { class: 'grid-2' },
        card('About', h('p', {}, t.description || 'No description yet.'), h('p', { class: 'muted' }, [t.addressLine, t.city, t.state, t.pincode].filter(Boolean).join(', ')),
          t.phone ? h('p', { class: 'muted' }, `Phone: ${t.phone}`) : null, t.mapUrl ? h('a', { href: t.mapUrl, target: '_blank', rel: 'noopener' }, 'Open map') : null),
        card('Darshan timings', (t.darshanTimings || []).length
          ? t.darshanTimings.map((d) => h('div', { class: 'row-item' }, h('b', {}, d.label), h('span', {}, `${d.from} – ${d.to}`)))
          : h('p', { class: 'empty' }, 'Not published.'))),
      t.images.length ? card('Gallery', h('div', { class: 'gallery' }, t.images.map((img) => h('figure', {}, h('img', { src: fileUrl(img.url), alt: img.caption || '' }), h('figcaption', {}, img.caption || ''))))) : null,
      card('Campaigns', t.liveCampaigns.length ? h('div', { class: 'tiles' }, t.liveCampaigns.map((c) => campaignCard(c, ctx, slug))) : h('p', { class: 'empty' }, 'No live campaigns.'),
        h('button', {
          class: 'link',
          onClick: () => {
            const m = modal({ title: `All campaigns: ${t.name}`, wide: true, body: [] });
            load(m.body, () => api('GET', `${base}/campaigns`, { query: { pageSize: 100 } }), (d) => h('div', { class: 'tiles' }, d.items.map((c) => {
              const el = campaignCard(c, ctx, slug);
              el.addEventListener('click', () => m.close());
              return el;
            })));
          },
        }, 'See all campaigns (live, scheduled, closed)')),
      card('Upcoming events', t.upcomingEvents.length
        ? t.upcomingEvents.map((e) => h('div', { class: 'row-item' },
            h('div', {}, h('b', {}, e.title), ' ', badge(e.type), h('div', { class: 'muted' }, `${dateTime(e.startsAt)}${e.venue ? ' · ' + e.venue : ''}`)),
            e.registrationEnabled ? h('button', { class: 'btn tiny', onClick: () => registerFor(e) }, 'Register') : h('span', { class: 'muted small' }, 'No registration')))
        : h('p', { class: 'empty' }, 'No upcoming events.')),
      card('Halls', t.halls.length
        ? t.halls.map((hall) => h('div', { class: 'row-item' },
            h('div', {}, h('b', {}, hall.name), ' ', badge(hall.type),
              h('div', { class: 'muted' }, [hall.capacity ? `${hall.capacity} people` : null, hall.suggestedDonation ? `suggested donation ${money(hall.suggestedDonation)}` : null, hall.slots.map((s) => s.name).join(', ')].filter(Boolean).join(' · '))),
            h('button', { class: 'btn tiny', onClick: () => requestHall(hall) }, loggedIn(ctx) ? 'Availability / request' : 'Availability')))
        : h('p', { class: 'empty' }, 'No bookable halls.')),
    ];
  });
}

function siteCampaign(root, ctx, templeBase, templeSlug, campaignSlug) {
  const reload = () => load(root, () => api('GET', `${templeBase}/campaigns/${campaignSlug}`), (c) => {
    const me = ctx.me?.user;
    const form = buildForm([
      { name: 'name', label: 'Your name', type: 'text', required: true }, { name: 'phone', label: 'Phone', type: 'text', required: true },
      { name: 'email', label: 'Email', type: 'text' }, { name: 'amount', label: 'Amount (₹)', type: 'number', required: true },
      { name: 'message', label: 'Message', type: 'text', wide: true },
      c.allowAnonymous ? { name: 'isAnonymous', label: 'Privacy', type: 'checkbox', text: 'Show me as “Anonymous” on the donor wall' } : null,
    ].filter(Boolean), { name: me ? personName(me) : '', phone: me?.phone || '', email: me?.email || '' }, ctx);
    const amountInput = form.el.querySelector('input[type=number]');
    const pledge = async () => {
      try {
        await api('POST', `${templeBase}/campaigns/${campaignSlug}/pledges`, { body: await form.values() });
        toast('Thank you. Your pledge is recorded; online payment will open soon.');
        reload();
      } catch (error) {
        toastError(error);
      }
    };
    const helpOut = () => openForm({
      title: 'Volunteer for this campaign', ctx, submitLabel: 'Apply',
      fields: [{ name: 'roleNote', label: 'How would you like to help?', type: 'text', wide: true }],
      onSubmit: async (values) => {
        await api('POST', `/me/volunteer/campaigns/${c.id}`, { body: values });
        toast('Application sent to the temple');
      },
    });
    return [
      h('button', { class: 'link', onClick: () => ctx.go(`site/${templeSlug}`) }, `‹ ${c.temple.name}`),
      h('div', { class: 'grid-2 wide-left' },
        h('div', {},
          card(null,
            c.coverImageUrl ? h('img', { class: 'cover', src: fileUrl(c.coverImageUrl), alt: '' }) : null,
            h('div', { class: 'chips' }, badge(c.status), badge(c.occasion), c.category ? h('span', { class: 'chip' }, c.category) : null),
            h('h2', {}, c.title), c.startedBy ? h('p', { class: 'muted' }, c.startedBy) : null,
            h('div', { class: 'stats' }, stat('Pledged', money(c.pledgedAmount), 'good'), c.goalAmount ? stat('Goal', money(c.goalAmount)) : null, stat('Pledges', c.pledgeCount), c.daysLeft !== null ? stat('Days left', c.daysLeft) : null),
            c.progressPercent !== null ? [progress(c.progressPercent), h('div', { class: 'muted small' }, `${c.progressPercent}% of the goal`)] : null,
            h('p', { class: 'story' }, c.story),
            c.images.length ? h('div', { class: 'gallery' }, c.images.map((img) => h('figure', {}, h('img', { src: fileUrl(img.url), alt: '' })))) : null),
          card('Share', h('div', { class: 'copy-row' }, h('code', {}, c.share.url), h('button', { class: 'btn tiny ghost', onClick: () => navigator.clipboard.writeText(c.share.url).then(() => toast('Link copied')) }, 'Copy')),
            h('a', { href: c.share.whatsappUrl, target: '_blank', rel: 'noopener' }, 'Share on WhatsApp'))),
        h('div', {},
          c.status === 'LIVE'
            ? card('Pledge your support',
                h('p', { class: 'muted small' }, 'No payment is taken now. You promise an amount; the temple contacts you when online payment opens.'),
                c.suggestedAmounts?.length ? h('div', { class: 'chips' }, c.suggestedAmounts.map((a) => h('button', { class: 'chip pick', onClick: () => (amountInput.value = a) }, money(a)))) : null,
                form.el, h('div', { class: 'form-actions' }, h('button', { class: 'btn', onClick: pledge }, 'Pledge support'),
                  loggedIn(ctx) ? h('button', { class: 'btn ghost', onClick: helpOut }, 'Volunteer for this') : null))
            : card('Pledges', h('p', { class: 'empty' }, `This campaign is ${c.status.toLowerCase()} and does not accept pledges now.`)),
          c.showDonorWall ? card(`Donor wall (${c.donorWall.length})`, c.donorWall.length
            ? c.donorWall.map((d) => h('div', { class: 'row-item' }, h('div', {}, h('b', {}, d.name), d.message ? h('div', { class: 'muted' }, `“${d.message}”`) : null, h('div', { class: 'muted small' }, d.when)), h('b', {}, money(d.amount))))
            : h('p', { class: 'empty' }, 'Be the first to pledge.')) : null)),
    ];
  });
  reload();
}
