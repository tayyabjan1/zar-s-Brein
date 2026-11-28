import { useState } from 'react';
import type { TeamMember, WorkspaceData } from '../types';
import {
  calcFinance,
  canViewModule,
  compactMoney,
  daysDiff,
  fmtDate,
  getProject,
  getUser,
  goalFmt,
  goalInfo,
  lastSixMonths,
} from '../utils';
import { ActivityRings, Avatar, ColumnChart, KpiCard, ProgressBar } from '../components/Charts';
import { Icon } from '../components/Icons';

function canSeeActivity(user: TeamMember, text: string): boolean {
  if (user.systemRole === 'Admin') return true;
  const t = text.toLowerCase();
  if ((t.includes('payment') || t.includes('expense')) && !canViewModule(user, 'finance')) return false;
  if ((t.includes('lead') || t.includes('moved to')) && !canViewModule(user, 'leads')) return false;
  if ((t.includes('quotation') || t.includes('q-')) && !canViewModule(user, 'quotes')) return false;
  if ((t.includes('proposal') || t.includes('p-')) && !canViewModule(user, 'proposals')) return false;
  if (t.includes('product') && !canViewModule(user, 'products')) return false;
  if (t.includes('user') && !canViewModule(user, 'users')) return false;
  if ((t.includes('task') || t.includes('milestone') || t.includes('logged') || t.includes('project')) && !canViewModule(user, 'projects')) return false;
  return true;
}

