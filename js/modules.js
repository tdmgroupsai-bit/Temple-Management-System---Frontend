// Every feature of the console, one entry each. All list pages follow the same CRUD pattern:
//
//   path      where the records live           GET path → list, POST path → add
//   rbac      { view, add, edit, remove }      the permission needed for each button (temple pages)
//   columns   what the table shows
//   form      the fields of the Add and Edit forms   (field.on = 'create' | 'edit' limits a field)
//   remove    how "Delete" works:  'delete'    DELETE path/:id
//                                  'flag'      PATCH  path/:id { isActive: false }  (Deactivate / Reactivate)
//                                  'endpoint'  PATCH  path/:id/deactivate | reactivate
//                                  { … }       a custom action
//   actions   anything beyond CRUD (approve, reject, sub-lists…), each with its own `perm`
//
// A button is shown only when the logged-in user may use it. scope decides who sees the page:
//   'platform' platform owner · 'org' Super Admin · 'temple' by permission · 'me' every organisation user
import { personName } from './ui.js';
import * as custom from './pages.js';

// ---- enums (prisma/schema.prisma) ----------------------------------------------------
const SECTS = ['DIGAMBAR', 'SHWETAMBAR', 'OTHER'];
const SALARY_TYPES = ['MONTHLY', 'DAILY', 'HONORARY', 'NONE'];
const ATTENDANCE = ['PRESENT', 'LATE', 'HALF_DAY', 'ABSENT', 'ON_LEAVE', 'HOLIDAY'];
const LEAVE_TYPES = ['CASUAL', 'SICK', 'EMERGENCY', 'OTHER'];
const LEAVE_STATUS = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'];
const UNITS = ['KG', 'GRAM', 'LITRE', 'MILLILITRE', 'PIECE', 'PACKET', 'BOX', 'BUNDLE', 'OTHER'];
const MOVEMENTS = ['OUT_USAGE', 'OUT_BHOJANSHALA', 'OUT_DAMAGED', 'IN_ADJUSTMENT', 'OUT_ADJUSTMENT'];
const ASSET_CATEGORIES = ['SILVER', 'GOLD', 'BRASS_COPPER', 'IDOL_ORNAMENT', 'FURNITURE', 'ELECTRONIC', 'VEHICLE', 'OTHER'];
const ASSET_STATUS = ['IN_USE', 'IN_STORAGE', 'UNDER_REPAIR', 'DISPOSED', 'MISSING'];
const PAYMENT_MODES = ['CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE', 'CARD', 'OTHER'];
const EXPENSE_STATUS = ['PENDING', 'APPROVED', 'REJECTED'];
const EVENT_TYPES = ['FESTIVAL', 'PUJA', 'PRAVACHAN', 'SHIBIR', 'YATRA', 'OTHER'];
const REG_STATUS = ['REGISTERED', 'CANCELLED', 'ATTENDED'];
const CAMPAIGN_TYPES = ['TEMPLE', 'PERSONAL'];
const OCCASIONS = ['BIRTHDAY', 'ANNIVERSARY', 'PUNYA_TITHI', 'FESTIVAL', 'GENERAL', 'OTHER'];
const CAMPAIGN_STATUS = ['DRAFT', 'PENDING_APPROVAL', 'REJECTED', 'SCHEDULED', 'LIVE', 'PAUSED', 'CLOSED', 'CANCELLED'];
const VOLUNTEER_STATUS = ['PENDING', 'ACTIVE', 'INACTIVE', 'REJECTED'];
const FOLLOW_SOURCES = ['FOLLOWED', 'ADDED_BY_TEMPLE', 'CAMPAIGN', 'BOOKING', 'EVENT', 'VOLUNTEER'];
const HALL_TYPES = ['HALL', 'ROOM', 'DINING_HALL', 'OPEN_AREA', 'OTHER'];
const BOOKING_STATUS = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'COMPLETED'];
const ROLES = ['SUPER_ADMIN', 'TEMPLE_ADMIN', 'STAFF', 'DEVOTEE'];
const PLANS = ['TRIAL', 'BASIC', 'PRO', 'ENTERPRISE'];
const ORG_STATUS = ['ACTIVE', 'SUSPENDED', 'ARCHIVED'];
const YES_NO = [['true', 'Yes'], ['false', 'No']];

// ---- field helpers ---------------------------------------------------------------------
const f = (type) => (name, label, extra = {}) => ({ name, label, type, ...extra });
const text = f('text');
const area = f('textarea');
const num = f('number');
const date = f('date');
const time = f('time');
const dt = f('datetime');
const check = f('checkbox');
const tags = f('tags');
const sel = (name, label, options, extra = {}) => ({ name, label, type: 'select', options, ...extra });
const remote = (name, label, source, extra = {}) => ({ name, label, type: 'remote', source, ...extra });
const file = (name, label, purpose, extra = {}) => ({ name, label, type: 'file', purpose, ...extra });
const req = (field) => ({ ...field, required: true });
const onCreate = (field) => ({ ...field, on: 'create' });
const activeFilter = sel('isActive', 'Active', YES_NO);
const q = text('q', 'Search');
const from = date('from', 'From');
const to = date('to', 'To');
const col = (key, label, render) => ({ key, label, render });
const user = (key, label) => col(key, label, (r) => personName(key.split('.').reduce((o, k) => o?.[k], r)));
const mine = (r, ctx) => r.createdBy?.id === ctx.me.user.id;

// ---- shared field sets -------------------------------------------------------------------
const templeFields = [
  req(text('name', 'Temple name')),
  sel('sect', 'Sect', SECTS),
  text('mulnayakBhagwan', 'Mulnayak Bhagwan'),
  text('trustName', 'Trust name'),
  area('description', 'Description'),
  text('addressLine', 'Address'),
  text('city', 'City'),
  text('state', 'State'),
  text('pincode', 'Pincode'),
  num('latitude', 'Latitude', { hint: 'Needed for the attendance geo-fence' }),
  num('longitude', 'Longitude'),
  text('mapUrl', 'Map link'),
  text('phone', 'Phone'),
  text('email', 'Email'),
  { name: 'darshanTimings', label: 'Darshan timings (JSON)', type: 'json', placeholder: '[{ "label": "Morning darshan", "from": "05:30", "to": "12:00" }]' },
  file('coverImageFileId', 'Cover image', 'TEMPLE_IMAGE', { temple: false }),
  check('allowPersonalCampaigns', 'Personal campaigns', { text: 'Devotees may request personal campaigns', default: true }),
];

const campaignFields = [
  req(text('title', 'Title', { hint: '5 to 120 characters' })),
  req(area('story', 'Story', { hint: '50 to 5000 characters', rows: 5 })),
  req(sel('occasion', 'Occasion', OCCASIONS, { value: 'GENERAL' })),
  remote('categoryId', 'Donation category', 'donationCategories'),
  num('goalAmount', 'Goal amount (₹)'),
  { name: 'suggestedAmounts', label: 'Suggested amounts', type: 'numlist', placeholder: '501, 1100, 2100' },
  req(date('startDate', 'Start date', { hint: 'Today or later' })),
  date('endDate', 'End date'),
  file('coverImageFileId', 'Cover image', 'CAMPAIGN_IMAGE'),
  check('allowAnonymous', 'Anonymous pledges', { text: 'Allow anonymous pledges', default: true }),
  check('showDonorWall', 'Donor wall', { text: 'Show the donor wall', default: true }),
];

