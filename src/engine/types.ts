// The shape of a feature. Every list page is described by data (see config/pages.tsx) and drawn
// by the same engine: table, filters, Add, Edit, Delete and extra actions, all gated by RBAC.
import type { LucideIcon } from 'lucide-react';
import type { ComponentType, ReactNode } from 'react';
import type { api, Method } from '@/lib/api';
import type { Me, Membership, Role, TempleRef } from '@/lib/session';

export type Row = any;
export type Option = string | [value: string, label: string];

export type FieldType =
  | 'text' | 'email' | 'password' | 'textarea' | 'number' | 'date' | 'time' | 'month' | 'datetime'
  | 'checkbox' | 'select' | 'tags' | 'numlist' | 'timings' | 'file' | 'remote' | 'checks' | 'permissions' | 'lines';

export interface Field {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  /** Show the field only when adding ('create') or only when editing ('edit'). */
  on?: 'create' | 'edit';
  hint?: string;
  placeholder?: string;
  /** select */
  options?: Option[];
  noEmpty?: boolean;
  /** select: send true/false instead of the strings */
  boolean?: boolean;
  /** remote / checks: where the options come from (config/sources.ts) */
  source?: string;
  dependsOn?: string;
  /** file */
  purpose?: string;
  temple?: boolean;
  accept?: string;
  /** Read the starting value from another path of the record (e.g. 'user.firstName'). */
  from?: string;
  /** Starting value when the record has none. */
  value?: unknown;
  default?: boolean;
  /** checkbox: the text next to the box */
  text?: string;
  /** checkbox: leave the field out when unticked (filters) */
  omitFalse?: boolean;
  rows?: number;
  wide?: boolean;
  /** lines: the columns of each line */
  columns?: Field[];
}

export interface Column {
  key: string;
  label: string;
  render?: (row: Row, ctx: Ctx) => ReactNode;
}

/** A permission key ("staff.manage"), a role ("SUPER_ADMIN"), or a list where any one is enough. */
export type Perm = string | string[] | undefined | null;
export type PathOf = string | ((row: Row, ctx: Ctx) => string);
export type When = (row: Row, ctx: Ctx) => boolean;

export interface Action {
  label: string;
  tone?: 'ok' | 'danger' | '';
  icon?: LucideIcon;
  /** Shown as a button in the row; the rest go under the ⋯ menu. */
  primary?: boolean;
  perm?: Perm;
  when?: When;
  method?: Method;
  path?: PathOf;
  /** Fixed part of the request body. */
  body?: Record<string, unknown> | ((row: Row, ctx: Ctx) => Record<string, unknown>);
  /** With fields, the action opens a form first. */
  fields?: Field[];
  /** Field names sent in the query string instead of the body. */
  queryFields?: string[];
  /** Text of the confirmation, or false to run at once. */
  confirm?: string | false;
  /** true = fill the form from the row; a function may load it. */
  prefill?: true | ((row: Row, ctx: Ctx) => Promise<Record<string, unknown>>);
  onlyChanged?: boolean;
  showResult?: boolean;
  title?: (row: Row) => string;
  submitLabel?: string;
  success?: string;
  intro?: string;
  /** Opens a nested list in a dialog. */
  list?: (row: Row, ctx: Ctx) => ListConfig;
  /** Custom code. */
  run?: (row: Row, ctx: Ctx, reload: () => Promise<void>) => void | Promise<void>;
  restore?: boolean;
}

export interface Rbac {
  view?: Perm;
  add?: Perm;
  edit?: Perm;
  remove?: Perm;
}

export interface ListConfig {
  path: string;
  /** Singular noun: "vendor" → "Add vendor". */
  one?: string;
  columns: Column[];
  filters?: Field[];
  form?: Field[];
  editForm?: Field[];
  editable?: boolean;
  addPath?: string;
  itemPath?: (row: Row) => string;
  edit?: Partial<Action> & { sendAll?: boolean };
  editWhen?: When;
  /** How "Delete" works: 'delete' = DELETE, 'flag' = PATCH isActive, 'endpoint' = /deactivate · /reactivate, or a custom action. */
  remove?: 'delete' | 'flag' | 'endpoint' | Action;
  removeWhen?: When;
  restore?: Action;
  actions?: Action[];
  pageActions?: Action[];
  rbac?: Rbac;
  /** false = no details view; true = GET path/:id; a path = GET that. */
  detail?: boolean | PathOf;
  /** Extra content under the details (photo galleries…). */
  detailExtra?: (data: Row, ctx: Ctx, reload: () => Promise<void>) => ReactNode;
  afterChange?: (ctx: Ctx) => void | Promise<void>;
  empty?: string;
  query?: Record<string, unknown>;
  pageSize?: number;
}

export type Scope = 'platform' | 'org' | 'temple' | 'me';

export interface PageDef extends Partial<ListConfig> {
  id: string;
  title: string;
  group: string;
  scope: Scope;
  kind: 'list' | 'form' | 'custom';
  icon: LucideIcon;
  about?: string;
  roles?: Role[];
  /** form pages */
  load?: string;
  mapLoad?: (data: any) => any;
  save?: { method?: Method; path: string };
  fields?: Field[];
  summary?: (data: any, ctx: Ctx) => ReactNode;
  extra?: (data: any, ctx: Ctx, reload: () => Promise<void>) => ReactNode;
  afterSave?: (ctx: Ctx) => void | Promise<void>;
  /** custom pages */
  component?: ComponentType;
}

/** Handed to every page, column renderer and action. */
export interface Ctx {
  me: Me | null;
  role?: Role;
  membership?: Membership;
  templeId: string | null;
  temple?: TempleRef;
  /** "/temples/<current temple id>" */
  T: string;
  orgSlug: string;
  /** Does the user hold this permission at the current temple? */
  can: (key: string) => boolean;
  api: typeof api;
  go: (to: string) => void;
  openTemple: (id: string) => void;
  refreshMe: () => Promise<void>;
  refreshTemples: () => Promise<void>;
  upload: (file: File, purpose: string, withTemple: boolean) => Promise<{ id: string; url: string }>;
}
