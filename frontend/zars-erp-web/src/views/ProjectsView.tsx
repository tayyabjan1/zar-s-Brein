import { useState } from 'react';
import { api } from '../api';
import type { ProjectTask, WorkspaceData } from '../types';
import {
  daysDiff,
  fmtDate,
  fmtDateYear,
  getProject,
  getStatusMeta,
  getUser,
  isoDate,
  PRI_COLOR,
  projectPct,
  STATUS_LIST,
} from '../utils';
import { ActivityRings, Avatar, Chip, DonutChart, Legend, ProgressBar } from '../components/Charts';

interface Props {
  data: WorkspaceData;
  sub: string;
  projFilter: string;
  setProjFilter: (v: string) => void;
  onNavigate: (page: string, sub?: string) => void;
  onOpenTask: (id: string) => void;
  onNewTask: (status?: string) => void;
  onNewMilestone: (projectId: string) => void;
  onLogFor: (task: ProjectTask) => void;
  onRefresh: (msg?: string) => Promise<void>;
}

function DueBadge({ task }: { task: ProjectTask }) {
  const n = daysDiff(task.dueDate);
  if (task.status === 'done') return <>{fmtDate(task.dueDate)}</>;
  if (n < 0) return <span className="dn">{-n}d overdue</span>;
  if (n === 0) return <span style={{ color: 'var(--orange)' }}>Today</span>;
  return <>{fmtDate(task.dueDate)}</>;
}

