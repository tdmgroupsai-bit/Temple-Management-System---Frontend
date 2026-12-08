// The CRUD engine. Every list page works the same way:
//   View    the table (and a details pop-up)
//   Add     "+ Add …" opens the form            → POST   path
//   Edit    the same form, filled in            → PATCH  path/:id   (only changed fields are sent)
//   Delete  Delete / Deactivate / Cancel …      → as the feature's `remove` says
// Each button appears only if the user's role and permissions allow it (see `allowed`).
import { api } from './api.js';
import { buildForm, confirmDialog, get, h, jsonView, modal, personName, renderValue, toast, toastError } from './ui.js';

/** Where the options of a "remote" select or a checkbox group come from. */
export const sources = {
  templeDesignations: { path: (c) => `${c.T}/designations?pageSize=100`, label: (r) => r.name },
  orgDesignations: { path: () => '/designations?pageSize=100&isActive=true', label: (r) => r.name },
  shifts: { path: (c) => `${c.T}/shifts?pageSize=100`, label: (r) => `${r.name} (${r.startTime}–${r.endTime})` },
  members: {
    path: (c) => `${c.T}/staff?pageSize=100`,
    label: (r) => `${personName(r.user)}${r.designation ? ' · ' + r.designation.name : ''}`,
  },
  invCategories: { path: (c) => `${c.T}/inventory/categories?pageSize=100`, label: (r) => r.name },
  items: { path: (c) => `${c.T}/inventory/items?pageSize=100`, label: (r) => `${r.name} (${r.currentQuantity} ${r.unit})` },
  vendors: { path: (c) => `${c.T}/vendors?pageSize=100`, label: (r) => r.name },
  expenseCategories: { path: (c) => `${c.T}/expense-categories?pageSize=100`, label: (r) => r.name },
  donationCategories: { path: (c) => `${c.T}/donation-categories?pageSize=100`, label: (r) => `${r.name}${r.templeId ? '' : ' (whole trust)'}` },
  halls: { path: (c) => `${c.T}/halls?pageSize=100`, label: (r) => r.name },
  slots: { path: (c, hallId) => `${c.T}/halls/${hallId}/slots?pageSize=100`, label: (r) => `${r.name} (${r.startTime}–${r.endTime})` },
  publicTemples: { path: (c) => `/public/${c.orgSlug}/temples?pageSize=100`, label: (r) => [r.name, r.city].filter(Boolean).join(', ') },
};

export async function loadOptions(ctx, sourceName, dep) {
  const source = sources[sourceName];
  const data = await api('GET', source.path(ctx, dep));
  return data.items.map((row) => [row.id, source.label(row)]);
}

/** Paths in configuration are strings or functions of (row, ctx); "{T}" is the current temple. */
export function resolve(path, ctx, row) {
  const value = typeof path === 'function' ? path(row, ctx) : path;
  return value.replaceAll('{T}', ctx.T);
}

/**
 * RBAC check for one button. `perm` is a permission key ("staff.manage"), a role ("SUPER_ADMIN"),
 * or a list where any one is enough. No `perm` means the page's own access rule is enough.
 */
export function allowed(perm, ctx) {
  if (perm === undefined || perm === null) return true;
  return [perm].flat().some((key) => (/^[A-Z_]+$/.test(key) ? ctx.role === key : ctx.can(key)));
}

/**
 * What the user may do on a page: { view, add, edit, remove, removeLabel }.
 * true = allowed, false = the feature has it but this user may not, null = the feature has no such operation.
 */
export function rightsOf(page, ctx) {
  const rbac = page.rbac || {};
  if (page.kind === 'form') return { view: true, add: null, edit: allowed(rbac.edit, ctx), remove: null };
  if (page.kind !== 'list') return { view: true, add: null, edit: null, remove: null };
  const has = {
    add: !!(page.form || page.create),
    edit: !!(page.edit || page.editForm || (page.form && page.editable !== false)),
    remove: !!page.remove,
  };
  return {
    view: true,
    add: has.add ? allowed(rbac.add, ctx) : null,
    edit: has.edit ? allowed(rbac.edit, ctx) : null,
    remove: has.remove ? allowed(rbac.remove, ctx) : null,
    removeLabel: typeof page.remove === 'string' ? (page.remove === 'delete' ? 'Delete' : 'Deactivate') : page.remove?.label,
  };
}

