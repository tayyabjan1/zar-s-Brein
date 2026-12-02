import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { api, getApiBase, getAuthToken, setApiBase, setAuthToken } from './api';
import { Avatar } from './components/Charts';
import { FormSheet, type SheetConfig } from './components/FormSheet';
import { Icon } from './components/Icons';
import { InspectorDrawer } from './components/InspectorDrawer';
import { PaymentInvoiceModal } from './components/PaymentInvoiceModal';
import {
  type AppNotification,
  NotificationBanners,
  NotificationCenter,
  playNotifyChime,
  sendBrowserPush,
} from './components/Notifications';
import { Spotlight } from './components/Spotlight';
import type { Expense, Goal, Lead, MarketingChannel, Payment, ProjectTask, TeamMember, WorkspaceData } from './types';
import {
  calcFinance,
  canEditModule,
  canViewModule,
  compactMoney,
  EXP_CATS,
  getModuleAccess,
  getUser,
  GOAL_METRICS,
  paidForLead,
  relDate,
  SOURCES,
  STAGE_PALETTE,
  STATUS_LIST,
  todayIso,
} from './utils';
import { DashboardView } from './views/DashboardView';
import { CompanyProfileView } from './views/CompanyProfileView';
import { ProposalsView, QuotationsView } from './views/DocumentsView';
import { FinanceView } from './views/FinanceView';
import { GoalsView } from './views/GoalsView';
import { LeadsView } from './views/LeadsView';
import { LoginView } from './views/LoginView';
import { ProductsView } from './views/ProductsView';
import { ProjectsView } from './views/ProjectsView';
import { UsersView } from './views/UsersView';

const PAGES = [
  { id: 'dashboard', name: 'Dashboard', subs: [] as [string, string][] },
  {
    id: 'projects',
    name: 'Projects & tasks',
    subs: [
      ['overview', 'Overview'],
      ['board', 'Board'],
      ['list', 'List'],
      ['milestones', 'Milestones'],
      ['team', 'Team'],
    ] as [string, string][],
  },
  {
    id: 'leads',
    name: 'Leads',
    subs: [
      ['board', 'Board'],
      ['list', 'List'],
      ['stages', 'Stages'],
    ] as [string, string][],
  },
  {
    id: 'finance',
    name: 'Finance',
    subs: [
      ['overview', 'Overview'],
      ['income', 'Income'],
      ['expenses', 'Expenses'],
      ['marketing', 'Marketing'],
    ] as [string, string][],
  },
  {
    id: 'quotes',
    name: 'Quotations',
    subs: [
      ['all', 'All quotations'],
      ['edit', 'Builder'],
    ] as [string, string][],
  },
  {
    id: 'proposals',
    name: 'Proposals',
    subs: [
      ['all', 'All proposals'],
      ['edit', 'Editor'],
    ] as [string, string][],
  },
  {
    id: 'goals',
    name: 'Goals',
    subs: [
      ['overview', 'Overview'],
      ['all', 'All goals'],
    ] as [string, string][],
  },
  {
    id: 'products',
    name: 'Products',
    subs: [
      ['grid', 'Catalog'],
      ['list', 'List'],
    ] as [string, string][],
  },
  {
    id: 'users',
    name: 'Users',
    subs: [
      ['all', 'All users'],
      ['roles', 'Roles & access'],
    ] as [string, string][],
  },
  {
    id: 'company',
    name: 'Company Profile',
    subs: [] as [string, string][],
  },
];

function isPageAllowedForUser(user: TeamMember, pageId: string): boolean {
  if (pageId === 'company') return user.systemRole === 'Admin';
  return canViewModule(user, pageId);
}

function firstAllowedLanding(user: TeamMember): { page: string; sub: string } {
  const first = PAGES.find((p) => isPageAllowedForUser(user, p.id)) || PAGES[0];
  return { page: first.id, sub: first.subs[0]?.[0] || '' };
}