export function ProjectsView({
  data,
  sub,
  projFilter,
  setProjFilter,
  onNavigate,
  onOpenTask,
  onNewTask,
  onNewMilestone,
  onLogFor,
  onRefresh,
}: Props) {
  const [memFilter, setMemFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<{ k: string; d: number }>({ k: 'dueDate', d: 1 });
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<string | null>(null);

  const filteredTasks = data.tasks.filter(
    (t) =>
      (projFilter === 'all' || t.projectId === projFilter) &&
      (memFilter === 'all' || t.assignedToId === memFilter) &&
      (!search || t.title.toLowerCase().includes(search.toLowerCase()))
  );

  const toolbar = (
    <div className="toolbar">
      <input
        className="inp s"
        type="search"
        placeholder="Filter tasks"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <select className="sel" value={projFilter} onChange={(e) => setProjFilter(e.target.value)}>
        <option value="all">All projects</option>
        {data.projects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      <select className="sel" value={memFilter} onChange={(e) => setMemFilter(e.target.value)}>
        <option value="all">Everyone</option>
        {data.team.map((u) => (
          <option key={u.id} value={u.id}>
            {u.name}
          </option>
        ))}
      </select>
    </div>
  );

  if (sub === 'overview') {
    const parts = STATUS_LIST.map(([k, n, c]) => ({
      name: n,
      color: c,
      value: data.tasks.filter((t) => t.status === k).length,
    }));
    const done = parts[3].value;
    return (
      <>
        <div className="grid g3">
          {data.projects.map((p, i) => {
            const pt = data.tasks.filter((t) => t.projectId === p.id);
            const pc = projectPct(data, p.id);
            const md = p.milestones.filter((m) => m.done).length;
            const nx = p.milestones.find((m) => !m.done);
            const dLeft = daysDiff(p.dueDate);
            return (
              <div
                key={p.id}
                className="card hov rise"
                style={{ ['--i' as string]: i, cursor: 'pointer' }}
                onClick={() => {
                  setProjFilter(p.id);
                  onNavigate('projects', 'board');
                }}
              >
                <div className="row">
                  <i className="dot" style={{ ['--c' as string]: p.color, width: 10, height: 10 }} />
                  <span className="sm muted">{p.client}</span>
                  <span className="sp" />
                  <div className="avs">
                    {p.members.map((m) => {
                      const u = getUser(data, m);
                      return <Avatar key={m} name={u.name} color={u.color} size={24} />;
                    })}
                  </div>
                </div>
                <h3 style={{ margin: '10px 0 4px', fontSize: 17 }}>{p.name}</h3>
                <div className="sm muted">
                  {fmtDate(p.startDate)} – {fmtDateYear(p.dueDate)} · {dLeft >= 0 ? `${dLeft} days left` : 'past due'}
                </div>
                <div className="row" style={{ margin: '16px 0 8px' }}>
                  <span style={{ fontSize: 26, fontWeight: 650, letterSpacing: '-0.02em' }}>{pc}%</span>
                  <span className="sp" />
                  <span className="sm muted">
                    {pt.filter((t) => t.status === 'done').length}/{pt.length} tasks · {md}/{p.milestones.length}{' '}
                    milestones
                  </span>
                </div>
                <ProgressBar pct={pc} color={p.color} />
                <div className="sm muted" style={{ marginTop: 12 }}>
                  {nx ? (
                    <>
                      Next milestone: <b style={{ color: 'var(--ink)', fontWeight: 600 }}>{nx.name}</b> ·{' '}
                      {fmtDate(nx.dueDate)}
                    </>
                  ) : (
                    'All milestones complete'
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid g12" style={{ marginTop: 16 }}>
          <div className="card rise" style={{ ['--i' as string]: 5 }}>
            <h3>Tasks by status</h3>
            <div className="row" style={{ gap: 22, flexWrap: 'wrap' }}>
              <DonutChart
                parts={parts}
                center={data.tasks.length ? `${Math.round((done / data.tasks.length) * 100)}%` : '0%'}
                sublabel="done"
              />
              <div style={{ flex: 1, minWidth: 150 }}>
                <Legend parts={parts} />
              </div>
            </div>
          </div>

          <div className="card rise" style={{ ['--i' as string]: 6 }}>
            <h3>Progress by member</h3>
            <div className="pipe">
              {data.team.map((u) => {
                const mt = data.tasks.filter((t) => t.assignedToId === u.id);
                const pc = mt.length ? Math.round(mt.reduce((s, t) => s + t.progressPct, 0) / mt.length) : 0;
                return (
                  <div key={u.id} className="pr">
                    <span className="row">
                      <Avatar name={u.name} color={u.color} size={22} />
                      {u.name.split(' ')[0]}
                    </span>
                    <ProgressBar pct={pc} color={u.color} />
                    <span className="num">
                      {pc}% · {mt.length}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </>
    );
  }

  if (sub === 'board') {
    const handleDrop = async (colStatus: ProjectTask['status']) => {
      setOverCol(null);
      if (!dragId) return;
      const t = data.tasks.find((x) => x.id === dragId);
      setDragId(null);
      if (!t || t.status === colStatus) return;
      const pct = colStatus === 'done' ? 100 : t.progressPct === 100 ? 90 : t.progressPct;
      await api.updateTask(t.id, { ...t, status: colStatus, progressPct: pct });
      await onRefresh(`Moved to ${getStatusMeta(colStatus)[1]}`);
    };

    return (
      <>
        {toolbar}
        <div className="board">
          {STATUS_LIST.map(([k, n, c], i) => {
            const ct = filteredTasks.filter((t) => t.status === k);
            return (
              <div
                key={k}
                className={`col rise ${overCol === k ? 'over' : ''}`}
                style={{ ['--i' as string]: i }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (overCol !== k) setOverCol(k);
                }}
                onDragLeave={() => setOverCol(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDrop(k);
                }}
              >
                <div className="colh">
                  <i className="dot" style={{ ['--c' as string]: c }} />
                  {n}
                  <span className="n">{ct.length}</span>
                </div>
                {ct.map((t) => {
                  const p = getProject(data, t.projectId);
                  const u = getUser(data, t.assignedToId);
                  const dn = t.subtasks.filter((s) => s.done).length;
                  return (
                    <div
                      key={t.id}
                      className={`kc ${dragId === t.id ? 'dragging' : ''}`}
                      draggable
                      onDragStart={() => setDragId(t.id)}
                      onDragEnd={() => {
                        setDragId(null);
                        setOverCol(null);
                      }}
                      onClick={() => onOpenTask(t.id)}
                    >
                      <div className="row">
                        <Chip text={p.name.split(' — ')[0]} color={p.color} />
                        <span className="sp" />
                        <i className="dot" title={`${t.priority} priority`} style={{ ['--c' as string]: PRI_COLOR[t.priority] }} />
                      </div>
                      <b>{t.title}</b>
                      <ProgressBar pct={t.progressPct} color={p.color} />
                      <div className="meta">
                        <Avatar name={u.name} color={u.color} size={22} />
                        <span>{t.progressPct}%</span>
                        {t.subtasks.length > 0 && (
                          <span>
                            ☑ {dn}/{t.subtasks.length}
                          </span>
                        )}
                        <span className="sp" />
                        <span className="nowrap">
                          <DueBadge task={t} />
                        </span>
                      </div>
                    </div>
                  );
                })}
                <button className="addc" onClick={() => onNewTask(k)}>
                  ＋ Add task
                </button>
              </div>
            );
          })}
        </div>
      </>
    );
  }

  if (sub === 'list') {
    const val = (t: ProjectTask) => {
      if (sort.k === 'project') return getProject(data, t.projectId).name;
      if (sort.k === 'who') return getUser(data, t.assignedToId).name;
      return (t as unknown as Record<string, string | number>)[sort.k] ?? '';
    };
    const sorted = [...filteredTasks].sort((a, b) => (val(a) > val(b) ? sort.d : val(a) < val(b) ? -sort.d : 0));
    const toggleSort = (k: string) => setSort((s) => ({ k, d: s.k === k ? -s.d : 1 }));
    const arrow = (k: string) => (sort.k === k ? (sort.d > 0 ? ' ↑' : ' ↓') : '');

    return (
      <>
        {toolbar}
        <div className="card rise" style={{ padding: 6 }}>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th className="sortable" onClick={() => toggleSort('title')}>Task{arrow('title')}</th>
                  <th className="sortable" onClick={() => toggleSort('project')}>Project{arrow('project')}</th>
                  <th className="sortable" onClick={() => toggleSort('who')}>Assignee{arrow('who')}</th>
                  <th className="sortable" onClick={() => toggleSort('status')}>Status{arrow('status')}</th>
                  <th className="sortable" onClick={() => toggleSort('priority')}>Priority{arrow('priority')}</th>
                  <th className="sortable" onClick={() => toggleSort('progressPct')}>Progress{arrow('progressPct')}</th>
                  <th className="sortable" onClick={() => toggleSort('dueDate')}>Due{arrow('dueDate')}</th>
                </tr>
              </thead>
              <tbody>
                {sorted.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="empty">
                      No tasks match these filters.
                    </td>
                  </tr>
                ) : (
                  sorted.map((t) => {
                    const p = getProject(data, t.projectId);
                    const s = getStatusMeta(t.status);
                    const u = getUser(data, t.assignedToId);
                    return (
                      <tr key={t.id} className="click" onClick={() => onOpenTask(t.id)}>
                        <td style={{ fontWeight: 500 }}>{t.title}</td>
                        <td>
                          <Chip text={p.name.split(' — ')[0]} color={p.color} />
                        </td>
                        <td>
                          <span className="row">
                            <Avatar name={u.name} color={u.color} size={22} />
                            {u.name}
                          </span>
                        </td>
                        <td>
                          <Chip text={s[1]} color={s[2]} />
                        </td>
                        <td>
                          <span className="row">
                            <i className="dot" style={{ ['--c' as string]: PRI_COLOR[t.priority] }} />
                            {t.priority}
                          </span>
                        </td>
                        <td style={{ minWidth: 120 }}>
                          <div className="row">
                            <ProgressBar pct={t.progressPct} color={p.color} flex />
                            <span className="sm muted">{t.progressPct}%</span>
                          </div>
                        </td>
                        <td className="nowrap">
                          <DueBadge task={t} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </>
    );
  }

  if (sub === 'milestones') {
    const starts = data.projects.map((p) => new Date(p.startDate + 'T00:00:00').getTime()).filter(Boolean);
    const ends = data.projects.map((p) => new Date(p.dueDate + 'T00:00:00').getTime()).filter(Boolean);
    const a = starts.length ? Math.min(...starts) : Date.now() - 30 * 864e5;
    const b = ends.length ? Math.max(...ends) : Date.now() + 30 * 864e5;
    const span = Math.max(1, b - a);
    const pos = (d: string) => 1 + ((new Date(d + 'T00:00:00').getTime() - a) / span) * 96;
    const months: Date[] = [];
    const cursor = new Date(a);
    cursor.setDate(1);
    cursor.setMonth(cursor.getMonth() + 1);
    while (cursor.getTime() < b) {
      months.push(new Date(cursor));
      cursor.setMonth(cursor.getMonth() + 1);
    }
    const tp = Math.max(0, Math.min(100, 1 + ((Date.now() - a) / span) * 96));

    return (
      <>
        <div className="card rise">
          <h3>Timeline</h3>
          <div className="glbl">
            <div style={{ paddingTop: 26 }}>
              {data.projects.map((p) => (
                <div key={p.id} className="nm">
                  <i className="dot" style={{ ['--c' as string]: p.color }} />
                  {p.name}
                </div>
              ))}
            </div>
            <div className="scroll">
              <div className="gantt" style={{ minWidth: 520 }}>
                {months.map((m, idx) => (
                  <span key={idx} className="gm" style={{ left: `${pos(isoDate(m))}%` }}>
                    {m.toLocaleDateString('en-GB', { month: 'short' })}
                  </span>
                ))}
                {data.projects.map((p) => {
                  const l = pos(p.startDate);
                  const w = Math.max(2, pos(p.dueDate) - l);
                  return (
                    <div key={p.id} className="gr">
                      <div className="gb2" style={{ left: `${l}%`, width: `${w}%`, ['--c' as string]: p.color }}>
                        <i style={{ width: `${projectPct(data, p.id)}%` }} />
                      </div>
                      {p.milestones.map((m) => (
                        <span
                          key={m.id}
                          className={`gms ${m.done ? 'done' : ''}`}
                          style={{ left: `${pos(m.dueDate)}%`, ['--c' as string]: p.color }}
                          title={`${m.name} · ${fmtDate(m.dueDate)}`}
                          onClick={async () => {
                            await api.toggleMilestone(m.id);
                            await onRefresh(m.done ? 'Milestone reopened' : 'Milestone complete');
                          }}
                        />
                      ))}
                    </div>
                  );
                })}
                <span className="today" style={{ left: `${tp}%` }} />
              </div>
            </div>
          </div>
          <p className="sm muted" style={{ margin: '12px 0 0' }}>
            Bars fill with task progress. Diamonds are milestones — click one to mark it done.
          </p>
        </div>

        <div className="grid g3" style={{ marginTop: 16 }}>
          {data.projects.map((p, i) => (
            <div key={p.id} className="card rise" style={{ ['--i' as string]: i + 1 }}>
              <h3>
                <i className="dot" style={{ ['--c' as string]: p.color }} />
                {p.name}
                <button className="r" onClick={() => onNewMilestone(p.id)}>
                  ＋ Milestone
                </button>
              </h3>
              {p.milestones.length === 0 ? (
                <p className="muted">No milestones yet.</p>
              ) : (
                [...p.milestones]
                  .sort((x, y) => (x.dueDate < y.dueDate ? -1 : 1))
                  .map((m) => (
                    <label key={m.id} className={`chk ${m.done ? 'done' : ''}`}>
                      <input
                        type="checkbox"
                        checked={m.done}
                        onChange={async () => {
                          await api.toggleMilestone(m.id);
                          await onRefresh(m.done ? 'Milestone reopened' : 'Milestone complete');
                        }}
                      />
                      <span style={{ flex: 1 }}>{m.name}</span>
                      <span className={`sm ${!m.done && daysDiff(m.dueDate) < 0 ? 'dn' : 'muted'}`}>
                        {fmtDate(m.dueDate)}
                      </span>
                    </label>
                  ))
              )}
            </div>
          ))}
        </div>
      </>
    );
  }

  // Team view (with Log Update on behalf of)
  return (
    <>
      <div className="grid g3">
        {data.team.map((u, i) => {
          const mt = data.tasks.filter((t) => t.assignedToId === u.id);
          const op = mt.filter((t) => t.status !== 'done');
          const dn = mt.length - op.length;
          const ov = op.filter((t) => daysDiff(t.dueDate) < 0).length;
          const pc = mt.length ? Math.round(mt.reduce((s, t) => s + t.progressPct, 0) / mt.length) : 0;
          return (
            <div key={u.id} className="card rise hov" style={{ ['--i' as string]: i }}>
              <div className="row">
                <Avatar name={u.name} color={u.color} size={44} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{u.name}</div>
                  <div className="sm muted">{u.role}</div>
                </div>
                <ActivityRings list={[{ p: pc, c: u.color }]} size={56} sw={8} />
              </div>
              <div className="row" style={{ margin: '14px 0', gap: 0, textAlign: 'center' }}>
                {[
                  ['Open', op.length],
                  ['Done', dn],
                  ['Overdue', ov],
                  ['Avg', `${pc}%`],
                ].map(([l, v]) => (
                  <div key={String(l)} style={{ flex: 1 }}>
                    <div style={{ fontSize: 19, fontWeight: 650, color: l === 'Overdue' && v ? 'var(--red)' : undefined }}>
                      {v}
                    </div>
                    <div className="sm muted">{l}</div>
                  </div>
                ))}
              </div>
              {op.length === 0 ? (
                <p className="muted sm">No open tasks.</p>
              ) : (
                op.slice(0, 4).map((t) => (
                  <div key={t.id} className="row" style={{ padding: '7px 0', borderTop: '1px solid var(--line)' }}>
                    <span style={{ flex: 1, cursor: 'pointer', fontWeight: 500 }} onClick={() => onOpenTask(t.id)}>
                      {t.title}
                      <span className="sm muted" style={{ display: 'block', fontWeight: 400 }}>
                        {t.progressPct}% · <DueBadge task={t} />
                      </span>
                    </span>
                    <button className="btn sm" onClick={() => onLogFor(t)}>
                      Log update
                    </button>
                  </div>
                ))
              )}
            </div>
          );
        })}
      </div>
      <p className="sm muted">
        Use Log update to record progress on a teammate's behalf. It is saved with both your name and theirs.
      </p>
    </>
  );
}