export function errorBox(error) {
  return h('div', { class: 'error-box' }, h('b', {}, `${error.status || ''} ${error.code || 'Error'}`.trim()), h('span', {}, error.message || String(error)));
}

export const spinner = () => h('div', { class: 'spinner' }, 'Loading…');

/** A form in a pop-up. `onSubmit(values)` may throw; the pop-up then stays open. */
export function openForm({ title, fields, initial = {}, ctx, onlyChanged = false, submitLabel = 'Save', onSubmit, intro }) {
  const form = buildForm(fields, initial, ctx);
  const m = modal({ title, body: [intro ? h('p', { class: 'muted' }, intro) : null, form.el], wide: fields.length > 6 });
  const submit = h('button', {
    class: 'btn',
    onClick: async () => {
      submit.disabled = true;
      try {
        const values = await form.values({ onlyChanged });
        if (onlyChanged && !Object.keys(values).length) {
          toast('Nothing was changed', 'info');
          return;
        }
        await onSubmit(values);
        m.close();
      } catch (error) {
        toastError(error);
      } finally {
        submit.disabled = false;
      }
    },
  }, submitLabel);
  m.footer.append(h('button', { class: 'btn ghost', onClick: () => m.close() }, 'Cancel'), submit);
}

export function showResult(title, data) {
  const m = modal({ title, body: jsonView(data), wide: true });
  m.footer.append(h('button', { class: 'btn', onClick: () => m.close() }, 'Close'));
}

/**
 * Runs one action:
 *   { label, method, path, fields?, body?, queryFields?, confirm?, prefill?, onlyChanged?, showResult? }
 *   { label, list: (row, ctx) => listConfig }     opens a nested list in a pop-up
 *   { label, run: (row, ctx, reload) => … }       custom code
 */
export async function runAction(action, row, ctx, reload) {
  if (action.run) return action.run(row, ctx, reload);
  if (action.list) return openListModal(action.title?.(row) || action.label, action.list(row, ctx), ctx, reload);

  const send = async (values = {}) => {
    const query = {};
    for (const key of action.queryFields || []) {
      if (values[key] !== undefined) query[key] = values[key];
      delete values[key];
    }
    const fixed = typeof action.body === 'function' ? action.body(row, ctx) : action.body;
    const body = action.fields || fixed ? { ...fixed, ...values } : undefined;
    const result = await api(action.method || 'POST', resolve(action.path, ctx, row), { body, query });
    toast(action.success || `${action.label}: done`);
    if (action.showResult) showResult(action.label, result);
    await reload?.();
  };

  if (action.fields) {
    let initial = {};
    try {
      if (action.prefill === true) initial = row;
      else if (action.prefill) initial = await action.prefill(row, ctx);
    } catch (error) {
      return toastError(error);
    }
    openForm({
      title: action.title?.(row) || action.label,
      fields: action.fields,
      initial,
      ctx,
      onlyChanged: action.onlyChanged,
      submitLabel: action.submitLabel || action.label,
      intro: action.intro,
      onSubmit: send,
    });
    return;
  }
  if (action.confirm !== false && !(await confirmDialog(action.confirm || `${action.label}?`))) return;
  try {
    await send();
  } catch (error) {
    toastError(error);
  }
}

export function openListModal(title, config, ctx, parentReload) {
  const m = modal({ title, body: [], wide: true, onClose: () => parentReload?.() });
  renderList(m.body, config, ctx);
}

