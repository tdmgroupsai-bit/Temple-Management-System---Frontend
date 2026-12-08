// Small DOM toolkit: elements, toasts, modals, value formatting, generated forms.

export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'html') el.innerHTML = value;
    else if (key.startsWith('on')) el.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key in el && key !== 'list' && key !== 'form') el[key] = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

export const get = (obj, path) => String(path).split('.').reduce((o, k) => (o === null || o === undefined ? o : o[k]), obj);

export function setPath(obj, path, value) {
  const keys = path.split('.');
  let target = obj;
  for (const key of keys.slice(0, -1)) target = target[key] ??= {};
  target[keys.at(-1)] = value;
}

export function labelize(key) {
  const text = String(key)
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_.]/g, ' ')
    .toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// ---- toasts ---------------------------------------------------------------------
export function toast(message, type = 'ok') {
  const el = h('div', { class: `toast ${type}` }, message);
  document.getElementById('toasts').append(el);
  setTimeout(() => el.classList.add('out'), type === 'err' ? 6500 : 3200);
  setTimeout(() => el.remove(), type === 'err' ? 7000 : 3700);
}

/** Shows a backend error the way a tester wants to see it: status, code, message. */
export function toastError(error) {
  const head = error?.status ? `${error.status}${error.code ? ' ' + error.code : ''}` : 'Error';
  toast(h('span', {}, h('b', {}, head), h('br'), error?.message || String(error)), 'err');
}

// ---- modal ----------------------------------------------------------------------
export function modal({ title, body, wide = false, onClose } = {}) {
  const close = () => {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
    onClose?.();
  };
  const onKey = (e) => e.key === 'Escape' && close();
  const content = h('div', { class: 'modal-body' }, body);
  const footer = h('div', { class: 'modal-footer' });
  const dialog = h(
    'div',
    { class: `modal ${wide ? 'wide' : ''}`, role: 'dialog' },
    h('div', { class: 'modal-head' }, h('h3', {}, title), h('button', { class: 'icon-btn', onClick: close, title: 'Close' }, '✕')),
    content,
    footer,
  );
  const overlay = h('div', { class: 'overlay', onMousedown: (e) => e.target === overlay && close() }, dialog);
  document.body.append(overlay);
  document.addEventListener('keydown', onKey);
  return { close, body: content, footer, dialog };
}

export function confirmDialog(text, okLabel = 'Yes, continue') {
  return new Promise((resolve) => {
    const m = modal({ title: 'Please confirm', body: h('p', {}, text), onClose: () => resolve(false) });
    m.footer.append(
      h('button', { class: 'btn ghost', onClick: () => m.close() }, 'Cancel'),
      h('button', {
        class: 'btn',
        onClick: () => {
          resolve(true);
          m.close();
        },
      }, okLabel),
    );
  });
}

// ---- values ---------------------------------------------------------------------
const TONES = {
  good: ['ACTIVE', 'APPROVED', 'LIVE', 'PRESENT', 'SENT', 'FOUND', 'COMPLETED', 'ATTENDED', 'REGISTERED', 'AVAILABLE', 'IN_USE', 'FULFILLED'],
  warn: ['PENDING', 'PENDING_APPROVAL', 'SCHEDULED', 'LATE', 'HALF_DAY', 'PLEDGED', 'REMINDED', 'APPLIED', 'DRAFT', 'PAUSED', 'UNDER_REPAIR', 'TRIAL', 'ON_LEAVE', 'IN_STORAGE', 'HOLIDAY'],
  bad: ['REJECTED', 'CANCELLED', 'ABSENT', 'SUSPENDED', 'ARCHIVED', 'MISSING', 'FAILED', 'INACTIVE', 'DAMAGED', 'BOOKED', 'WITHDRAWN', 'DISPOSED'],
};
const toneOf = (value) => Object.keys(TONES).find((tone) => TONES[tone].includes(value)) || 'plain';

export const badge = (value) => h('span', { class: `badge ${toneOf(value)}` }, String(value).replace(/_/g, ' '));

