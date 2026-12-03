export interface WorkspaceSettings {
  id: number;
  companyName: string;
  companyTagline?: string;
  companyAddress: string;
  companyPhone?: string;
  companyEmail?: string;
  companyWebsite?: string;
  companyTaxId?: string;
  companyLogo?: string;
  bankDetails?: string;
  defaultQuoteTerms?: string;
  currencySymbol: string;
  defaultUserId: string;
  nextQuoteNumber: number;
  nextProposalNumber: number;
  departments?: string;
  appLatestVersion?: string;
  appBuildNumber?: number;
  appReleaseNotes?: string;
  appUpdateMandatory?: boolean;
  appApkUrl?: string;
}

export type AccessLevel = 'none' | 'view' | 'full';

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  department?: string;
  color: string;
  email: string;
  username: string;
  systemRole: 'Admin' | 'Manager' | 'Member';
  isActive: boolean;
  lastLoginAt?: string | null;
  moduleAccess?: Record<string, AccessLevel>;
}

export interface Milestone {
  id: string;
  projectId: string;
  name: string;
  dueDate: string;
  done: boolean;
}

export interface Project {
  id: string;
  name: string;
  client: string;
  color: string;
  startDate: string;
  dueDate: string;
  members: string[];
  milestones: Milestone[];
}

export interface TaskSubtask {
  id: number;
  taskId: string;
  title: string;
  done: boolean;
  sortOrder: number;
}

export interface TaskLog {
  id: number;
  taskId: string;
  date: string;
  enteredById: string;
  forMemberId: string;
  progressPct: number;
  note: string;
}

export interface ProjectTask {
  id: string;
  projectId: string;
  title: string;
  assignedToId: string;
  status: 'todo' | 'doing' | 'review' | 'done';
  priority: 'High' | 'Medium' | 'Low';
  dueDate: string;
  progressPct: number;
  description: string;
  leadId?: string;
  clientName?: string;
  subtasks: TaskSubtask[];
  logs: TaskLog[];
}

export interface LeadStage {
  id: string;
  name: string;
  probability: number;
  kind: 'open' | 'won' | 'lost';
  color: string;
  tag: string;
  sortOrder: number;
}

export interface LeadActivity {
  id: number;
  leadId: string;
  date: string;
  text: string;
}

export interface Lead {
  id: string;
  contactName: string;
  company: string;
  value: number; // Installation / Implementation charges (One-time)
  recurringValue?: number; // Recurring revenue (counted while lead is not Lost)
  recurringCycle?: string; // Monthly, Quarterly, Yearly
  stageId: string;
  ownerId: string; // Assigned to
  createdById?: string; // Created by
  source: string;
  phone: string;
  email: string;
  createdDate: string;
  nextFollowUp: string;
  notes: string;
  installationDate?: string;
  sslAllotted?: boolean;
  sslDomain?: string;
  sslExpiryDate?: string;
  trialStartDate?: string;
  trialEndDate?: string;
  supportDate?: string;
  supportEndDate?: string;
  supportTimeFrom?: string;
  supportTimeTo?: string;
  devDueDate?: string;
  devAssignedToId?: string;
  devRequirements?: string;
  activities: LeadActivity[];
}

export interface Payment {
  id: string;
  leadId: string | null;
  amount: number;
  date: string;
  method: string;
  clientName: string;
  paymentType?: 'One-time' | 'Recurring';
  billingCycle?: string;
  billingMonth?: string;
  attachmentName?: string;
  attachmentData?: string;
}

export interface Expense {
  id: string;
  category: string;
  description: string;
  amount: number;
  date: string;
}

export interface MarketingChannel {
  id: string;
  name: string;
  budget: number;
  spent: number;
  leadsGenerated: number;
}

export interface QuotationItem {
  id?: number;
  quotationId?: string;
  description: string;
  quantity: number;
  rate: number;
  unit?: string;
  sortOrder?: number;
}

export interface Quotation {
  id: string;
  number: string;
  leadId: string;
  date: string;
  validUntil: string;
  status: 'Draft' | 'Sent' | 'Accepted' | 'Rejected';
  discountPct: number;
  taxPct: number;
  notes: string;
  items: QuotationItem[];
}

export interface Proposal {
  id: string;
  number: string;
  title: string;
  leadId: string;
  quotationId: string | null;
  status: 'Draft' | 'Sent' | 'Accepted' | 'Declined';
  date: string;
  summary: string;
  scope: string;
  timeline: string;
  terms: string;
}

export interface Goal {
  id: string;
  name: string;
  metric: 'revenue' | 'closings' | 'installs' | 'tasks' | 'manual';
  target: number;
  manualAchieved: number;
  startDate: string;
  endDate: string;
  color: string;
  ownerId: string;
}

export interface ActivityLog {
  id: number;
  date: string;
  text: string;
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  status: 'Active' | 'Draft' | 'Archived';
  tagline: string;
  description: string;
  features: string[];
  images: string[];
  videoUrl: string;
  createdDate: string;
}

export interface WorkspaceData {
  settings: WorkspaceSettings;
  team: TeamMember[];
  projects: Project[];
  tasks: ProjectTask[];
  stages: LeadStage[];
  leads: Lead[];
  payments: Payment[];
  expenses: Expense[];
  channels: MarketingChannel[];
  quotes: Quotation[];
  proposals: Proposal[];
  goals: Goal[];
  products: Product[];
  activity: ActivityLog[];
}
