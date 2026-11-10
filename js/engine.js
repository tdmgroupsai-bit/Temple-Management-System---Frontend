// Generic screens driven by configuration: list pages, form pages, row actions.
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
  items: {
    path: (c) => `${c.T}/inventory/items?pageSize=100`,
    label: (r) => `${r.name} (${r.currentQuantity} ${r.unit})`,
  },
  vendors: { path: (c) => `${c.T}/vendors?pageSize=100`, label: (r) => r.name },
  expenseCategories: { path: (c) => `${c.T}/expense-categories?pageSize=100`, label: (r) => r.name },
  donationCategories: {
    path: (c) => `${c.T}/donation-categories?pageSize=100`,
    label: (r) => `${r.name}${r.templeId ? '' : ' (organisation)'}`,
  },
  halls: { path: (c) => `${c.T}/halls?pageSize=100`, label: (r) => r.name },
  slots: {
    path: (c, hallId) => `${c.T}/halls/${hallId}/slots?pageSize=100`,
    label: (r) => `${r.name} (${r.startTime}–${r.endTime})`,
  },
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

export function errorBox(error) {
  return h(
    'div',
    { class: 'error-box' },
    h('b', {}, `${error.status || ''} ${error.code || 'Error'}`.trim()),
    h('span', {}, error.message || String(error)),
  );
}

export const spinner = () => h('div', { class: 'spinner' }, 'Loading…');

/** A form in a modal. `onSubmit(values)` may throw; the modal then stays open. */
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
 * Runs one configured action:
 *   { label, method, path, fields?, body?, queryFields?, confirm?, prefill?, onlyChanged?, showResult? }
 *   { label, list: (row, ctx) => listConfig }     opens a nested list in a modal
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

async function openDetail(config, row, ctx) {
  try {
    const data = config.detail ? await api('GET', resolve(config.detail, ctx, row)) : row;
    showResult(config.detailTitle?.(row) || 'Details', data);
  } catch (error) {
    toastError(error);
  }
}

/**
 * List page:
 *   { path, query?, filters?, columns, create?, edit?, detail?, actions?, pageActions?, rows?, paged? }
 * Returns the reload function.
 */
export function renderList(root, config, ctx) {
  const state = { page: 1, pageSize: config.pageSize || 25, filters: {} };
  const tableBox = h('div');
  const pager = h('div', { class: 'pager' });

  const reload = async () => {
    tableBox.replaceChildren(spinner());
    try {
      const paging = config.paged === false ? {} : { page: state.page, pageSize: state.pageSize };
      const data = await api('GET', resolve(config.path, ctx), { query: { ...config.query, ...state.filters, ...paging } });
      const rows = config.rows ? config.rows(data) : data.items;
      tableBox.replaceChildren(table(rows));
      renderPager(data);
    } catch (error) {
      tableBox.replaceChildren(errorBox(error));
      pager.replaceChildren();
    }
  };

  // After an action: optional page hook (e.g. refresh the temple switcher), then reload the list.
  const changed = async () => {
    await config.afterChange?.(ctx);
    await reload();
  };

  const rowActions = (row) => {
    const list = [];
    if (config.edit && (!config.edit.when || config.edit.when(row, ctx))) {
      list.push({
        label: 'Edit',
        method: config.edit.method || 'PATCH',
        path: config.edit.path,
        fields: config.edit.fields,
        prefill: config.edit.load ? (r, c) => api('GET', resolve(config.edit.load, c, r)) : true,
        onlyChanged: true,
        submitLabel: 'Save changes',
        success: 'Saved',
      });
    }
    for (const action of config.actions || []) {
      if (!action.when || action.when(row, ctx)) list.push(action);
    }
    return list;
  };

  const table = (rows) => {
    if (!rows.length) return h('p', { class: 'empty' }, config.empty || 'Nothing here yet.');
    return h(
      'div',
      { class: 'table-wrap' },
      h(
        'table',
        {},
        h('thead', {}, h('tr', {}, config.columns.map((c) => h('th', {}, c.label)), h('th', { class: 'actions-col' }, ''))),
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
              h(
                'td',
                { class: 'actions-col' },
                h(
                  'div',
                  {},
                  rowActions(row).map((action) =>
                    h('button', { class: `btn tiny ${action.tone || 'ghost'}`, onClick: () => runAction(action, row, ctx, changed) }, action.label),
                  ),
                ),
              ),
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

  // Toolbar: create + page actions
  const buttons = [];
  if (config.create) {
    buttons.push(
      h('button', {
        class: 'btn',
        onClick: () =>
          runAction(
            { method: 'POST', label: 'Add', submitLabel: 'Create', success: 'Created', ...config.create },
            null,
            ctx,
            changed,
          ),
      }, `+ ${config.create.label || 'Add'}`),
    );
  }
  for (const action of config.pageActions || []) {
    if (action.when && !action.when(ctx)) continue;
    buttons.push(h('button', { class: `btn ${action.tone || 'ghost'}`, onClick: () => runAction(action, null, ctx, changed) }, action.label));
  }
  buttons.push(h('button', { class: 'btn ghost', title: 'Reload', onClick: () => reload() }, '⟳ Refresh'));

  let filterBar = null;
  if (config.filters?.length) {
    const form = buildForm(config.filters, {}, ctx);
    form.el.classList.add('filters');
    const apply = async () => {
      state.filters = await form.values();
      state.page = 1;
      reload();
    };
    form.el.addEventListener('keydown', (e) => e.key === 'Enter' && apply());
    filterBar = h(
      'div',
      { class: 'filter-bar' },
      form.el,
      h('button', { class: 'btn small', onClick: apply }, 'Apply filters'),
    );
  }

  root.append(h('div', { class: 'toolbar' }, config.note ? h('p', { class: 'note' }, config.note) : h('span'), h('div', { class: 'toolbar-buttons' }, buttons)));
  if (filterBar) root.append(filterBar);
  root.append(tableBox, pager);
  reload();
  return reload;
}

/**
 * Form page: { load, mapLoad?, save: { method, path }, fields, actions?, extra? }.
 * Loads one object, shows it in a form, saves only the fields that were changed.
 */
export function renderFormPage(root, config, ctx) {
  const box = h('div');
  root.append(box);
  const reload = async () => {
    box.replaceChildren(spinner());
    let data;
    try {
      data = await api('GET', resolve(config.load, ctx));
    } catch (error) {
      return box.replaceChildren(errorBox(error));
    }
    const form = buildForm(config.fields, config.mapLoad ? config.mapLoad(data) : data, ctx);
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
      .filter((a) => !a.when || a.when(data, ctx))
      .map((a) => h('button', { class: `btn ${a.tone || 'ghost'}`, onClick: () => runAction(a, data, ctx, reload) }, a.label));
    box.replaceChildren(
      ...[
        config.summary ? config.summary(data, ctx) : null,
        h('div', { class: 'card' }, form.el, h('div', { class: 'form-actions' }, save, actions)),
        config.extra ? config.extra(data, ctx, reload) : null,
      ].filter(Boolean),
    );
  };
  reload();
  return reload;
}