export function money(value) {
  if (value === null || value === undefined || value === '') return '—';
  return '₹' + Number(value).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function dateTime(value) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

export const personName = (p) => (p ? [p.firstName, p.lastName].filter(Boolean).join(' ') : '—');

const MONEY_KEY = /amount|total|value|price|donation|salary|pledged/i;
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

/** Turns any API value into something readable (badges, rupees, dates, names). */
export function renderValue(value, key = '') {
  if (value === null || value === undefined || value === '') return h('span', { class: 'muted' }, '—');
  if (typeof value === 'boolean') return h('span', { class: `badge ${value ? 'good' : 'plain'}` }, value ? 'Yes' : 'No');
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') {
    if (ISO_TIME.test(value)) return dateTime(value);
    if (MONEY_KEY.test(key) && /^-?\d+(\.\d+)?$/.test(value)) return h('span', { class: 'nowrap' }, money(value));
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return h('span', { class: 'nowrap' }, value);
    if (/^[A-Z][A-Z0-9_]{2,}$/.test(value)) return badge(value);
    if (/^https?:\/\//.test(value)) return h('a', { href: value, target: '_blank', rel: 'noopener' }, value.length > 60 ? value.slice(0, 60) + '…' : value);
    return value.length > 140 ? h('span', { title: value }, value.slice(0, 140) + '…') : value;
  }
  if (Array.isArray(value)) {
    if (!value.length) return h('span', { class: 'muted' }, '—');
    if (value.every((v) => typeof v !== 'object')) return h('span', { class: 'chips' }, value.map((v) => h('span', { class: 'chip' }, String(v))));
    return `${value.length} item${value.length === 1 ? '' : 's'}`;
  }
  if (value.firstName) return personName(value);
  if (value.user?.firstName) return personName(value.user);
  if (value.name) return value.name;
  if (value.title) return value.title;
  return JSON.stringify(value);
}

/** Nested, readable view of a whole object (used for details and results). */
export function jsonView(value, key = '') {
  if (value === null || typeof value !== 'object') return renderValue(value, key);
  if (Array.isArray(value)) {
    if (!value.length || value.every((v) => typeof v !== 'object')) return renderValue(value, key);
    return h('div', { class: 'jv-list' }, value.map((item) => h('div', { class: 'jv-item' }, jsonView(item))));
  }
  const entries = Object.entries(value);
  if (!entries.length) return h('span', { class: 'muted' }, '—');
  return h('dl', { class: 'jv' }, entries.map(([k, v]) => [h('dt', {}, labelize(k)), h('dd', {}, jsonView(v, k))]));
}

/** A table whose columns are taken from the rows themselves (reports). */
export function autoTable(rows, { hide = [] } = {}) {
  if (!rows?.length) return h('p', { class: 'empty' }, 'No rows.');
  const keys = Object.keys(rows[0]).filter((k) => !hide.includes(k) && !/Id$/.test(k));
  return h(
    'div',
    { class: 'table-wrap' },
    h(
      'table',
      {},
      h('thead', {}, h('tr', {}, keys.map((k) => h('th', {}, labelize(k))))),
      h('tbody', {}, rows.map((row) => h('tr', {}, keys.map((k) => h('td', {}, renderValue(row[k], k)))))),
    ),
  );
}

// ---- forms ----------------------------------------------------------------------
const toLocalInput = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

function optionList(options) {
  return options.map((o) => (Array.isArray(o) ? h('option', { value: o[0] }, o[1]) : h('option', { value: o }, String(o).replace(/_/g, ' '))));
}

/**
 * Builds one control. Returns { node, read(), input }. `read()` gives the value to send, or
 * undefined to leave the field out. `touch()` marks the field as changed by the user.
 */
function control(field, initial, ctx, controls, touch) {
  const type = field.type || 'text';
  const common = { onInput: touch, onChange: touch, placeholder: field.placeholder || '' };

  if (['text', 'email', 'password', 'date', 'time', 'month'].includes(type)) {
    const input = h('input', { type, value: initial ?? '', ...common, autocomplete: type === 'password' ? 'new-password' : 'off' });
    return { node: input, input, read: () => input.value.trim() || undefined };
  }
  if (type === 'number') {
    const input = h('input', { type: 'number', step: field.step || 'any', value: initial ?? '', ...common });
    return { node: input, input, read: () => (input.value === '' ? undefined : Number(input.value)) };
  }
  if (type === 'textarea') {
    const input = h('textarea', { rows: field.rows || 4, ...common }, initial ?? '');
    return { node: input, input, read: () => input.value.trim() || undefined };
  }
  if (type === 'datetime') {
    const input = h('input', { type: 'datetime-local', value: initial ? toLocalInput(initial) : '', ...common });
    return { node: input, input, read: () => (input.value ? new Date(input.value).toISOString() : undefined) };
  }
  if (type === 'checkbox') {
    const input = h('input', { type: 'checkbox', checked: initial ?? field.default ?? false, onChange: touch });
    const node = h('label', { class: 'check' }, input, h('span', {}, field.text || 'Yes'));
    return { node, input, read: () => (input.checked ? true : field.omitFalse ? undefined : false) };
  }
  if (type === 'select') {
    const input = h('select', { onChange: touch }, field.noEmpty ? null : h('option', { value: '' }, field.emptyLabel || '—'), optionList(field.options));
    input.value = initial === true ? 'true' : initial === false ? 'false' : (initial ?? '');
    return {
      node: input,
      input,
      read: () => (input.value === '' ? undefined : field.boolean ? input.value === 'true' : input.value),
    };
  }
  if (type === 'tags' || type === 'numlist') {
    const input = h('input', { type: 'text', value: Array.isArray(initial) ? initial.join(', ') : '', ...common, placeholder: field.placeholder || 'Comma separated' });
    return {
      node: input,
      input,
      read: () => {
        const parts = input.value.split(',').map((s) => s.trim()).filter(Boolean);
        if (!parts.length) return undefined;
        return type === 'numlist' ? parts.map(Number) : parts;
      },
    };
  }
  if (type === 'json') {
    const input = h('textarea', { rows: field.rows || 4, class: 'mono', ...common }, initial ? JSON.stringify(initial, null, 2) : '');
    return {
      node: input,
      input,
      read: () => {
        if (!input.value.trim()) return undefined;
        try {
          return JSON.parse(input.value);
        } catch {
          throw new Error(`${field.label}: not valid JSON`);
        }
      },
    };
  }
  if (type === 'file') {
    const input = h('input', { type: 'file', accept: field.accept || 'image/jpeg,image/png,image/webp,application/pdf', onChange: touch });
    const node = h('div', {}, input, initial ? h('small', {}, `Current file: ${String(initial).slice(0, 8)}… (choose a file to replace it)`) : null);
    return {
      node,
      input,
      read: async () => (input.files[0] ? (await ctx.upload(input.files[0], field.purpose, field.temple !== false)).id : undefined),
    };
  }
  if (type === 'remote') {
    const input = h('select', { onChange: touch }, h('option', { value: '' }, 'Loading…'));
    const load = async () => {
      const dep = field.dependsOn ? controls[field.dependsOn]?.input.value : undefined;
      let options = [];
      if (!field.dependsOn || dep) {
        try {
          options = await ctx.loadOptions(field.source, dep);
        } catch {
          options = [];
        }
      }
      input.replaceChildren(h('option', { value: '' }, field.dependsOn && !dep ? `Choose ${labelize(field.dependsOn).toLowerCase()} first` : '—'), ...optionList(options));
      if (initial && options.some((o) => o[0] === initial)) input.value = initial;
    };
    queueMicrotask(() => {
      if (field.dependsOn) controls[field.dependsOn]?.input.addEventListener('change', load);
      load();
    });
    return { node: input, input, read: () => input.value || undefined };
  }
  if (type === 'checks') {
    const box = h('div', { class: 'checks' }, 'Loading…');
    const selected = new Set(initial || []);
    ctx.loadOptions(field.source).then((options) => {
      box.replaceChildren(
        ...options.map(([value, label]) =>
          h('label', { class: 'check' }, h('input', {
            type: 'checkbox',
            checked: selected.has(value),
            onChange: (e) => {
              e.target.checked ? selected.add(value) : selected.delete(value);
              touch();
            },
          }), h('span', {}, label)),
        ),
      );
    });
    return { node: box, input: box, read: () => [...selected] };
  }
  if (type === 'permissions') {
    const box = h('div', { class: 'perm-groups' }, 'Loading…');
    const selected = new Set(initial || []);
    ctx.loadPermissionGroups().then((groups) => {
      box.replaceChildren(
        ...groups.map((group) => {
          const boxes = [];
          const items = group.permissions.map((p) => {
            const cb = h('input', {
              type: 'checkbox',
              checked: selected.has(p.key),
              onChange: () => {
                cb.checked ? selected.add(p.key) : selected.delete(p.key);
                touch();
              },
            });
            boxes.push([cb, p.key]);
            return h('label', { class: 'check', title: p.key }, cb, h('span', {}, p.label, h('code', {}, p.key)));
          });
          const toggle = h('button', {
            type: 'button',
            class: 'link',
            onClick: () => {
              const all = boxes.every(([cb]) => cb.checked);
              boxes.forEach(([cb, key]) => {
                cb.checked = !all;
                all ? selected.delete(key) : selected.add(key);
              });
              touch();
            },
          }, 'all / none');
          return h('fieldset', {}, h('legend', {}, group.group, ' ', toggle), items);
        }),
      );
    });
    return { node: box, input: box, read: () => [...selected] };
  }
  if (type === 'lines') {
    const rows = [];
    const body = h('div', { class: 'lines' });
    const addRow = () => {
      const subControls = {};
      const cells = field.columns.map((col) => {
        const c = control(col, undefined, ctx, subControls, touch);
        subControls[col.name] = c;
        return h('div', { class: 'line-cell' }, h('small', {}, col.label), c.node);
      });
      const row = { subControls };
      const el = h('div', { class: 'line' }, cells, h('button', {
        type: 'button',
        class: 'icon-btn',
        title: 'Remove line',
        onClick: () => {
          rows.splice(rows.indexOf(row), 1);
          el.remove();
          touch();
        },
      }, '✕'));
      rows.push(row);
      body.append(el);
    };
    addRow();
    const node = h('div', {}, body, h('button', { type: 'button', class: 'btn small ghost', onClick: addRow }, '+ Add line'));
    return {
      node,
      input: node,
      read: async () => {
        const out = [];
        for (const row of rows) {
          const item = {};
          for (const col of field.columns) {
            const v = await row.subControls[col.name].read();
            if (v !== undefined) item[col.name] = v;
          }
          if (Object.keys(item).length) out.push(item);
        }
        return out;
      },
    };
  }
  throw new Error(`Unknown field type: ${type}`);
}

const WIDE = new Set(['textarea', 'json', 'checks', 'permissions', 'lines']);

/**
 * buildForm(fields, initial, ctx) → { el, values({ onlyChanged }) }.
 * With `onlyChanged`, only fields the user touched are returned (used for PATCH edits).
 */
export function buildForm(fields, initial = {}, ctx = {}) {
  const el = h('div', { class: 'form-grid' });
  const controls = {};
  const readers = [];
  for (const field of fields) {
    if (field.when && !field.when(ctx)) continue;
    let init = get(initial, field.from || field.name);
    if (init === undefined) init = field.value;
    const state = { dirty: false };
    const c = control(field, init, ctx, controls, () => (state.dirty = true));
    controls[field.name] = c;
    el.append(
      h(
        'div',
        { class: `field ${field.wide || WIDE.has(field.type) ? 'wide' : ''}` },
        h('span', { class: 'field-label' }, field.label, field.required ? h('b', { class: 'req' }, ' *') : null),
        c.node,
        field.hint ? h('small', {}, field.hint) : null,
      ),
    );
    readers.push({ field, state, read: c.read });
  }
  return {
    el,
    async values({ onlyChanged = false } = {}) {
      const out = {};
      for (const { field, state, read } of readers) {
        if (onlyChanged && !state.dirty) continue;
        const value = await read();
        if (value !== undefined) setPath(out, field.name, value);
      }
      return out;
    },
  };
}
