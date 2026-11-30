import type {
  Expense,
  Goal,
  Lead,
  LeadStage,
  MarketingChannel,
  Payment,
  Product,
  Project,
  ProjectTask,
  Proposal,
  Quotation,
  TeamMember,
  WorkspaceData,
  WorkspaceSettings,
} from './types';
import { defaultModuleAccess } from './utils';

const STORE_KEY = 'zars-brain-web-store-v1';
const PASS_KEY = 'zars-brain-web-passes-v1';
const DEFAULT_ADMIN_PASS = 'welcome@13055.';

function defaultAdminUser(): TeamMember {
  return {
    id: 'u1',
    name: 'CEO',
    role: 'CEO',
    color: '#0071e3',
    email: 'ceo@zarstech.com',
    username: 'admin',
    systemRole: 'Admin',
    isActive: true,
    lastLoginAt: null,
    moduleAccess: defaultModuleAccess('Admin'),
  };
}

function normalizeMember(u: TeamMember): { member: TeamMember; changed: boolean } {
  let changed = false;
  const isDefaultAdmin = u.id === 'u1';
  const sysRole: TeamMember['systemRole'] =
    u.systemRole === 'Admin' || u.systemRole === 'Manager' || u.systemRole === 'Member'
      ? u.systemRole
      : isDefaultAdmin
      ? 'Admin'
      : 'Member';
  if (u.systemRole !== sysRole) changed = true;

  let username = (u.username || '').trim().toLowerCase();
  if (!username && isDefaultAdmin) {
    username = 'admin';
  }
  if (username !== u.username) changed = true;

  let email = (u.email || '').trim().toLowerCase();
  if (!email && isDefaultAdmin) {
    email = 'ceo@zarstech.com';
  }
  if (email !== u.email) changed = true;

  const isActive = typeof u.isActive === 'boolean' ? u.isActive : true;
  if (u.isActive !== isActive) changed = true;

  const expectedAccess =
    sysRole === 'Admin'
      ? defaultModuleAccess('Admin')
      : { ...defaultModuleAccess(sysRole), ...(u.moduleAccess || {}) };
  if (!u.moduleAccess || Object.keys(u.moduleAccess).length === 0) {
    changed = true;
  }

  return {
    member: {
      ...u,
      username,
      email,
      systemRole: sysRole,
      isActive,
      moduleAccess: expectedAccess,
    },
    changed,
  };
}

const uid = (p: string) => p + Math.random().toString(36).slice(2, 9);
const todayStr = () => new Date().toISOString().slice(0, 10);

function freshWorkspace(): WorkspaceData {
  return {
    settings: {
      id: 1,
      companyName: 'ZarsTech (Pvt) Ltd',
      companyAddress: 'Gulberg III, Lahore',
      currencySymbol: 'Rs',
      defaultUserId: 'u1',
      nextQuoteNumber: 1001,
      nextProposalNumber: 101,
    },
    team: [defaultAdminUser()],
    projects: [],
    tasks: [],
    stages: [
      { id: 's1', name: 'New lead', probability: 10, kind: 'open', color: '#8e8e93', tag: '', sortOrder: 0 },
      { id: 's2', name: 'Contacted', probability: 20, kind: 'open', color: '#30b0c7', tag: '', sortOrder: 1 },
      { id: 's3', name: 'Quotation shared', probability: 40, kind: 'open', color: '#5856d6', tag: 'quote', sortOrder: 2 },
      { id: 's4', name: 'Near closing', probability: 70, kind: 'open', color: '#ff9f0a', tag: '', sortOrder: 3 },
      { id: 's5', name: 'Closed won', probability: 100, kind: 'won', color: '#34c759', tag: 'won', sortOrder: 4 },
      { id: 's6', name: 'Installation done', probability: 100, kind: 'won', color: '#0a84ff', tag: 'install', sortOrder: 5 },
      { id: 's7', name: 'Payment received', probability: 100, kind: 'won', color: '#28a745', tag: 'paid', sortOrder: 6 },
      { id: 's8', name: 'Support', probability: 100, kind: 'won', color: '#af52de', tag: '', sortOrder: 7 },
      { id: 's9', name: 'Lost', probability: 0, kind: 'lost', color: '#ff3b30', tag: '', sortOrder: 8 },
    ],
    leads: [],
    payments: [],
    expenses: [],
    channels: [],
    quotes: [],
    proposals: [],
    goals: [],
    products: [],
    activity: [],
  };
}

