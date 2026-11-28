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

const API_URL_KEY = 'zars-erp-api-url';
const TOKEN_KEY = 'zars-erp-auth-token';

export function getApiBase(): string {
  return localStorage.getItem(API_URL_KEY) || 'http://localhost:5270';
}

export function setApiBase(url: string) {
  const cleaned = url.trim().replace(/\/+$/, '');
  if (cleaned) localStorage.setItem(API_URL_KEY, cleaned);
  else localStorage.removeItem(API_URL_KEY);
}

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string | null, remember = true) {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  if (token) {
    (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
  }
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const res = await fetch(`${getApiBase()}/api${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers || {}),
    },
    ...init,
  });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error) msg = body.error;
    } catch {
      /* ignore */
    }
    throw new Error(msg);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  getWorkspace: () => req<WorkspaceData>('/workspace'),
  resetWorkspace: () => req<WorkspaceData>('/workspace/reset', { method: 'POST' }),
  updateSettings: (s: WorkspaceSettings) =>
    req<WorkspaceSettings>('/workspace/settings', { method: 'PUT', body: JSON.stringify(s) }),

  // Projects & Milestones
  createProject: (p: Partial<Project>) => req<Project>('/projects', { method: 'POST', body: JSON.stringify(p) }),
  addMilestone: (projectId: string, m: { name: string; dueDate: string }) =>
    req('/projects/' + projectId + '/milestones', { method: 'POST', body: JSON.stringify(m) }),
  toggleMilestone: (id: string) => req(`/milestones/${id}/toggle`, { method: 'PATCH' }),

  // Tasks
  createTask: (t: Partial<ProjectTask>) => req<ProjectTask>('/tasks', { method: 'POST', body: JSON.stringify(t) }),
  updateTask: (id: string, t: ProjectTask) =>
    req<ProjectTask>(`/tasks/${id}`, { method: 'PUT', body: JSON.stringify(t) }),
  deleteTask: (id: string) => req<void>(`/tasks/${id}`, { method: 'DELETE' }),
  addSubtask: (taskId: string, title: string) =>
    req(`/tasks/${taskId}/subtasks`, { method: 'POST', body: JSON.stringify({ title }) }),
  toggleSubtask: (id: number) => req(`/subtasks/${id}/toggle`, { method: 'PATCH' }),
  deleteSubtask: (id: number) => req<void>(`/subtasks/${id}`, { method: 'DELETE' }),
  addTaskLog: (taskId: string, dto: { enteredById: string; forMemberId: string; progressPct: number; note: string }) =>
    req(`/tasks/${taskId}/logs`, { method: 'POST', body: JSON.stringify(dto) }),

  // Leads & Stages
  createLead: (l: Partial<Lead>) => req<Lead>('/leads', { method: 'POST', body: JSON.stringify(l) }),
  updateLead: (id: string, l: Lead) => req<Lead>(`/leads/${id}`, { method: 'PUT', body: JSON.stringify(l) }),
  deleteLead: (id: string) => req<void>(`/leads/${id}`, { method: 'DELETE' }),
  addLeadNote: (id: string, text: string) =>
    req(`/leads/${id}/notes`, { method: 'POST', body: JSON.stringify({ text }) }),

  createStage: (s: Partial<LeadStage>) => req<LeadStage>('/stages', { method: 'POST', body: JSON.stringify(s) }),
  updateStage: (id: string, s: LeadStage) =>
    req<LeadStage>(`/stages/${id}`, { method: 'PUT', body: JSON.stringify(s) }),
  reorderStages: (stageIds: string[]) =>
    req<LeadStage[]>('/stages/reorder', { method: 'PUT', body: JSON.stringify({ stageIds }) }),
  deleteStage: (id: string) => req<void>(`/stages/${id}`, { method: 'DELETE' }),

  // Finance
  createPayment: (p: Partial<Payment>) => req<Payment>('/payments', { method: 'POST', body: JSON.stringify(p) }),
  deletePayment: (id: string) => req<void>(`/payments/${id}`, { method: 'DELETE' }),

  createExpense: (e: Partial<Expense>) => req<Expense>('/expenses', { method: 'POST', body: JSON.stringify(e) }),
  updateExpense: (id: string, e: Expense) =>
    req<Expense>(`/expenses/${id}`, { method: 'PUT', body: JSON.stringify(e) }),
  deleteExpense: (id: string) => req<void>(`/expenses/${id}`, { method: 'DELETE' }),

  createChannel: (c: Partial<MarketingChannel>) =>
    req<MarketingChannel>('/channels', { method: 'POST', body: JSON.stringify(c) }),
  updateChannel: (id: string, c: MarketingChannel) =>
    req<MarketingChannel>(`/channels/${id}`, { method: 'PUT', body: JSON.stringify(c) }),
  deleteChannel: (id: string) => req<void>(`/channels/${id}`, { method: 'DELETE' }),

  // Quotations & Proposals
  createQuotation: (leadId?: string) =>
    req<Quotation>('/quotations', { method: 'POST', body: JSON.stringify({ leadId: leadId || null }) }),
  updateQuotation: (id: string, q: Quotation) =>
    req<{ quotation: Quotation; stageMessage?: string }>(`/quotations/${id}`, {
      method: 'PUT',
      body: JSON.stringify(q),
    }),
  duplicateQuotation: (id: string) => req<Quotation>(`/quotations/${id}/duplicate`, { method: 'POST' }),
  quotationToProposal: (id: string) => req<Proposal>(`/quotations/${id}/to-proposal`, { method: 'POST' }),
  deleteQuotation: (id: string) => req<void>(`/quotations/${id}`, { method: 'DELETE' }),

  createProposal: (leadId?: string) =>
    req<Proposal>('/proposals', { method: 'POST', body: JSON.stringify({ leadId: leadId || null }) }),
  updateProposal: (id: string, p: Proposal) =>
    req<Proposal>(`/proposals/${id}`, { method: 'PUT', body: JSON.stringify(p) }),
  deleteProposal: (id: string) => req<void>(`/proposals/${id}`, { method: 'DELETE' }),

  // Goals
  createGoal: (g: Partial<Goal>) => req<Goal>('/goals', { method: 'POST', body: JSON.stringify(g) }),
  updateGoal: (id: string, g: Goal) => req<Goal>(`/goals/${id}`, { method: 'PUT', body: JSON.stringify(g) }),
  deleteGoal: (id: string) => req<void>(`/goals/${id}`, { method: 'DELETE' }),

  // Auth
  login: (usernameOrEmail: string, password: string) =>
    req<{ token: string; user: TeamMember }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ usernameOrEmail, password }),
    }),
  me: () => req<TeamMember>('/auth/me'),
  logout: () => req<void>('/auth/logout', { method: 'POST' }),
  changePassword: (currentPassword: string, newPassword: string) =>
    req<{ ok: boolean }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  // Users Management
  createUser: (u: {
    name: string;
    username: string;
    email: string;
    role: string;
    systemRole: string;
    color: string;
    password: string;
    moduleAccess?: Record<string, string>;
  }) => req<TeamMember>('/users', { method: 'POST', body: JSON.stringify(u) }),
  updateUser: (
    id: string,
    u: {
      name: string;
      username: string;
      email: string;
      role: string;
      systemRole: string;
      color: string;
      isActive: boolean;
      newPassword?: string;
      moduleAccess?: Record<string, string>;
    }
  ) => req<TeamMember>(`/users/${id}`, { method: 'PUT', body: JSON.stringify(u) }),
  toggleUserActive: (id: string) => req<TeamMember>(`/users/${id}/toggle-active`, { method: 'PATCH' }),
  deleteUser: (id: string) => req<void>(`/users/${id}`, { method: 'DELETE' }),

  // Products Catalog
  createProduct: (p: Partial<Product>) => req<Product>('/products', { method: 'POST', body: JSON.stringify(p) }),
  updateProduct: (id: string, p: Product) => req<Product>(`/products/${id}`, { method: 'PUT', body: JSON.stringify(p) }),
  deleteProduct: (id: string) => req<void>(`/products/${id}`, { method: 'DELETE' }),
};
