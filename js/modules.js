// Every screen of the console, as configuration. See engine.js for the list / form / action shapes.
//   scope: 'platform' (platform owner), 'org' (Super Admin), 'temple' (needs a temple + permission),
//          'me' (any organisation user), 'site' (public website)
import { personName } from './ui.js';
import * as custom from './pages.js';

// ---- enums (prisma/schema.prisma) ----------------------------------------------------
const SECTS = ['DIGAMBAR', 'SHWETAMBAR', 'OTHER'];
const SALARY_TYPES = ['MONTHLY', 'DAILY', 'HONORARY', 'NONE'];
const ATTENDANCE = ['PRESENT', 'LATE', 'HALF_DAY', 'ABSENT', 'ON_LEAVE', 'HOLIDAY'];
const LEAVE_TYPES = ['CASUAL', 'SICK', 'EMERGENCY', 'OTHER'];
const LEAVE_STATUS = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'];
const UNITS = ['KG', 'GRAM', 'LITRE', 'MILLILITRE', 'PIECE', 'PACKET', 'BOX', 'BUNDLE', 'OTHER'];
const MOVEMENTS = ['OUT_USAGE', 'OUT_BHOJANSHALA', 'OUT_DAMAGED', 'IN_ADJUSTMENT', 'OUT_ADJUSTMENT', 'IN_PURCHASE', 'IN_DONATION'];
const ASSET_CATEGORIES = ['SILVER', 'GOLD', 'BRASS_COPPER', 'IDOL_ORNAMENT', 'FURNITURE', 'ELECTRONIC', 'VEHICLE', 'OTHER'];
const ASSET_STATUS = ['IN_USE', 'IN_STORAGE', 'UNDER_REPAIR', 'DISPOSED', 'MISSING'];
const PAYMENT_MODES = ['CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE', 'CARD', 'OTHER'];
const EXPENSE_STATUS = ['PENDING', 'APPROVED', 'REJECTED'];
const EVENT_TYPES = ['FESTIVAL', 'PUJA', 'PRAVACHAN', 'SHIBIR', 'YATRA', 'OTHER'];
const REG_STATUS = ['REGISTERED', 'CANCELLED', 'ATTENDED'];
const CAMPAIGN_TYPES = ['TEMPLE', 'PERSONAL'];
export const OCCASIONS = ['BIRTHDAY', 'ANNIVERSARY', 'PUNYA_TITHI', 'FESTIVAL', 'GENERAL', 'OTHER'];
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
const active = sel('isActive', 'Active', YES_NO, { boolean: true });
const activeFilter = sel('isActive', 'Active', YES_NO);
const q = text('q', 'Search');
const from = date('from', 'From');
const to = date('to', 'To');
const col = (key, label, render) => ({ key, label, render });
const user = (key, label) => col(key, label, (r) => personName(key.split('.').reduce((o, k) => o?.[k], r)));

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

const staffMembership = [
  text('employeeCode', 'Employee code'),
  date('joinedOn', 'Joined on'),
  sel('salaryType', 'Salary type', SALARY_TYPES),
  num('salaryAmount', 'Salary amount (₹)'),
  remote('defaultShiftId', 'Default shift', 'shifts', { from: 'defaultShift.id' }),
  text('emergencyContact', 'Emergency contact'),
  text('idProofType', 'ID proof type', { placeholder: 'AADHAAR, PAN…' }),
  file('idProofFileId', 'ID proof file', 'ID_PROOF'),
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
  col('title', 'Campaign'),
  col('type', 'Type'),
  col('status', 'Status'),
  col('occasion', 'Occasion'),
  col('goalAmount', 'Goal'),
  col('pledgedAmount', 'Pledged'),
  col('pledgeCount', 'Pledges'),
  col('startDate', 'Starts'),
  col('endDate', 'Ends'),
  user('createdBy', 'Created by'),
];

const pledgesList = (campaign) => ({
  path: `{T}/campaigns/${campaign.id}/pledges`,
  note: 'Needs pledge.view. Contact details are visible to the temple only.',
  columns: [col('name', 'Name'), col('phone', 'Phone'), col('email', 'Email'), col('amount', 'Amount'), col('isAnonymous', 'Anonymous'), col('status', 'Status'), col('message', 'Message'), col('createdAt', 'Pledged at')],
  actions: [
    { label: 'Mark reminded', method: 'PATCH', path: (r) => `{T}/pledges/${r.id}`, body: { status: 'REMINDED' }, fields: [text('note', 'Note')], when: (r) => ['PLEDGED', 'REMINDED'].includes(r.status) },
    { label: 'Cancel pledge', tone: 'danger', method: 'PATCH', path: (r) => `{T}/pledges/${r.id}`, body: { status: 'CANCELLED' }, fields: [text('note', 'Note')], when: (r) => ['PLEDGED', 'REMINDED'].includes(r.status) },
  ],
});

const campaignVolunteersList = (campaign) => ({
  path: `{T}/campaigns/${campaign.id}/volunteers`,
  columns: [user('volunteer.user', 'Volunteer'), col('volunteer.user.phone', 'Phone'), col('volunteer.skills', 'Skills'), col('roleNote', 'Note'), col('status', 'Status')],
  actions: ['APPROVED', 'REJECTED'].map((status) => ({
    label: status === 'APPROVED' ? 'Approve' : 'Reject',
    tone: status === 'APPROVED' ? 'ok' : 'danger',
    method: 'PATCH',
    path: (r) => `{T}/campaigns/${campaign.id}/volunteers/${r.id}`,
    body: { status },
    when: (r) => r.status === 'APPLIED',
  })),
});

const campaignActions = [
  {
    label: 'Status…',
    method: 'PATCH',
    path: (r) => `{T}/campaigns/${r.id}/status`,
    fields: [req(sel('action', 'Action', ['PUBLISH', 'PAUSE', 'RESUME', 'CLOSE'], { noEmpty: true })), text('note', 'Note')],
    intro: 'PUBLISH: draft temple campaign → live or scheduled. PAUSE / RESUME / CLOSE: live campaigns.',
    submitLabel: 'Apply',
  },
  { label: 'Approve', tone: 'ok', method: 'POST', path: (r) => `{T}/campaigns/${r.id}/approve`, fields: [text('note', 'Note')], when: (r) => r.status === 'PENDING_APPROVAL' },
  { label: 'Reject', tone: 'danger', method: 'POST', path: (r) => `{T}/campaigns/${r.id}/reject`, fields: [req(text('reason', 'Reason'))], when: (r) => r.status === 'PENDING_APPROVAL' },
  { label: 'Pledges', list: pledgesList, title: (r) => `Pledges: ${r.title}` },
  { label: 'Volunteers', list: campaignVolunteersList, title: (r) => `Volunteers: ${r.title}` },
  { label: 'Add image', method: 'POST', path: (r) => `{T}/campaigns/${r.id}/images`, fields: [req(file('fileId', 'Image', 'CAMPAIGN_IMAGE')), num('sortOrder', 'Sort order')] },
];

