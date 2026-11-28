import { useState } from 'react';
import { api } from '../api';
import type { Lead, LeadStage, WorkspaceData } from '../types';
import {
  compactMoney,
  daysDiff,
  fmtDate,
  getStage,
  getUser,
  money,
  paidForLead,
  STAGE_PALETTE,
} from '../utils';
import { Avatar, Chip, ProgressBar } from '../components/Charts';
import { Icon } from '../components/Icons';

interface Props {
  data: WorkspaceData;
  sub: string;
  onOpenLead: (id: string) => void;
  onNewLead: (stageId?: string) => void;
  onNewStage: () => void;
  onRefresh: (msg?: string) => Promise<void>;
  onError: (msg: string) => void;
}

export function LeadsView({ data, sub, onOpenLead, onNewLead, onNewStage, onRefresh, onError }: Props) {
  const cur = data.settings.currencySymbol || 'Rs';
  const [stageFilter, setStageFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<{ k: string; d: number }>({ k: 'value', d: -1 });
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<string | null>(null);

  const filtered = data.leads.filter(
    (l) => !search || (l.company + ' ' + l.contactName).toLowerCase().includes(search.toLowerCase())
  );

  const stageCards = (
    <div className="scards">
      <div
        className={`card scard hov rise ${stageFilter === 'all' ? 'on' : ''}`}
        onClick={() => setStageFilter('all')}
      >
        <div className="sm muted">All leads</div>
        <div className="v">{data.leads.length}</div>
        <div className="sm muted">{compactMoney(data.leads.reduce((s, l) => s + l.value, 0), cur)}</div>
      </div>
      {data.stages.map((s, i) => {
        const ls = data.leads.filter((l) => l.stageId === s.id);
        return (
          <div
            key={s.id}
            className={`card scard hov rise ${stageFilter === s.id ? 'on' : ''}`}
            style={{ ['--i' as string]: i + 1 }}
            onClick={() => setStageFilter((curF) => (curF === s.id ? 'all' : s.id))}
          >
            <div className="sm row">
              <i className="dot" style={{ ['--c' as string]: s.color }} />
              {s.name}
            </div>
            <div className="v">{ls.length}</div>
            <div className="sm muted">{compactMoney(ls.reduce((acc, l) => acc + l.value, 0), cur)}</div>
          </div>
        );
      })}
    </div>
  );

  const toolbar = (
    <div className="toolbar">
      <input
        className="inp s"
        type="search"
        placeholder="Search leads"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <span className="sm muted">Drag cards between stages. Click a card for details.</span>
    </div>
  );

  if (sub === 'board') {
    const handleDrop = async (targetStageId: string) => {
      setOverCol(null);
      if (!dragId) return;
      const l = data.leads.find((x) => x.id === dragId);
      setDragId(null);
      if (!l || l.stageId === targetStageId) return;
      await api.updateLead(l.id, { ...l, stageId: targetStageId });
      await onRefresh(`Moved to ${getStage(data, targetStageId).name}`);
    };

    return (
      <>
        {stageCards}
        {toolbar}
        <div className="board">
          {data.stages
            .filter((s) => stageFilter === 'all' || s.id === stageFilter)
            .map((s, i) => {
              const ct = filtered.filter((l) => l.stageId === s.id);
              return (
                <div
                  key={s.id}
                  className={`col rise ${overCol === s.id ? 'over' : ''}`}
                  style={{ ['--i' as string]: i }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (overCol !== s.id) setOverCol(s.id);
                  }}
                  onDragLeave={() => setOverCol(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDrop(s.id);
                  }}
                >
                  <div className="colh">
                    <i className="dot" style={{ ['--c' as string]: s.color }} />
                    {s.name}
                    <span className="n">{ct.length}</span>
                    <span className="tot">{compactMoney(ct.reduce((acc, l) => acc + l.value, 0), cur)}</span>
                  </div>
                  {ct.map((l) => {
                    const u = getUser(data, l.ownerId);
                    const pd = paidForLead(data, l.id);
                    return (
                      <div
                        key={l.id}
                        className={`kc ${dragId === l.id ? 'dragging' : ''}`}
                        draggable
                        onDragStart={() => setDragId(l.id)}
                        onDragEnd={() => {
                          setDragId(null);
                          setOverCol(null);
                        }}
                        onClick={() => onOpenLead(l.id)}
                      >
                        <div className="row">
                          <span className="sm muted">{l.source}</span>
                          <span className="sp" />
                          <Avatar name={u.name} color={u.color} size={22} />
                        </div>
                        <b>{l.company}</b>
                        <div style={{ fontSize: 17, fontWeight: 650, letterSpacing: '-0.01em' }}>
                          {money(l.value, cur)}
                        </div>
                        {s.kind === 'won' && (
                          <div style={{ marginTop: 8 }}>
                            <ProgressBar pct={(pd / Math.max(1, l.value)) * 100} color="#30b14c" />
                            <div className="sm muted" style={{ marginTop: 4 }}>
                              {compactMoney(pd, cur)} received
                            </div>
                          </div>
                        )}
                        <div className="meta">
                          <span>{l.contactName}</span>
                          <span className="sp" />
                          {l.nextFollowUp && (
                            <span className={`nowrap ${daysDiff(l.nextFollowUp) < 0 ? 'dn' : ''}`}>
                              ↻ {daysDiff(l.nextFollowUp) === 0 ? 'Today' : fmtDate(l.nextFollowUp)}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  <button className="addc" onClick={() => onNewLead(s.id)}>
                    ＋ Add lead
                  </button>
                </div>
              );
            })}
        </div>
      </>
    );
  }

  if (sub === 'list') {
    const ls = filtered.filter((l) => stageFilter === 'all' || l.stageId === stageFilter);
    const val = (l: Lead) => {
      if (sort.k === 'w') return (l.value * getStage(data, l.stageId).probability) / 100;
      if (sort.k === 'stage') return data.stages.findIndex((s) => s.id === l.stageId);
      if (sort.k === 'owner') return getUser(data, l.ownerId).name;
      return (l as unknown as Record<string, string | number>)[sort.k] ?? '';
    };
    const sorted = [...ls].sort((a, b) => (val(a) > val(b) ? sort.d : val(a) < val(b) ? -sort.d : 0));
    const toggleSort = (k: string) => setSort((s) => ({ k, d: s.k === k ? -s.d : 1 }));
    const arrow = (k: string) => (sort.k === k ? (sort.d > 0 ? ' ↑' : ' ↓') : '');

    return (
      <>
        {stageCards}
        {toolbar}
        <div className="card rise" style={{ padding: 6 }}>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th className="sortable" onClick={() => toggleSort('company')}>Company{arrow('company')}</th>
                  <th className="sortable" onClick={() => toggleSort('contactName')}>Contact{arrow('contactName')}</th>
                  <th className="sortable" onClick={() => toggleSort('stage')}>Stage{arrow('stage')}</th>
                  <th className="sortable num" onClick={() => toggleSort('value')}>Value{arrow('value')}</th>
                  <th className="sortable num" onClick={() => toggleSort('w')}>Weighted{arrow('w')}</th>
                  <th className="sortable" onClick={() => toggleSort('owner')}>Owner{arrow('owner')}</th>
                  <th className="sortable" onClick={() => toggleSort('nextFollowUp')}>Follow-up{arrow('nextFollowUp')}</th>
                  <th className="sortable" onClick={() => toggleSort('source')}>Source{arrow('source')}</th>
                </tr>
              </thead>
              <tbody>
                {sorted.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="empty">
                      No leads here yet.
                    </td>
                  </tr>
                ) : (
                  sorted.map((l) => {
                    const s = getStage(data, l.stageId);
                    const u = getUser(data, l.ownerId);
                    return (
                      <tr key={l.id} className="click" onClick={() => onOpenLead(l.id)}>
                        <td style={{ fontWeight: 600 }}>{l.company}</td>
                        <td>{l.contactName}</td>
                        <td>
                          <Chip text={s.name} color={s.color} />
                        </td>
                        <td className="num">{money(l.value, cur)}</td>
                        <td className="num muted">{money((l.value * s.probability) / 100, cur)}</td>
                        <td>
                          <span className="row">
                            <Avatar name={u.name} color={u.color} size={22} />
                            {u.name.split(' ')[0]}
                          </span>
                        </td>
                        <td className={`nowrap ${l.nextFollowUp && daysDiff(l.nextFollowUp) < 0 ? 'dn' : ''}`}>
                          {l.nextFollowUp ? fmtDate(l.nextFollowUp) : '—'}
                        </td>
                        <td>{l.source}</td>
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

  // Stages Manager
  const moveStage = async (idx: number, dir: -1 | 1) => {
    const j = idx + dir;
    if (j < 0 || j >= data.stages.length) return;
    const ids = data.stages.map((s) => s.id);
    [ids[idx], ids[j]] = [ids[j], ids[idx]];
    await api.reorderStages(ids);
    await onRefresh();
  };

  const updateStage = async (s: LeadStage, changes: Partial<LeadStage>) => {
    await api.updateStage(s.id, { ...s, ...changes });
    await onRefresh('Stage updated');
  };

  return (
    <div className="card rise" style={{ maxWidth: 980 }}>
      <h3>
        Pipeline stages
        <span className="sm muted" style={{ fontWeight: 400, marginLeft: 6 }}>
          Order, rename, recolour and set the win probability used for expected revenue.
        </span>
      </h3>
      <div className="stg sm muted hm" style={{ paddingTop: 0 }}>
        <span />
        <span />
        <span>Name</span>
        <span>Probability %</span>
        <span>Type</span>
        <span>Leads</span>
        <span />
      </div>
      {data.stages.map((s, i) => {
        const ls = data.leads.filter((l) => l.stageId === s.id);
        return (
          <div key={s.id} className="stg">
            <div style={{ display: 'grid', gap: 2 }}>
              <button
                className="ib"
                style={{ width: 24, height: 22, borderRadius: 6 }}
                disabled={i === 0}
                onClick={() => moveStage(i, -1)}
                aria-label="Move up"
              >
                <Icon name="up" size={13} />
              </button>
              <button
                className="ib"
                style={{ width: 24, height: 22, borderRadius: 6 }}
                disabled={i === data.stages.length - 1}
                onClick={() => moveStage(i, 1)}
                aria-label="Move down"
              >
                <Icon name="down" size={13} />
              </button>
            </div>
            <button
              className="sw"
              style={{ ['--c' as string]: s.color }}
              onClick={() =>
                updateStage(s, {
                  color: STAGE_PALETTE[(STAGE_PALETTE.indexOf(s.color) + 1) % STAGE_PALETTE.length],
                })
              }
              aria-label="Change colour"
            />
            <input
              defaultValue={s.name}
              key={s.id + s.name}
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v && v !== s.name) updateStage(s, { name: v });
              }}
            />
            <input
              className="hm"
              type="number"
              min={0}
              max={100}
              defaultValue={s.probability}
              key={s.id + s.probability}
              onBlur={(e) => {
                const v = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                if (v !== s.probability) updateStage(s, { probability: v });
              }}
            />
            <select
              className="hm"
              value={s.kind}
              onChange={(e) => updateStage(s, { kind: e.target.value as LeadStage['kind'] })}
            >
              <option value="open">Open</option>
              <option value="won">Won</option>
              <option value="lost">Lost</option>
            </select>
            <span className="hm">
              {ls.length} · {compactMoney(ls.reduce((acc, l) => acc + l.value, 0), cur)}
            </span>
            <button
              className="ib"
              aria-label="Delete stage"
              onClick={async () => {
                try {
                  await api.deleteStage(s.id);
                  await onRefresh('Stage deleted');
                } catch (err) {
                  onError((err as Error).message);
                }
              }}
            >
              <Icon name="trash" size={15} color="var(--red)" />
            </button>
          </div>
        );
      })}
      <div style={{ marginTop: 14 }}>
        <button className="btn pri" onClick={onNewStage}>
          <Icon name="plus" size={16} />
          Add stage
        </button>
      </div>
    </div>
  );
}