const campaignColumns = [
  col('title', 'Campaign'), col('type', 'Type'), col('status', 'Status'), col('goalAmount', 'Goal'),
  col('pledgedAmount', 'Pledged'), col('pledgeCount', 'Pledges'), col('startDate', 'Starts'), col('endDate', 'Ends'), user('createdBy', 'Created by'),
];

const openPledge = (r) => ['PLEDGED', 'REMINDED'].includes(r.status);
const pledgesList = (campaign) => ({
  path: `{T}/campaigns/${campaign.id}/pledges`, one: 'pledge', detail: false,
  columns: [col('name', 'Name'), col('phone', 'Phone'), col('email', 'Email'), col('amount', 'Amount'), col('isAnonymous', 'Anonymous'), col('status', 'Status'), col('createdAt', 'Pledged at')],
  actions: [{ label: 'Mark reminded', perm: 'pledge.manage', primary: true, method: 'PATCH', path: (r) => `{T}/pledges/${r.id}`, body: { status: 'REMINDED' }, when: openPledge, confirm: false }],
  rbac: { remove: 'pledge.manage' },
  remove: { label: 'Cancel pledge', method: 'PATCH', path: (r) => `{T}/pledges/${r.id}`, body: { status: 'CANCELLED' }, when: openPledge },
});

const campaignVolunteersList = (campaign) => ({
  path: `{T}/campaigns/${campaign.id}/volunteers`, one: 'application', detail: false,
  columns: [user('volunteer.user', 'Volunteer'), col('volunteer.user.phone', 'Phone'), col('volunteer.skills', 'Skills'), col('roleNote', 'Note'), col('status', 'Status')],
  actions: ['APPROVED', 'REJECTED'].map((status) => ({
    label: status === 'APPROVED' ? 'Approve' : 'Reject', tone: status === 'APPROVED' ? 'ok' : 'danger', primary: true, perm: 'volunteer.manage',
    method: 'PATCH', path: (r) => `{T}/campaigns/${campaign.id}/volunteers/${r.id}`, body: { status }, when: (r) => r.status === 'APPLIED', confirm: false,
  })),
});

const statusAction = (label, action, when, extra = {}) => ({
  label, method: 'PATCH', path: (r) => `{T}/campaigns/${r.id}/status`, body: { action }, when: (r) => when.includes(r.status), confirm: false, ...extra,
});
const campaignActions = [
  { label: 'Approve', tone: 'ok', primary: true, perm: 'campaign.review', method: 'POST', path: (r) => `{T}/campaigns/${r.id}/approve`, body: {}, when: (r) => r.status === 'PENDING_APPROVAL', confirm: false },
  { label: 'Reject', tone: 'danger', primary: true, perm: 'campaign.review', method: 'POST', path: (r) => `{T}/campaigns/${r.id}/reject`, fields: [req(text('reason', 'Reason'))], when: (r) => r.status === 'PENDING_APPROVAL' },
  statusAction('Publish', 'PUBLISH', ['DRAFT'], { tone: 'ok', primary: true, perm: 'campaign.manage' }),
  statusAction('Pause', 'PAUSE', ['LIVE'], { perm: ['campaign.manage', 'campaign.review'] }),
  statusAction('Resume', 'RESUME', ['PAUSED'], { perm: ['campaign.manage', 'campaign.review'] }),
  { label: 'Pledges', perm: 'pledge.view', list: pledgesList, title: (r) => `Pledges: ${r.title}` },
  { label: 'Volunteers', perm: 'volunteer.view', list: campaignVolunteersList, title: (r) => `Volunteers: ${r.title}` },
  { label: 'Add image', perm: 'campaign.manage', method: 'POST', path: (r) => `{T}/campaigns/${r.id}/images`, fields: [req(file('fileId', 'Image', 'CAMPAIGN_IMAGE')), num('sortOrder', 'Sort order')] },
];
const canEditCampaign = (r, ctx) =>
  r.type === 'TEMPLE' ? ctx.can('campaign.manage') && ['DRAFT', 'SCHEDULED', 'LIVE', 'PAUSED'].includes(r.status) : ctx.can('campaign.review') && r.status === 'PENDING_APPROVAL';
const closeCampaign = { label: 'Close', method: 'PATCH', path: (r) => `{T}/campaigns/${r.id}/status`, body: { action: 'CLOSE' }, when: (r) => ['SCHEDULED', 'LIVE', 'PAUSED'].includes(r.status), confirm: 'Close this campaign? It stops accepting pledges.' };