// ---- turning a feature's CRUD description into actions ----------------------------------------
const itemPathOf = (config) => config.itemPath || ((row) => `${typeof config.path === 'function' ? config.path() : config.path}/${row.id}`);
const editFields = (fields) => fields.filter((f) => f.on !== 'create').map((f) => ({ ...f, required: false, value: undefined }));

function addAction(config) {
  if (config.create) return { method: 'POST', submitLabel: 'Add', success: 'Added', label: `Add ${config.one || ''}`.trim(), ...config.create };
  if (!config.form) return null;
  return {
    label: `Add ${config.one || ''}`.trim(),
    method: 'POST',
    path: config.addPath || config.path,
    fields: config.form.filter((f) => f.on !== 'edit'),
    submitLabel: 'Add',
    success: 'Added',
  };
}

function editAction(config) {
  const base = { label: 'Edit', submitLabel: 'Save changes', success: 'Saved', when: config.editWhen, title: () => `Edit ${config.one || ''}`.trim() };
  if (config.edit) {
    return { ...base, method: 'PATCH', prefill: true, onlyChanged: !config.edit.sendAll, ...config.edit, when: config.edit.when || config.editWhen };
  }
  const fields = config.editForm || (config.editable !== false ? config.form : null);
  if (!fields) return null;
  return { ...base, method: 'PATCH', path: itemPathOf(config), fields: editFields(fields), prefill: true, onlyChanged: true };
}

/** The "D" of CRUD: one or two actions (remove + restore), depending on how the feature deletes. */
function removeActions(config) {
  const item = itemPathOf(config);
  const also = (when) => (row, ctx) => (!config.removeWhen || config.removeWhen(row, ctx)) && (!when || when(row, ctx));
  const sub = (suffix) => (row, ctx) => `${resolveRaw(item, row, ctx)}/${suffix}`;
  switch (config.remove) {
    case undefined:
    case null:
      return [];
    case 'delete':
      return [{ label: 'Delete', tone: 'danger', method: 'DELETE', path: item, when: also(), confirm: `Delete this ${config.one || 'record'}? This cannot be undone.` }];
    case 'flag':
      return [
        { label: 'Deactivate', tone: 'danger', method: 'PATCH', path: item, body: { isActive: false }, when: also((r) => r.isActive !== false), confirm: `Deactivate this ${config.one || 'record'}? It is kept, and can be reactivated.` },
        { label: 'Reactivate', tone: 'ok', restore: true, method: 'PATCH', path: item, body: { isActive: true }, when: also((r) => r.isActive === false), confirm: false },
      ];
    case 'endpoint':
      return [
        { label: 'Deactivate', tone: 'danger', method: 'PATCH', path: sub('deactivate'), when: also((r) => r.isActive !== false), confirm: `Deactivate this ${config.one || 'record'}? It is kept, and can be reactivated.` },
        { label: 'Reactivate', tone: 'ok', restore: true, method: 'PATCH', path: sub('reactivate'), when: also((r) => r.isActive === false), confirm: false },
      ];
    default: {
      const list = [{ tone: 'danger', ...config.remove, when: also(config.remove.when) }];
      if (config.restore) list.push({ tone: 'ok', restore: true, confirm: false, ...config.restore, when: also(config.restore.when) });
      return list;
    }
  }
}
const resolveRaw = (path, row, ctx) => (typeof path === 'function' ? path(row, ctx) : path);

async function openDetail(config, row, ctx) {
  try {
    const path = config.detail === true ? itemPathOf(config) : config.detail;
    const data = path ? await api('GET', resolve(path, ctx, row)) : row;
    showResult(`${config.one ? config.one.charAt(0).toUpperCase() + config.one.slice(1) : 'Record'} details`, data);
  } catch (error) {
    toastError(error);
  }
}

