import type { AccessLevel, Goal, Lead, LeadStage, Project, Quotation, TeamMember, WorkspaceData } from './types';

export const ALL_MODULES: { id: string; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'projects', label: 'Projects & Tasks' },
  { id: 'leads', label: 'Lead Management' },
  { id: 'finance', label: 'Finance & Revenue' },
  { id: 'quotes', label: 'Quotations' },
  { id: 'proposals', label: 'Proposals' },
  { id: 'goals', label: 'Project Goals' },
  { id: 'products', label: 'Software Products' },
  { id: 'users', label: 'Users & Access' },
];

export function defaultModuleAccess(role: string): Record<string, AccessLevel> {
  if (role === 'Admin') {
    return Object.fromEntries(ALL_MODULES.map((m) => [m.id, 'full' as AccessLevel]));
  }
  if (role === 'Manager') {
    return {
      dashboard: 'full',
      projects: 'full',
      leads: 'full',
      finance: 'view',
      quotes: 'full',
      proposals: 'full',
      goals: 'full',
      products: 'full',
      users: 'view',
    };
  }
  return {
    dashboard: 'full',
    projects: 'full',
    leads: 'view',
    finance: 'none',
    quotes: 'none',
    proposals: 'none',
    goals: 'view',
    products: 'view',
    users: 'none',
  };
}

export function getModuleAccess(user: TeamMember | null | undefined, moduleId: string): AccessLevel {
  if (!user) return 'none';
  if (user.systemRole === 'Admin') return 'full';
  const map = user.moduleAccess && Object.keys(user.moduleAccess).length > 0
    ? user.moduleAccess
    : defaultModuleAccess(user.systemRole);
  return map[moduleId] || 'none';
}

export const canViewModule = (user: TeamMember | null | undefined, moduleId: string) =>
  getModuleAccess(user, moduleId) !== 'none';

export const canEditModule = (user: TeamMember | null | undefined, moduleId: string) =>
  getModuleAccess(user, moduleId) === 'full';

export const STATUS_LIST = [
  ['todo', 'To do', '#8e8e93'],
  ['doing', 'In progress', '#0a84ff'],
  ['review', 'Review', '#ff9f0a'],
  ['done', 'Done', '#30b14c'],
] as const;

export const PRI_COLOR: Record<string, string> = {
  High: '#ff3b30',
  Medium: '#ff9f0a',
  Low: '#8e8e93',
};

export const SOURCES = ['Referral', 'Facebook ads', 'Google ads', 'Exhibition', 'Print', 'Website'];
export const EXP_CATS = ['Salaries', 'Equipment', 'Marketing', 'Travel', 'Office', 'Software'];
export const EXP_COLORS: Record<string, string> = {
  Salaries: '#0a84ff',
  Equipment: '#5856d6',
  Marketing: '#ff9f0a',
  Travel: '#30b0c7',
  Office: '#af52de',
  Software: '#34c759',
};

export const STAGE_PALETTE = [
  '#8e8e93', '#30b0c7', '#5856d6', '#ff9f0a', '#34c759',
  '#0a84ff', '#28a745', '#af52de', '#ff3b30', '#ff2d55', '#a2845e',
];

export const QUOTE_STATUS_COLOR: Record<string, string> = {
  Draft: '#8e8e93',
  Sent: '#5856d6',
  Accepted: '#34c759',
  Rejected: '#ff3b30',
};

export const PROP_STATUS_COLOR: Record<string, string> = {
  Draft: '#8e8e93',
  Sent: '#5856d6',
  Accepted: '#34c759',
  Declined: '#ff3b30',
};

export const GOAL_METRICS: Record<string, string> = {
  revenue: 'Revenue collected (from payments)',
  closings: 'Deals closed (won leads)',
  installs: 'Installations done (leads)',
  tasks: 'Tasks completed',
  manual: 'Manual — I enter the number',
};

const pad2 = (n: number) => String(n).padStart(2, '0');
export const isoDate = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

export function todayIso(): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  return isoDate(d);
}

export function relDate(offsetDays: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  return isoDate(d);
}