// ---- features ----------------------------------------------------------------------------
export const PAGES = [
  // ================= Platform owner =================
  {
    id: 'platform-orgs', title: 'Organisations', one: 'organisation', group: 'Platform', scope: 'platform', kind: 'list',
    about: 'The trusts that use the platform. Each gets a first Super Admin and the starter designations.',
    path: '/platform/organizations', detail: true,
    filters: [sel('status', 'Status', ORG_STATUS), sel('plan', 'Plan', PLANS), text('search', 'Search')],
    columns: [col('name', 'Organisation'), col('slug', 'Slug'), col('status', 'Status'), col('plan', 'Plan'), col('maxTemples', 'Max temples'), col('maxStaff', 'Max staff'), col('createdAt', 'Created')],
    form: [
      req(text('name', 'Organisation name')), req(text('contactEmail', 'Contact email')), text('contactPhone', 'Contact phone'),
      sel('plan', 'Plan', PLANS), num('maxTemples', 'Max temples'), num('maxStaff', 'Max staff'),
      onCreate(req(text('superAdmin.email', 'Super Admin email'))), onCreate(req(text('superAdmin.password', 'Super Admin password', { hint: 'At least 8 characters' }))),
      onCreate(req(text('superAdmin.firstName', 'Super Admin first name'))), onCreate(text('superAdmin.lastName', 'Super Admin last name')),
    ],
    remove: { label: 'Archive', method: 'DELETE', path: (r) => `/platform/organizations/${r.id}`, when: (r) => r.status !== 'ARCHIVED', confirm: 'Archive this organisation? (The demo organisation cannot be archived.)' },
    actions: [
      { label: 'Suspend', tone: 'danger', method: 'PATCH', path: (r) => `/platform/organizations/${r.id}/suspend`, fields: [req(text('reason', 'Reason'))], when: (r) => r.status === 'ACTIVE' },
      { label: 'Reactivate', tone: 'ok', primary: true, method: 'PATCH', path: (r) => `/platform/organizations/${r.id}/reactivate`, body: {}, when: (r) => r.status === 'SUSPENDED', confirm: false },
    ],
  },

  // ================= Organisation (Super Admin) =================
  { id: 'org-dashboard', title: 'Dashboard', group: 'Organisation', scope: 'org', kind: 'custom', about: 'Today’s numbers for every temple.', render: custom.orgDashboard },
  {
    id: 'org-profile', title: 'Organisation profile', group: 'Organisation', scope: 'org', kind: 'form',
    about: 'Legal details of the trust.',
    load: '/org', save: { path: '/org' },
    fields: [
      text('name', 'Name'), text('legalName', 'Legal name'), text('registrationNumber', 'Registration number'), text('panNumber', 'PAN'),
      text('eightyGNumber', '80G number'), text('twelveANumber', '12A number'), text('contactEmail', 'Contact email'), text('contactPhone', 'Contact phone'),
      text('addressLine', 'Address'), text('city', 'City'), text('state', 'State'), text('pincode', 'Pincode'),
      file('logoFileId', 'Logo', 'ORG_LOGO', { temple: false }),
    ],
  },
  {
    id: 'temples', title: 'Temples', one: 'temple', group: 'Organisation', scope: 'org', kind: 'list',
    about: 'Every temple of the trust. Open one to work inside it.',
    path: '/temples', detail: false,
    filters: [q, text('city', 'City'), sel('sect', 'Sect', SECTS), activeFilter],
    columns: [col('name', 'Temple'), col('city', 'City'), col('sect', 'Sect'), col('isPublished', 'On website'), col('isActive', 'Active')],
    form: templeFields,
    remove: 'endpoint',
    actions: [{ label: 'Open', tone: 'ok', primary: true, when: (r) => r.isActive, run: (r, ctx) => ctx.openTemple(r.id) }],
    afterChange: (ctx) => ctx.refreshTemples(),
  },
  {
    id: 'designations', title: 'Designations', one: 'designation', group: 'Organisation', scope: 'org', kind: 'list',
    about: 'Staff titles (Pujari, Munim Saab…). Tick what each title may do; it applies at once.',
    path: '/designations', detail: true,
    filters: [activeFilter, q],
    columns: [col('name', 'Designation'), col('description', 'Description'), col('permissionKeys', 'Permissions', (r) => `${r.permissionKeys.length} of 41`), col('memberCount', 'Staff'), col('templeCount', 'Temples'), col('isActive', 'Active')],
    form: [req(text('name', 'Name')), text('description', 'Description'), onCreate({ name: 'permissionKeys', label: 'Permissions', type: 'permissions' })],
    remove: {
      label: 'Deactivate', method: 'PATCH', path: (r) => `/designations/${r.id}/deactivate`, when: (r) => r.isActive, queryFields: ['reassignTo'],
      fields: [remote('reassignTo', 'Move its staff to', 'orgDesignations', { hint: 'Needed only when staff hold this designation' })],
    },
    restore: { label: 'Reactivate', method: 'PATCH', path: (r) => `/designations/${r.id}/reactivate`, when: (r) => !r.isActive },
    actions: [{ label: 'Permissions', tone: 'ok', primary: true, method: 'PUT', path: (r) => `/designations/${r.id}/permissions`, prefill: true, title: (r) => `What a ${r.name} may do`, submitLabel: 'Save permissions', fields: [{ name: 'permissionKeys', label: 'Permissions', type: 'permissions' }] }],
  },
  {
    id: 'org-users', title: 'Users', one: 'Super Admin', group: 'Organisation', scope: 'org', kind: 'list',
    about: 'Everyone with an account. Staff are added inside a temple; here you add Super Admins.',
    path: '/org/users', editable: false, detail: false,
    filters: [sel('role', 'Role', ROLES), activeFilter, q],
    columns: [col('firstName', 'Name', (r) => personName(r)), col('role', 'Role'), col('email', 'Email'), col('phone', 'Phone'), col('isActive', 'Active'), col('lastLoginAt', 'Last login')],
    addPath: '/org/super-admins',
    form: [req(text('email', 'Email')), req(text('password', 'Password', { hint: 'At least 8 characters' })), req(text('firstName', 'First name')), text('lastName', 'Last name'), text('phone', 'Phone')],
    remove: 'endpoint',
    actions: [{ label: 'Reset password', method: 'POST', path: (r) => `/org/users/${r.id}/reset-password`, showResult: true, when: (r) => !!r.email, confirm: 'Set a temporary password? It is shown once.' }],
  },
  {
    id: 'org-donation-categories', title: 'Donation categories', one: 'category', group: 'Organisation', scope: 'org', kind: 'list',
    about: 'Categories every temple can use for its campaigns.',
    path: '/org/donation-categories', detail: false, filters: [activeFilter],
    columns: [col('name', 'Category'), col('description', 'Description'), col('sortOrder', 'Order'), col('isActive', 'Active')],
    form: [req(text('name', 'Name')), text('description', 'Description'), num('sortOrder', 'Sort order')],
    remove: 'flag',
  },
  { id: 'org-reports', title: 'Reports', group: 'Organisation', scope: 'org', kind: 'custom', about: 'The six reports across all temples, with Excel download.', render: (root, ctx) => custom.reports(root, ctx, 'org') },
  {
    id: 'org-audit', title: 'Audit log', group: 'Organisation', scope: 'org', kind: 'list',
    about: 'Who changed what, and when.',
    path: '/audit-logs',
    filters: [text('action', 'Action', { placeholder: 'expense.approved' }), text('entityType', 'Record type', { placeholder: 'Campaign' }), from, to],
    columns: [col('createdAt', 'When'), user('actor', 'Who'), col('action', 'Action', (r) => r.action), col('entityType', 'Record', (r) => r.entityType), col('temple.name', 'Temple')],
  },

  // ================= Temple =================
  { id: 'temple-dashboard', title: 'Dashboard', group: 'Temple', scope: 'temple', kind: 'custom', about: 'Today at this temple.', rbac: { view: 'temple.view' }, render: custom.templeDashboard },
  {
    id: 'temple-profile', title: 'Temple profile', group: 'Temple', scope: 'temple', kind: 'form',
    about: 'Name, address, timings and photos shown on the website.',
    rbac: { view: 'temple.view', edit: 'temple.update' },
    load: '{T}', save: { path: '{T}' },
    fields: templeFields,
    summary: custom.templeSummary,
    actions: [
      { label: 'Show on website', tone: 'ok', perm: 'temple.update', method: 'PATCH', path: '{T}/publish', when: (d) => !d.isPublished, confirm: false },
      { label: 'Hide from website', perm: 'temple.update', method: 'PATCH', path: '{T}/unpublish', when: (d) => d.isPublished, confirm: false },
      { label: 'Add photo', perm: 'temple.update', method: 'POST', path: '{T}/images', fields: [req(file('fileId', 'Image', 'TEMPLE_IMAGE')), text('caption', 'Caption')] },
    ],
    extra: custom.templeGallery,
    afterSave: (ctx) => ctx.refreshTemples(),
  },
  {
    id: 'temple-admins', title: 'Temple admins', one: 'admin', group: 'Temple', scope: 'temple', kind: 'list',
    about: 'The heads of this temple. Only the Super Admin adds or removes them.',
    rbac: { view: 'temple.view', add: 'SUPER_ADMIN', remove: 'SUPER_ADMIN' },
    path: '{T}/admins', editable: false, detail: false,
    columns: [user('user', 'Admin'), col('user.email', 'Email'), col('user.phone', 'Phone'), col('createdAt', 'Added')],
    form: [req(text('email', 'Email')), req(text('firstName', 'First name')), text('lastName', 'Last name'), text('phone', 'Phone'), req(text('password', 'Password', { hint: 'At least 8 characters' }))],
    remove: { label: 'Remove', method: 'DELETE', path: (r) => `{T}/admins/${r.userId}`, confirm: 'Remove this admin from the temple? (The last admin cannot be removed.)' },
  },
  {
    id: 'temple-designations', title: 'Designations used here', group: 'Temple', scope: 'temple', kind: 'list',
    about: 'Staff of this temple can only hold a designation ticked here. Only the Super Admin changes it.',
    rbac: { view: 'staff.manage', edit: 'SUPER_ADMIN' },
    path: '{T}/designations', detail: false, editable: false,
    columns: [col('name', 'Designation'), col('description', 'Description'), col('isActive', 'Active')],
    pageActions: [{
      label: 'Choose designations', perm: 'SUPER_ADMIN', tone: '', method: 'PUT', path: '{T}/designations', submitLabel: 'Save',
      prefill: async (_r, ctx) => ({ designationIds: (await ctx.api('GET', `${ctx.T}/designations`, { query: { pageSize: 100 } })).items.map((d) => d.id) }),
      fields: [{ name: 'designationIds', label: 'Designations used by this temple', type: 'checks', source: 'orgDesignations' }],
    }],
  },

  // ---- people
  {
    id: 'staff', title: 'Staff', one: 'staff member', group: 'People', scope: 'temple', kind: 'list',
    about: 'People who work at the temple, each with a designation.',
    rbac: { view: 'staff.view', add: 'staff.manage', edit: 'staff.manage', remove: 'staff.manage' },
    path: '{T}/staff', detail: true,
    filters: [q, remote('designationId', 'Designation', 'templeDesignations'), activeFilter],
    columns: [user('user', 'Name'), col('designation.name', 'Designation'), col('employeeCode', 'Code'), col('user.email', 'Email'), col('user.phone', 'Phone'), col('defaultShift.name', 'Shift'), col('isActive', 'Active')],
    form: [
      req(text('firstName', 'First name', { from: 'user.firstName' })), text('lastName', 'Last name', { from: 'user.lastName' }),
      onCreate(text('email', 'Email', { hint: 'Email or phone is required' })), onCreate(text('phone', 'Phone')), onCreate(text('password', 'Password', { hint: 'Needed with an email and no phone' })),
      req(remote('designationId', 'Designation', 'templeDesignations', { from: 'designation.id' })),
      text('employeeCode', 'Employee code'), date('joinedOn', 'Joined on'), sel('salaryType', 'Salary type', SALARY_TYPES), num('salaryAmount', 'Salary amount (₹)'),
      remote('defaultShiftId', 'Default shift', 'shifts', { from: 'defaultShift.id' }), text('emergencyContact', 'Emergency contact'),
    ],
    remove: 'endpoint',
  },
  {
    id: 'shifts', title: 'Shifts', one: 'shift', group: 'People', scope: 'temple', kind: 'list',
    about: 'Working hours. A staff member’s shift decides when a check-in counts as late.',
    rbac: { view: 'staff.view', add: 'shift.manage', edit: 'shift.manage', remove: 'shift.manage' },
    path: '{T}/shifts', detail: false,
    columns: [col('name', 'Shift'), col('startTime', 'Starts'), col('endTime', 'Ends'), col('isActive', 'Active')],
    form: [req(text('name', 'Name')), req(time('startTime', 'Start time')), req(time('endTime', 'End time'))],
    remove: 'flag',
  },

  // ---- attendance
  {
    id: 'attendance', title: 'Attendance', one: 'record', group: 'Attendance', scope: 'temple', kind: 'list',
    about: 'Daily attendance. Shows today unless you pick a date. Staff normally check in by QR.',
    rbac: { view: 'attendance.view', add: 'attendance.manage', edit: 'attendance.manage' },
    path: '{T}/attendance', detail: false,
    filters: [date('date', 'Date'), from, to, remote('memberId', 'Staff member', 'members'), sel('status', 'Status', ATTENDANCE)],
    columns: [col('date', 'Date'), user('member.user', 'Staff'), col('checkInAt', 'Check-in'), col('checkOutAt', 'Check-out'), col('method', 'Method'), col('status', 'Status'), col('note', 'Note')],
    addPath: '{T}/attendance/manual',
    form: [req(remote('templeMemberId', 'Staff member', 'members')), req(date('date', 'Date')), req(sel('status', 'Status', ATTENDANCE, { value: 'PRESENT' })), dt('checkInAt', 'Check-in time'), dt('checkOutAt', 'Check-out time'), req(text('note', 'Note'))],
    edit: {
      method: 'POST', path: '{T}/attendance/manual', sendAll: true, body: (r) => ({ templeMemberId: r.templeMemberId, date: r.date }),
      fields: [req(sel('status', 'Status', ATTENDANCE)), dt('checkInAt', 'Check-in time'), dt('checkOutAt', 'Check-out time'), req(text('note', 'Reason for the correction', { from: '_none' }))],
    },
  },
  { id: 'monthly-sheet', title: 'Monthly sheet', group: 'Attendance', scope: 'temple', kind: 'custom', about: 'Staff × days for one month, with Excel download.', rbac: { view: 'attendance.view' }, render: custom.monthlySheet },
  { id: 'attendance-setup', title: 'QR and settings', group: 'Attendance', scope: 'temple', kind: 'custom', about: 'The QR poster staff scan, and the late / half-day rules.', rbac: { view: 'attendance.manage' }, render: custom.attendanceSetup },
  {
    id: 'leaves', title: 'Leave', one: 'leave request', group: 'Attendance', scope: 'temple', kind: 'list',
    about: 'Ask for leave and see its status. Approvers see everyone’s requests.',
    rbac: { view: ['leave.approve', 'leave.request'], add: 'leave.request' },
    path: '{T}/leaves', detail: false, editable: false,
    filters: [sel('status', 'Status', LEAVE_STATUS)],
    columns: [user('member.user', 'Staff'), col('fromDate', 'From'), col('toDate', 'To'), col('type', 'Type'), col('reason', 'Reason'), col('status', 'Status'), col('reviewNote', 'Note')],
    form: [req(date('fromDate', 'From')), req(date('toDate', 'To')), req(sel('type', 'Type', LEAVE_TYPES, { value: 'CASUAL' })), text('reason', 'Reason')],
    remove: { label: 'Cancel', method: 'PATCH', path: (r) => `{T}/leaves/${r.id}/cancel`, when: (r, ctx) => r.member.user.id === ctx.me.user.id && ['PENDING', 'APPROVED'].includes(r.status) },
    actions: [
      { label: 'Approve', tone: 'ok', primary: true, perm: 'leave.approve', method: 'PATCH', path: (r) => `{T}/leaves/${r.id}/approve`, body: {}, when: (r, ctx) => r.status === 'PENDING' && r.member.user.id !== ctx.me.user.id, confirm: false },
      { label: 'Reject', tone: 'danger', primary: true, perm: 'leave.approve', method: 'PATCH', path: (r) => `{T}/leaves/${r.id}/reject`, fields: [req(text('reviewNote', 'Reason'))], when: (r, ctx) => r.status === 'PENDING' && r.member.user.id !== ctx.me.user.id },
    ],
  },

  // ---- inventory
  {
    id: 'inventory-items', title: 'Stock items', one: 'item', group: 'Inventory', scope: 'temple', kind: 'list',
    about: 'What is in the store and how much. Quantities change only through stock entries.',
    rbac: { view: 'inventory.view', add: 'inventory.manage', edit: 'inventory.manage', remove: 'inventory.manage' },
    path: '{T}/inventory/items', detail: false,
    filters: [q, remote('categoryId', 'Category', 'invCategories'), check('lowStock', 'Low stock', { text: 'Only low stock', omitFalse: true }), activeFilter],
    columns: [col('name', 'Item'), col('category.name', 'Category'), col('currentQuantity', 'In stock', custom.stockCell), col('reorderLevel', 'Reorder at'), col('isActive', 'Active')],
    form: [req(remote('categoryId', 'Category', 'invCategories', { from: 'category.id' })), req(text('name', 'Name')), text('sku', 'SKU'), req(sel('unit', 'Unit', UNITS)), num('reorderLevel', 'Reorder level'), onCreate(num('openingStock', 'Opening stock'))],
    remove: 'flag',
    actions: [
      {
        label: 'Use stock', tone: 'ok', primary: true, perm: ['stock.out', 'stock.adjust'], when: (r) => r.isActive, method: 'POST', path: '{T}/inventory/movements', body: (r) => ({ itemId: r.id }), title: (r) => `Stock entry: ${r.name}`, submitLabel: 'Record',
        fields: [req(sel('type', 'Type', MOVEMENTS, { noEmpty: true })), req(num('quantity', 'Quantity')), text('note', 'Note', { hint: 'Required for adjustments' })],
      },
      { label: 'History', title: (r) => `Stock history: ${r.name}`, list: (r) => ({ path: `{T}/inventory/items/${r.id}/movements`, detail: false, columns: [col('createdAt', 'When'), col('type', 'Type'), col('quantity', 'Quantity'), col('balanceAfter', 'Balance'), col('note', 'Note'), user('performedBy', 'By')] }) },
    ],
  },
  {
    id: 'inventory-categories', title: 'Stock categories', one: 'category', group: 'Inventory', scope: 'temple', kind: 'list',
    about: 'Groups for stock items.',
    rbac: { view: 'inventory.view', add: 'inventory.manage', edit: 'inventory.manage', remove: 'inventory.manage' },
    path: '{T}/inventory/categories', detail: false, filters: [activeFilter],
    columns: [col('name', 'Category'), col('isActive', 'Active')],
    form: [req(text('name', 'Name'))],
    remove: 'flag',
  },
  {
    id: 'inventory-movements', title: 'Stock entries', one: 'stock entry', group: 'Inventory', scope: 'temple', kind: 'list',
    about: 'Every stock in and out. Entries are never edited or deleted; fix a mistake with an adjustment.',
    rbac: { view: 'inventory.view', add: ['stock.out', 'stock.adjust'] },
    path: '{T}/inventory/movements', detail: false, editable: false,
    filters: [sel('type', 'Type', [...MOVEMENTS, 'IN_PURCHASE']), remote('itemId', 'Item', 'items'), from, to],
    columns: [col('createdAt', 'When'), col('item.name', 'Item'), col('type', 'Type'), col('quantity', 'Quantity'), col('balanceAfter', 'Balance'), col('note', 'Note'), user('performedBy', 'By')],
    form: [req(remote('itemId', 'Item', 'items')), req(sel('type', 'Type', MOVEMENTS, { noEmpty: true })), req(num('quantity', 'Quantity')), text('note', 'Note', { hint: 'Required for adjustments' })],
  },
  {
    id: 'vendors', title: 'Vendors', one: 'vendor', group: 'Inventory', scope: 'temple', kind: 'list',
    about: 'Shops the temple buys from.',
    rbac: { view: 'purchase.view', add: 'vendor.manage', edit: 'vendor.manage', remove: 'vendor.manage' },
    path: '{T}/vendors', filters: [q, activeFilter], detail: false,
    columns: [col('name', 'Vendor'), col('contactPerson', 'Contact'), col('phone', 'Phone'), col('email', 'Email'), col('gstNumber', 'GST'), col('isActive', 'Active')],
    form: [req(text('name', 'Name')), text('contactPerson', 'Contact person'), text('phone', 'Phone'), text('email', 'Email'), text('gstNumber', 'GST number'), text('address', 'Address')],
    remove: 'flag',
  },
  {
    id: 'purchases', title: 'Purchases', one: 'purchase', group: 'Inventory', scope: 'temple', kind: 'list',
    about: 'Bills for goods bought. Saving a purchase adds the goods to stock, so it cannot be changed later.',
    rbac: { view: 'purchase.view', add: 'purchase.create' },
    path: '{T}/purchases', filters: [remote('vendorId', 'Vendor', 'vendors'), from, to], detail: true, editable: false,
    columns: [col('purchaseDate', 'Date'), col('vendor.name', 'Vendor'), col('billNumber', 'Bill'), col('totalAmount', 'Total'), col('paymentMode', 'Paid by'), col('items', 'Goods', (r) => r.items.map((i) => `${i.item.name} × ${i.quantity}`).join(', ')), user('createdBy', 'By')],
    form: [
      remote('vendorId', 'Vendor', 'vendors'), req(date('purchaseDate', 'Purchase date')), text('billNumber', 'Bill number'), req(sel('paymentMode', 'Payment mode', PAYMENT_MODES, { value: 'CASH' })),
      file('billFileId', 'Bill (image or PDF)', 'PURCHASE_BILL'), text('notes', 'Notes'),
      { name: 'items', label: 'Goods', type: 'lines', required: true, columns: [remote('itemId', 'Item', 'items'), num('quantity', 'Quantity'), num('unitPrice', 'Unit price (₹)')] },
    ],
  },

  // ---- assets and expenses
  {
    id: 'assets', title: 'Assets', one: 'asset', group: 'Assets and expenses', scope: 'temple', kind: 'list',
    about: 'Valuables and equipment of the temple, with periodic checks.',
    rbac: { view: 'asset.view', add: 'asset.manage', edit: 'asset.manage', remove: 'asset.manage' },
    path: '{T}/assets', filters: [q, sel('category', 'Category', ASSET_CATEGORIES), sel('status', 'Status', ASSET_STATUS)], detail: true,
    columns: [col('assetCode', 'Code'), col('name', 'Asset'), col('category', 'Category'), col('status', 'Status'), col('location', 'Location'), user('custodian.user', 'Custodian'), col('lastVerification.result', 'Last check')],
    form: [
      onCreate(text('assetCode', 'Asset code', { hint: 'Leave empty for AST-0001 style' })), req(text('name', 'Name')), req(sel('category', 'Category', ASSET_CATEGORIES)), text('description', 'Description'),
      num('weightGrams', 'Weight (grams)'), num('estimatedValue', 'Estimated value (₹)'), date('acquiredOn', 'Acquired on'), text('acquiredFrom', 'Acquired from'),
      remote('custodianMemberId', 'Custodian', 'members', { from: 'custodian.id' }), text('location', 'Location'), sel('status', 'Status', ASSET_STATUS),
    ],
    remove: 'flag',
    actions: [
      { label: 'Check', tone: 'ok', primary: true, perm: 'asset.verify', method: 'POST', path: (r) => `{T}/assets/${r.id}/verifications`, title: (r) => `Check: ${r.name}`, fields: [req(sel('result', 'Result', ['FOUND', 'DAMAGED', 'MISSING'], { noEmpty: true })), text('note', 'Note')] },
      { label: 'Check history', title: (r) => `Checks: ${r.name}`, list: (r) => ({ path: `{T}/assets/${r.id}/verifications`, detail: false, columns: [col('verifiedAt', 'When'), col('result', 'Result'), col('note', 'Note'), user('verifiedBy', 'By')] }) },
      { label: 'Add photo', perm: 'asset.manage', method: 'POST', path: (r) => `{T}/assets/${r.id}/photos`, fields: [req(file('fileId', 'Photo', 'ASSET_PHOTO'))] },
    ],
  },
  {
    id: 'expenses', title: 'Expenses', one: 'expense', group: 'Assets and expenses', scope: 'temple', kind: 'list',
    about: 'Money spent. An expense waits for approval; you can change your own until it is approved.',
    rbac: { view: ['expense.view', 'expense.create'], add: 'expense.create', edit: 'expense.create', remove: 'expense.create' },
    path: '{T}/expenses', detail: false,
    filters: [sel('status', 'Status', EXPENSE_STATUS), remote('categoryId', 'Category', 'expenseCategories'), from, to],
    columns: [col('expenseDate', 'Date'), col('category.name', 'Category'), col('amount', 'Amount'), col('paidTo', 'Paid to'), col('status', 'Status'), user('createdBy', 'Submitted by'), col('billFile', 'Bill', custom.billCell)],
    form: [req(remote('categoryId', 'Category', 'expenseCategories', { from: 'category.id' })), req(num('amount', 'Amount (₹)')), req(date('expenseDate', 'Expense date')), text('paidTo', 'Paid to'), sel('paymentMode', 'Payment mode', PAYMENT_MODES), text('description', 'Description'), file('billFileId', 'Bill (image or PDF)', 'EXPENSE_BILL')],
    editWhen: (r, ctx) => r.status === 'PENDING' && mine(r, ctx),
    remove: { label: 'Delete', method: 'DELETE', path: (r) => `{T}/expenses/${r.id}`, when: (r, ctx) => r.status === 'PENDING' && mine(r, ctx) },
    actions: [
      { label: 'Approve', tone: 'ok', primary: true, perm: 'expense.approve', method: 'PATCH', path: (r) => `{T}/expenses/${r.id}/approve`, body: {}, when: (r, ctx) => r.status === 'PENDING' && !mine(r, ctx), confirm: false },
      { label: 'Reject', tone: 'danger', primary: true, perm: 'expense.approve', method: 'PATCH', path: (r) => `{T}/expenses/${r.id}/reject`, fields: [req(text('reviewNote', 'Reason'))], when: (r, ctx) => r.status === 'PENDING' && !mine(r, ctx) },
    ],
  },
  {
    id: 'expense-categories', title: 'Expense categories', one: 'category', group: 'Assets and expenses', scope: 'temple', kind: 'list',
    about: 'Groups for expenses.',
    rbac: { view: 'expense.view', add: 'temple.update', edit: 'temple.update', remove: 'temple.update' },
    path: '{T}/expense-categories', detail: false, filters: [activeFilter],
    columns: [col('name', 'Category'), col('isActive', 'Active')],
    form: [req(text('name', 'Name'))],
    remove: 'flag',
  },

  // ---- campaigns
  {
    id: 'campaigns', title: 'Campaigns', one: 'campaign', group: 'Campaigns', scope: 'temple', kind: 'list',
    about: 'Fund-raising campaigns. Supporters pledge an amount (no payments yet).',
    rbac: { view: 'campaign.view', add: 'campaign.manage', edit: ['campaign.manage', 'campaign.review'], remove: ['campaign.manage', 'campaign.review'] },
    path: '{T}/campaigns', detail: true,
    filters: [sel('type', 'Type', CAMPAIGN_TYPES), sel('status', 'Status', CAMPAIGN_STATUS), q],
    columns: campaignColumns,
    form: campaignFields,
    editWhen: canEditCampaign,
    remove: closeCampaign,
    actions: campaignActions,
  },
  {
    id: 'campaign-requests', title: 'Devotee requests', group: 'Campaigns', scope: 'temple', kind: 'list',
    about: 'Personal campaigns that devotees asked for. Approve or reject them.',
    rbac: { view: 'campaign.review', edit: 'campaign.review' },
    path: '{T}/campaign-requests', itemPath: (r) => `{T}/campaigns/${r.id}`, detail: true,
    columns: campaignColumns,
    editForm: campaignFields,
    actions: campaignActions.filter((a) => ['Approve', 'Reject'].includes(a.label)),
  },
  {
    id: 'donation-categories', title: 'Donation categories', one: 'category', group: 'Campaigns', scope: 'temple', kind: 'list',
    about: 'The trust’s categories plus this temple’s own. Only the temple’s own can be changed here.',
    rbac: { view: 'campaign.view', add: 'campaign.manage', edit: 'campaign.manage', remove: 'campaign.manage' },
    path: '{T}/donation-categories', detail: false, filters: [activeFilter],
    columns: [col('name', 'Category'), col('scope', 'Belongs to', (r) => (r.templeId ? 'This temple' : 'Whole trust')), col('description', 'Description'), col('isActive', 'Active')],
    form: [req(text('name', 'Name')), text('description', 'Description'), num('sortOrder', 'Sort order')],
    editWhen: (r) => !!r.templeId,
    remove: 'flag', removeWhen: (r) => !!r.templeId,
  },

  // ---- halls
  {
    id: 'halls', title: 'Halls', one: 'hall', group: 'Halls', scope: 'temple', kind: 'list',
    about: 'Halls and rooms that can be booked, each with its time slots.',
    rbac: { view: 'hall.booking.view', add: 'hall.manage', edit: 'hall.manage', remove: 'hall.manage' },
    path: '{T}/halls', filters: [activeFilter], detail: false,
    columns: [col('name', 'Hall'), col('type', 'Type'), col('capacity', 'Capacity'), col('suggestedDonation', 'Suggested donation'), col('slots', 'Slots', (r) => r.slots.map((s) => s.name).join(', ') || '—'), col('isActive', 'Active')],
    form: [req(text('name', 'Name')), sel('type', 'Type', HALL_TYPES), num('capacity', 'Capacity'), text('description', 'Description'), tags('amenities', 'Amenities'), num('suggestedDonation', 'Suggested donation (₹)'), file('coverImageFileId', 'Cover image', 'HALL_IMAGE')],
    remove: 'flag',
    actions: [
      {
        label: 'Slots', tone: 'ok', primary: true, title: (r) => `Time slots: ${r.name}`,
        list: (hall) => ({
          path: `{T}/halls/${hall.id}/slots`, one: 'slot', detail: false,
          rbac: { add: 'hall.manage', edit: 'hall.manage', remove: 'hall.manage' },
          columns: [col('name', 'Slot'), col('startTime', 'Starts'), col('endTime', 'Ends'), col('isActive', 'Active')],
          form: [req(text('name', 'Name')), req(time('startTime', 'Start time')), req(time('endTime', 'End time'))],
          remove: 'flag',
        }),
      },
      { label: 'Calendar', run: (r, ctx) => custom.availabilityModal(ctx, `${ctx.T}/halls/${r.id}/availability`, r.name) },
    ],
  },
  {
    id: 'hall-bookings', title: 'Hall bookings', one: 'booking', group: 'Halls', scope: 'temple', kind: 'list',
    about: 'Requests from devotees and walk-in bookings. Approving one rejects the others for the same slot.',
    rbac: { view: 'hall.booking.view', add: 'hall.booking.review', remove: 'hall.booking.review' },
    path: '{T}/hall-bookings', detail: false, editable: false,
    filters: [sel('status', 'Status', BOOKING_STATUS), remote('hallId', 'Hall', 'halls'), from, to],
    columns: [col('bookingDate', 'Date'), col('hall.name', 'Hall'), col('slot.name', 'Slot'), col('occasion', 'Occasion'), col('contactName', 'Contact'), col('contactPhone', 'Phone'), col('guestCount', 'Guests'), col('status', 'Status'), col('reviewNote', 'Note')],
    form: [req(remote('hallId', 'Hall', 'halls')), req(remote('slotId', 'Slot', 'slots', { dependsOn: 'hallId' })), req(date('bookingDate', 'Date')), req(sel('occasion', 'Occasion', OCCASIONS, { value: 'OTHER' })), text('purpose', 'Purpose'), num('guestCount', 'Guests'), req(text('contactName', 'Contact name')), req(text('contactPhone', 'Contact phone')), num('offeredDonationAmount', 'Offered donation (₹)')],
    remove: { label: 'Cancel', method: 'PATCH', path: (r) => `{T}/hall-bookings/${r.id}/cancel`, fields: [req(text('reason', 'Reason'))], when: (r) => ['PENDING', 'APPROVED'].includes(r.status) },
    actions: [
      { label: 'Approve', tone: 'ok', primary: true, perm: 'hall.booking.review', method: 'PATCH', path: (r) => `{T}/hall-bookings/${r.id}/approve`, body: {}, when: (r) => r.status === 'PENDING', confirm: false },
      { label: 'Reject', tone: 'danger', primary: true, perm: 'hall.booking.review', method: 'PATCH', path: (r) => `{T}/hall-bookings/${r.id}/reject`, fields: [req(text('reason', 'Reason'))], when: (r) => r.status === 'PENDING' },
    ],
  },

  // ---- community
  {
    id: 'events', title: 'Events', one: 'event', group: 'Community', scope: 'temple', kind: 'list',
    about: 'Festivals, pujas and other programmes, with optional registration.',
    rbac: { view: 'event.view', add: 'event.manage', edit: 'event.manage', remove: 'event.manage' },
    path: '{T}/events', filters: [sel('type', 'Type', EVENT_TYPES), sel('when', 'When', ['upcoming', 'past'])], detail: false,
    columns: [col('title', 'Event'), col('type', 'Type'), col('startsAt', 'Starts'), col('venue', 'Venue'), col('registrationCount', 'Registered'), col('isPublished', 'On website')],
    form: [req(text('title', 'Title')), area('description', 'Description', { rows: 3 }), sel('type', 'Type', EVENT_TYPES), req(dt('startsAt', 'Starts at')), dt('endsAt', 'Ends at'), text('venue', 'Venue'), file('coverImageFileId', 'Cover image', 'EVENT_IMAGE'), check('registrationEnabled', 'Registration', { text: 'Accept registrations' }), num('maxRegistrations', 'Max registrations')],
    remove: { label: 'Hide', method: 'PATCH', path: (r) => `{T}/events/${r.id}/unpublish`, when: (r) => r.isPublished, confirm: 'Hide this event from the website?' },
    restore: { label: 'Show on website', method: 'PATCH', path: (r) => `{T}/events/${r.id}/publish`, when: (r) => !r.isPublished },
    actions: [{
      label: 'Registrations', perm: 'event.registrations.manage', title: (r) => `Registrations: ${r.title}`,
      list: (event) => ({
        path: `{T}/events/${event.id}/registrations`, detail: false,
        columns: [col('name', 'Name'), col('phone', 'Phone'), col('attendees', 'Attendees'), col('asVolunteer', 'As volunteer'), col('status', 'Status')],
        actions: [{ label: 'Set status', primary: true, method: 'PATCH', path: (r) => `{T}/events/${event.id}/registrations/${r.id}`, fields: [req(sel('status', 'Status', REG_STATUS, { noEmpty: true }))] }],
      }),
    }],
  },
  {
    id: 'volunteers', title: 'Volunteers', one: 'volunteer', group: 'Community', scope: 'temple', kind: 'list',
    about: 'Devotees who offer seva at this temple.',
    rbac: { view: 'volunteer.view', add: 'volunteer.manage', remove: 'volunteer.manage' },
    path: '{T}/volunteers', filters: [sel('status', 'Status', VOLUNTEER_STATUS), text('skill', 'Skill'), q], detail: false, editable: false,
    columns: [user('volunteer.user', 'Volunteer'), col('volunteer.user.phone', 'Phone'), col('volunteer.skills', 'Skills'), col('volunteer.availability', 'Availability'), col('status', 'Status')],
    form: [req(text('phone', 'Phone')), req(text('firstName', 'First name')), text('lastName', 'Last name'), tags('skills', 'Skills'), text('availability', 'Availability')],
    remove: { label: 'Deactivate', method: 'PATCH', path: (r) => `{T}/volunteers/${r.id}`, body: { status: 'INACTIVE' }, when: (r) => r.status === 'ACTIVE' },
    restore: { label: 'Activate', method: 'PATCH', path: (r) => `{T}/volunteers/${r.id}`, body: { status: 'ACTIVE' }, when: (r) => ['PENDING', 'INACTIVE', 'REJECTED'].includes(r.status) },
    actions: [{ label: 'Reject', tone: 'danger', perm: 'volunteer.manage', method: 'PATCH', path: (r) => `{T}/volunteers/${r.id}`, body: { status: 'REJECTED' }, when: (r) => r.status === 'PENDING' }],
  },
  {
    id: 'devotees', title: 'Devotees', group: 'Community', scope: 'temple', kind: 'list',
    about: 'People who follow this temple. They sign up themselves, so this list is view-only.',
    rbac: { view: 'devotee.view' },
    path: '{T}/devotees', filters: [q, sel('source', 'Source', FOLLOW_SOURCES)], detail: false,
    columns: [col('firstName', 'Name', (r) => personName(r)), col('phone', 'Phone'), col('source', 'How they joined'), col('followedAt', 'Since'), col('pledgeCount', 'Pledges'), col('pledgedTotal', 'Pledged total')],
  },

  // ---- reports
  { id: 'reports', title: 'Reports', group: 'Reports', scope: 'temple', kind: 'custom', about: 'Attendance, stock, expenses, campaigns and hall bookings, with Excel download.', rbac: { view: 'report.view' }, render: (root, ctx) => custom.reports(root, ctx, 'temple') },
  {
    id: 'temple-audit', title: 'Audit log', group: 'Reports', scope: 'temple', kind: 'list',
    about: 'Who changed what at this temple.',
    rbac: { view: 'audit.view' },
    path: '{T}/audit-logs',
    filters: [text('action', 'Action', { placeholder: 'expense.approved' }), text('entityType', 'Record type'), from, to],
    columns: [col('createdAt', 'When'), user('actor', 'Who'), col('action', 'Action', (r) => r.action), col('entityType', 'Record', (r) => r.entityType)],
  },

  // ================= My account (everyone except the platform owner) =================
  { id: 'my-attendance', title: 'My attendance', group: 'My account', scope: 'me', roles: ['STAFF', 'TEMPLE_ADMIN'], kind: 'custom', about: 'Check in and out with the temple QR, and see your month.', render: custom.myAttendance },
  {
    id: 'my-profile', title: 'My profile', group: 'My account', scope: 'me', kind: 'form',
    about: 'Your name, city and message preferences.',
    load: '/me/profile', mapLoad: (d) => ({ ...d.profile, firstName: d.user.firstName, lastName: d.user.lastName, avatarFileId: d.user.avatarFileId }), save: { path: '/me/profile' },
    fields: [text('firstName', 'First name'), text('lastName', 'Last name'), text('city', 'City'), text('addressLine', 'Address'), date('dateOfBirth', 'Date of birth'), date('anniversaryDate', 'Anniversary'), sel('preferredLanguage', 'Language', [['hi', 'Hindi'], ['en', 'English']]), sel('whatsappOptIn', 'WhatsApp messages', YES_NO, { boolean: true }), sel('emailOptIn', 'Email messages', YES_NO, { boolean: true })],
    afterSave: (ctx) => ctx.refreshMe(),
  },
  {
    id: 'my-temples', title: 'My temples', one: 'temple', group: 'My account', scope: 'me', kind: 'list',
    about: 'Temples you follow.',
    path: '/me/temples', detail: false, editable: false,
    columns: [col('temple.name', 'Temple'), col('temple.city', 'City'), col('source', 'How'), col('followedAt', 'Since')],
    pageActions: [{ label: '+ Follow a temple', tone: '', run: (_r, ctx) => ctx.go('site') }],
    remove: { label: 'Unfollow', method: 'DELETE', path: (r) => `/me/temples/${r.temple.id}/follow` },
    actions: [{ label: 'Open page', tone: 'ok', primary: true, run: (r, ctx) => ctx.go(`site/${r.temple.slug}`) }],
  },
  {
    id: 'my-campaigns', title: 'My campaigns', one: 'campaign', group: 'My account', scope: 'me', kind: 'list',
    about: 'Personal campaigns you asked a temple to run. The temple approves them first.',
    path: '/me/campaigns', detail: true,
    columns: [col('title', 'Campaign'), col('temple.name', 'Temple'), col('status', 'Status'), col('goalAmount', 'Goal'), col('pledgedAmount', 'Pledged'), col('rejectionReason', 'Rejection reason')],
    form: [
      onCreate(req(remote('templeId', 'Temple', 'publicTemples'))), req(text('title', 'Title', { hint: '5 to 120 characters' })), req(area('story', 'Story', { hint: '50 to 5000 characters', rows: 5 })),
      req(sel('occasion', 'Occasion', OCCASIONS, { value: 'BIRTHDAY' })), num('goalAmount', 'Goal amount (₹)'), req(date('startDate', 'Start date')), date('endDate', 'End date'),
      file('coverImageFileId', 'Cover image', 'CAMPAIGN_IMAGE', { temple: false }),
      onCreate(req(check('acceptTerms', 'Terms', { text: 'No commercial or political content; I accept the terms' }))),
    ],
    editWhen: (r) => !['CLOSED', 'CANCELLED'].includes(r.status),
    remove: { label: 'Cancel', method: 'POST', path: (r) => `/me/campaigns/${r.id}/cancel`, when: (r) => ['PENDING_APPROVAL', 'REJECTED'].includes(r.status) },
  },
  {
    id: 'my-pledges', title: 'My pledges', one: 'pledge', group: 'My account', scope: 'me', kind: 'list',
    about: 'Amounts you promised to campaigns.',
    path: '/me/pledges', detail: false, editable: false,
    columns: [col('campaign.title', 'Campaign'), col('temple.name', 'Temple'), col('amount', 'Amount'), col('status', 'Status'), col('createdAt', 'Pledged at')],
    pageActions: [{ label: '+ Make a pledge', tone: '', run: (_r, ctx) => ctx.go('site') }],
    remove: { label: 'Cancel', method: 'POST', path: (r) => `/me/pledges/${r.id}/cancel`, when: openPledge },
  },
  {
    id: 'my-bookings', title: 'My hall bookings', one: 'booking', group: 'My account', scope: 'me', kind: 'list',
    about: 'Halls you asked to book.',
    path: '/me/hall-bookings', detail: false, editable: false,
    columns: [col('bookingDate', 'Date'), col('temple.name', 'Temple'), col('hall.name', 'Hall'), col('slot.name', 'Slot'), col('status', 'Status'), col('reviewNote', 'Note')],
    pageActions: [{ label: '+ Request a hall', tone: '', run: (_r, ctx) => ctx.go('site') }],
    remove: { label: 'Cancel', method: 'POST', path: (r) => `/me/hall-bookings/${r.id}/cancel`, when: (r) => ['PENDING', 'APPROVED'].includes(r.status) },
  },
  { id: 'my-volunteer', title: 'Volunteering', group: 'My account', scope: 'me', kind: 'custom', about: 'Your seva profile and where you applied.', render: custom.myVolunteer },
  {
    id: 'notifications', title: 'Notifications', group: 'My account', scope: 'me', kind: 'list',
    about: 'Messages for you.',
    path: '/me/notifications', detail: false, editable: false, filters: [check('unread', 'Unread', { text: 'Only unread', omitFalse: true })],
    columns: [col('createdAt', 'When'), col('title', 'Title'), col('body', 'Message'), col('readAt', 'Read')],
    actions: [{ label: 'Mark read', primary: true, method: 'PATCH', path: (r) => `/me/notifications/${r.id}/read`, when: (r) => !r.readAt, confirm: false }],
    pageActions: [{ label: 'Mark all read', method: 'PATCH', path: '/me/notifications/read-all', confirm: false }],
  },
];