/** A small "More ▾" menu for actions beyond Edit / Delete. */
function moreMenu(actions, run) {
  const list = h('div', { class: 'menu hidden' }, actions.map((a) => h('button', { class: `menu-item ${a.tone === 'danger' ? 'danger' : ''}`, onClick: () => (list.classList.add('hidden'), run(a)) }, a.label)));
  const close = (e) => {
    if (!wrap.contains(e.target)) list.classList.add('hidden');
  };
  const wrap = h('span', { class: 'menu-wrap' }, h('button', {
    class: 'btn tiny ghost',
    onClick: (e) => {
      list.classList.toggle('hidden');
      // Fixed position, so the table's scroll box cannot cut the menu off.
      const box = e.currentTarget.getBoundingClientRect();
      const below = box.bottom + list.offsetHeight + 8 < window.innerHeight;
      list.style.top = `${below ? box.bottom + 4 : box.top - list.offsetHeight - 4}px`;
      list.style.right = `${window.innerWidth - box.right}px`;
      document.addEventListener('click', close, { once: true, capture: true });
      window.addEventListener('scroll', () => list.classList.add('hidden'), { once: true, capture: true });
    },
  }, 'More ▾'), list);
  return wrap;
}

/**
 * List page (see modules.js for the shape). Returns the reload function.
 */
export function renderList(root, config, ctx) {
  const state = { page: 1, pageSize: config.pageSize || 25, filters: {} };
  const tableBox = h('div');
  const pager = h('div', { class: 'pager' });
  const rbac = config.rbac || {};

  const reload = async () => {
    tableBox.replaceChildren(spinner());
    try {
      const paging = config.paged === false ? {} : { page: state.page, pageSize: state.pageSize };
      const data = await api('GET', resolve(config.path, ctx), { query: { ...config.query, ...state.filters, ...paging } });
      tableBox.replaceChildren(table(config.rows ? config.rows(data) : data.items));
      renderPager(data);
    } catch (error) {
      tableBox.replaceChildren(errorBox(error));
      pager.replaceChildren();
    }
  };
  // After a change: optional page hook (e.g. refresh the temple switcher), then reload the list.
  const changed = async () => {
    await config.afterChange?.(ctx);
    await reload();
  };

  // What this user may do here.
  const add = allowed(rbac.add, ctx) ? addAction(config) : null;
  const edit = allowed(rbac.edit, ctx) ? editAction(config) : null;
  const removes = allowed(rbac.remove, ctx) ? removeActions(config) : [];
  const extras = (config.actions || []).filter((a) => allowed(a.perm, ctx));
  const usable = (action, row) => !action.when || action.when(row, ctx);

  const rowButtons = (row) => {
    const button = (a) => h('button', { class: `btn tiny ${a.tone || 'ghost'}`, onClick: () => runAction(a, row, ctx, changed) }, a.label);
    const out = [];
    if (edit && usable(edit, row)) out.push(button(edit));
    const live = extras.filter((a) => usable(a, row));
    out.push(...live.filter((a) => a.primary).map(button));
    const more = live.filter((a) => !a.primary);
    if (more.length) out.push(moreMenu(more, (a) => runAction(a, row, ctx, changed)));
    out.push(...removes.filter((a) => usable(a, row)).map(button));
    return out;
  };

  const table = (rows) => {
    if (!rows.length) return h('p', { class: 'empty' }, config.empty || 'Nothing here yet.');
    const hasActions = !!(edit || removes.length || extras.length);
    return h(
      'div',
      { class: 'table-wrap' },
      h(
        'table',
        {},
        h('thead', {}, h('tr', {}, config.columns.map((c) => h('th', {}, c.label)), hasActions ? h('th', { class: 'actions-col' }, 'Actions') : null)),
        h(
          'tbody',
          {},
          rows.map((row) =>
            h(
              'tr',
              {},
              config.columns.map((col, index) => {
                const content = col.render ? col.render(row, ctx) : renderValue(get(row, col.key), col.key);
                const cell = index === 0 && config.detail !== false
                  ? h('button', { class: 'link strong', title: 'View details', onClick: () => openDetail(config, row, ctx) }, content)
                  : content;
                return h('td', {}, cell);
              }),
              hasActions ? h('td', { class: 'actions-col' }, h('div', {}, rowButtons(row))) : null,
            ),
          ),
        ),
      ),
    );
  };

  const renderPager = (data) => {
    if (config.paged === false || data.total === undefined) return pager.replaceChildren();
    const pages = Math.max(1, Math.ceil(data.total / state.pageSize));
    pager.replaceChildren(
      h('span', { class: 'muted' }, `${data.total} record${data.total === 1 ? '' : 's'} · page ${state.page} of ${pages}`),
      h('button', { class: 'btn tiny ghost', disabled: state.page <= 1, onClick: () => (state.page--, reload()) }, '‹ Previous'),
      h('button', { class: 'btn tiny ghost', disabled: state.page >= pages, onClick: () => (state.page++, reload()) }, 'Next ›'),
    );
  };

  // Toolbar: filters on the left, Add on the right.
  const buttons = [];
  for (const action of config.pageActions || []) {
    if (!allowed(action.perm, ctx)) continue;
    buttons.push(h('button', { class: `btn ${action.tone ?? 'ghost'}`, onClick: () => runAction(action, null, ctx, changed) }, action.label));
  }
  if (add) buttons.push(h('button', { class: 'btn', onClick: () => runAction(add, null, ctx, changed) }, `+ ${add.label}`));

  let filterForm = null;
  if (config.filters?.length) {
    const form = buildForm(config.filters, {}, ctx);
    form.el.classList.add('filters');
    const apply = async () => {
      state.filters = await form.values();
      state.page = 1;
      reload();
    };
    form.el.addEventListener('keydown', (e) => e.key === 'Enter' && apply());
    form.el.addEventListener('change', apply);
    filterForm = form.el;
  }
  root.append(h('div', { class: 'toolbar' }, filterForm || h('span'), h('div', { class: 'toolbar-buttons' }, buttons)));
  root.append(tableBox, pager);
  reload();
  return reload;
}