export function daysDiff(dateStr: string): number {
  if (!dateStr) return 0;
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  return Math.round((new Date(dateStr + 'T12:00:00').getTime() - today.getTime()) / 864e5);
}

export function fmtDate(d?: string): string {
  if (!d) return '—';
  return new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function fmtDateYear(d?: string): string {
  if (!d) return '—';
  return new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function money(n: number | undefined, cur = 'Rs'): string {
  return `${cur} ${Math.round(n || 0).toLocaleString('en-US')}`;
}

export function compactMoney(n: number | undefined, cur = 'Rs'): string {
  return `${cur} ${new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n || 0)}`;
}

export function initials(name: string): string {
  return (name || '?')
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function getUser(data: WorkspaceData, id: string): TeamMember {
  return (
    data.team.find((u) => u.id === id) || {
      id: '',
      name: 'Unassigned',
      role: '',
      color: '#8e8e93',
      email: '',
      username: '',
      systemRole: 'Member',
      isActive: true,
    }
  );
}

export function getProject(data: WorkspaceData, id: string): Project {
  return (
    data.projects.find((p) => p.id === id) || {
      id: '', name: '—', client: '', color: '#8e8e93', startDate: '', dueDate: '', members: [], milestones: [],
    }
  );
}

export function getStage(data: WorkspaceData, id: string): LeadStage {
  return (
    data.stages.find((s) => s.id === id) || {
      id: '', name: '—', probability: 0, kind: 'open', color: '#8e8e93', tag: '', sortOrder: 0,
    }
  );
}

export function getStatusMeta(k: string) {
  return STATUS_LIST.find((s) => s[0] === k) || STATUS_LIST[0];
}

export function paidForLead(data: WorkspaceData, leadId: string): number {
  return data.payments.filter((p) => p.leadId === leadId).reduce((s, p) => s + p.amount, 0);
}

export function projectPct(data: WorkspaceData, projectId: string): number {
  const ts = data.tasks.filter((t) => t.projectId === projectId);
  if (!ts.length) return 0;
  return Math.round(ts.reduce((s, t) => s + t.progressPct, 0) / ts.length);
}

export function isLeadWon(data: WorkspaceData, l: Lead): boolean {
  return getStage(data, l.stageId).kind === 'won';
}

export function isLeadInstalled(data: WorkspaceData, l: Lead): boolean {
  const installIdx = data.stages.findIndex((s) => s.tag === 'install');
  const idx = data.stages.findIndex((s) => s.id === l.stageId);
  return installIdx >= 0 && idx >= installIdx && getStage(data, l.stageId).kind !== 'lost';
}

export function calcQuoteTotals(q: Quotation) {
  const sub = q.items.reduce((s, i) => s + (+i.quantity || 0) * (+i.rate || 0), 0);
  const disc = (sub * (+q.discountPct || 0)) / 100;
  const tax = ((sub - disc) * (+q.taxPct || 0)) / 100;
  return { sub, disc, tax, total: sub - disc + tax };
}

export function parseDepartments(settings?: { departments?: string } | null): string[] {
  const raw = settings?.departments || 'Management,Sales,Development,Support,Design';
  const list = raw
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
  return list.length > 0 ? list : ['Management', 'Sales', 'Development', 'Support', 'Design'];
}

export function calcFinance(data: WorkspaceData, fromDate?: string, toDate?: string) {
  const inRange = (d: string) => {
    if (!d) return !fromDate && !toDate;
    if (fromDate && d < fromDate) return false;
    if (toDate && d > toDate) return false;
    return true;
  };
  const open = data.leads.filter((l) => getStage(data, l.stageId).kind === 'open');
  const won = data.leads.filter((l) => isLeadWon(data, l));

  let quoteSharedVal = 0;
  let nearClosingVal = 0;
  let devInstallVal = 0;
  let activeRecurring = 0;
  let activeRecurringCount = 0;
  for (const l of data.leads) {
    const st = getStage(data, l.stageId);
    if (st.kind === 'lost') continue;
    const rv = Number(l.recurringValue) || 0;
    if (rv > 0) {
      activeRecurring += rv;
      activeRecurringCount += 1;
    }
    const nm = (st.name || '').toLowerCase();
    const tg = (st.tag || '').toLowerCase();
    if (tg === 'quote' || nm.includes('quotation') || nm.includes('quote')) {
      quoteSharedVal += l.value;
    } else if (nm.includes('near') || (nm.includes('closing') && st.kind === 'open')) {
      nearClosingVal += l.value;
    } else if (tg === 'install' || nm.includes('develop') || nm.includes('install')) {
      devInstallVal += l.value;
    }
  }
  const expectedTotal = quoteSharedVal + nearClosingVal + devInstallVal;

  const pipeline = open.reduce((s, l) => s + l.value, 0);
  const booked = won.reduce((s, l) => s + l.value, 0);
  const leadPayments = data.payments.filter((p) => !!p.leadId && inRange(p.date));
  const oneTimeRec = leadPayments.filter((p) => (p.paymentType || 'One-time') !== 'Recurring').reduce((s, p) => s + p.amount, 0);
  const recurringRec = leadPayments.filter((p) => p.paymentType === 'Recurring').reduce((s, p) => s + p.amount, 0);
  const rec = oneTimeRec + recurringRec;
  const filteredExpenses = data.expenses.filter((e) => inRange(e.date));
  const exp = filteredExpenses.reduce((s, e) => s + e.amount, 0);
  const out = Math.max(
    0,
    booked - won.reduce((s, l) => s + Math.min(paidForLead(data, l.id), l.value), 0)
  );
  const installs = data.leads.filter((l) => isLeadInstalled(data, l));
  const mBudget = data.channels.reduce((s, c) => s + c.budget, 0);
  const mSpent = data.channels.reduce((s, c) => s + c.spent, 0);
  const mLeads = data.channels.reduce((s, c) => s + c.leadsGenerated, 0);
  return {
    open,
    won,
    weighted: expectedTotal,
    expectedTotal,
    quoteSharedVal,
    nearClosingVal,
    devInstallVal,
    activeRecurring,
    activeRecurringCount,
    pipeline,
    booked,
    oneTimeRec,
    recurringRec,
    rec,
    exp,
    out,
    net: rec - exp,
    installs,
    mBudget,
    mSpent,
    mLeads,
  };
}

export function goalValue(data: WorkspaceData, g: Goal): number {
  const inPeriod = (d: string) => d >= g.startDate && d <= g.endDate;
  if (g.metric === 'revenue') return data.payments.filter((p) => inPeriod(p.date)).reduce((s, p) => s + p.amount, 0);
  if (g.metric === 'closings') return data.leads.filter((l) => isLeadWon(data, l)).length;
  if (g.metric === 'installs') return data.leads.filter((l) => isLeadInstalled(data, l)).length;
  if (g.metric === 'tasks') return data.tasks.filter((t) => t.status === 'done').length;
  return +g.manualAchieved || 0;
}

export function goalFmt(g: Goal, v: number, cur = 'Rs'): string {
  return g.metric === 'revenue' ? compactMoney(v, cur) : Math.round(v).toLocaleString('en-US');
}

export function goalInfo(data: WorkspaceData, g: Goal) {
  const v = goalValue(data, g);
  const p = g.target ? (v / g.target) * 100 : 0;
  const a = new Date(g.startDate + 'T12:00:00').getTime();
  const b = new Date(g.endDate + 'T12:00:00').getTime();
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const pace = b > a ? Math.max(0, Math.min(100, ((today.getTime() - a) / (b - a)) * 100)) : 50;
  return {
    v,
    p,
    pace,
    rem: Math.max(0, g.target - v),
    ok: p >= pace - 5,
    left: Math.max(0, daysDiff(g.endDate)),
  };
}

export function lastSixMonths(): [string, string][] {
  const today = new Date();
  const out: [string, string][] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    out.push([`${d.getFullYear()}-${pad2(d.getMonth() + 1)}`, d.toLocaleDateString('en-GB', { month: 'short' })]);
  }
  return out;
}