function load(): WorkspaceData {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceData;
      if (parsed && Array.isArray(parsed.team) && Array.isArray(parsed.stages)) {
        let dirty = false;
        parsed.team = parsed.team.map((u) => {
          const res = normalizeMember(u);
          if (res.changed) dirty = true;
          return res.member;
        });
        const hasActiveAdmin = parsed.team.some((u) => u.systemRole === 'Admin' && u.isActive);
        const hasU1 = parsed.team.some((u) => u.id === 'u1');
        if (!hasActiveAdmin && !hasU1) {
          parsed.team.unshift(defaultAdminUser());
          dirty = true;
        }
        if (dirty) save(parsed);
        return parsed;
      }
    }
  } catch {
    /* ignore */
  }
  const init = freshWorkspace();
  save(init);
  return init;
}

function save(ws: WorkspaceData) {
  localStorage.setItem(STORE_KEY, JSON.stringify(ws));
}

function loadPasses(): Record<string, string> {
  try {
    const raw = localStorage.getItem(PASS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        if (typeof parsed.u1 !== 'string' || !parsed.u1) {
          parsed.u1 = DEFAULT_ADMIN_PASS;
          savePasses(parsed);
        }
        return parsed;
      }
    }
  } catch {
    /* ignore */
  }
  const init = { u1: DEFAULT_ADMIN_PASS };
  localStorage.setItem(PASS_KEY, JSON.stringify(init));
  return init;
}

function savePasses(p: Record<string, string>) {
  localStorage.setItem(PASS_KEY, JSON.stringify(p));
}

function addAct(ws: WorkspaceData, text: string) {
  ws.activity.unshift({ id: Date.now(), date: todayStr(), text, createdAt: new Date().toISOString() });
  ws.activity = ws.activity.slice(0, 40);
}

