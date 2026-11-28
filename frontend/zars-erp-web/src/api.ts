import { localBackend } from './localBackend';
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
  const saved = localStorage.getItem(API_URL_KEY);
  if (saved) return saved;
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return 'http://localhost:5270';
  }
  return '';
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

const isLocalMode = () => !getApiBase();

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
  getWorkspace: () => (isLocalMode() ? localBackend.getWorkspace() : req<WorkspaceData>('/workspace')),
  resetWorkspace: () => (isLocalMode() ? localBackend.resetWorkspace() : req<WorkspaceData>('/workspace/reset', { method: 'POST' })),
  updateSettings: (s: WorkspaceSettings) =>
    isLocalMode() ? localBackend.updateSettings(s) : req<WorkspaceSettings>('/workspace/settings', { method: 'PUT', body: JSON.stringify(s) }),

  // Projects & Milestones
  createProject: (p: Partial<Project>) =>
    isLocalMode() ? localBackend.createProject(p) : req<Project>('/projects', { method: 'POST', body: JSON.stringify(p) }),
  addMilestone: (projectId: string, m: { name: string; dueDate: string }) =>
    isLocalMode() ? localBackend.addMilestone(projectId, m) : req('/projects/' + projectId + '/milestones', { method: 'POST', body: JSON.stringify(m) }),
  toggleMilestone: (id: string) =>
    isLocalMode() ? localBackend.toggleMilestone(id) : req(`/milestones/${id}/toggle`, { method: 'PATCH' }),

  // Tasks
  createTask: (t: Partial<ProjectTask>) =>
    isLocalMode() ? localBackend.createTask(t) : req<ProjectTask>('/tasks', { method: 'POST', body: JSON.stringify(t) }),
  updateTask: (id: string, t: ProjectTask) =>
    isLocalMode() ? localBackend.updateTask(id, t) : req<ProjectTask>(`/tasks/${id}`, { method: 'PUT', body: JSON.stringify(t) }),
  deleteTask: (id: string) =>
    isLocalMode() ? localBackend.deleteTask(id) : req<void>(`/tasks/${id}`, { method: 'DELETE' }),
  addSubtask: (taskId: string, title: string) =>
    isLocalMode() ? localBackend.addSubtask(taskId, title) : req(`/tasks/${taskId}/subtasks`, { method: 'POST', body: JSON.stringify({ title }) }),
  toggleSubtask: (id: number) =>
    isLocalMode() ? localBackend.toggleSubtask(id) : req(`/subtasks/${id}/toggle`, { method: 'PATCH' }),
  deleteSubtask: (id: number) =>
    isLocalMode() ? localBackend.deleteSubtask(id) : req<void>(`/subtasks/${id}`, { method: 'DELETE' }),
  addTaskLog: (taskId: string, dto: { enteredById: string; forMemberId: string; progressPct: number; note: string }) =>
    isLocalMode() ? localBackend.addTaskLog(taskId, dto) : req(`/tasks/${taskId}/logs`, { method: 'POST', body: JSON.stringify(dto) }),

  // Leads & Stages
  createLead: (l: Partial<Lead>) =>
    isLocalMode() ? localBackend.createLead(l) : req<Lead>('/leads', { method: 'POST', body: JSON.stringify(l) }),
  updateLead: (id: string, l: Lead) =>
    isLocalMode() ? localBackend.updateLead(id, l) : req<Lead>(`/leads/${id}`, { method: 'PUT', body: JSON.stringify(l) }),
  deleteLead: (id: string) =>
    isLocalMode() ? localBackend.deleteLead(id) : req<void>(`/leads/${id}`, { method: 'DELETE' }),
  addLeadNote: (id: string, text: string) =>
    isLocalMode() ? localBackend.addLeadNote(id, text) : req(`/leads/${id}/notes`, { method: 'POST', body: JSON.stringify({ text }) }),

  createStage: (s: Partial<LeadStage>) =>
    isLocalMode() ? localBackend.createStage(s) : req<LeadStage>('/stages', { method: 'POST', body: JSON.stringify(s) }),
  updateStage: (id: string, s: LeadStage) =>
    isLocalMode() ? localBackend.updateStage(id, s) : req<LeadStage>(`/stages/${id}`, { method: 'PUT', body: JSON.stringify(s) }),
  reorderStages: (stageIds: string[]) =>
    isLocalMode() ? localBackend.reorderStages(stageIds) : req<LeadStage[]>('/stages/reorder', { method: 'PUT', body: JSON.stringify({ stageIds }) }),
  deleteStage: (id: string) =>
    isLocalMode() ? localBackend.deleteStage(id) : req<void>(`/stages/${id}`, { method: 'DELETE' }),

  // Finance
  createPayment: (p: Partial<Payment>) =>
    isLocalMode() ? localBackend.createPayment(p) : req<Payment>('/payments', { method: 'POST', body: JSON.stringify(p) }),
  deletePayment: (id: string) =>
    isLocalMode() ? localBackend.deletePayment(id) : req<void>(`/payments/${id}`, { method: 'DELETE' }),

  createExpense: (e: Partial<Expense>) =>
    isLocalMode() ? localBackend.createExpense(e) : req<Expense>('/expenses', { method: 'POST', body: JSON.stringify(e) }),
  updateExpense: (id: string, e: Expense) =>
    isLocalMode() ? localBackend.updateExpense(id, e) : req<Expense>(`/expenses/${id}`, { method: 'PUT', body: JSON.stringify(e) }),
  deleteExpense: (id: string) =>
    isLocalMode() ? localBackend.deleteExpense(id) : req<void>(`/expenses/${id}`, { method: 'DELETE' }),

  createChannel: (c: Partial<MarketingChannel>) =>
    isLocalMode() ? localBackend.createChannel(c) : req<MarketingChannel>('/channels', { method: 'POST', body: JSON.stringify(c) }),
  updateChannel: (id: string, c: MarketingChannel) =>
    isLocalMode() ? localBackend.updateChannel(id, c) : req<MarketingChannel>(`/channels/${id}`, { method: 'PUT', body: JSON.stringify(c) }),
  deleteChannel: (id: string) =>
    isLocalMode() ? localBackend.deleteChannel(id) : req<void>(`/channels/${id}`, { method: 'DELETE' }),

  // Quotations & Proposals
  createQuotation: (leadId?: string) =>
    isLocalMode() ? localBackend.createQuotation(leadId) : req<Quotation>('/quotations', { method: 'POST', body: JSON.stringify({ leadId: leadId || null }) }),
  updateQuotation: (id: string, q: Quotation) =>
    isLocalMode()
      ? localBackend.updateQuotation(id, q)
      : req<{ quotation: Quotation; stageMessage?: string }>(`/quotations/${id}`, {
          method: 'PUT',
          body: JSON.stringify(q),
        }),
  duplicateQuotation: (id: string) =>
    isLocalMode() ? localBackend.duplicateQuotation(id) : req<Quotation>(`/quotations/${id}/duplicate`, { method: 'POST' }),
  quotationToProposal: (id: string) =>
    isLocalMode() ? localBackend.quotationToProposal(id) : req<Proposal>(`/quotations/${id}/to-proposal`, { method: 'POST' }),
  deleteQuotation: (id: string) =>
    isLocalMode() ? localBackend.deleteQuotation(id) : req<void>(`/quotations/${id}`, { method: 'DELETE' }),

  createProposal: (leadId?: string) =>
    isLocalMode() ? localBackend.createProposal(leadId) : req<Proposal>('/proposals', { method: 'POST', body: JSON.stringify({ leadId: leadId || null }) }),
  updateProposal: (id: string, p: Proposal) =>
    isLocalMode() ? localBackend.updateProposal(id, p) : req<Proposal>(`/proposals/${id}`, { method: 'PUT', body: JSON.stringify(p) }),
  deleteProposal: (id: string) =>
    isLocalMode() ? localBackend.deleteProposal(id) : req<void>(`/proposals/${id}`, { method: 'DELETE' }),

  // Goals
  createGoal: (g: Partial<Goal>) =>
    isLocalMode() ? localBackend.createGoal(g) : req<Goal>('/goals', { method: 'POST', body: JSON.stringify(g) }),
  updateGoal: (id: string, g: Goal) =>
    isLocalMode() ? localBackend.updateGoal(id, g) : req<Goal>(`/goals/${id}`, { method: 'PUT', body: JSON.stringify(g) }),
  deleteGoal: (id: string) =>
    isLocalMode() ? localBackend.deleteGoal(id) : req<void>(`/goals/${id}`, { method: 'DELETE' }),

  // Auth
  login: (usernameOrEmail: string, password: string) =>
    isLocalMode()
      ? localBackend.login(usernameOrEmail, password)
      : req<{ token: string; user: TeamMember }>('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ usernameOrEmail, password }),
        }),
  me: () => (isLocalMode() ? localBackend.me(getAuthToken()) : req<TeamMember>('/auth/me')),
  logout: () => (isLocalMode() ? localBackend.logout() : req<void>('/auth/logout', { method: 'POST' })),
  changePassword: (currentPassword: string, newPassword: string) =>
    isLocalMode()
      ? localBackend.changePassword(getAuthToken(), currentPassword, newPassword)
      : req<{ ok: boolean }>('/auth/change-password', {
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
  }) =>
    isLocalMode() ? localBackend.createUser(u) : req<TeamMember>('/users', { method: 'POST', body: JSON.stringify(u) }),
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
  ) =>
    isLocalMode() ? localBackend.updateUser(id, u) : req<TeamMember>(`/users/${id}`, { method: 'PUT', body: JSON.stringify(u) }),
  toggleUserActive: (id: string) =>
    isLocalMode() ? localBackend.toggleUserActive(id) : req<TeamMember>(`/users/${id}/toggle-active`, { method: 'PATCH' }),
  deleteUser: (id: string) =>
    isLocalMode() ? localBackend.deleteUser(id) : req<void>(`/users/${id}`, { method: 'DELETE' }),

  // Products Catalog
  createProduct: (p: Partial<Product>) =>
    isLocalMode() ? localBackend.createProduct(p) : req<Product>('/products', { method: 'POST', body: JSON.stringify(p) }),
  updateProduct: (id: string, p: Product) =>
    isLocalMode() ? localBackend.updateProduct(id, p) : req<Product>(`/products/${id}`, { method: 'PUT', body: JSON.stringify(p) }),
  deleteProduct: (id: string) =>
    isLocalMode() ? localBackend.deleteProduct(id) : req<void>(`/products/${id}`, { method: 'DELETE' }),
};