/**
 * Form page: { load, mapLoad?, save: { method, path }, fields, rbac?, actions?, extra? }.
 * Loads one record, shows it in a form, saves only the fields that were changed.
 */
export function renderFormPage(root, config, ctx) {
  const box = h('div');
  root.append(box);
  const canEdit = allowed(config.rbac?.edit, ctx);
  const reload = async () => {
    box.replaceChildren(spinner());
    let data;
    try {
      data = await api('GET', resolve(config.load, ctx));
    } catch (error) {
      return box.replaceChildren(errorBox(error));
    }
    const form = buildForm(config.fields, config.mapLoad ? config.mapLoad(data) : data, ctx);
    if (!canEdit) form.el.querySelectorAll('input, select, textarea').forEach((el) => (el.disabled = true));
    const save = h('button', {
      class: 'btn',
      onClick: async () => {
        save.disabled = true;
        try {
          const values = await form.values({ onlyChanged: true });
          if (!Object.keys(values).length) return toast('Nothing was changed', 'info');
          await api(config.save.method || 'PATCH', resolve(config.save.path, ctx), { body: values });
          toast('Saved');
          await config.afterSave?.(ctx);
          await reload();
        } catch (error) {
          toastError(error);
        } finally {
          save.disabled = false;
        }
      },
    }, 'Save changes');
    const actions = (config.actions || [])
      .filter((a) => allowed(a.perm, ctx) && (!a.when || a.when(data, ctx)))
      .map((a) => h('button', { class: `btn ${a.tone || 'ghost'}`, onClick: () => runAction(a, data, ctx, reload) }, a.label));
    box.replaceChildren(
      ...[
        config.summary ? config.summary(data, ctx) : null,
        h('div', { class: 'card' }, form.el, canEdit || actions.length ? h('div', { class: 'form-actions' }, canEdit ? save : null, actions) : h('p', { class: 'muted small' }, 'You can view this, but not change it.')),
        config.extra ? config.extra(data, ctx, reload) : null,
      ].filter(Boolean),
    );
  };
  reload();
  return reload;
}