export const localBackend = {
  getWorkspace: async (): Promise<WorkspaceData> => load(),

  resetWorkspace: async (): Promise<WorkspaceData> => {
    const ws = freshWorkspace();
    save(ws);
    savePasses({ u1: 'welcome@13055.' });
    return ws;
  },

  updateSettings: async (s: WorkspaceSettings): Promise<WorkspaceSettings> => {
    const ws = load();
    ws.settings = { ...ws.settings, ...s };
    save(ws);
    return ws.settings;
  },

  // Auth
  login: async (usernameOrEmail: string, password: string): Promise<{ token: string; user: TeamMember }> => {
    const key = (usernameOrEmail || '').trim().toLowerCase();
    if (!key || !password) throw new Error('Username or email and password are required.');
    const ws = load();
    const passes = loadPasses();
    const user = ws.team.find(
      (u) =>
        (u.username || '').trim().toLowerCase() === key ||
        (Boolean(u.email?.trim()) && u.email.trim().toLowerCase() === key)
    );
    if (!user || passes[user.id] !== password) throw new Error('Invalid username or password.');
    if (!user.isActive) throw new Error('This account has been deactivated.');
    user.lastLoginAt = new Date().toISOString();
    save(ws);
    return { token: `local:${user.id}`, user };
  },

  me: async (token: string | null): Promise<TeamMember> => {
    if (!token || !token.startsWith('local:')) throw new Error('Not signed in.');
    const id = token.slice(6);
    const ws = load();
    const u = ws.team.find((x) => x.id === id && x.isActive);
    if (!u) throw new Error('Session expired.');
    return u;
  },

  logout: async () => {},

  changePassword: async (token: string | null, currentPassword: string, newPassword: string) => {
    if (!token?.startsWith('local:')) throw new Error('Not signed in.');
    const id = token.slice(6);
    const passes = loadPasses();
    if (passes[id] !== currentPassword) throw new Error('Current password is incorrect.');
    if (newPassword.length < 4) throw new Error('New password must be at least 4 characters.');
    passes[id] = newPassword;
    savePasses(passes);
    return { ok: true };
  },

  // Users
  createUser: async (u: {
    name: string;
    username: string;
    email: string;
    role: string;
    department?: string;
    systemRole: string;
    color: string;
    password: string;
    moduleAccess?: Record<string, string>;
  }): Promise<TeamMember> => {
    const ws = load();
    const uname = (u.username || '').trim().toLowerCase();
    const email = (u.email || '').trim().toLowerCase();
    if (!uname) throw new Error('Username is required.');
    if (!u.password || u.password.length < 4) throw new Error('Password must be at least 4 characters.');
    if (ws.team.some((x) => (x.username || '').trim().toLowerCase() === uname))
      throw new Error(`Username '${uname}' is already taken.`);
    if (email && ws.team.some((x) => (x.email || '').trim().toLowerCase() === email))
      throw new Error(`Email '${email}' is already in use.`);
    const sysRole = (u.systemRole || 'Member') as TeamMember['systemRole'];
    const member: TeamMember = {
      id: uid('u'),
      name: u.name.trim(),
      username: uname,
      email,
      role: u.role.trim() || 'Team member',
      department: u.department?.trim() || 'General',
      systemRole: sysRole,
      color: u.color || '#0071e3',
      isActive: true,
      moduleAccess:
        sysRole === 'Admin'
          ? defaultModuleAccess('Admin')
          : { ...defaultModuleAccess(sysRole), ...(u.moduleAccess as Record<string, 'none' | 'view' | 'full'>) },
    };
    ws.team.push(member);
    addAct(ws, `New user added: ${member.name} (${member.systemRole})`);
    save(ws);
    const passes = loadPasses();
    passes[member.id] = u.password;
    savePasses(passes);
    return member;
  },

  updateUser: async (
    id: string,
    u: {
      name: string;
      username: string;
      email: string;
      role: string;
      department?: string;
      systemRole: string;
      color: string;
      isActive: boolean;
      newPassword?: string;
      moduleAccess?: Record<string, string>;
    }
  ): Promise<TeamMember> => {
    const ws = load();
    const target = ws.team.find((x) => x.id === id);
    if (!target) throw new Error('User not found.');
    const uname = (u.username || '').trim().toLowerCase();
    const email = (u.email || '').trim().toLowerCase();
    if (!uname) throw new Error('Username is required.');
    if (ws.team.some((x) => x.id !== id && (x.username || '').trim().toLowerCase() === uname))
      throw new Error(`Username '${uname}' is already taken.`);
    if (email && ws.team.some((x) => x.id !== id && (x.email || '').trim().toLowerCase() === email))
      throw new Error(`Email '${email}' is already in use.`);
    if (u.newPassword && u.newPassword.length < 4)
      throw new Error('New password must be at least 4 characters.');
    if (target.systemRole === 'Admin' && (!u.isActive || u.systemRole !== 'Admin')) {
      if (!ws.team.some((x) => x.id !== id && x.systemRole === 'Admin' && x.isActive))
        throw new Error('At least one active Admin account is required.');
    }
    const sysRole = (u.systemRole || target.systemRole) as TeamMember['systemRole'];
    Object.assign(target, {
      name: u.name.trim(),
      username: uname,
      email,
      role: u.role.trim(),
      department: u.department?.trim() || target.department || 'General',
      systemRole: sysRole,
      color: u.color,
      isActive: u.isActive,
      moduleAccess:
        sysRole === 'Admin'
          ? defaultModuleAccess('Admin')
          : { ...defaultModuleAccess(sysRole), ...(u.moduleAccess as Record<string, 'none' | 'view' | 'full'>) },
    });
    save(ws);
    if (u.newPassword) {
      const passes = loadPasses();
      passes[id] = u.newPassword;
      savePasses(passes);
    }
    return target;
  },

  toggleUserActive: async (id: string): Promise<TeamMember> => {
    const ws = load();
    const target = ws.team.find((x) => x.id === id);
    if (!target) throw new Error('User not found.');
    if (target.isActive && target.systemRole === 'Admin') {
      if (!ws.team.some((x) => x.id !== id && x.systemRole === 'Admin' && x.isActive))
        throw new Error('Cannot deactivate the only active Admin.');
    }
    target.isActive = !target.isActive;
    save(ws);
    return target;
  },

  deleteUser: async (id: string) => {
    const ws = load();
    const target = ws.team.find((x) => x.id === id);
    if (!target) return;
    if (target.systemRole === 'Admin' && !ws.team.some((x) => x.id !== id && x.systemRole === 'Admin' && x.isActive))
      throw new Error('Cannot delete the only active Admin.');
    ws.team = ws.team.filter((x) => x.id !== id);
    save(ws);
    const passes = loadPasses();
    if (id in passes) {
      delete passes[id];
      savePasses(passes);
    }
  },

  // Projects & Tasks
  createProject: async (p: Partial<Project>): Promise<Project> => {
    const ws = load();
    const np: Project = {
      id: uid('p'),
      name: p.name || 'New Project',
      client: p.client || 'Internal',
      color: p.color || '#0a84ff',
      startDate: p.startDate || todayStr(),
      dueDate: p.dueDate || todayStr(),
      members: p.members || ['u1'],
      milestones: [],
    };
    ws.projects.push(np);
    addAct(ws, `Project created: ${np.name}`);
    save(ws);
    return np;
  },

  addMilestone: async (projectId: string, m: { name: string; dueDate: string }) => {
    const ws = load();
    const p = ws.projects.find((x) => x.id === projectId);
    if (!p) throw new Error('Project not found');
    const nm = { id: uid('m'), projectId, name: m.name, dueDate: m.dueDate, done: false };
    p.milestones.push(nm);
    save(ws);
    return nm;
  },

  toggleMilestone: async (id: string) => {
    const ws = load();
    for (const p of ws.projects) {
      const m = p.milestones.find((x) => x.id === id);
      if (m) {
        m.done = !m.done;
        if (m.done) addAct(ws, `Milestone reached: ${m.name}`);
        save(ws);
        return m;
      }
    }
    return null;
  },

  createTask: async (t: Partial<ProjectTask>): Promise<ProjectTask> => {
    const ws = load();
    const nt: ProjectTask = {
      id: uid('t'),
      projectId: t.projectId || ws.projects[0]?.id || '',
      title: t.title || 'New Task',
      assignedToId: t.assignedToId || 'u1',
      status: (t.status as ProjectTask['status']) || 'todo',
      priority: (t.priority as ProjectTask['priority']) || 'Medium',
      dueDate: t.dueDate || todayStr(),
      progressPct: t.status === 'done' ? 100 : Math.max(0, Math.min(100, Number(t.progressPct) || 0)),
      description: t.description || '',
      subtasks: [],
      logs: [],
    };
    ws.tasks.push(nt);
    addAct(ws, `Task created: ${nt.title}`);
    save(ws);
    return nt;
  },

  updateTask: async (id: string, t: ProjectTask): Promise<ProjectTask> => {
    const ws = load();
    const idx = ws.tasks.findIndex((x) => x.id === id);
    if (idx < 0) throw new Error('Task not found');
    const prev = ws.tasks[idx];
    ws.tasks[idx] = { ...prev, ...t };
    if (prev.status !== t.status) addAct(ws, `${t.title} moved to ${t.status}`);
    save(ws);
    return ws.tasks[idx];
  },

  deleteTask: async (id: string) => {
    const ws = load();
    ws.tasks = ws.tasks.filter((x) => x.id !== id);
    save(ws);
  },

  addSubtask: async (taskId: string, title: string) => {
    const ws = load();
    const t = ws.tasks.find((x) => x.id === taskId);
    if (!t) return null;
    const sub = { id: Date.now(), taskId, title, done: false, sortOrder: t.subtasks.length };
    t.subtasks.push(sub);
    save(ws);
    return sub;
  },

  toggleSubtask: async (id: number) => {
    const ws = load();
    for (const t of ws.tasks) {
      const s = t.subtasks.find((x) => x.id === id);
      if (s) {
        s.done = !s.done;
        save(ws);
        return s;
      }
    }
    return null;
  },

  deleteSubtask: async (id: number) => {
    const ws = load();
    for (const t of ws.tasks) t.subtasks = t.subtasks.filter((x) => x.id !== id);
    save(ws);
  },

  addTaskLog: async (
    taskId: string,
    dto: { enteredById: string; forMemberId: string; progressPct: number; note: string }
  ) => {
    const ws = load();
    const t = ws.tasks.find((x) => x.id === taskId);
    if (!t) return null;
    const pct = Math.max(0, Math.min(100, dto.progressPct));
    const log = { id: Date.now(), taskId, date: todayStr(), ...dto, progressPct: pct };
    t.logs.unshift(log);
    t.progressPct = pct;
    if (pct === 100) t.status = 'done';
    else if (t.status === 'todo' && pct > 0) t.status = 'doing';
    addAct(ws, `Updated ${t.title} to ${pct}%`);
    save(ws);
    return { task: t, log };
  },

  // Leads & Stages
  createLead: async (l: Partial<Lead>): Promise<Lead> => {
    const ws = load();
    const nl: Lead = {
      id: uid('l'),
      company: l.company || 'New Company',
      contactName: l.contactName || '',
      value: Number(l.value) || 0,
      recurringValue: Number(l.recurringValue) || 0,
      recurringCycle: l.recurringCycle || 'Monthly',
      stageId: l.stageId || ws.stages[0]?.id || 's1',
      ownerId: l.ownerId || 'u1',
      createdById: l.createdById || l.ownerId || 'u1',
      source: l.source || 'Referral',
      phone: l.phone || '',
      email: l.email || '',
      createdDate: todayStr(),
      nextFollowUp: l.nextFollowUp || '',
      notes: l.notes || '',
      activities: [
        {
          id: Date.now(),
          leadId: '',
          date: todayStr(),
          text: `Lead created by ${ws.team.find((u) => u.id === (l.createdById || l.ownerId || 'u1'))?.name || 'User'} from ${l.source || 'Referral'} · Assigned to ${ws.team.find((u) => u.id === (l.ownerId || 'u1'))?.name || 'User'}`,
        },
      ],
    };
    nl.activities[0].leadId = nl.id;
    ws.leads.push(nl);
    addAct(ws, `New lead: ${nl.company}`);
    save(ws);
    return nl;
  },

  updateLead: async (id: string, l: Lead): Promise<Lead> => {
    const ws = load();
    const idx = ws.leads.findIndex((x) => x.id === id);
    if (idx < 0) throw new Error('Lead not found');
    const prev = ws.leads[idx];
    ws.leads[idx] = { ...prev, ...l, createdById: prev.createdById || l.createdById || prev.ownerId };
    if (prev.stageId !== l.stageId) {
      const st = ws.stages.find((s) => s.id === l.stageId)?.name || l.stageId;
      ws.leads[idx].activities.unshift({ id: Date.now(), leadId: id, date: todayStr(), text: `Moved to ${st}` });
      addAct(ws, `${l.company} moved to ${st}`);
    }
    if (prev.ownerId !== l.ownerId) {
      const assignee = ws.team.find((u) => u.id === l.ownerId)?.name || l.ownerId;
      ws.leads[idx].activities.unshift({ id: Date.now() + 1, leadId: id, date: todayStr(), text: `Assigned to ${assignee}` });
      addAct(ws, `${l.company} assigned to ${assignee}`);
    }
    save(ws);
    return ws.leads[idx];
  },

  deleteLead: async (id: string) => {
    const ws = load();
    ws.leads = ws.leads.filter((x) => x.id !== id);
    save(ws);
  },

  addLeadNote: async (id: string, text: string) => {
    const ws = load();
    const l = ws.leads.find((x) => x.id === id);
    if (!l) return null;
    const act = { id: Date.now(), leadId: id, date: todayStr(), text };
    l.activities.unshift(act);
    save(ws);
    return act;
  },

  createStage: async (s: Partial<LeadStage>): Promise<LeadStage> => {
    const ws = load();
    const ns: LeadStage = {
      id: uid('s'),
      name: s.name || 'Stage',
      probability: Number(s.probability) || 50,
      kind: (s.kind as LeadStage['kind']) || 'open',
      color: s.color || '#0a84ff',
      tag: '',
      sortOrder: ws.stages.length,
    };
    ws.stages.push(ns);
    save(ws);
    return ns;
  },

  updateStage: async (id: string, s: LeadStage): Promise<LeadStage> => {
    const ws = load();
    const idx = ws.stages.findIndex((x) => x.id === id);
    if (idx >= 0) ws.stages[idx] = s;
    save(ws);
    return s;
  },

  reorderStages: async (stageIds: string[]): Promise<LeadStage[]> => {
    const ws = load();
    const order = new Map(stageIds.map((id, idx) => [id, idx]));
    ws.stages.sort((a, b) => {
      const ia = order.has(a.id) ? order.get(a.id)! : Number.MAX_SAFE_INTEGER;
      const ib = order.has(b.id) ? order.get(b.id)! : Number.MAX_SAFE_INTEGER;
      return ia - ib || (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
    });
    ws.stages.forEach((s, i) => (s.sortOrder = i));
    save(ws);
    return ws.stages;
  },

  deleteStage: async (id: string, force = false) => {
    const ws = load();
    const remaining = ws.stages
      .filter((s) => s.id !== id)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    if (remaining.length === 0) throw new Error('At least one pipeline stage is required.');
    const affected = ws.leads.filter((l) => l.stageId === id);
    if (affected.length > 0 && !force) {
      throw new Error(`Move its ${affected.length} lead(s) to another stage first.`);
    }
    if (affected.length > 0 && force) {
      const fallback = remaining[0];
      const baseId = Date.now();
      affected.forEach((l, idx) => {
        l.stageId = fallback.id;
        l.activities = l.activities || [];
        l.activities.unshift({
          id: baseId + idx,
          leadId: l.id,
          date: todayStr(),
          text: `Moved to ${fallback.name} (stage removed)`,
        });
      });
    }
    ws.stages = remaining;
    ws.stages.forEach((s, i) => (s.sortOrder = i));
    save(ws);
  },

  // Finance
  createPayment: async (p: Partial<Payment>): Promise<Payment> => {
    const ws = load();
    const np: Payment = {
      id: uid('y'),
      leadId: p.leadId || null,
      amount: Number(p.amount) || 0,
      date: p.date || todayStr(),
      method: p.method || 'Bank transfer',
      clientName: p.clientName || '',
      paymentType: p.paymentType || 'One-time',
      billingCycle: p.billingCycle || '',
      attachmentName: p.attachmentName || '',
      attachmentData: p.attachmentData || '',
    };
    ws.payments.push(np);
    addAct(ws, `Payment of ${ws.settings.currencySymbol} ${np.amount.toLocaleString()} received`);
    save(ws);
    return np;
  },

  deletePayment: async (id: string) => {
    const ws = load();
    ws.payments = ws.payments.filter((x) => x.id !== id);
    save(ws);
  },

  createExpense: async (e: Partial<Expense>): Promise<Expense> => {
    const ws = load();
    const ne: Expense = {
      id: uid('e'),
      category: e.category || 'Equipment',
      description: e.description || '',
      amount: Number(e.amount) || 0,
      date: e.date || todayStr(),
    };
    ws.expenses.push(ne);
    save(ws);
    return ne;
  },

  updateExpense: async (id: string, e: Expense): Promise<Expense> => {
    const ws = load();
    const idx = ws.expenses.findIndex((x) => x.id === id);
    if (idx >= 0) ws.expenses[idx] = e;
    save(ws);
    return e;
  },

  deleteExpense: async (id: string) => {
    const ws = load();
    ws.expenses = ws.expenses.filter((x) => x.id !== id);
    save(ws);
  },

  createChannel: async (c: Partial<MarketingChannel>): Promise<MarketingChannel> => {
    const ws = load();
    const nc: MarketingChannel = {
      id: uid('c'),
      name: c.name || 'Channel',
      budget: Number(c.budget) || 0,
      spent: Number(c.spent) || 0,
      leadsGenerated: Number(c.leadsGenerated) || 0,
    };
    ws.channels.push(nc);
    save(ws);
    return nc;
  },

  updateChannel: async (id: string, c: MarketingChannel): Promise<MarketingChannel> => {
    const ws = load();
    const idx = ws.channels.findIndex((x) => x.id === id);
    if (idx >= 0) ws.channels[idx] = c;
    save(ws);
    return c;
  },

  deleteChannel: async (id: string) => {
    const ws = load();
    ws.channels = ws.channels.filter((x) => x.id !== id);
    save(ws);
  },

  // Quotations & Proposals
  createQuotation: async (leadId?: string): Promise<Quotation> => {
    const ws = load();
    const q: Quotation = {
      id: uid('q'),
      number: `Q-${ws.settings.nextQuoteNumber++}`,
      leadId: leadId || ws.leads[0]?.id || '',
      date: todayStr(),
      validUntil: todayStr(),
      status: 'Draft',
      discountPct: 0,
      taxPct: 0,
      notes: '',
      items: [{ description: '', quantity: 1, rate: 0 }],
    };
    ws.quotes.push(q);
    save(ws);
    return q;
  },

  updateQuotation: async (id: string, q: Quotation): Promise<{ quotation: Quotation; stageMessage?: string }> => {
    const ws = load();
    const idx = ws.quotes.findIndex((x) => x.id === id);
    if (idx >= 0) ws.quotes[idx] = q;
    save(ws);
    return { quotation: q, stageMessage: undefined };
  },

  duplicateQuotation: async (id: string): Promise<Quotation> => {
    const ws = load();
    const orig = ws.quotes.find((x) => x.id === id);
    if (!orig) throw new Error('Quotation not found');
    const copy: Quotation = { ...JSON.parse(JSON.stringify(orig)), id: uid('q'), number: `Q-${ws.settings.nextQuoteNumber++}`, status: 'Draft', date: todayStr() };
    ws.quotes.push(copy);
    save(ws);
    return copy;
  },

  quotationToProposal: async (id: string): Promise<Proposal> => {
    const ws = load();
    const q = ws.quotes.find((x) => x.id === id);
    const p: Proposal = {
      id: uid('r'),
      number: `P-${ws.settings.nextProposalNumber++}`,
      title: 'Solution Proposal',
      leadId: q?.leadId || '',
      quotationId: q?.id || null,
      status: 'Draft',
      date: todayStr(),
      summary: '',
      scope: (q?.items || []).map((i) => i.description).filter(Boolean).join('\n'),
      timeline: '',
      terms: q?.notes || '',
    };
    ws.proposals.push(p);
    save(ws);
    return p;
  },

  deleteQuotation: async (id: string) => {
    const ws = load();
    ws.quotes = ws.quotes.filter((x) => x.id !== id);
    save(ws);
  },

  createProposal: async (leadId?: string): Promise<Proposal> => {
    const ws = load();
    const p: Proposal = {
      id: uid('r'),
      number: `P-${ws.settings.nextProposalNumber++}`,
      title: 'New Proposal',
      leadId: leadId || ws.leads[0]?.id || '',
      quotationId: null,
      status: 'Draft',
      date: todayStr(),
      summary: '',
      scope: '',
      timeline: '',
      terms: '',
    };
    ws.proposals.push(p);
    save(ws);
    return p;
  },

  updateProposal: async (id: string, p: Proposal): Promise<Proposal> => {
    const ws = load();
    const idx = ws.proposals.findIndex((x) => x.id === id);
    if (idx >= 0) ws.proposals[idx] = p;
    save(ws);
    return p;
  },

  deleteProposal: async (id: string) => {
    const ws = load();
    ws.proposals = ws.proposals.filter((x) => x.id !== id);
    save(ws);
  },

  // Goals
  createGoal: async (g: Partial<Goal>): Promise<Goal> => {
    const ws = load();
    const ng: Goal = {
      id: uid('g'),
      name: g.name || 'Goal',
      metric: (g.metric as Goal['metric']) || 'revenue',
      target: Number(g.target) || 0,
      manualAchieved: Number(g.manualAchieved) || 0,
      startDate: g.startDate || todayStr(),
      endDate: g.endDate || todayStr(),
      color: g.color || '#0a84ff',
      ownerId: g.ownerId || 'u1',
    };
    ws.goals.push(ng);
    save(ws);
    return ng;
  },

  updateGoal: async (id: string, g: Goal): Promise<Goal> => {
    const ws = load();
    const idx = ws.goals.findIndex((x) => x.id === id);
    if (idx >= 0) ws.goals[idx] = g;
    save(ws);
    return g;
  },

  deleteGoal: async (id: string) => {
    const ws = load();
    ws.goals = ws.goals.filter((x) => x.id !== id);
    save(ws);
  },

  // Products
  createProduct: async (p: Partial<Product>): Promise<Product> => {
    const ws = load();
    const np: Product = {
      id: uid('prd'),
      name: p.name || 'Software Product',
      category: p.category || 'POS Software',
      price: Number(p.price) || 0,
      status: (p.status as Product['status']) || 'Active',
      tagline: p.tagline || '',
      description: p.description || '',
      features: p.features || [],
      images: p.images || [],
      videoUrl: p.videoUrl || '',
      createdDate: todayStr(),
    };
    ws.products.push(np);
    addAct(ws, `Product added: ${np.name}`);
    save(ws);
    return np;
  },

  updateProduct: async (id: string, p: Product): Promise<Product> => {
    const ws = load();
    const idx = ws.products.findIndex((x) => x.id === id);
    if (idx >= 0) ws.products[idx] = p;
    save(ws);
    return p;
  },

  deleteProduct: async (id: string) => {
    const ws = load();
    ws.products = ws.products.filter((x) => x.id !== id);
    save(ws);
  },
};