const reviewNote = (label, required) => [required ? req(text('reviewNote', label)) : text('reviewNote', label)];

// ---- pages -------------------------------------------------------------------------------
export const PAGES = [
  // ================= Platform owner =================
  {
    id: 'platform-orgs', title: 'Organisations', group: 'Platform', scope: 'platform', kind: 'list',
    path: '/platform/organizations',
    filters: [sel('status', 'Status', ORG_STATUS), sel('plan', 'Plan', PLANS), text('search', 'Search')],
    columns: [col('name', 'Organisation'), col('slug', 'Slug'), col('status', 'Status'), col('plan', 'Plan'), col('maxTemples', 'Max temples'), col('maxStaff', 'Max staff'), col('isDemo', 'Demo'), col('createdAt', 'Created')],
    detail: (r) => `/platform/organizations/${r.id}`,
    create: {
      label: 'New organisation', path: '/platform/organizations',
      intro: 'Creates the organisation, its first Super Admin and the 8 starter designations.',
      fields: [
        req(text('name', 'Organisation name')), req(text('contactEmail', 'Contact email')), text('contactPhone', 'Contact phone'),
        sel('plan', 'Plan', PLANS), num('maxTemples', 'Max temples'), num('maxStaff', 'Max staff'),
        req(text('superAdmin.email', 'Super Admin email')), req(text('superAdmin.password', 'Super Admin password', { hint: 'At least 8 characters' })),
        req(text('superAdmin.firstName', 'Super Admin first name')), text('superAdmin.lastName', 'Super Admin last name'), text('superAdmin.phone', 'Super Admin phone'),
      ],
    },
    edit: {
      path: (r) => `/platform/organizations/${r.id}`,
      fields: [text('name', 'Name'), text('contactEmail', 'Contact email'), text('contactPhone', 'Contact phone'), sel('plan', 'Plan', PLANS), num('maxTemples', 'Max temples'), num('maxStaff', 'Max staff')],
    },
    actions: [
      { label: 'Suspend', tone: 'danger', method: 'PATCH', path: (r) => `/platform/organizations/${r.id}/suspend`, fields: [req(text('reason', 'Reason'))], when: (r) => r.status === 'ACTIVE', intro: 'Every session in the organisation ends at once.' },
      { label: 'Reactivate', tone: 'ok', method: 'PATCH', path: (r) => `/platform/organizations/${r.id}/reactivate`, fields: [text('reason', 'Reason')], when: (r) => r.status === 'SUSPENDED' },
      { label: 'Archive', tone: 'danger', method: 'DELETE', path: (r) => `/platform/organizations/${r.id}`, when: (r) => r.status !== 'ARCHIVED', confirm: 'Archive this organisation? (The demo organisation cannot be archived.)' },
    ],
  },

  // ================= Organisation (Super Admin) =================
  { id: 'org-dashboard', title: 'Organisation dashboard', group: 'Organisation', scope: 'org', kind: 'custom', render: custom.orgDashboard },
  {
    id: 'org-profile', title: 'Organisation profile', group: 'Organisation', scope: 'org', kind: 'form',
    load: '/org', save: { path: '/org' },
    fields: [
      text('name', 'Name'), text('legalName', 'Legal name'), text('registrationNumber', 'Registration number'), text('panNumber', 'PAN'),
      text('eightyGNumber', '80G number'), text('twelveANumber', '12A number'), text('contactEmail', 'Contact email'), text('contactPhone', 'Contact phone'),
      text('addressLine', 'Address'), text('city', 'City'), text('state', 'State'), text('pincode', 'Pincode'),
      file('logoFileId', 'Logo', 'ORG_LOGO', { temple: false }),
    ],
  },
  {
    id: 'org-users', title: 'Users', group: 'Organisation', scope: 'org', kind: 'list',
    path: '/org/users',
    filters: [sel('role', 'Role', ROLES), activeFilter, q],
    columns: [col('firstName', 'Name', (r) => personName(r)), col('role', 'Role'), col('email', 'Email'), col('phone', 'Phone'), col('isActive', 'Active'), col('lastLoginAt', 'Last login')],
    create: {
      label: 'Add Super Admin', path: '/org/super-admins',
      fields: [req(text('email', 'Email')), req(text('password', 'Password', { hint: 'At least 8 characters' })), req(text('firstName', 'First name')), text('lastName', 'Last name'), text('phone', 'Phone')],
    },
    actions: [
      { label: 'Deactivate', tone: 'danger', method: 'PATCH', path: (r) => `/org/users/${r.id}/deactivate`, when: (r) => r.isActive, confirm: 'Deactivate this user? Their sessions end at once.' },
      { label: 'Reactivate', tone: 'ok', method: 'PATCH', path: (r) => `/org/users/${r.id}/reactivate`, when: (r) => !r.isActive },
      { label: 'Reset password', method: 'POST', path: (r) => `/org/users/${r.id}/reset-password`, showResult: true, confirm: 'Set a temporary password? It is shown once.' },
    ],
  },
  {
    id: 'designations', title: 'Designations', group: 'Organisation', scope: 'org', kind: 'list',
    path: '/designations',
    note: 'Staff titles. Tick the permissions each title has; changes apply to staff on their next request.',
    filters: [activeFilter, q],
    columns: [col('name', 'Designation'), col('description', 'Description'), col('permissionKeys', 'Permissions', (r) => `${r.permissionKeys.length} permissions`), col('memberCount', 'Staff'), col('templeCount', 'Temples'), col('isSystem', 'Starter'), col('isActive', 'Active')],
    detail: (r) => `/designations/${r.id}`,
    create: { label: 'New designation', path: '/designations', fields: [req(text('name', 'Name')), text('description', 'Description'), { name: 'permissionKeys', label: 'Permissions', type: 'permissions' }] },
    edit: { path: (r) => `/designations/${r.id}`, fields: [text('name', 'Name'), text('description', 'Description'), num('sortOrder', 'Sort order')] },
    actions: [
      { label: 'Permissions', tone: 'ok', method: 'PUT', path: (r) => `/designations/${r.id}/permissions`, prefill: true, title: (r) => `Permissions of ${r.name}`, submitLabel: 'Save permissions', fields: [{ name: 'permissionKeys', label: 'Permissions', type: 'permissions' }] },
      { label: 'Deactivate', tone: 'danger', method: 'PATCH', path: (r) => `/designations/${r.id}/deactivate`, when: (r) => r.isActive, queryFields: ['reassignTo'], fields: [remote('reassignTo', 'Move its staff to', 'orgDesignations', { hint: 'Required only when active staff hold this designation' })], intro: 'Without a replacement, a designation held by active staff answers 409 DESIGNATION_IN_USE.' },
      { label: 'Reactivate', method: 'PATCH', path: (r) => `/designations/${r.id}/reactivate`, when: (r) => !r.isActive },
    ],
  },
  { id: 'permissions', title: 'Permission catalog', group: 'Organisation', scope: 'org', kind: 'custom', render: custom.permissionCatalog },
  {
    id: 'temples', title: 'Temples', group: 'Organisation', scope: 'org', kind: 'list',
    path: '/temples',
    filters: [q, text('city', 'City'), sel('sect', 'Sect', SECTS), activeFilter],
    columns: [col('name', 'Temple'), col('city', 'City'), col('sect', 'Sect'), col('slug', 'Slug'), col('isPublished', 'Published'), col('isActive', 'Active')],
    create: { label: 'New temple', path: '/temples', fields: [...templeFields, text('slug', 'Slug (optional)')], success: 'Temple created with default categories and all active designations' },
    actions: [
      { label: 'Open', tone: 'ok', run: (r, ctx) => ctx.openTemple(r.id) },
      { label: 'Deactivate', tone: 'danger', method: 'PATCH', path: (r) => `/temples/${r.id}/deactivate`, when: (r) => r.isActive },
      { label: 'Reactivate', method: 'PATCH', path: (r) => `/temples/${r.id}/reactivate`, when: (r) => !r.isActive },
    ],
    afterChange: (ctx) => ctx.refreshTemples(),
  },
  {
    id: 'org-donation-categories', title: 'Donation categories', group: 'Organisation', scope: 'org', kind: 'list',
    path: '/org/donation-categories', note: 'Organisation-wide categories, usable by every temple.',
    filters: [activeFilter],
    columns: [col('name', 'Category'), col('description', 'Description'), col('sortOrder', 'Order'), col('isActive', 'Active')],
    create: { label: 'New category', path: '/org/donation-categories', fields: [req(text('name', 'Name')), text('description', 'Description'), num('sortOrder', 'Sort order')] },
    edit: { path: (r) => `/org/donation-categories/${r.id}`, fields: [text('name', 'Name'), text('description', 'Description'), num('sortOrder', 'Sort order'), active] },
  },
  { id: 'org-reports', title: 'Reports (all temples)', group: 'Organisation', scope: 'org', kind: 'custom', render: (root, ctx) => custom.reports(root, ctx, 'org') },
  {
    id: 'org-audit', title: 'Audit log', group: 'Organisation', scope: 'org', kind: 'list',
    path: '/audit-logs',
    filters: [text('action', 'Action', { placeholder: 'expense.approved' }), text('entityType', 'Entity', { placeholder: 'Campaign' }), from, to],
    columns: [col('createdAt', 'When'), user('actor', 'Who'), col('action', 'Action', (r) => r.action), col('entityType', 'Entity', (r) => r.entityType), col('temple.name', 'Temple'), col('ip', 'IP')],
  },

  // ================= Temple =================
  { id: 'temple-dashboard', title: 'Dashboard', group: 'Temple', scope: 'temple', perm: 'temple.view', kind: 'custom', render: custom.templeDashboard },
  {
    id: 'temple-profile', title: 'Profile and gallery', group: 'Temple', scope: 'temple', perm: 'temple.view', kind: 'form',
    load: '{T}', save: { path: '{T}' },
    fields: [...templeFields, text('slug', 'Slug', { hint: 'Only a Super Admin may change it' })],
    summary: custom.templeSummary,
    actions: [
      { label: 'Publish on website', tone: 'ok', method: 'PATCH', path: '{T}/publish', when: (d) => !d.isPublished, confirm: false },
      { label: 'Unpublish', method: 'PATCH', path: '{T}/unpublish', when: (d) => d.isPublished, confirm: false },
      { label: 'Add gallery image', method: 'POST', path: '{T}/images', fields: [req(file('fileId', 'Image', 'TEMPLE_IMAGE')), text('caption', 'Caption'), num('sortOrder', 'Sort order')] },
    ],
    extra: custom.templeGallery,
    afterSave: (ctx) => ctx.refreshTemples(),
  },
  {
    id: 'temple-admins', title: 'Temple admins', group: 'Temple', scope: 'temple', perm: 'temple.view', kind: 'list',
    path: '{T}/admins', note: 'Adding and removing admins is for the Super Admin. A temple keeps at least one admin.',
    columns: [user('user', 'Admin'), col('user.email', 'Email'), col('user.phone', 'Phone'), col('user.isActive', 'Active'), col('createdAt', 'Added')],
    create: {
      label: 'Add admin', path: '{T}/admins', intro: 'Either give the ID of an existing Temple Admin, or the details of a new account.',
      fields: [text('userId', 'Existing user ID'), text('email', 'Email'), text('firstName', 'First name'), text('lastName', 'Last name'), text('phone', 'Phone'), text('password', 'Password')],
    },
    actions: [{ label: 'Remove', tone: 'danger', method: 'DELETE', path: (r) => `{T}/admins/${r.userId}` }],
  },
  {
    id: 'temple-designations', title: 'Enabled designations', group: 'Temple', scope: 'temple', perm: 'staff.manage', kind: 'list',
    path: '{T}/designations', note: 'Staff of this temple can only hold a designation that is enabled here.',
    columns: [col('name', 'Designation'), col('description', 'Description'), col('isActive', 'Active'), col('enabledAt', 'Enabled')],
    detail: false,
    pageActions: [{
      label: 'Change enabled set', tone: '', method: 'PUT', path: '{T}/designations', submitLabel: 'Save',
      prefill: async (_r, ctx) => ({ designationIds: (await ctx.api('GET', `${ctx.T}/designations`, { query: { pageSize: 100 } })).items.map((d) => d.id) }),
      fields: [{ name: 'designationIds', label: 'Designations used by this temple', type: 'checks', source: 'orgDesignations' }],
      intro: 'Super Admin only. Removing one that staff here still hold answers 409 DESIGNATION_IN_USE.',
    }],
  },

  // ---- people
  {
    id: 'staff', title: 'Staff', group: 'People', scope: 'temple', perm: 'staff.view', kind: 'list',
    path: '{T}/staff',
    filters: [q, remote('designationId', 'Designation', 'templeDesignations'), activeFilter],
    columns: [user('user', 'Name'), col('designation.name', 'Designation'), col('employeeCode', 'Code'), col('user.email', 'Email'), col('user.phone', 'Phone'), col('defaultShift.name', 'Shift'), col('salaryAmount', 'Salary'), col('isActive', 'Active')],
    detail: (r) => `{T}/staff/${r.id}`,
    create: {
      label: 'Add staff', path: '{T}/staff', intro: 'Email or phone is required. With an email and no phone, a password is required.',
      fields: [req(text('firstName', 'First name')), text('lastName', 'Last name'), text('email', 'Email'), text('phone', 'Phone'), text('password', 'Password'), req(remote('designationId', 'Designation', 'templeDesignations')), ...staffMembership],
    },
    edit: {
      path: (r) => `{T}/staff/${r.id}`,
      fields: [text('firstName', 'First name', { from: 'user.firstName' }), text('lastName', 'Last name', { from: 'user.lastName' }), remote('designationId', 'Designation', 'templeDesignations', { from: 'designation.id' }), ...staffMembership],
    },
    actions: [
      { label: 'Deactivate', tone: 'danger', method: 'PATCH', path: (r) => `{T}/staff/${r.id}/deactivate`, when: (r) => r.isActive },
      { label: 'Reactivate', tone: 'ok', method: 'PATCH', path: (r) => `{T}/staff/${r.id}/reactivate`, when: (r) => !r.isActive },
    ],
  },
  {
    id: 'shifts', title: 'Shifts', group: 'People', scope: 'temple', perm: 'staff.view', kind: 'list',
    path: '{T}/shifts', detail: false,
    columns: [col('name', 'Shift'), col('startTime', 'Starts'), col('endTime', 'Ends'), col('isActive', 'Active')],
    create: { label: 'New shift', path: '{T}/shifts', fields: [req(text('name', 'Name')), req(time('startTime', 'Start time')), req(time('endTime', 'End time'))] },
    edit: { path: (r) => `{T}/shifts/${r.id}`, fields: [text('name', 'Name'), time('startTime', 'Start time'), time('endTime', 'End time'), active] },
  },

  // ---- attendance
  {
    id: 'attendance', title: 'Attendance register', group: 'Attendance', scope: 'temple', perm: 'attendance.view', kind: 'list',
    path: '{T}/attendance', note: 'Shows today unless you pick a date or a range.',
    filters: [date('date', 'Date'), from, to, remote('memberId', 'Staff member', 'members'), sel('status', 'Status', ATTENDANCE)],
    columns: [col('date', 'Date'), user('member.user', 'Staff'), col('member.designation.name', 'Designation'), col('checkInAt', 'Check-in'), col('checkOutAt', 'Check-out'), col('method', 'Method'), col('status', 'Status'), col('note', 'Note')],
    pageActions: [{
      label: 'Manual entry', tone: '', method: 'POST', path: '{T}/attendance/manual', submitLabel: 'Save entry', intro: 'Needs attendance.manage. Creates or corrects the record for that member and day.',
      fields: [req(remote('templeMemberId', 'Staff member', 'members')), req(date('date', 'Date')), req(sel('status', 'Status', ATTENDANCE, { value: 'PRESENT' })), dt('checkInAt', 'Check-in time'), dt('checkOutAt', 'Check-out time'), req(text('note', 'Note (required)'))],
    }],
  },
  { id: 'monthly-sheet', title: 'Monthly sheet', group: 'Attendance', scope: 'temple', perm: 'attendance.view', kind: 'custom', render: custom.monthlySheet },
  { id: 'attendance-setup', title: 'QR and settings', group: 'Attendance', scope: 'temple', perm: 'attendance.manage', kind: 'custom', render: custom.attendanceSetup },
  {
    id: 'leaves', title: 'Leave', group: 'Attendance', scope: 'temple', perm: ['leave.approve', 'leave.request'], kind: 'list',
    path: '{T}/leaves', note: 'With leave.approve you see everyone; otherwise your own requests.',
    filters: [sel('status', 'Status', LEAVE_STATUS), remote('memberId', 'Staff member', 'members')],
    columns: [user('member.user', 'Staff'), col('fromDate', 'From'), col('toDate', 'To'), col('type', 'Type'), col('reason', 'Reason'), col('status', 'Status'), col('reviewNote', 'Review note')],
    create: { label: 'Request leave (for me)', path: '{T}/leaves', fields: [req(date('fromDate', 'From')), req(date('toDate', 'To')), req(sel('type', 'Type', LEAVE_TYPES, { value: 'CASUAL' })), text('reason', 'Reason')] },
    actions: [
      { label: 'Approve', tone: 'ok', method: 'PATCH', path: (r) => `{T}/leaves/${r.id}/approve`, fields: reviewNote('Note'), when: (r) => r.status === 'PENDING' },
      { label: 'Reject', tone: 'danger', method: 'PATCH', path: (r) => `{T}/leaves/${r.id}/reject`, fields: reviewNote('Reason', true), when: (r) => r.status === 'PENDING' },
      { label: 'Cancel (own)', method: 'PATCH', path: (r) => `{T}/leaves/${r.id}/cancel`, when: (r) => ['PENDING', 'APPROVED'].includes(r.status) },
    ],
  },

  // ---- inventory
  {
    id: 'inventory-items', title: 'Stock items', group: 'Inventory', scope: 'temple', perm: 'inventory.view', kind: 'list',
    path: '{T}/inventory/items',
    filters: [q, remote('categoryId', 'Category', 'invCategories'), check('lowStock', 'Low stock', { text: 'Only low stock', omitFalse: true }), activeFilter],
    columns: [col('name', 'Item'), col('category.name', 'Category'), col('unit', 'Unit', (r) => r.unit), col('currentQuantity', 'In stock', custom.stockCell), col('reorderLevel', 'Reorder at'), col('isActive', 'Active')],
    create: {
      label: 'New item', path: '{T}/inventory/items',
      fields: [req(remote('categoryId', 'Category', 'invCategories')), req(text('name', 'Name')), text('sku', 'SKU'), req(sel('unit', 'Unit', UNITS)), num('reorderLevel', 'Reorder level'), num('openingStock', 'Opening stock', { hint: 'Recorded as an IN_ADJUSTMENT movement' })],
    },
    edit: { path: (r) => `{T}/inventory/items/${r.id}`, fields: [remote('categoryId', 'Category', 'invCategories'), text('name', 'Name'), text('sku', 'SKU'), sel('unit', 'Unit', UNITS), num('reorderLevel', 'Reorder level'), active] },
    actions: [
      {
        label: 'Use / adjust', tone: 'ok', method: 'POST', path: '{T}/inventory/movements', body: (r) => ({ itemId: r.id }), title: (r) => `Stock movement: ${r.name}`, submitLabel: 'Record',
        fields: [req(sel('type', 'Type', MOVEMENTS, { noEmpty: true })), req(num('quantity', 'Quantity')), text('note', 'Note', { hint: 'Required for adjustments' })],
        intro: 'OUT_* types need stock.out; *_ADJUSTMENT types need stock.adjust. IN_PURCHASE and IN_DONATION are refused here.',
      },
      {
        label: 'Ledger', title: (r) => `Ledger: ${r.name}`,
        list: (r) => ({ path: `{T}/inventory/items/${r.id}/movements`, detail: false, columns: [col('createdAt', 'When'), col('type', 'Type'), col('quantity', 'Quantity'), col('balanceAfter', 'Balance'), col('note', 'Note'), user('performedBy', 'By')] }),
      },
    ],
  },
  {
    id: 'inventory-categories', title: 'Stock categories', group: 'Inventory', scope: 'temple', perm: 'inventory.view', kind: 'list',
    path: '{T}/inventory/categories', detail: false, filters: [activeFilter],
    columns: [col('name', 'Category'), col('isActive', 'Active'), col('createdAt', 'Created')],
    create: { label: 'New category', path: '{T}/inventory/categories', fields: [req(text('name', 'Name'))] },
    edit: { path: (r) => `{T}/inventory/categories/${r.id}`, fields: [text('name', 'Name'), active] },
  },
  {
    id: 'inventory-movements', title: 'Stock movements', group: 'Inventory', scope: 'temple', perm: 'inventory.view', kind: 'list',
    path: '{T}/inventory/movements', note: 'The ledger is append-only: correct mistakes with an adjustment.',
    filters: [sel('type', 'Type', MOVEMENTS), remote('itemId', 'Item', 'items'), from, to],
    columns: [col('createdAt', 'When'), col('item.name', 'Item'), col('type', 'Type'), col('quantity', 'Quantity'), col('balanceAfter', 'Balance'), col('note', 'Note'), user('performedBy', 'By')],
    create: { label: 'Record movement', path: '{T}/inventory/movements', fields: [req(remote('itemId', 'Item', 'items')), req(sel('type', 'Type', MOVEMENTS, { noEmpty: true })), req(num('quantity', 'Quantity')), text('note', 'Note')] },
  },
  {
    id: 'vendors', title: 'Vendors', group: 'Inventory', scope: 'temple', perm: 'purchase.view', kind: 'list',
    path: '{T}/vendors', filters: [q, activeFilter], detail: (r) => `{T}/vendors/${r.id}`,
    columns: [col('name', 'Vendor'), col('contactPerson', 'Contact'), col('phone', 'Phone'), col('email', 'Email'), col('gstNumber', 'GST'), col('isActive', 'Active')],
    create: { label: 'New vendor', path: '{T}/vendors', fields: [req(text('name', 'Name')), text('contactPerson', 'Contact person'), text('phone', 'Phone'), text('email', 'Email'), text('gstNumber', 'GST number'), text('address', 'Address')] },
    edit: { path: (r) => `{T}/vendors/${r.id}`, fields: [text('name', 'Name'), text('contactPerson', 'Contact person'), text('phone', 'Phone'), text('email', 'Email'), text('gstNumber', 'GST number'), text('address', 'Address'), active] },
  },
  {
    id: 'purchases', title: 'Purchases', group: 'Inventory', scope: 'temple', perm: 'purchase.view', kind: 'list',
    path: '{T}/purchases', filters: [remote('vendorId', 'Vendor', 'vendors'), from, to], detail: (r) => `{T}/purchases/${r.id}`,
    columns: [col('purchaseDate', 'Date'), col('vendor.name', 'Vendor'), col('billNumber', 'Bill'), col('totalAmount', 'Total'), col('paymentMode', 'Paid by'), col('items', 'Lines', (r) => r.items.map((i) => `${i.item.name} × ${i.quantity}`).join(', ')), user('createdBy', 'By')],
    create: {
      label: 'Record purchase', path: '{T}/purchases', intro: 'The server works out the amounts and adds the stock in the same step.',
      fields: [
        remote('vendorId', 'Vendor', 'vendors'), req(date('purchaseDate', 'Purchase date')), text('billNumber', 'Bill number'), req(sel('paymentMode', 'Payment mode', PAYMENT_MODES, { value: 'CASH' })),
        file('billFileId', 'Bill (image or PDF)', 'PURCHASE_BILL'), text('notes', 'Notes'),
        { name: 'items', label: 'Lines', type: 'lines', required: true, columns: [remote('itemId', 'Item', 'items'), num('quantity', 'Quantity'), num('unitPrice', 'Unit price (₹)')] },
      ],
    },
  },

  // ---- assets
  {
    id: 'assets', title: 'Asset register', group: 'Assets and expenses', scope: 'temple', perm: 'asset.view', kind: 'list',
    path: '{T}/assets', filters: [q, sel('category', 'Category', ASSET_CATEGORIES), sel('status', 'Status', ASSET_STATUS)], detail: (r) => `{T}/assets/${r.id}`,
    columns: [col('assetCode', 'Code'), col('name', 'Asset'), col('category', 'Category'), col('status', 'Status'), col('location', 'Location'), user('custodian.user', 'Custodian'), col('estimatedValue', 'Value'), col('lastVerification.result', 'Last check')],
    create: {
      label: 'New asset', path: '{T}/assets',
      fields: [text('assetCode', 'Asset code', { hint: 'Leave empty for AST-0001 style' }), req(text('name', 'Name')), req(sel('category', 'Category', ASSET_CATEGORIES)), text('description', 'Description'), num('weightGrams', 'Weight (grams)'), num('estimatedValue', 'Estimated value (₹)'), date('acquiredOn', 'Acquired on'), text('acquiredFrom', 'Acquired from'), remote('custodianMemberId', 'Custodian', 'members'), text('location', 'Location'), sel('status', 'Status', ASSET_STATUS)],
    },
    edit: {
      path: (r) => `{T}/assets/${r.id}`,
      fields: [text('assetCode', 'Asset code'), text('name', 'Name'), sel('category', 'Category', ASSET_CATEGORIES), text('description', 'Description'), num('weightGrams', 'Weight (grams)'), num('estimatedValue', 'Estimated value (₹)'), date('acquiredOn', 'Acquired on'), text('acquiredFrom', 'Acquired from'), remote('custodianMemberId', 'Custodian', 'members', { from: 'custodian.id' }), text('location', 'Location'), sel('status', 'Status', ASSET_STATUS), active],
    },
    actions: [
      { label: 'Verify', tone: 'ok', method: 'POST', path: (r) => `{T}/assets/${r.id}/verifications`, fields: [req(sel('result', 'Result', ['FOUND', 'DAMAGED', 'MISSING'], { noEmpty: true })), text('note', 'Note')], intro: 'MISSING sets the asset to MISSING; DAMAGED sets it to UNDER_REPAIR.' },
      { label: 'History', list: (r) => ({ path: `{T}/assets/${r.id}/verifications`, detail: false, columns: [col('verifiedAt', 'When'), col('result', 'Result'), col('note', 'Note'), user('verifiedBy', 'By')] }), title: (r) => `Verifications: ${r.name}` },
      { label: 'Add photo', method: 'POST', path: (r) => `{T}/assets/${r.id}/photos`, fields: [req(file('fileId', 'Photo', 'ASSET_PHOTO'))] },
    ],
  },

  // ---- expenses
  {
    id: 'expenses', title: 'Expenses', group: 'Assets and expenses', scope: 'temple', perm: ['expense.view', 'expense.create'], kind: 'list',
    path: '{T}/expenses', note: 'With expense.view you see every expense; otherwise your own. Nobody can approve their own.',
    filters: [sel('status', 'Status', EXPENSE_STATUS), remote('categoryId', 'Category', 'expenseCategories'), from, to], detail: (r) => `{T}/expenses/${r.id}`,
    columns: [col('expenseDate', 'Date'), col('category.name', 'Category'), col('amount', 'Amount'), col('paidTo', 'Paid to'), col('paymentMode', 'Mode'), col('status', 'Status'), user('createdBy', 'Submitted by'), col('reviewNote', 'Review note'), col('billFile', 'Bill', custom.billCell)],
    create: {
      label: 'Submit expense', path: '{T}/expenses',
      fields: [req(remote('categoryId', 'Category', 'expenseCategories')), req(num('amount', 'Amount (₹)')), req(date('expenseDate', 'Expense date')), text('paidTo', 'Paid to'), sel('paymentMode', 'Payment mode', PAYMENT_MODES), text('description', 'Description'), file('billFileId', 'Bill (image or PDF)', 'EXPENSE_BILL')],
    },
    edit: {
      when: (r) => r.status === 'PENDING', path: (r) => `{T}/expenses/${r.id}`,
      fields: [remote('categoryId', 'Category', 'expenseCategories'), num('amount', 'Amount (₹)'), date('expenseDate', 'Expense date'), text('paidTo', 'Paid to'), sel('paymentMode', 'Payment mode', PAYMENT_MODES), text('description', 'Description'), file('billFileId', 'Bill', 'EXPENSE_BILL')],
    },
    actions: [
      { label: 'Approve', tone: 'ok', method: 'PATCH', path: (r) => `{T}/expenses/${r.id}/approve`, fields: reviewNote('Note'), when: (r) => r.status === 'PENDING' },
      { label: 'Reject', tone: 'danger', method: 'PATCH', path: (r) => `{T}/expenses/${r.id}/reject`, fields: reviewNote('Reason', true), when: (r) => r.status === 'PENDING' },
      { label: 'Delete', tone: 'danger', method: 'DELETE', path: (r) => `{T}/expenses/${r.id}`, when: (r) => r.status === 'PENDING' },
    ],
  },
  {
    id: 'expense-categories', title: 'Expense categories', group: 'Assets and expenses', scope: 'temple', perm: 'expense.view', kind: 'list',
    path: '{T}/expense-categories', detail: false, filters: [activeFilter],
    columns: [col('name', 'Category'), col('isActive', 'Active'), col('createdAt', 'Created')],
    create: { label: 'New category', path: '{T}/expense-categories', fields: [req(text('name', 'Name'))] },
    edit: { path: (r) => `{T}/expense-categories/${r.id}`, fields: [text('name', 'Name'), active] },
  },

  // ---- events
  {
    id: 'events', title: 'Events', group: 'Community', scope: 'temple', perm: 'event.view', kind: 'list',
    path: '{T}/events', filters: [sel('type', 'Type', EVENT_TYPES), sel('isPublished', 'Published', YES_NO), sel('when', 'When', ['upcoming', 'past'])], detail: (r) => `{T}/events/${r.id}`,
    columns: [col('title', 'Event'), col('type', 'Type'), col('startsAt', 'Starts'), col('endsAt', 'Ends'), col('venue', 'Venue'), col('registrationEnabled', 'Registration'), col('registrationCount', 'Registered'), col('maxRegistrations', 'Max'), col('isPublished', 'Published')],
    create: {
      label: 'New event', path: '{T}/events',
      fields: [req(text('title', 'Title')), area('description', 'Description', { rows: 3 }), sel('type', 'Type', EVENT_TYPES), req(dt('startsAt', 'Starts at')), dt('endsAt', 'Ends at'), text('venue', 'Venue'), file('coverImageFileId', 'Cover image', 'EVENT_IMAGE'), check('registrationEnabled', 'Registration', { text: 'Accept registrations' }), num('maxRegistrations', 'Max registrations')],
    },
    edit: {
      path: (r) => `{T}/events/${r.id}`,
      fields: [text('title', 'Title'), area('description', 'Description', { rows: 3 }), sel('type', 'Type', EVENT_TYPES), dt('startsAt', 'Starts at'), dt('endsAt', 'Ends at'), text('venue', 'Venue'), file('coverImageFileId', 'Cover image', 'EVENT_IMAGE'), check('registrationEnabled', 'Registration', { text: 'Accept registrations' }), num('maxRegistrations', 'Max registrations')],
    },
    actions: [
      { label: 'Publish', tone: 'ok', method: 'PATCH', path: (r) => `{T}/events/${r.id}/publish`, when: (r) => !r.isPublished, confirm: false },
      { label: 'Unpublish', method: 'PATCH', path: (r) => `{T}/events/${r.id}/unpublish`, when: (r) => r.isPublished, confirm: false },
      {
        label: 'Registrations', title: (r) => `Registrations: ${r.title}`,
        list: (event) => ({
          path: `{T}/events/${event.id}/registrations`, detail: false, filters: [sel('status', 'Status', REG_STATUS)],
          columns: [col('name', 'Name'), col('phone', 'Phone'), col('attendees', 'Attendees'), col('asVolunteer', 'As volunteer'), col('status', 'Status'), col('createdAt', 'Registered')],
          actions: [{ label: 'Set status', method: 'PATCH', path: (r) => `{T}/events/${event.id}/registrations/${r.id}`, fields: [req(sel('status', 'Status', REG_STATUS, { noEmpty: true }))] }],
        }),
      },
    ],
  },

  // ---- campaigns
  {
    id: 'campaigns', title: 'Campaigns', group: 'Campaigns', scope: 'temple', perm: 'campaign.view', kind: 'list',
    path: '{T}/campaigns', note: 'No payments in Phase 1: supporters pledge an amount.',
    filters: [sel('type', 'Type', CAMPAIGN_TYPES), sel('status', 'Status', CAMPAIGN_STATUS), sel('occasion', 'Occasion', OCCASIONS), q], detail: (r) => `{T}/campaigns/${r.id}`,
    columns: campaignColumns,
    create: { label: 'New temple campaign', path: '{T}/campaigns', fields: campaignFields, success: 'Created as DRAFT. Use Status… → PUBLISH to make it live.' },
    edit: { path: (r) => `{T}/campaigns/${r.id}`, fields: campaignFields.map((x) => ({ ...x, required: false, value: undefined })) },
    actions: campaignActions,
  },
  {
    id: 'campaign-requests', title: 'Devotee requests', group: 'Campaigns', scope: 'temple', perm: 'campaign.review', kind: 'list',
    path: '{T}/campaign-requests', note: 'Personal campaigns waiting for approval, oldest first.', detail: (r) => `{T}/campaigns/${r.id}`,
    columns: campaignColumns,
    edit: { path: (r) => `{T}/campaigns/${r.id}`, fields: campaignFields.map((x) => ({ ...x, required: false, value: undefined })) },
    actions: campaignActions.filter((a) => ['Approve', 'Reject'].includes(a.label)),
  },
  {
    id: 'donation-categories', title: 'Donation categories', group: 'Campaigns', scope: 'temple', perm: 'campaign.view', kind: 'list',
    path: '{T}/donation-categories', note: 'Organisation-wide categories plus this temple’s own. Only the temple’s own can be edited here.', detail: false,
    filters: [activeFilter],
    columns: [col('name', 'Category'), col('scope', 'Scope'), col('description', 'Description'), col('sortOrder', 'Order'), col('isActive', 'Active')],
    create: { label: 'New temple category', path: '{T}/donation-categories', fields: [req(text('name', 'Name')), text('description', 'Description'), num('sortOrder', 'Sort order')] },
    edit: { when: (r) => !!r.templeId, path: (r) => `{T}/donation-categories/${r.id}`, fields: [text('name', 'Name'), text('description', 'Description'), num('sortOrder', 'Sort order'), active] },
  },

  // ---- halls
  {
    id: 'halls', title: 'Halls and slots', group: 'Halls', scope: 'temple', perm: 'hall.booking.view', kind: 'list',
    path: '{T}/halls', filters: [activeFilter], detail: (r) => `{T}/halls/${r.id}`,
    columns: [col('name', 'Hall'), col('type', 'Type'), col('capacity', 'Capacity'), col('suggestedDonation', 'Suggested donation'), col('slots', 'Slots', (r) => r.slots.map((s) => s.name).join(', ') || '—'), col('isBookable', 'Bookable'), col('isActive', 'Active')],
    create: { label: 'New hall', path: '{T}/halls', fields: [req(text('name', 'Name')), sel('type', 'Type', HALL_TYPES), num('capacity', 'Capacity'), text('description', 'Description'), tags('amenities', 'Amenities'), num('suggestedDonation', 'Suggested donation (₹)'), file('coverImageFileId', 'Cover image', 'HALL_IMAGE'), check('isBookable', 'Bookable', { text: 'Open for booking requests', default: true })] },
    edit: { path: (r) => `{T}/halls/${r.id}`, fields: [text('name', 'Name'), sel('type', 'Type', HALL_TYPES), num('capacity', 'Capacity'), text('description', 'Description'), tags('amenities', 'Amenities'), num('suggestedDonation', 'Suggested donation (₹)'), file('coverImageFileId', 'Cover image', 'HALL_IMAGE'), sel('isBookable', 'Bookable', YES_NO, { boolean: true }), active] },
    actions: [
      {
        label: 'Slots', tone: 'ok', title: (r) => `Slots: ${r.name}`,
        list: (hall) => ({
          path: `{T}/halls/${hall.id}/slots`, detail: false,
          columns: [col('name', 'Slot'), col('startTime', 'Starts'), col('endTime', 'Ends'), col('isActive', 'Active')],
          create: { label: 'New slot', path: `{T}/halls/${hall.id}/slots`, fields: [req(text('name', 'Name')), req(time('startTime', 'Start time')), req(time('endTime', 'End time'))] },
          edit: { path: (r) => `{T}/halls/${hall.id}/slots/${r.id}`, fields: [text('name', 'Name'), time('startTime', 'Start time'), time('endTime', 'End time'), active] },
        }),
      },
      { label: 'Availability', run: (r, ctx) => custom.availabilityModal(ctx, `${ctx.T}/halls/${r.id}/availability`, r.name) },
    ],
  },
  {
    id: 'hall-bookings', title: 'Booking requests', group: 'Halls', scope: 'temple', perm: 'hall.booking.view', kind: 'list',
    path: '{T}/hall-bookings', note: 'Approving one request rejects the other pending requests for the same hall, slot and date.',
    filters: [sel('status', 'Status', BOOKING_STATUS), remote('hallId', 'Hall', 'halls'), from, to],
    columns: [col('bookingDate', 'Date'), col('hall.name', 'Hall'), col('slot.name', 'Slot'), col('occasion', 'Occasion'), col('contactName', 'Contact'), col('contactPhone', 'Phone'), col('guestCount', 'Guests'), col('offeredDonationAmount', 'Offered'), col('status', 'Status'), col('hasConflict', 'Conflict'), col('reviewNote', 'Note')],
    create: {
      label: 'Walk-in booking', path: '{T}/hall-bookings', intro: 'Created as APPROVED straight away (needs hall.booking.review).',
      fields: [req(remote('hallId', 'Hall', 'halls')), req(remote('slotId', 'Slot', 'slots', { dependsOn: 'hallId' })), req(date('bookingDate', 'Date')), req(sel('occasion', 'Occasion', OCCASIONS, { value: 'OTHER' })), text('purpose', 'Purpose'), num('guestCount', 'Guests'), req(text('contactName', 'Contact name')), req(text('contactPhone', 'Contact phone')), num('offeredDonationAmount', 'Offered donation (₹)')],
    },
    actions: [
      { label: 'Approve', tone: 'ok', method: 'PATCH', path: (r) => `{T}/hall-bookings/${r.id}/approve`, fields: [text('note', 'Note')], when: (r) => r.status === 'PENDING' },
      { label: 'Reject', tone: 'danger', method: 'PATCH', path: (r) => `{T}/hall-bookings/${r.id}/reject`, fields: [req(text('reason', 'Reason'))], when: (r) => r.status === 'PENDING' },
      { label: 'Cancel', tone: 'danger', method: 'PATCH', path: (r) => `{T}/hall-bookings/${r.id}/cancel`, fields: [req(text('reason', 'Reason'))], when: (r) => ['PENDING', 'APPROVED'].includes(r.status) },
    ],
  },

  // ---- community
  {
    id: 'volunteers', title: 'Volunteers', group: 'Community', scope: 'temple', perm: 'volunteer.view', kind: 'list',
    path: '{T}/volunteers', filters: [sel('status', 'Status', VOLUNTEER_STATUS), text('skill', 'Skill'), q],
    columns: [user('volunteer.user', 'Volunteer'), col('volunteer.user.phone', 'Phone'), col('volunteer.skills', 'Skills'), col('volunteer.availability', 'Availability'), col('status', 'Status'), col('joinedAt', 'Joined')],
    create: { label: 'Add volunteer', path: '{T}/volunteers', intro: 'Finds or creates the devotee account by phone and makes them an active volunteer.', fields: [req(text('phone', 'Phone')), req(text('firstName', 'First name')), text('lastName', 'Last name'), tags('skills', 'Skills'), text('availability', 'Availability')] },
    actions: [{ label: 'Set status', method: 'PATCH', path: (r) => `{T}/volunteers/${r.id}`, fields: [req(sel('status', 'New status', ['ACTIVE', 'INACTIVE', 'REJECTED'], { noEmpty: true }))], intro: 'PENDING → ACTIVE or REJECTED; ACTIVE → INACTIVE; INACTIVE / REJECTED → ACTIVE.' }],
  },
  {
    id: 'devotees', title: 'Devotees', group: 'Community', scope: 'temple', perm: 'devotee.view', kind: 'list',
    path: '{T}/devotees', note: 'People who follow this temple.', filters: [q, sel('source', 'Source', FOLLOW_SOURCES)],
    columns: [col('firstName', 'Name', (r) => personName(r)), col('phone', 'Phone'), col('source', 'Source'), col('followedAt', 'Since'), col('pledgeCount', 'Pledges'), col('pledgedTotal', 'Pledged total')],
  },

  // ---- reports + audit
  { id: 'reports', title: 'Reports', group: 'Reports', scope: 'temple', perm: 'report.view', kind: 'custom', render: (root, ctx) => custom.reports(root, ctx, 'temple') },
  {
    id: 'temple-audit', title: 'Audit log', group: 'Reports', scope: 'temple', perm: 'audit.view', kind: 'list',
    path: '{T}/audit-logs',
    filters: [text('action', 'Action', { placeholder: 'expense.approved' }), text('entityType', 'Entity'), from, to],
    columns: [col('createdAt', 'When'), user('actor', 'Who'), col('action', 'Action', (r) => r.action), col('entityType', 'Entity', (r) => r.entityType), col('ip', 'IP')],
  },

  // ================= My account (everyone except the platform owner) =================
  { id: 'my-attendance', title: 'My attendance', group: 'My account', scope: 'me', roles: ['STAFF', 'TEMPLE_ADMIN', 'SUPER_ADMIN'], kind: 'custom', render: custom.myAttendance },
  {
    id: 'my-profile', title: 'My profile', group: 'My account', scope: 'me', kind: 'form',
    load: '/me/profile', mapLoad: (d) => ({ ...d.profile, firstName: d.user.firstName, lastName: d.user.lastName, avatarFileId: d.user.avatarFileId }), save: { path: '/me/profile' },
    fields: [text('firstName', 'First name'), text('lastName', 'Last name'), text('city', 'City'), text('addressLine', 'Address'), date('dateOfBirth', 'Date of birth'), date('anniversaryDate', 'Anniversary'), sel('preferredLanguage', 'Language', [['hi', 'Hindi'], ['en', 'English']]), sel('whatsappOptIn', 'WhatsApp messages', YES_NO, { boolean: true }), sel('emailOptIn', 'Email messages', YES_NO, { boolean: true }), file('avatarFileId', 'Photo', 'AVATAR', { temple: false })],
    afterSave: (ctx) => ctx.refreshMe(),
  },
  {
    id: 'my-temples', title: 'My temples', group: 'My account', scope: 'me', kind: 'list',
    path: '/me/temples', detail: false, note: 'Follow temples from the public website pages.',
    columns: [col('temple.name', 'Temple'), col('temple.city', 'City'), col('source', 'How'), col('followedAt', 'Since'), col('myLiveCampaigns', 'My live campaigns'), col('myPendingBookings', 'My pending bookings')],
    actions: [
      { label: 'Open page', tone: 'ok', run: (r, ctx) => ctx.go(`site/${r.temple.slug}`) },
      { label: 'Unfollow', tone: 'danger', method: 'DELETE', path: (r) => `/me/temples/${r.temple.id}/follow` },
    ],
  },
  {
    id: 'my-campaigns', title: 'My campaigns', group: 'My account', scope: 'me', kind: 'list',
    path: '/me/campaigns', note: 'Start a personal campaign from a temple’s public page.', detail: (r) => `/me/campaigns/${r.id}`,
    columns: [col('title', 'Campaign'), col('temple.name', 'Temple'), col('status', 'Status'), col('goalAmount', 'Goal'), col('pledgedAmount', 'Pledged'), col('pledgeCount', 'Pledges'), col('rejectionReason', 'Rejection reason')],
    edit: {
      path: (r) => `/me/campaigns/${r.id}`,
      fields: [text('title', 'Title'), area('story', 'Story', { rows: 5 }), sel('occasion', 'Occasion', OCCASIONS), num('goalAmount', 'Goal amount (₹)'), date('startDate', 'Start date'), date('endDate', 'End date'), file('coverImageFileId', 'Cover image', 'CAMPAIGN_IMAGE', { temple: false })],
    },
    actions: [{ label: 'Cancel request', tone: 'danger', method: 'POST', path: (r) => `/me/campaigns/${r.id}/cancel`, when: (r) => ['PENDING_APPROVAL', 'REJECTED'].includes(r.status) }],
  },
  {
    id: 'my-pledges', title: 'My pledges', group: 'My account', scope: 'me', kind: 'list',
    path: '/me/pledges', detail: false,
    columns: [col('campaign.title', 'Campaign'), col('temple.name', 'Temple'), col('amount', 'Amount'), col('status', 'Status'), col('createdAt', 'Pledged at')],
    actions: [{ label: 'Cancel pledge', tone: 'danger', method: 'POST', path: (r) => `/me/pledges/${r.id}/cancel`, when: (r) => ['PLEDGED', 'REMINDED'].includes(r.status) }],
  },
  {
    id: 'my-bookings', title: 'My hall bookings', group: 'My account', scope: 'me', kind: 'list',
    path: '/me/hall-bookings', note: 'Request a hall from a temple’s public page.',
    columns: [col('bookingDate', 'Date'), col('temple.name', 'Temple'), col('hall.name', 'Hall'), col('slot.name', 'Slot'), col('occasion', 'Occasion'), col('status', 'Status'), col('reviewNote', 'Note')],
    actions: [{ label: 'Cancel', tone: 'danger', method: 'POST', path: (r) => `/me/hall-bookings/${r.id}/cancel`, when: (r) => ['PENDING', 'APPROVED'].includes(r.status) }],
  },
  { id: 'my-volunteer', title: 'Volunteering', group: 'My account', scope: 'me', kind: 'custom', render: custom.myVolunteer },
  {
    id: 'my-registrations', title: 'My event registrations', group: 'My account', scope: 'me', kind: 'list',
    path: '/me/event-registrations', detail: false,
    columns: [col('event.title', 'Event'), col('event.temple.name', 'Temple'), col('event.startsAt', 'Starts'), col('attendees', 'Attendees'), col('asVolunteer', 'As volunteer'), col('status', 'Status')],
  },
  {
    id: 'notifications', title: 'Notifications', group: 'My account', scope: 'me', kind: 'list',
    path: '/me/notifications', detail: false, filters: [check('unread', 'Unread', { text: 'Only unread', omitFalse: true })],
    columns: [col('createdAt', 'When'), col('title', 'Title'), col('body', 'Message'), col('readAt', 'Read at')],
    actions: [{ label: 'Mark read', method: 'PATCH', path: (r) => `/me/notifications/${r.id}/read`, when: (r) => !r.readAt, confirm: false }],
    pageActions: [{ label: 'Mark all read', method: 'PATCH', path: '/me/notifications/read-all', confirm: false }],
  },
];