export function DashboardView({
  data,
  currentUser,
  onNavigate,
  onOpenTask,
}: {
  data: WorkspaceData;
  currentUser: TeamMember;
  onNavigate: (page: string, sub?: string) => void;
  onOpenTask: (id: string) => void;
}) {
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const mobileUrl = `${window.location.origin}/zars-brain.apk`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=6&data=${encodeURIComponent(mobileUrl)}`;
  const cur = data.settings.currencySymbol || 'Rs';
  const showFinance = canViewModule(currentUser, 'finance');
  const showProjects = canViewModule(currentUser, 'projects');
  const showLeads = canViewModule(currentUser, 'leads');
  const showGoals = canViewModule(currentUser, 'goals');
  const showProducts = canViewModule(currentUser, 'products');

  const f = calcFinance(data);
  const openTasks = data.tasks.filter((t) => t.status !== 'done');
  const overdue = openTasks.filter((t) => daysDiff(t.dueDate) < 0);
  const gs = data.goals.map((g) => ({ g, ...goalInfo(data, g) }));
  const onTrack = gs.filter((x) => x.ok).length;
  const soon = openTasks
    .filter((t) => daysDiff(t.dueDate) <= 7)
    .sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1))
    .slice(0, 6);

  const stageSummary = data.stages
    .filter((s) => s.kind !== 'lost')
    .map((s) => {
      const ls = data.leads.filter((l) => l.stageId === s.id);
      return { s, n: ls.length, v: ls.reduce((acc, l) => acc + l.value, 0) };
    });
  const maxStageVal = Math.max(1, ...stageSummary.map((x) => x.v));

  const m = lastSixMonths();
  const cashSeries = [
    {
      name: 'Received',
      color: '#30b14c',
      values: m.map(([k]) => data.payments.filter((p) => p.date.startsWith(k)).reduce((s, p) => s + p.amount, 0)),
    },
    {
      name: 'Expenses',
      color: '#ff9f0a',
      values: m.map(([k]) => data.expenses.filter((e) => e.date.startsWith(k)).reduce((s, e) => s + e.amount, 0)),
    },
  ];

  const kpis: { key: string; label: string; value: string; detail: React.ReactNode; color: string }[] = [];
  if (showFinance) {
    kpis.push({
      key: 'exp',
      label: 'Expected revenue',
      value: compactMoney(f.expectedTotal, cur),
      detail: `One-time: Quote ${compactMoney(f.quoteSharedVal, cur)} · Near ${compactMoney(f.nearClosingVal, cur)} · Dev/Inst ${compactMoney(f.devInstallVal, cur)}`,
      color: '#5856d6',
    });
    kpis.push({
      key: 'rec',
      label: 'Payments received',
      value: compactMoney(f.rec, cur),
      detail: `One-time ${compactMoney(f.oneTimeRec, cur)} · Active recurring ${compactMoney(f.activeRecurring, cur)}`,
      color: '#30b14c',
    });
  }
  if (showProjects) {
    kpis.push({
      key: 'tasks',
      label: 'Open tasks',
      value: String(openTasks.length),
      detail: overdue.length ? <span className="dn">{overdue.length} overdue</span> : 'Nothing overdue',
      color: '#0a84ff',
    });
  }
  if (showLeads && kpis.length < 4) {
    kpis.push({
      key: 'leads',
      label: 'Open leads',
      value: String(f.open.length),
      detail: `${data.leads.length} total in pipeline`,
      color: '#ff9f0a',
    });
  }
  if (showGoals && kpis.length < 4) {
    kpis.push({
      key: 'goals',
      label: 'Goals on track',
      value: String(onTrack),
      detail: `of ${data.goals.length} goals this quarter`,
      color: '#ff2d55',
    });
  }
  if (showProducts && kpis.length < 4) {
    kpis.push({
      key: 'products',
      label: 'Software products',
      value: String((data.products || []).length),
      detail: 'Ready to share with clients',
      color: '#30b0c7',
    });
  }

  const visibleActivity = data.activity.filter((a) => canSeeActivity(currentUser, a.text)).slice(0, 7);

  return (
    <>
      {kpis.length > 0 && (
        <div className="grid g4">
          {kpis.map((k, idx) => (
            <KpiCard key={k.key} label={k.label} value={k.value} detail={k.detail} color={k.color} index={idx} />
          ))}
        </div>
      )}

      {(showFinance || showGoals) && (
        <div className={`grid ${showFinance && showGoals ? 'g21' : ''}`} style={{ marginTop: 16 }}>
          {showFinance && (
            <div className="card rise" style={{ ['--i' as string]: 4 }}>
              <h3>
                Cash flow
                <span className="lg">
                  <span>
                    <i className="dot" style={{ ['--c' as string]: '#30b14c' }} />
                    Received
                  </span>
                  <span>
                    <i className="dot" style={{ ['--c' as string]: '#ff9f0a' }} />
                    Expenses
                  </span>
                </span>
              </h3>
              <ColumnChart labels={m.map((x) => x[1])} series={cashSeries} cur={cur} />
            </div>
          )}

          {showGoals && (
            <div className="card rise" style={{ ['--i' as string]: 5 }}>
              <h3>
                Goals
                <button className="r" onClick={() => onNavigate('goals')}>
                  See all
                </button>
              </h3>
              <div className="row" style={{ gap: 18, flexWrap: 'wrap' }}>
                <ActivityRings list={gs.slice(0, 3).map((x) => ({ p: x.p, c: x.g.color }))} />
                <div className="legend" style={{ flex: 1, minWidth: 150 }}>
                  {gs.slice(0, 3).map((x) => (
                    <div key={x.g.id} style={{ display: 'block' }}>
                      <div className="row sm">
                        <i className="dot" style={{ ['--c' as string]: x.g.color }} />
                        {x.g.name}
                      </div>
                      <div style={{ fontSize: 18, fontWeight: 650, margin: '2px 0 0 16px', color: x.g.color }}>
                        {goalFmt(x.g, x.v, cur)}
                        <span className="muted sm" style={{ fontWeight: 500 }}>
                          {' '}
                          / {goalFmt(x.g, x.g.target, cur)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="grid g3" style={{ marginTop: 16 }}>
        {showLeads && (
          <div className="card rise" style={{ ['--i' as string]: 6 }}>
            <h3>
              Pipeline by stage
              <button className="r" onClick={() => onNavigate('leads', 'board')}>
                Open board
              </button>
            </h3>
            <div className="pipe">
              {stageSummary.map((x) => (
                <div key={x.s.id} className="pr">
                  <span className="row">
                    <i className="dot" style={{ ['--c' as string]: x.s.color }} />
                    {x.s.name}
                  </span>
                  <ProgressBar pct={(x.v / maxStageVal) * 100} color={x.s.color} />
                  <span className="num">{showFinance ? compactMoney(x.v, cur) : `${x.n} leads`}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {showProjects && (
          <div className="card rise" style={{ ['--i' as string]: 7 }}>
            <h3>Due this week</h3>
            {soon.length === 0 ? (
              <p className="muted">Nothing due in the next 7 days.</p>
            ) : (
              soon.map((t) => {
                const u = getUser(data, t.assignedToId);
                const d = daysDiff(t.dueDate);
                return (
                  <div
                    key={t.id}
                    className="row"
                    style={{ padding: '7px 0', cursor: 'pointer' }}
                    onClick={() => onOpenTask(t.id)}
                  >
                    <Avatar name={u.name} color={u.color} size={24} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 500 }}>{t.title}</div>
                      <div className="sm muted">{getProject(data, t.projectId).name}</div>
                    </div>
                    <span className={`sm nowrap ${d < 0 ? 'dn' : 'muted'}`}>
                      {d < 0 ? 'Overdue' : d === 0 ? 'Today' : fmtDate(t.dueDate)}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        )}

        <div className="card rise" style={{ ['--i' as string]: 8 }}>
          <h3>Recent activity</h3>
          <div className="feed">
            {visibleActivity.length === 0 ? (
              <p className="muted sm">No recent activity for your modules.</p>
            ) : (
              visibleActivity.map((a) => (
                <div key={a.id}>
                  <span>{a.text}</span>
                  <time>{fmtDate(a.date)}</time>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Compact 1-click Android APK Download Bar */}
      <div
        className="card rise"
        style={{
          ['--i' as string]: 9,
          marginTop: 14,
          padding: '10px 14px',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          flexWrap: 'wrap',
        }}
      >
        <img
          src="/zarstech-logo.png"
          alt="Zar's Brain"
          className="logo-adaptive"
          style={{ width: 28, height: 28, objectFit: 'contain', background: 'transparent', flex: 'none' }}
        />
        <div style={{ flex: 1, minWidth: 160 }}>
          <div style={{ fontWeight: 600, fontSize: 13.5 }}>Zar's Brain Android App</div>
          <div className="sm muted" style={{ fontSize: 12 }}>One-click APK install for Android phones</div>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <a
            href="/zars-brain.apk"
            download="Zars-Brain.apk"
            className="btn pri sm"
            style={{ padding: '6px 12px', fontSize: 12.5 }}
          >
            <Icon name="smartphone" size={14} />
            Download APK
          </a>
          <button
            className="btn sm"
            style={{ padding: '6px 10px', fontSize: 12.5 }}
            onClick={() => setMobileSheetOpen(true)}
            title="Scan QR code on phone"
          >
            QR
          </button>
        </div>
      </div>

      {mobileSheetOpen && (
        <>
          <div className="scrim" onClick={() => setMobileSheetOpen(false)} />
          <div className="sheetw">
            <div className="sheet" style={{ width: 'min(480px, 100%)', textAlign: 'center' }}>
              <img
                src="/zarstech-logo.png"
                alt="Zar's Brain"
                className="logo-adaptive"
                style={{
                  width: 56,
                  height: 56,
                  objectFit: 'contain',
                  background: 'transparent',
                  marginBottom: 10,
                }}
              />
              <h3 style={{ marginBottom: 4 }}>Install Zar's Brain on Phone</h3>
              <p className="sm muted" style={{ margin: '0 0 18px' }}>
                Scan the QR code with your iPhone or Android camera to open and install the app.
              </p>

              <div
                style={{
                  display: 'inline-block',
                  padding: 12,
                  background: '#fff',
                  borderRadius: 16,
                  border: '1px solid var(--line)',
                  boxShadow: 'var(--sh)',
                  marginBottom: 14,
                }}
              >
                <img src={qrUrl} alt="QR Code for Zar's Brain Mobile" style={{ width: 176, height: 176, display: 'block' }} />
              </div>

              <div className="row" style={{ gap: 8, justifyContent: 'center', marginBottom: 18 }}>
                <button
                  className="btn sm"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(mobileUrl);
                      setCopiedUrl(true);
                      setTimeout(() => setCopiedUrl(false), 2200);
                    } catch {
                      /* ignore */
                    }
                  }}
                >
                  <Icon name="copy" size={14} />
                  {copiedUrl ? 'Link Copied!' : 'Copy Mobile Link'}
                </button>
                <a href="/mobile/" target="_blank" rel="noopener noreferrer" className="btn sm pri">
                  Open Now ↗
                </a>
              </div>

              <div
                style={{
                  textAlign: 'left',
                  background: 'var(--card2)',
                  borderRadius: 12,
                  padding: '12px 14px',
                  border: '1px solid var(--line)',
                  fontSize: 13,
                  display: 'grid',
                  gap: 8,
                }}
              >
                <div>
                  <b>iPhone (Safari):</b> Open link → tap <b>Share</b> (↑) → tap <b>Add to Home Screen</b>.
                </div>
                <div>
                  <b>Android (Chrome):</b> Open link → tap <b>⋮ Menu</b> → tap <b>Install app</b> or <b>Add to Home screen</b>.
                </div>
              </div>

              <div className="sheet-act" style={{ justifyContent: 'center' }}>
                <button className="btn" onClick={() => setMobileSheetOpen(false)}>
                  Done
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