export default function App() {
  const [authChecked, setAuthChecked] = useState(false);
  const [currentUser, setCurrentUser] = useState<TeamMember | null>(null);
  const [data, setData] = useState<WorkspaceData | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [page, setPage] = useState('dashboard');
  const [sub, setSub] = useState('');
  const [projFilter, setProjFilter] = useState('all');
  const [selectedQuoteId, setSelectedQuoteId] = useState<string | null>(null);
  const [selectedPropId, setSelectedPropId] = useState<string | null>(null);
  const [openNewProductSignal, setOpenNewProductSignal] = useState(false);
  const [openNewUserSignal, setOpenNewUserSignal] = useState(false);

  const [drawer, setDrawer] = useState<{ kind: 'task' | 'lead'; id: string } | null>(null);
  const [sheet, setSheet] = useState<SheetConfig | null>(null);
  const [invoiceModal, setInvoiceModal] = useState<{ leadId: string; payment: Payment } | null>(null);
  const [spotOpen, setSpotOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [banners, setBanners] = useState<AppNotification[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(() => localStorage.getItem('zars-sound') !== 'off');
  const [pushPerm, setPushPerm] = useState<string>(() =>
    'Notification' in window ? Notification.permission : 'unsupported'
  );
  const lastActivityIdRef = useRef<number | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('zars-theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  const [updatingApp, setUpdatingApp] = useState(false);

  const handleAppUpdate = async () => {
    setUpdatingApp(true);
    try {
      const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
      const info = res.ok ? await res.json() : null;
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update()));
      }
      showToast(info?.version ? `Updating to Zar's Brain v${info.version}...` : 'Updating to latest version...');
      window.setTimeout(() => window.location.reload(), 650);
    } catch {
      window.location.reload();
    }
  };

  const toastTimer = useRef<number | null>(null);
  const segRef = useRef<HTMLElement>(null);
  const [pillStyle, setPillStyle] = useState<{ left: number; width: number }>({ left: 0, width: 0 });

  const classifyMessage = useCallback(
    (msg: string): { module: AppNotification['module']; title: string; color: string; page: string; sub?: string } => {
      const m = msg.toLowerCase();
      if (m.includes('closed won') || m.includes('deal marked') || m.includes('accepted'))
        return { module: 'Deal Closed', title: 'Deal Closed Won', color: '#34c759', page: 'leads', sub: 'board' };
      if (m.includes('lead') || m.includes('stage') || m.includes('quotation shared') || m.includes('near closing'))
        return { module: 'Leads', title: m.includes('added') || m.includes('new') ? 'New Lead Added' : 'Lead Pipeline Update', color: '#ff9f0a', page: 'leads', sub: 'board' };
      if (m.includes('payment') || m.includes('expense') || m.includes('channel'))
        return { module: 'Finance', title: m.includes('payment') ? 'Payment Update' : 'Finance Update', color: '#28b14c', page: 'finance', sub: 'overview' };
      if (m.includes('quotation') || m.includes('q-'))
        return { module: 'Quotations', title: 'Quotation Update', color: '#5856d6', page: 'quotes', sub: 'all' };
      if (m.includes('proposal') || m.includes('p-'))
        return { module: 'Proposals', title: 'Proposal Update', color: '#ff9f0a', page: 'proposals', sub: 'all' };
      if (m.includes('goal'))
        return { module: 'Goals', title: 'Goal Update', color: '#ff2d55', page: 'goals', sub: 'overview' };
      if (m.includes('product'))
        return { module: 'Products', title: 'Software Product Update', color: '#30b0c7', page: 'products', sub: 'grid' };
      if (m.includes('user') || m.includes('password'))
        return { module: 'Users', title: 'User & Access Update', color: '#0071e3', page: 'users', sub: 'all' };
      return { module: 'Tasks', title: 'Projects & Tasks Update', color: '#0a84ff', page: 'projects', sub: 'board' };
    },
    []
  );

  const pushNotification = useCallback(
    (
      body: string,
      override?: { module: AppNotification['module']; title: string; color: string; page: string; sub?: string }
    ) => {
      const meta = override || classifyMessage(body);
      const item: AppNotification = {
        id: 'n' + Date.now() + Math.random().toString(36).slice(2, 6),
        module: meta.module,
        title: meta.title,
        body,
        color: meta.color,
        page: meta.page,
        sub: meta.sub,
        time: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
        read: false,
      };
      setNotifications((prev) => [item, ...prev].slice(0, 35));
      setBanners((prev) => [item, ...prev].slice(0, 3));
      if (soundOn) playNotifyChime();
      sendBrowserPush(`${meta.title} · Zar's Brain`, body);
      window.setTimeout(() => {
        setBanners((prev) => prev.filter((b) => b.id !== item.id));
      }, 4800);
    },
    [classifyMessage, soundOn]
  );

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 3200);
  }, []);

  const refresh = useCallback(
    async (msg?: string) => {
      try {
        const ws = await api.getWorkspace();
        setData(ws);
        setLoadErr(null);
        const topAct = ws.activity?.[0];
        if (topAct) lastActivityIdRef.current = topAct.id;
        if (msg) pushNotification(msg);
      } catch (err) {
        setLoadErr((err as Error).message || "Cannot connect to Zar's Brain API");
      }
    },
    [pushNotification]
  );

  // Check saved session token on boot
  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setAuthChecked(true);
      return;
    }
    api
      .me()
      .then((u) => {
        const landing = firstAllowedLanding(u);
        setPage(landing.page);
        setSub(landing.sub);
        setCurrentUser(u);
      })
      .catch(() => {
        setAuthToken(null);
        setCurrentUser(null);
      })
      .finally(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    if (currentUser) {
      refresh();
    }
  }, [currentUser, refresh]);

  // Keep page & sub aligned with the live user's allowed modules
  useEffect(() => {
    if (!currentUser) return;
    const liveMe = data?.team.find((u) => u.id === currentUser.id) || currentUser;
    const allowed = PAGES.filter((p) => isPageAllowedForUser(liveMe, p.id));
    if (allowed.length === 0) return;
    const matched = allowed.find((p) => p.id === page);
    if (!matched) {
      setPage(allowed[0].id);
      setSub(allowed[0].subs[0]?.[0] || '');
    } else if (matched.subs.length > 0 && !matched.subs.some((s) => s[0] === sub)) {
      setSub(matched.subs[0][0]);
    }
  }, [currentUser, data, page, sub]);

  // Live background sync poll for cross-device push notifications (every 10s)
  useEffect(() => {
    if (!currentUser) return;
    const timer = window.setInterval(async () => {
      try {
        const ws = await api.getWorkspace();
        const topAct = ws.activity?.[0];
        if (topAct && lastActivityIdRef.current !== null && topAct.id > lastActivityIdRef.current) {
          const fresh = ws.activity.filter((a) => a.id > (lastActivityIdRef.current || 0)).reverse();
          lastActivityIdRef.current = topAct.id;
          setData(ws);
          fresh.slice(0, 2).forEach((a) => pushNotification(a.text));
        }
      } catch {
        /* ignore transient poll error */
      }
    }, 10000);
    return () => window.clearInterval(timer);
  }, [currentUser, pushNotification]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    localStorage.setItem('zars-theme', theme);
  }, [theme]);

  // Keyboard shortcuts (Ctrl+K / Cmd+K for Spotlight, Escape to close overlays)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSpotOpen((o) => !o);
      } else if (e.key === 'Escape') {
        if (spotOpen) setSpotOpen(false);
        else if (sheet) setSheet(null);
        else if (drawer) setDrawer(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [spotOpen, sheet, drawer]);

  const navigate = useCallback((nextPage: string, nextSub?: string) => {
    const p = PAGES.find((x) => x.id === nextPage) || PAGES[0];
    setPage(p.id);
    setSub(nextSub && p.subs.some((s) => s[0] === nextSub) ? nextSub : p.subs[0]?.[0] || '');
  }, []);

  useLayoutEffect(() => {
    const seg = segRef.current;
    if (!seg) return;
    const active = seg.querySelector<HTMLButtonElement>('button.on');
    if (active) setPillStyle({ left: active.offsetLeft, width: active.offsetWidth });
  }, [page, sub, data]);

  if (!authChecked) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', height: '100vh', padding: 24 }}>
        <div className="card" style={{ maxWidth: 360, textAlign: 'center', padding: 32 }}>
          <img
            src="/zarstech-logo.png"
            alt="ZarsTech"
            className="logo-adaptive"
            style={{ width: 64, height: 64, objectFit: 'contain', marginBottom: 14 }}
          />
          <h2 style={{ margin: '0 0 8px' }}>Zar's Brain</h2>
          <p className="muted">Checking session...</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LoginView
        onSuccess={(user) => {
          const landing = firstAllowedLanding(user);
          setData(null);
          setLoadErr(null);
          setPage(landing.page);
          setSub(landing.sub);
          setCurrentUser(user);
          showToast(`Welcome back, ${user.name.split(' ')[0]}`);
        }}
      />
    );
  }

  if (!data) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', height: '100vh', padding: 24 }}>
        <div className="card" style={{ maxWidth: 420, textAlign: 'center', padding: 32 }}>
          <img
            src="/zarstech-logo.png"
            alt="ZarsTech"
            className="logo-adaptive"
            style={{ width: 64, height: 64, objectFit: 'contain', marginBottom: 14 }}
          />
          <h2 style={{ margin: '0 0 8px' }}>Zar's Brain</h2>
          {loadErr ? (
            <>
              <p className="muted" style={{ marginBottom: 16 }}>
                Connecting to backend ({getApiBase() || 'standalone'})... {loadErr}
              </p>
              <div className="row" style={{ justifyContent: 'center', gap: 10 }}>
                <button className="btn pri" onClick={() => refresh()}>
                  Retry connection
                </button>
                <button
                  className="btn"
                  onClick={() => {
                    setAuthToken(null);
                    setCurrentUser(null);
                    setData(null);
                    setLoadErr(null);
                    setPage('dashboard');
                    setSub('');
                  }}
                >
                  Sign out
                </button>
              </div>
            </>
          ) : (
            <p className="muted">Starting workspace...</p>
          )}
        </div>
      </div>
    );
  }

  const cur = data.settings.currencySymbol || 'Rs';
  const me = data.team.find((u) => u.id === currentUser.id) || currentUser;
  const visiblePages = PAGES.filter((p) => isPageAllowedForUser(me, p.id));
  const activePage = visiblePages.some((p) => p.id === page) ? page : visiblePages[0]?.id || 'dashboard';
  const f = calcFinance(data);
  const currentPage = PAGES.find((p) => p.id === activePage) || PAGES[0];
  const activeSub = currentPage.subs.some((s) => s[0] === sub) ? sub : currentPage.subs[0]?.[0] || '';
  const canEditCurrent = activePage === 'company' ? me.systemRole === 'Admin' : canEditModule(me, activePage);
  const currentAccess = activePage === 'company' ? (me.systemRole === 'Admin' ? 'full' : 'none') : getModuleAccess(me, activePage);

  const teamOpts: [string, string][] = data.team.map((u) => [u.id, u.name]);
  const projOpts: [string, string][] = data.projects.map((p) => [p.id, p.name]);
  const stageOpts: [string, string][] = data.stages.map((s) => [s.id, s.name]);

  // --- Form Sheet openers ---
  const openNewTask = (defaultStatus?: string) =>
    setSheet({
      title: 'New task',
      fields: [
        { k: 'title', label: 'Task', req: true, full: true },
        { k: 'projectId', label: 'Project', type: 'select', opts: projOpts },
        { k: 'assignedToId', label: 'Assign to', type: 'select', opts: teamOpts },
        { k: 'status', label: 'Status', type: 'select', opts: STATUS_LIST.map((s) => [s[0], s[1]]) },
        { k: 'priority', label: 'Priority', type: 'select', opts: ['High', 'Medium', 'Low'] },
        { k: 'dueDate', label: 'Due date', type: 'date' },
        { k: 'progressPct', label: 'Progress %', type: 'number' },
        { k: 'description', label: 'Description', type: 'textarea', full: true },
      ],
      initial: {
        status: defaultStatus || 'todo',
        priority: 'Medium',
        dueDate: relDate(7),
        progressPct: 0,
        projectId: projFilter !== 'all' ? projFilter : data.projects[0]?.id || '',
        assignedToId: me.id,
      },
      onSave: async (v) => {
        await api.createTask(v as unknown as Partial<ProjectTask>);
        await refresh('Task created');
      },
    });

  const openNewProject = () =>
    setSheet({
      title: 'New project',
      fields: [
        { k: 'name', label: 'Project name', req: true, full: true },
        { k: 'client', label: 'Client' },
        {
          k: 'color',
          label: 'Colour',
          type: 'select',
          opts: [
            ['#0a84ff', 'Blue'],
            ['#34c759', 'Green'],
            ['#ff9f0a', 'Orange'],
            ['#af52de', 'Purple'],
            ['#ff2d55', 'Pink'],
            ['#30b0c7', 'Teal'],
          ],
        },
        { k: 'startDate', label: 'Start', type: 'date' },
        { k: 'dueDate', label: 'Due', type: 'date' },
        { k: 'lead', label: 'Project lead', type: 'select', opts: teamOpts },
      ],
      initial: { startDate: todayIso(), dueDate: relDate(60), client: 'Internal', color: '#0a84ff', lead: me.id },
      onSave: async (v) => {
        await api.createProject({
          name: String(v.name),
          client: String(v.client),
          color: String(v.color),
          startDate: String(v.startDate),
          dueDate: String(v.dueDate),
          members: [String(v.lead)],
        });
        await refresh('Project created');
      },
    });

  const openNewMilestone = (projectId: string) =>
    setSheet({
      title: 'New milestone',
      fields: [
        { k: 'name', label: 'Milestone', req: true, full: true },
        { k: 'dueDate', label: 'Due date', type: 'date' },
      ],
      initial: { dueDate: relDate(14) },
      onSave: async (v) => {
        await api.addMilestone(projectId, { name: String(v.name), dueDate: String(v.dueDate) });
        await refresh('Milestone added');
      },
    });

  const openLogFor = (task: ProjectTask) =>
    setSheet({
      title: 'Log update',
      note: task.title,
      okLabel: 'Log update',
      fields: [
        { k: 'forMemberId', label: 'On behalf of', type: 'select', opts: teamOpts },
        { k: 'progressPct', label: 'Progress %', type: 'number' },
        { k: 'note', label: 'Note', type: 'textarea', full: true },
      ],
      initial: { forMemberId: task.assignedToId, progressPct: task.progressPct, note: '' },
      onSave: async (v) => {
        await api.addTaskLog(task.id, {
          enteredById: me.id,
          forMemberId: String(v.forMemberId),
          progressPct: Number(v.progressPct) || 0,
          note: String(v.note),
        });
        await refresh(`Logged for ${getUser(data, String(v.forMemberId)).name}`);
      },
    });

  const openNewLead = (stageId?: string) =>
    setSheet({
      title: 'New lead',
      fields: [
        { k: 'company', label: 'Company', req: true },
        { k: 'contactName', label: 'Contact person', req: true },
        { k: 'value', label: `Installation / Implementation (${cur} · One-time)`, type: 'number' },
        { k: 'recurringValue', label: `Recurring revenue (${cur})`, type: 'number' },
        {
          k: 'recurringCycle',
          label: 'Recurring cycle',
          type: 'select',
          opts: [
            ['Monthly', 'Monthly'],
            ['Quarterly', 'Quarterly'],
            ['Yearly', 'Yearly'],
          ],
        },
        { k: 'stageId', label: 'Stage', type: 'select', opts: stageOpts },
        { k: 'ownerId', label: 'Assigned to', type: 'select', opts: teamOpts },
        { k: 'source', label: 'Source', type: 'select', opts: SOURCES },
        { k: 'phone', label: 'Phone' },
        { k: 'email', label: 'Email', type: 'email' },
        { k: 'nextFollowUp', label: 'Next follow-up', type: 'date' },
      ],
      initial: {
        stageId: stageId || data.stages[0]?.id || '',
        ownerId: data.team.find((u) => u.role.toLowerCase().includes('sales'))?.id || me.id,
        source: 'Referral',
        value: 0,
        recurringValue: 0,
        recurringCycle: 'Monthly',
        nextFollowUp: relDate(2),
      },
      onSave: async (v) => {
        await api.createLead({ ...v, createdById: me.id });
        await refresh('Lead added');
      },
    });

  const openNewStage = () =>
    setSheet({
      title: 'New stage',
      fields: [
        { k: 'name', label: 'Stage name', req: true, full: true },
        { k: 'probability', label: 'Win probability %', type: 'number' },
        {
          k: 'kind',
          label: 'Type',
          type: 'select',
          opts: [
            ['open', 'Open'],
            ['won', 'Won'],
            ['lost', 'Lost'],
          ],
        },
      ],
      initial: { probability: 50, kind: 'open' },
      onSave: async (v) => {
        await api.createStage({
          name: String(v.name),
          probability: Number(v.probability) || 0,
          kind: String(v.kind) as 'open' | 'won' | 'lost',
          color: STAGE_PALETTE[data.stages.length % STAGE_PALETTE.length],
        });
        await refresh('Stage added');
      },
    });

  const handleMoveLeadStage = async (lead: Lead, targetStageId: string) => {
    if (lead.stageId === targetStageId) return;
    const target = data.stages.find((s) => s.id === targetStageId);
    const nameLower = (target?.name || '').toLowerCase();

    // 7. Shift to Development -> ask for Due Date, Developer (from Development dept), Requirements -> auto-create Task
    if (nameLower.includes('develop') || /\bdev\b/.test(nameLower)) {
      const devUsers = data.team.filter((u) => (u.department || '').toLowerCase().includes('dev'));
      const devPool = devUsers.length > 0 ? devUsers : data.team;
      const devOpts: [string, string][] = devPool.map((u) => [
        u.id,
        `${u.name}${u.department ? ` (${u.department})` : ''}`,
      ]);
      setSheet({
        title: `Shift ${lead.company} to ${target?.name || 'Development'}`,
        note: 'A development task with client name & requirements will be automatically created for the assigned developer.',
        okLabel: 'Shift & Create Task',
        fields: [
          { k: 'devDueDate', label: 'Development due date', type: 'date', req: true },
          { k: 'devAssignedToId', label: 'Assign developer', type: 'select', opts: devOpts, req: true },
          { k: 'devRequirements', label: 'Development requirements (Description)', type: 'textarea', req: true, full: true },
        ],
        initial: {
          devDueDate: lead.devDueDate || relDate(7),
          devAssignedToId: lead.devAssignedToId || devPool[0]?.id || me.id,
          devRequirements: lead.devRequirements || lead.notes || '',
        },
        onSave: async (v) => {
          const dueDate = String(v.devDueDate || relDate(7));
          const devId = String(v.devAssignedToId || devPool[0]?.id || me.id);
          const reqs = String(v.devRequirements || '').trim();
          await api.updateLead(lead.id, {
            ...lead,
            stageId: targetStageId,
            devDueDate: dueDate,
            devAssignedToId: devId,
            devRequirements: reqs,
          });
          // Ensure a "Client Developments" project exists
          let devProj = data.projects.find((p) => p.name.toLowerCase().includes('client development'));
          if (!devProj) {
            devProj = await api.createProject({
              name: 'Client Developments',
              client: 'ZarsTech Clients',
              color: '#0a84ff',
              startDate: todayIso(),
              dueDate: relDate(90),
              members: [devId],
            });
          }
          await api.createTask({
            projectId: devProj.id,
            title: `${lead.company} — Development`,
            assignedToId: devId,
            status: 'todo',
            priority: 'High',
            dueDate,
            description: `Client: ${lead.company} (${lead.contactName || 'Contact'})\nRequirements:\n${reqs}`,
            leadId: lead.id,
            clientName: lead.company,
          });
          const devName = getUser(data, devId).name;
          await api.addLeadNote(lead.id, `Development task assigned to ${devName} (Due: ${dueDate})`);
          await refresh(`Shifted to ${target?.name} & task assigned to ${devName}`);
        },
      });
      return;
    }

    // 8a. Shift to Trial -> ask for Trial Period From - To
    if (nameLower.includes('trial') || nameLower.includes('trail')) {
      setSheet({
        title: `Shift ${lead.company} to ${target?.name || 'Trial'}`,
        okLabel: 'Save Trial Period',
        fields: [
          { k: 'trialStartDate', label: 'Trial period from', type: 'date', req: true },
          { k: 'trialEndDate', label: 'Trial period to', type: 'date', req: true },
        ],
        initial: {
          trialStartDate: lead.trialStartDate || todayIso(),
          trialEndDate: lead.trialEndDate || relDate(14),
        },
        onSave: async (v) => {
          const from = String(v.trialStartDate || todayIso());
          const to = String(v.trialEndDate || relDate(14));
          await api.updateLead(lead.id, {
            ...lead,
            stageId: targetStageId,
            trialStartDate: from,
            trialEndDate: to,
          });
          await api.addLeadNote(lead.id, `Trial period set: ${from} to ${to}`);
          await refresh(`Shifted to ${target?.name} (${from} – ${to})`);
        },
      });
      return;
    }

    // 8b. Shift to Support -> ask for Support Start Date & End Date
    if (nameLower.includes('support')) {
      setSheet({
        title: `Shift ${lead.company} to ${target?.name || 'Support'}`,
        okLabel: 'Save Support Dates',
        fields: [
          { k: 'supportDate', label: 'Support start date', type: 'date', req: true },
          { k: 'supportEndDate', label: 'Support end date', type: 'date', req: true },
        ],
        initial: {
          supportDate: lead.supportDate || todayIso(),
          supportEndDate: lead.supportEndDate || relDate(30),
        },
        onSave: async (v) => {
          const sStart = String(v.supportDate || todayIso());
          const sEnd = String(v.supportEndDate || '');
          await api.updateLead(lead.id, {
            ...lead,
            stageId: targetStageId,
            supportDate: sStart,
            supportEndDate: sEnd,
          });
          await api.addLeadNote(lead.id, `Support period: ${sStart} to ${sEnd}`);
          await refresh(`Shifted to ${target?.name}`);
        },
      });
      return;
    }

    await api.updateLead(lead.id, { ...lead, stageId: targetStageId });
    await refresh(`Moved to ${target?.name || 'stage'}`);
  };

  const openLeadReminder = (lead: Lead) => {
    const cleanPhone = (lead.phone || '').replace(/[^\d+]/g, '');
    const defaultMsg = `Assalam-o-Alaikum ${lead.contactName || lead.company},\nThis is a friendly follow-up reminder from ${data.settings.companyName || 'ZarsTech'} regarding ${lead.company}.${lead.nextFollowUp ? `\nScheduled follow-up: ${lead.nextFollowUp}` : ''}${lead.installationDate ? `\nInstallation date: ${lead.installationDate}` : ''}`;
    setSheet({
      title: `Send Reminder — ${lead.company}`,
      okLabel: cleanPhone ? 'Open WhatsApp & Log' : 'Copy & Log Reminder',
      fields: [
        { k: 'channel', label: 'Send via', type: 'select', opts: [['whatsapp', 'WhatsApp'], ['copy', 'Copy message only']], full: true },
        { k: 'message', label: 'Reminder message', type: 'textarea', req: true, full: true },
      ],
      initial: {
        channel: cleanPhone ? 'whatsapp' : 'copy',
        message: defaultMsg,
      },
      onSave: async (v) => {
        const msg = String(v.message || '').trim();
        if (String(v.channel) === 'whatsapp') {
          const url = `https://wa.me/${cleanPhone.replace(/^\+/, '')}?text=${encodeURIComponent(msg)}`;
          window.open(url, '_blank', 'noopener,noreferrer');
        } else {
          try {
            await navigator.clipboard.writeText(msg);
          } catch {
            /* ignore */
          }
        }
        await api.addLeadNote(lead.id, `Reminder sent (${String(v.channel) === 'whatsapp' ? 'WhatsApp' : 'Copied'}): ${msg.slice(0, 90)}`);
        await refresh('Reminder logged');
      },
    });
  };

  const openNewPayment = (
    leadId?: string,
    preset?: { paymentType?: 'One-time' | 'Recurring'; billingCycle?: string; billingMonth?: string; amount?: number }
  ) => {
    if (!data.leads.length) {
      showToast('Add a lead first — payments can only be recorded for leads.');
      return;
    }
    const targetLeadId = leadId || data.leads[0]?.id || '';
    const l = data.leads.find((x) => x.id === targetLeadId) || null;
    const defaultType = preset?.paymentType || 'One-time';
    setSheet({
      title: 'Record lead payment',
      fields: [
        {
          k: 'leadId',
          label: 'Lead / Client',
          type: 'select',
          req: true,
          opts: data.leads.map((x): [string, string] => [x.id, x.company]),
          full: true,
        },
        { k: 'amount', label: `Amount (${cur})`, type: 'number', req: true },
        { k: 'date', label: 'Date', type: 'date' },
        { k: 'paymentType', label: 'Revenue type', type: 'select', opts: ['One-time', 'Recurring'] },
        { k: 'billingCycle', label: 'Recurring cycle', type: 'select', opts: [['', 'None (One-time)'], ['Monthly', 'Monthly'], ['Quarterly', 'Quarterly'], ['Yearly', 'Yearly']] },
        { k: 'billingMonth', label: 'Billing month (for Monthly Hisab, e.g. 2026-11)' },
        { k: 'method', label: 'Method', type: 'select', opts: ['Bank transfer', 'Cheque', 'Cash', 'Card'] },
        { k: 'attachmentData', label: 'Payment receipt / attachment (Image or PDF)', type: 'file', accept: 'image/*,.pdf', full: true },
      ],
      initial: {
        leadId: targetLeadId,
        date: todayIso(),
        amount: preset?.amount ?? (l ? Math.max(0, l.value - paidForLead(data, l.id)) : 0),
        paymentType: defaultType,
        billingCycle: preset?.billingCycle ?? (defaultType === 'Recurring' ? 'Monthly' : ''),
        billingMonth: preset?.billingMonth ?? (defaultType === 'Recurring' ? todayIso().slice(0, 7) : ''),
        method: 'Bank transfer',
        attachmentData: '',
        attachmentDataName: '',
      },
      onSave: async (v) => {
        if (!String(v.leadId)) {
          showToast('Select a lead to record payment.');
          return;
        }
        if (!Number(v.amount)) {
          showToast('Enter an amount greater than zero');
          return;
        }
        const pType = String(v.paymentType) === 'Recurring' ? 'Recurring' : 'One-time';
        const dt = String(v.date) || todayIso();
        const created = await api.createPayment({
          leadId: String(v.leadId),
          amount: Number(v.amount),
          date: dt,
          paymentType: pType,
          billingCycle: pType === 'Recurring' ? String(v.billingCycle || 'Monthly') : '',
          billingMonth: pType === 'Recurring' ? String(v.billingMonth || dt.slice(0, 7)) : '',
          method: String(v.method),
          clientName: '',
          attachmentName: String(v.attachmentDataName || ''),
          attachmentData: String(v.attachmentData || ''),
        });
        await refresh('Payment recorded — confirmation invoice ready');
        if (created && created.leadId) {
          setInvoiceModal({ leadId: created.leadId, payment: created });
        }
      },
    });
  };

  const openExpenseForm = (existing?: Expense) =>
    setSheet({
      title: existing ? 'Edit expense' : 'Add expense',
      fields: [
        { k: 'category', label: 'Category', type: 'select', opts: EXP_CATS },
        { k: 'amount', label: `Amount (${cur})`, type: 'number' },
        { k: 'date', label: 'Date', type: 'date' },
        { k: 'description', label: 'Description' },
      ],
      initial: existing
        ? { category: existing.category, amount: existing.amount, date: existing.date, description: existing.description }
        : { category: 'Equipment', amount: 0, date: todayIso(), description: '' },
      onSave: async (v) => {
        if (existing) await api.updateExpense(existing.id, { ...existing, ...v } as Expense);
        else await api.createExpense(v);
        await refresh(existing ? 'Expense saved' : 'Expense added');
      },
      onDelete: existing
        ? async () => {
            await api.deleteExpense(existing.id);
            await refresh('Expense deleted');
          }
        : undefined,
    });

  const openChannelForm = (existing?: MarketingChannel) =>
    setSheet({
      title: existing ? `Edit ${existing.name}` : 'New channel',
      fields: [
        { k: 'name', label: 'Channel', req: true, full: true },
        { k: 'budget', label: `Budget (${cur})`, type: 'number' },
        { k: 'spent', label: `Spent (${cur})`, type: 'number' },
        { k: 'leadsGenerated', label: 'Leads generated', type: 'number' },
      ],
      initial: existing
        ? { name: existing.name, budget: existing.budget, spent: existing.spent, leadsGenerated: existing.leadsGenerated }
        : { name: '', budget: 0, spent: 0, leadsGenerated: 0 },
      onSave: async (v) => {
        if (existing) await api.updateChannel(existing.id, { ...existing, ...v } as MarketingChannel);
        else await api.createChannel(v);
        await refresh(existing ? 'Channel saved' : 'Channel added');
      },
      onDelete: existing
        ? async () => {
            await api.deleteChannel(existing.id);
            await refresh('Channel deleted');
          }
        : undefined,
    });

  const openGoalForm = (existing?: Goal) =>
    setSheet({
      title: existing ? 'Edit goal' : 'New goal',
      fields: [
        { k: 'name', label: 'Goal', req: true, full: true },
        { k: 'metric', label: 'Tracks', type: 'select', opts: Object.entries(GOAL_METRICS), full: true },
        { k: 'target', label: 'Target', type: 'number' },
        { k: 'manualAchieved', label: 'Achieved (manual goals only)', type: 'number' },
        { k: 'startDate', label: 'Start', type: 'date' },
        { k: 'endDate', label: 'End', type: 'date' },
        { k: 'ownerId', label: 'Owner', type: 'select', opts: teamOpts },
        {
          k: 'color',
          label: 'Colour',
          type: 'select',
          opts: [
            ['#ff2d55', 'Pink'],
            ['#34c759', 'Green'],
            ['#0a84ff', 'Blue'],
            ['#ff9f0a', 'Orange'],
            ['#af52de', 'Purple'],
            ['#30b0c7', 'Teal'],
          ],
        },
      ],
      initial: existing
        ? {
            name: existing.name,
            metric: existing.metric,
            target: existing.target,
            manualAchieved: existing.manualAchieved,
            startDate: existing.startDate,
            endDate: existing.endDate,
            ownerId: existing.ownerId,
            color: existing.color,
          }
        : {
            metric: 'revenue',
            target: 0,
            manualAchieved: 0,
            startDate: todayIso(),
            endDate: relDate(90),
            ownerId: me.id,
            color: '#30b0c7',
          },
      onSave: async (v) => {
        if (existing) await api.updateGoal(existing.id, { ...existing, ...v } as Goal);
        else await api.createGoal(v as Partial<Goal>);
        await refresh(existing ? 'Goal saved' : 'Goal added');
      },
      onDelete: existing
        ? async () => {
            await api.deleteGoal(existing.id);
            await refresh('Goal deleted');
          }
        : undefined,
    });

  const openChangePasswordSheet = () =>
    setSheet({
      title: 'Change password',
      note: `Signed in as @${me.username}`,
      okLabel: 'Update password',
      fields: [
        { k: 'currentPassword', label: 'Current password', type: 'password', req: true, full: true },
        { k: 'newPassword', label: 'New password', type: 'password', req: true, full: true },
      ],
      initial: { currentPassword: '', newPassword: '' },
      onSave: async (v) => {
        try {
          await api.changePassword(String(v.currentPassword), String(v.newPassword));
          showToast('Password updated');
        } catch (err) {
          showToast((err as Error).message);
        }
      },
    });

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      /* ignore */
    }
    setAuthToken(null);
    setCurrentUser(null);
    setData(null);
    setLoadErr(null);
    setPage('dashboard');
    setSub('');
    setProjFilter('all');
    setSelectedQuoteId(null);
    setSelectedPropId(null);
    setDrawer(null);
    setSheet(null);
    setSpotOpen(false);
    setNotifOpen(false);
    setNotifications([]);
    setBanners([]);
    lastActivityIdRef.current = null;
  };

  const openSettingsSheet = () =>
    setSheet({
      title: 'Workspace & Server Settings',
      note: 'Runs locally on desktop today. To connect to a remote server later, update the API URL below.',
      fields: [
        { k: 'companyName', label: 'Company name (for PDFs)', req: true, full: true },
        { k: 'companyAddress', label: 'Company address', full: true },
        { k: 'currencySymbol', label: 'Currency symbol (e.g. Rs, USD)' },
        { k: 'defaultUserId', label: 'Active user', type: 'select', opts: teamOpts },
        { k: 'apiUrl', label: 'API Server URL (Desktop local or Cloud server)', full: true },
      ],
      initial: {
        companyName: data.settings.companyName,
        companyAddress: data.settings.companyAddress,
        currencySymbol: data.settings.currencySymbol,
        defaultUserId: data.settings.defaultUserId,
        apiUrl: getApiBase(),
      },
      onSave: async (v) => {
        setApiBase(String(v.apiUrl));
        await api.updateSettings({
          ...data.settings,
          companyName: String(v.companyName),
          companyAddress: String(v.companyAddress),
          currencySymbol: String(v.currencySymbol) || 'Rs',
          defaultUserId: String(v.defaultUserId),
        });
        await refresh('Settings saved');
      },
    });

  const createAndOpenQuote = async (leadId?: string) => {
    const q = await api.createQuotation(leadId);
    await refresh();
    setDrawer(null);
    setSelectedQuoteId(q.id);
    navigate('quotes', 'edit');
  };

  const createAndOpenProposal = async () => {
    const p = await api.createProposal();
    await refresh();
    setSelectedPropId(p.id);
    navigate('proposals', 'edit');
  };

  // Header subtitles & counts
  const h = new Date().getHours();
  const greet = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const todayFormatted = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const subtitles: Record<string, string> = {
    dashboard: `${greet}, ${me.name.split(' ')[0]} · ${todayFormatted}`,
    projects: `${data.projects.length} projects · ${data.tasks.filter((t) => t.status !== 'done').length} open tasks`,
    leads: `${data.leads.length} leads · ${compactMoney(f.pipeline, cur)} in open pipeline`,
    finance: `Expected ${compactMoney(f.weighted, cur)} · received ${compactMoney(f.rec, cur)}`,
    quotes: `${data.quotes.length} quotations`,
    proposals: `${data.proposals.length} proposals`,
    goals: `${data.goals.length} goals this quarter`,
    products: `${(data.products || []).length} software products ready to share`,
    users: `${data.team.filter((u) => u.isActive).length} active of ${data.team.length} users`,
    company: `${data.settings.companyName} · Admin company setup & branding`,
  };

  const badgeCounts: Record<string, number> = {
    projects: data.tasks.filter((t) => t.status !== 'done').length,
    leads: f.open.length,
    quotes: data.quotes.filter((q) => q.status === 'Sent').length,
  };

  return (
    <>
      <div className="app">
        <aside className="side">
          <div className="lights">
            <i />
            <i />
            <i />
          </div>
          <div className="brand">
            <img src={data.settings.companyLogo || '/zarstech-logo.png'} alt={data.settings.companyName || 'ZarsTech'} className="brand-logo" />
            <div>
              Zar's Brain
              <span className="brand-sub">{data.settings.companyName || 'ZarsTech'}</span>
            </div>
          </div>

          <button className="search" onClick={() => setSpotOpen(true)}>
            <Icon name="search" size={16} />
            <span>Search</span>
            <kbd>Ctrl K</kbd>
          </button>

          <div className="navlbl">Workspace</div>
          <nav className="nav">
            {visiblePages.map((p) => (
              <button key={p.id} className={p.id === activePage ? 'on' : ''} onClick={() => navigate(p.id)}>
                <Icon name={p.id} />
                {p.name}
                {badgeCounts[p.id] > 0 && <span className="ct">{badgeCounts[p.id]}</span>}
              </button>
            ))}
          </nav>

          <div className="me">
            <Avatar name={me.name} color={me.color} size={32} />
            <div style={{ flex: 1 }}>
              {me.name}
              <small>{me.systemRole} · @{me.username}</small>
            </div>
            <button className="ib" title="Change password" onClick={openChangePasswordSheet}>
              <Icon name="lock" size={14} />
            </button>
            <button className="ib" title="Workspace & Server Settings" onClick={openSettingsSheet}>
              <Icon name="settings" size={15} />
            </button>
          </div>
          <div className="side-foot">
            <button className="link-btn" onClick={handleAppUpdate} disabled={updatingApp}>
              {updatingApp ? 'Updating...' : 'Update app'}
            </button>
            <span className="sp" />
            <button className="link-btn" style={{ color: 'var(--red)' }} onClick={handleLogout}>
              Sign out
            </button>
          </div>
        </aside>

        <main className="main">
          <header className="top">
            <div>
              <h1>{currentPage.name}</h1>
              <p className="sub">{subtitles[activePage]}</p>
            </div>

            {currentPage.subs.length > 0 && (
              <nav className="seg" ref={segRef}>
                <i
                  className="pill"
                  style={{ transform: `translateX(${pillStyle.left}px)`, width: `${pillStyle.width}px` }}
                />
                {currentPage.subs.map(([k, label]) => (
                  <button key={k} className={k === activeSub ? 'on' : ''} onClick={() => setSub(k)}>
                    {label}
                  </button>
                ))}
              </nav>
            )}

            <div className="acts">
              <button
                className="theme-sw"
                title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
                aria-label="Toggle Light or Dark mode"
                onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              >
                <span className={theme === 'light' ? 'on' : ''}>
                  <Icon name="sun" size={14} />
                </span>
                <span className={theme === 'dark' ? 'on' : ''}>
                  <Icon name="moon" size={14} />
                </span>
              </button>
              <button
                className="ib"
                style={{ width: 34, height: 34 }}
                title="Check for App Update"
                aria-label="Update App"
                disabled={updatingApp}
                onClick={handleAppUpdate}
              >
                <Icon name="refresh" size={15} />
              </button>
              <button
                className="ib"
                style={{ position: 'relative', width: 34, height: 34 }}
                title="Notifications"
                onClick={() => setNotifOpen(true)}
                aria-label="Notifications"
              >
                <Icon name="bell" size={16} />
                {notifications.filter((n) => !n.read).length > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: -2,
                      right: -2,
                      minWidth: 16,
                      height: 16,
                      borderRadius: 9,
                      background: 'var(--red)',
                      color: '#fff',
                      fontSize: 10,
                      fontWeight: 700,
                      display: 'grid',
                      placeItems: 'center',
                      padding: '0 4px',
                    }}
                  >
                    {notifications.filter((n) => !n.read).length}
                  </span>
                )}
              </button>
              {currentAccess === 'view' && (
                <span className="chip" style={{ ['--c' as string]: '#ff9f0a' }}>
                  View only
                </span>
              )}
              {activePage === 'dashboard' && canEditCurrent && (
                <>
                  {canEditModule(me, 'leads') && (
                    <button className="btn" onClick={() => openNewLead()}>
                      <Icon name="plus" size={16} />
                      Lead
                    </button>
                  )}
                  {canEditModule(me, 'projects') && (
                    <button className="btn pri" onClick={() => openNewTask()}>
                      <Icon name="plus" size={16} />
                      Task
                    </button>
                  )}
                </>
              )}
              {activePage === 'projects' && canEditCurrent && (
                <>
                  <button className="btn" onClick={openNewProject}>
                    <Icon name="plus" size={16} />
                    Project
                  </button>
                  <button className="btn pri" onClick={() => openNewTask()}>
                    <Icon name="plus" size={16} />
                    Task
                  </button>
                </>
              )}
              {activePage === 'leads' && canEditCurrent && (
                <>
                  <button className="btn" onClick={openNewStage}>
                    <Icon name="plus" size={16} />
                    Stage
                  </button>
                  <button className="btn pri" onClick={() => openNewLead()}>
                    <Icon name="plus" size={16} />
                    Lead
                  </button>
                </>
              )}
              {activePage === 'finance' && canEditCurrent && (
                <>
                  <button className="btn" onClick={() => openExpenseForm()}>
                    <Icon name="plus" size={16} />
                    Expense
                  </button>
                  <button className="btn pri" onClick={() => openNewPayment()}>
                    <Icon name="plus" size={16} />
                    Payment
                  </button>
                </>
              )}
              {activePage === 'quotes' && canEditCurrent && (
                <button className="btn pri" onClick={() => createAndOpenQuote()}>
                  <Icon name="plus" size={16} />
                  Quotation
                </button>
              )}
              {activePage === 'proposals' && canEditCurrent && (
                <button className="btn pri" onClick={createAndOpenProposal}>
                  <Icon name="plus" size={16} />
                  Proposal
                </button>
              )}
              {activePage === 'goals' && canEditCurrent && (
                <button className="btn pri" onClick={() => openGoalForm()}>
                  <Icon name="plus" size={16} />
                  Goal
                </button>
              )}
              {activePage === 'products' && canEditCurrent && (
                <button className="btn pri" onClick={() => setOpenNewProductSignal(true)}>
                  <Icon name="plus" size={16} />
                  Product
                </button>
              )}
              {activePage === 'users' && canEditCurrent && (
                <button className="btn pri" onClick={() => setOpenNewUserSignal(true)}>
                  <Icon name="plus" size={16} />
                  User
                </button>
              )}
            </div>
          </header>

          <div className="view anim" key={`${activePage}-${sub}`}>
            {activePage === 'dashboard' && (
              <DashboardView
                data={data}
                currentUser={me}
                onNavigate={navigate}
                onOpenTask={(id) => setDrawer({ kind: 'task', id })}
              />
            )}
            {activePage === 'projects' && (
              <ProjectsView
                data={data}
                sub={sub || 'overview'}
                projFilter={projFilter}
                setProjFilter={setProjFilter}
                onNavigate={navigate}
                onOpenTask={(id) => setDrawer({ kind: 'task', id })}
                onNewTask={openNewTask}
                onNewMilestone={openNewMilestone}
                onLogFor={openLogFor}
                onRefresh={refresh}
              />
            )}
            {activePage === 'leads' && (
              <LeadsView
                data={data}
                sub={sub || 'board'}
                currentUser={me}
                onOpenLead={(id) => setDrawer({ kind: 'lead', id })}
                onNewLead={openNewLead}
                onNewStage={openNewStage}
                onMoveLeadStage={handleMoveLeadStage}
                onRemindLead={openLeadReminder}
                onRefresh={refresh}
                onError={showToast}
              />
            )}
            {activePage === 'finance' && (
              <FinanceView
                data={data}
                sub={sub || 'overview'}
                onOpenLead={(id) => setDrawer({ kind: 'lead', id })}
                onNewPayment={openNewPayment}
                onEditExpense={openExpenseForm}
                onNewChannel={() => openChannelForm()}
                onEditChannel={openChannelForm}
                onRefresh={refresh}
              />
            )}
            {activePage === 'quotes' && (
              <QuotationsView
                data={data}
                sub={sub || 'all'}
                selectedId={selectedQuoteId}
                onSelect={(id) => {
                  setSelectedQuoteId(id);
                  if (id) setSub('edit');
                }}
                onNewQuote={() => createAndOpenQuote()}
                onOpenProposal={(id) => {
                  setSelectedPropId(id);
                  navigate('proposals', 'edit');
                }}
                onRefresh={refresh}
              />
            )}
            {activePage === 'proposals' && (
              <ProposalsView
                data={data}
                sub={sub || 'all'}
                selectedId={selectedPropId}
                onSelect={(id) => {
                  setSelectedPropId(id);
                  if (id) setSub('edit');
                }}
                onNewProposal={createAndOpenProposal}
                onRefresh={refresh}
              />
            )}
            {activePage === 'goals' && (
              <GoalsView data={data} sub={sub || 'overview'} onEditGoal={openGoalForm} />
            )}
            {activePage === 'products' && (
              <ProductsView
                data={data}
                sub={sub || 'grid'}
                openEditorSignal={openNewProductSignal}
                onClearEditorSignal={() => setOpenNewProductSignal(false)}
                onRefresh={refresh}
                onToast={showToast}
              />
            )}
            {activePage === 'users' && (
              <UsersView
                data={data}
                sub={sub || 'all'}
                currentUser={me}
                openNewUserSignal={openNewUserSignal}
                onClearNewUserSignal={() => setOpenNewUserSignal(false)}
                onRefresh={refresh}
                onError={showToast}
              />
            )}
            {activePage === 'company' && me.systemRole === 'Admin' && (
              <CompanyProfileView
                settings={data.settings}
                currentUser={me}
                onRefresh={refresh}
                onToast={showToast}
              />
            )}
          </div>
        </main>
      </div>

      {(drawer || sheet || spotOpen) && (
        <div
          className="scrim"
          onClick={() => {
            setDrawer(null);
            setSheet(null);
            setSpotOpen(false);
          }}
        />
      )}

      {drawer && (
        <InspectorDrawer
          data={data}
          drawer={drawer}
          onClose={() => setDrawer(null)}
          onRefresh={refresh}
          onMoveLeadStage={handleMoveLeadStage}
          onRemindLead={openLeadReminder}
          onRecordPayment={(lid, preset) => openNewPayment(lid, preset)}
          onOpenPaymentInvoice={(leadObj, payObj) => setInvoiceModal({ leadId: leadObj.id, payment: payObj })}
          onNewQuoteForLead={(lid) => createAndOpenQuote(lid)}
          onOpenQuote={(qid) => {
            setDrawer(null);
            setSelectedQuoteId(qid);
            navigate('quotes', 'edit');
          }}
        />
      )}

      {sheet && <FormSheet config={sheet} onClose={() => setSheet(null)} />}

      {invoiceModal && (() => {
        const invLead = data.leads.find((x) => x.id === invoiceModal.leadId);
        if (!invLead) return null;
        return (
          <PaymentInvoiceModal
            data={data}
            lead={invLead}
            payment={invoiceModal.payment}
            onClose={() => setInvoiceModal(null)}
            onRefresh={refresh}
          />
        );
      })()}

      {spotOpen && (
        <Spotlight
          data={data}
          pages={visiblePages}
          onClose={() => setSpotOpen(false)}
          onNavigate={navigate}
          onOpenTask={(id) => setDrawer({ kind: 'task', id })}
          onOpenLead={(id) => setDrawer({ kind: 'lead', id })}
          onOpenProject={(id) => {
            setProjFilter(id);
            navigate('projects', 'board');
          }}
          onOpenQuote={(id) => {
            setSelectedQuoteId(id);
            navigate('quotes', 'edit');
          }}
        />
      )}

      {toastMsg && <div className="toast">{toastMsg}</div>}

      <NotificationBanners
        banners={banners}
        onDismiss={(id) => setBanners((prev) => prev.filter((b) => b.id !== id))}
        onOpen={(n) => {
          setBanners((prev) => prev.filter((b) => b.id !== n.id));
          setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
          navigate(n.page, n.sub);
        }}
      />

      {notifOpen && (
        <NotificationCenter
          items={notifications}
          soundOn={soundOn}
          onToggleSound={() => {
            setSoundOn((s) => {
              const next = !s;
              localStorage.setItem('zars-sound', next ? 'on' : 'off');
              return next;
            });
          }}
          onMarkAllRead={() => setNotifications((prev) => prev.map((x) => ({ ...x, read: true })))}
          onClear={() => setNotifications([])}
          onOpen={(n) => {
            setNotifOpen(false);
            setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
            navigate(n.page, n.sub);
          }}
          onClose={() => setNotifOpen(false)}
          pushPermission={pushPerm}
          onRequestBrowserPush={async () => {
            if ('Notification' in window) {
              const res = await Notification.requestPermission();
              setPushPerm(res);
              if (res === 'granted') {
                pushNotification("Desktop push notifications are now active for all Zar's Brain modules.");
              }
            }
          }}
        />
      )}
    </>
  );
}
