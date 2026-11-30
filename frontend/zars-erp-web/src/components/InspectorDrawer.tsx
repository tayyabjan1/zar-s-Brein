import { useState } from 'react';
import { api } from '../api';
import type { Lead, ProjectTask, WorkspaceData } from '../types';
import {
  calcQuoteTotals,
  fmtDate,
  getProject,
  getStage,
  getUser,
  money,
  paidForLead,
  QUOTE_STATUS_COLOR,
  SOURCES,
  STATUS_LIST,
} from '../utils';
import { Avatar, Chip, ProgressBar } from './Charts';
import { Icon } from './Icons';

interface Props {
  data: WorkspaceData;
  drawer: { kind: 'task' | 'lead'; id: string };
  onClose: () => void;
  onRefresh: (msg?: string) => Promise<void>;
  onMoveLeadStage: (lead: Lead, targetStageId: string) => Promise<void>;
  onRemindLead: (lead: Lead) => void;
  onRecordPayment: (
    leadId: string,
    preset?: { paymentType?: 'One-time' | 'Recurring'; billingCycle?: string; billingMonth?: string; amount?: number }
  ) => void;
  onNewQuoteForLead: (leadId: string) => void;
  onOpenQuote: (quoteId: string) => void;
}

export function InspectorDrawer({
  data,
  drawer,
  onClose,
  onRefresh,
  onMoveLeadStage,
  onRemindLead,
  onRecordPayment,
  onNewQuoteForLead,
  onOpenQuote,
}: Props) {
  const cur = data.settings.currencySymbol || 'Rs';
  const meId = data.settings.defaultUserId || 'u1';

  const [subText, setSubText] = useState('');
  const [noteText, setNoteText] = useState('');
  const [logFor, setLogFor] = useState('');
  const [logPct, setLogPct] = useState<number | ''>('');
  const [logNote, setLogNote] = useState('');

  if (drawer.kind === 'task') {
    const task = data.tasks.find((t) => t.id === drawer.id);
    if (!task) return null;
    const p = getProject(data, task.projectId);
    const doneSubs = task.subtasks.filter((s) => s.done).length;
    const effectiveLogFor = logFor || task.assignedToId;
    const effectiveLogPct = logPct === '' ? task.progressPct : logPct;

    const patchTask = async (changes: Partial<ProjectTask>, msg?: string) => {
      const updated: ProjectTask = { ...task, ...changes };
      if (changes.status === 'done') updated.progressPct = 100;
      if (changes.progressPct !== undefined) {
        if (changes.progressPct === 100) updated.status = 'done';
        else if (updated.status === 'todo' && changes.progressPct > 0) updated.status = 'doing';
        else if (updated.status === 'done' && changes.progressPct < 100) updated.status = 'doing';
      }
      await api.updateTask(task.id, updated);
      await onRefresh(msg);
    };

    return (
      <aside className="drawer" aria-label="Task inspector">
        <div className="dh">
          <Chip text={p.name} color={p.color} />
          <span className="sp" />
          <button className="ib" onClick={onClose} aria-label="Close">
            <Icon name="x" size={14} />
          </button>
        </div>

        <input
          className="dtitle"
          defaultValue={task.title}
          key={task.id + task.title}
          onBlur={(e) => {
            const val = e.target.value.trim();
            if (val && val !== task.title) patchTask({ title: val });
          }}
        />

        <div className="props">
          <span>Status</span>
          <select value={task.status} onChange={(e) => patchTask({ status: e.target.value as ProjectTask['status'] })}>
            {STATUS_LIST.map(([k, n]) => (
              <option key={k} value={k}>
                {n}
              </option>
            ))}
          </select>

          <span>Assignee</span>
          <select value={task.assignedToId} onChange={(e) => patchTask({ assignedToId: e.target.value })}>
            {data.team.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>

          <span>Priority</span>
          <select
            value={task.priority}
            onChange={(e) => patchTask({ priority: e.target.value as ProjectTask['priority'] })}
          >
            {['High', 'Medium', 'Low'].map((pr) => (
              <option key={pr} value={pr}>
                {pr}
              </option>
            ))}
          </select>

          <span>Due</span>
          <input type="date" value={task.dueDate} onChange={(e) => patchTask({ dueDate: e.target.value })} />

          <span>Project</span>
          <select value={task.projectId} onChange={(e) => patchTask({ projectId: e.target.value })}>
            {data.projects.map((pr) => (
              <option key={pr.id} value={pr.id}>
                {pr.name}
              </option>
            ))}
          </select>
        </div>

        <div className="dsec">
          <div className="row">
            <b style={{ margin: 0 }}>Progress</b>
            <span className="sp" />
            <span style={{ fontWeight: 650, fontSize: 18 }}>{task.progressPct}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={task.progressPct}
            onChange={(e) => patchTask({ progressPct: Number(e.target.value) })}
          />
        </div>

        <div className="dsec">
          <b>Description</b>
          <textarea
            rows={3}
            placeholder="Add task details..."
            defaultValue={task.description}
            key={task.id + '-desc'}
            onBlur={(e) => {
              if (e.target.value !== task.description) patchTask({ description: e.target.value });
            }}
          />
        </div>

        <div className="dsec">
          <b>
            Checklist {task.subtasks.length > 0 && <span className="muted">{doneSubs}/{task.subtasks.length}</span>}
          </b>
          {task.subtasks.map((s) => (
            <label key={s.id} className={`chk ${s.done ? 'done' : ''}`}>
              <input
                type="checkbox"
                checked={s.done}
                onChange={async () => {
                  await api.toggleSubtask(s.id);
                  await onRefresh();
                }}
              />
              <span style={{ flex: 1 }}>{s.title}</span>
              <button
                type="button"
                className="ib"
                style={{ width: 24, height: 24 }}
                onClick={async (e) => {
                  e.preventDefault();
                  await api.deleteSubtask(s.id);
                  await onRefresh();
                }}
              >
                <Icon name="x" size={11} />
              </button>
            </label>
          ))}
          <form
            className="row"
            style={{ marginTop: 6 }}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!subText.trim()) return;
              await api.addSubtask(task.id, subText.trim());
              setSubText('');
              await onRefresh();
            }}
          >
            <input
              value={subText}
              onChange={(e) => setSubText(e.target.value)}
              placeholder="Add a checklist item"
            />
            <button className="btn sm">Add</button>
          </form>
        </div>

        <div className="dsec">
          <b>Log an update (Self or On Behalf Of)</b>
          <form
            style={{ display: 'grid', gap: 8 }}
            onSubmit={async (e) => {
              e.preventDefault();
              await api.addTaskLog(task.id, {
                enteredById: meId,
                forMemberId: effectiveLogFor,
                progressPct: Number(effectiveLogPct) || 0,
                note: logNote,
              });
              setLogNote('');
              setLogPct('');
              const targetUser = getUser(data, effectiveLogFor);
              await onRefresh(
                effectiveLogFor !== meId ? `Update logged for ${targetUser.name}` : 'Update logged'
              );
            }}
          >
            <div className="row">
              <label className="sm muted" style={{ flex: 1, display: 'grid', gap: 4 }}>
                On behalf of
                <select value={effectiveLogFor} onChange={(e) => setLogFor(e.target.value)}>
                  {data.team.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="sm muted" style={{ width: 96, display: 'grid', gap: 4 }}>
                Progress %
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={effectiveLogPct}
                  onChange={(e) => setLogPct(Number(e.target.value))}
                />
              </label>
            </div>
            <textarea
              rows={2}
              value={logNote}
              onChange={(e) => setLogNote(e.target.value)}
              placeholder="What changed?"
            />
            <button className="btn pri" style={{ justifySelf: 'start' }}>
              Add update
            </button>
          </form>
        </div>

        <div className="dsec">
          <b>History</b>
          {task.logs.length === 0 ? (
            <p className="muted sm">No updates yet.</p>
          ) : (
            task.logs.map((l) => {
              const forU = getUser(data, l.forMemberId);
              const byU = getUser(data, l.enteredById);
              return (
                <div key={l.id} className="log">
                  <Avatar name={forU.name} color={forU.color} size={26} />
                  <div>
                    <b style={{ fontWeight: 600 }}>{forU.name}</b>{' '}
                    <span className="muted">
                      · {l.progressPct}% · {fmtDate(l.date)}
                    </span>
                    {l.enteredById !== l.forMemberId && (
                      <div className="sm muted">Entered by {byU.name}</div>
                    )}
                    {l.note && <p>{l.note}</p>}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <button
          className="btn danger"
          style={{ marginTop: 10 }}
          onClick={async () => {
            await api.deleteTask(task.id);
            onClose();
            await onRefresh('Task deleted');
          }}
        >
          Delete task
        </button>
      </aside>
    );
  }

  // Lead Inspector
  const lead = data.leads.find((l) => l.id === drawer.id);
  if (!lead) return null;
  const st = getStage(data, lead.stageId);
  const si = data.stages.findIndex((x) => x.id === lead.stageId);
  const pd = paidForLead(data, lead.id);
  const leadPayments = data.payments.filter((p) => p.leadId === lead.id).sort((a, b) => (a.date < b.date ? 1 : -1));
  const linkedQuotes = data.quotes.filter((q) => q.leadId === lead.id);

  const patchLead = async (changes: Partial<Lead>, msg?: string) => {
    await api.updateLead(lead.id, { ...lead, ...changes });
    await onRefresh(msg);
  };

  return (
    <aside className="drawer" aria-label="Lead inspector">
      <div className="dh">
        <Chip text={st.name} color={st.color} />
        {lead.sslAllotted && <Chip text="SSL" color="#34c759" />}
        <span className="sm muted">{st.probability}% likely</span>
        <span className="sp" />
        <button className="btn sm" style={{ padding: '4px 9px', fontSize: 12 }} onClick={() => onRemindLead(lead)}>
          🔔 Remind
        </button>
        <button className="ib" onClick={onClose} aria-label="Close">
          <Icon name="x" size={14} />
        </button>
      </div>

      <input
        className="dtitle"
        defaultValue={lead.company}
        key={lead.id + lead.company}
        onBlur={(e) => {
          const v = e.target.value.trim();
          if (v && v !== lead.company) patchLead({ company: v });
        }}
      />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, margin: '8px 0 6px' }}>
        <div style={{ padding: '10px 12px', borderRadius: 12, background: 'var(--bg-soft)', border: '1px solid var(--line)' }}>
          <div className="sm muted" style={{ fontSize: 11, fontWeight: 600 }}>Installation / Implementation</div>
          <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.02em', marginTop: 2 }}>
            {money(lead.value, cur)}
          </div>
          <div className="sm muted" style={{ fontSize: 11, marginTop: 2 }}>One-time payment</div>
        </div>
        <div style={{ padding: '10px 12px', borderRadius: 12, background: 'var(--bg-soft)', border: '1px solid var(--line)', opacity: st.kind === 'lost' ? 0.55 : 1 }}>
          <div className="sm muted" style={{ fontSize: 11, fontWeight: 600 }}>Recurring revenue</div>
          <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.02em', marginTop: 2, color: st.kind === 'lost' ? 'var(--muted)' : '#af52de', textDecoration: st.kind === 'lost' ? 'line-through' : 'none' }}>
            {money(lead.recurringValue || 0, cur)}
          </div>
          <div className="sm muted" style={{ fontSize: 11, marginTop: 2 }}>
            {st.kind === 'lost' ? 'Not counted (Lost)' : `${lead.recurringCycle || 'Monthly'} · Active`}
          </div>
        </div>
      </div>

      <div className="track">
        {data.stages.map((x, i) => (
          <button
            key={x.id}
            style={{ ['--c' as string]: x.color }}
            className={x.id === lead.stageId ? 'cur' : i < si && x.kind !== 'lost' ? 'past' : ''}
            onClick={() => onMoveLeadStage(lead, x.id)}
          >
            {x.name}
          </button>
        ))}
      </div>

      <div className="props">
        <span>Contact</span>
        <input
          defaultValue={lead.contactName}
          key={lead.id + '-cn'}
          onBlur={(e) => e.target.value !== lead.contactName && patchLead({ contactName: e.target.value })}
        />
        <span>Install / Impl. (One-time)</span>
        <input
          type="number"
          defaultValue={lead.value}
          key={lead.id + '-val'}
          onBlur={(e) => Number(e.target.value) !== lead.value && patchLead({ value: Number(e.target.value) || 0 })}
        />
        <span>Recurring revenue</span>
        <input
          type="number"
          defaultValue={lead.recurringValue || 0}
          key={lead.id + '-rval'}
          onBlur={(e) =>
            Number(e.target.value) !== (lead.recurringValue || 0) &&
            patchLead({ recurringValue: Number(e.target.value) || 0 })
          }
        />
        <span>Recurring cycle</span>
        <select
          value={lead.recurringCycle || 'Monthly'}
          onChange={(e) => patchLead({ recurringCycle: e.target.value })}
        >
          <option value="Monthly">Monthly</option>
          <option value="Quarterly">Quarterly</option>
          <option value="Yearly">Yearly</option>
        </select>
        <span>Assigned to</span>
        <select
          value={lead.ownerId}
          onChange={(e) => {
            const target = getUser(data, e.target.value);
            patchLead({ ownerId: e.target.value }, `Assigned to ${target.name}`);
          }}
        >
          {data.team.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
        <span>Created by</span>
        <div className="row" style={{ gap: 8, padding: '4px 2px' }}>
          {(() => {
            const creator = getUser(data, lead.createdById || lead.ownerId);
            return (
              <>
                <Avatar name={creator.name} color={creator.color} size={22} />
                <span style={{ fontWeight: 500 }}>{creator.name}</span>
                {lead.createdDate && <span className="sm muted">· {fmtDate(lead.createdDate)}</span>}
              </>
            );
          })()}
        </div>
        <span>Source</span>
        <select value={lead.source} onChange={(e) => patchLead({ source: e.target.value })}>
          {SOURCES.map((src) => (
            <option key={src} value={src}>
              {src}
            </option>
          ))}
        </select>
        <span>Phone</span>
        <input
          defaultValue={lead.phone}
          key={lead.id + '-ph'}
          onBlur={(e) => e.target.value !== lead.phone && patchLead({ phone: e.target.value })}
        />
        <span>Email</span>
        <input
          defaultValue={lead.email}
          key={lead.id + '-em'}
          onBlur={(e) => e.target.value !== lead.email && patchLead({ email: e.target.value })}
        />
        <span>Follow-up</span>
        <input type="date" value={lead.nextFollowUp} onChange={(e) => patchLead({ nextFollowUp: e.target.value })} />
        <span>Date of installation</span>
        <input
          type="date"
          value={lead.installationDate || ''}
          onChange={(e) => patchLead({ installationDate: e.target.value }, 'Installation date updated')}
        />
        <span>Allot SSL</span>
        <label className="row" style={{ gap: 8, cursor: 'pointer', padding: '4px 0' }}>
          <input
            type="checkbox"
            checked={!!lead.sslAllotted}
            style={{ width: 'auto' }}
            onChange={(e) => patchLead({ sslAllotted: e.target.checked }, e.target.checked ? 'SSL allotted' : 'SSL removed')}
          />
          <span className="sm" style={{ fontWeight: 500, color: lead.sslAllotted ? '#34c759' : 'var(--muted)' }}>
            {lead.sslAllotted ? 'SSL Allotted' : 'Not allotted'}
          </span>
        </label>
        {lead.sslAllotted && (
          <>
            <span>SSL Domain</span>
            <input
              defaultValue={lead.sslDomain || ''}
              placeholder="e.g. client.zarstech.com"
              key={lead.id + '-ssldom'}
              onBlur={(e) => e.target.value !== (lead.sslDomain || '') && patchLead({ sslDomain: e.target.value })}
            />
            <span>SSL Expiry</span>
            <input
              type="date"
              value={lead.sslExpiryDate || ''}
              onChange={(e) => patchLead({ sslExpiryDate: e.target.value })}
            />
          </>
        )}
        <span>Trial period (From)</span>
        <input
          type="date"
          value={lead.trialStartDate || ''}
          onChange={(e) => patchLead({ trialStartDate: e.target.value })}
        />
        <span>Trial period (To)</span>
        <input
          type="date"
          value={lead.trialEndDate || ''}
          onChange={(e) => patchLead({ trialEndDate: e.target.value })}
        />
        <span>Support date</span>
        <input
          type="date"
          value={lead.supportDate || ''}
          onChange={(e) => patchLead({ supportDate: e.target.value })}
        />
        <span>Support time (From)</span>
        <input
          defaultValue={lead.supportTimeFrom || ''}
          placeholder="e.g. 09:00 AM"
          key={lead.id + '-stf'}
          onBlur={(e) => e.target.value !== (lead.supportTimeFrom || '') && patchLead({ supportTimeFrom: e.target.value })}
        />
        <span>Support time (To)</span>
        <input
          defaultValue={lead.supportTimeTo || ''}
          placeholder="e.g. 06:00 PM"
          key={lead.id + '-stt'}
          onBlur={(e) => e.target.value !== (lead.supportTimeTo || '') && patchLead({ supportTimeTo: e.target.value })}
        />
        {lead.devDueDate && (
          <>
            <span>Dev due date</span>
            <span className="sm" style={{ fontWeight: 600, padding: '6px 0' }}>
              {fmtDate(lead.devDueDate)}{lead.devAssignedToId ? ` · ${getUser(data, lead.devAssignedToId).name}` : ''}
            </span>
          </>
        )}
      </div>

      {/* 9. Monthly Hisab (Recurring Ledger) */}
      {((lead.recurringValue || 0) > 0 || st.name.toLowerCase().includes('recurr') || st.name.toLowerCase().includes('support') || st.kind === 'won') && (
        <div className="dsec">
          {(() => {
            const monthlyAmt = Number(lead.recurringValue) || 0;
            const now = new Date();
            const curYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
            const startYm = (lead.installationDate || lead.createdDate || curYm).slice(0, 7);
            const monthsList: string[] = [];
            const [sy, sm] = startYm.split('-').map(Number);
            if (!Number.isNaN(sy) && !Number.isNaN(sm)) {
              let y = sy;
              let mo = sm;
              let guard = 0;
              while (`${y}-${String(mo).padStart(2, '0')}` <= curYm && guard < 12) {
                monthsList.push(`${y}-${String(mo).padStart(2, '0')}`);
                mo++;
                if (mo > 12) {
                  mo = 1;
                  y++;
                }
                guard++;
              }
            }
            if (monthsList.length === 0) monthsList.push(curYm);
            const recentMonths = monthsList.slice(-6).reverse();
            const recPays = leadPayments.filter((p) => p.paymentType === 'Recurring');
            const totalDue = recentMonths.length * monthlyAmt;
            const totalPaid = recPays.reduce((s, p) => s + p.amount, 0);
            const totalBal = Math.max(0, totalDue - totalPaid);
            const cleanPhone = (lead.phone || '').replace(/[^\d]/g, '');

            const sendMonthlyDoc = async (kind: 'quotation' | 'receipt', ym: string, paidAmt: number) => {
              const company = data.settings.companyName || 'ZarsTech';
              const text =
                kind === 'quotation'
                  ? `Assalam-o-Alaikum ${lead.contactName || lead.company},\n\n*Monthly Recurring Quotation (${ym})*\nClient: ${lead.company}\nMonthly Charges: *${money(monthlyAmt, cur)}*\nPrevious Balance: ${money(totalBal, cur)}\n\nRegards,\n${company}`
                  : `Assalam-o-Alaikum ${lead.contactName || lead.company},\n\n*Payment Received Note (${ym})*\nClient: ${lead.company}\nAmount Received: *${money(paidAmt || monthlyAmt, cur)}*\nRemaining Monthly Hisab: ${money(Math.max(0, monthlyAmt - paidAmt), cur)}\n\nThank you!\n${company}`;
              if (cleanPhone) {
                window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
              } else {
                try {
                  await navigator.clipboard.writeText(text);
                } catch {
                  /* ignore */
                }
              }
              await api.addLeadNote(
                lead.id,
                kind === 'quotation'
                  ? `Monthly quotation sent for ${ym} (${money(monthlyAmt, cur)})`
                  : `Received note sent for ${ym} (${money(paidAmt || monthlyAmt, cur)})`
              );
              await onRefresh(kind === 'quotation' ? `Monthly quotation sent (${ym})` : `Received note sent (${ym})`);
            };

            return (
              <>
                <div className="row" style={{ marginBottom: 8 }}>
                  <b style={{ margin: 0 }}>Monthly Hisab (Recurring Ledger)</b>
                  <span className="sp" />
                  <Chip
                    text={totalBal > 0 ? `Due: ${money(totalBal, cur)}` : 'All Clear'}
                    color={totalBal > 0 ? '#ff9f0a' : '#34c759'}
                  />
                </div>
                <div className="sm muted" style={{ marginBottom: 8 }}>
                  Monthly rate: <b>{money(monthlyAmt, cur)}</b> · Paid: <b className="up">{money(totalPaid, cur)}</b>
                </div>
                <div style={{ display: 'grid', gap: 6 }}>
                  {recentMonths.map((ym) => {
                    const paidInMonth = recPays
                      .filter((p) => (p.billingMonth || p.date.slice(0, 7)) === ym)
                      .reduce((s, p) => s + p.amount, 0);
                    const bal = Math.max(0, monthlyAmt - paidInMonth);
                    return (
                      <div
                        key={ym}
                        style={{
                          padding: '8px 10px',
                          borderRadius: 10,
                          background: 'var(--fill)',
                          display: 'grid',
                          gap: 6,
                        }}
                      >
                        <div className="row" style={{ gap: 6 }}>
                          <b style={{ fontSize: 13 }}>{ym}</b>
                          <Chip
                            text={bal === 0 && monthlyAmt > 0 ? 'Paid' : paidInMonth > 0 ? 'Partial' : 'Pending'}
                            color={bal === 0 && monthlyAmt > 0 ? '#34c759' : paidInMonth > 0 ? '#ff9f0a' : '#8e8e93'}
                          />
                          <span className="sp" />
                          <span className="sm muted">
                            Paid <b className="up">{money(paidInMonth, cur)}</b> / {money(monthlyAmt, cur)}
                          </span>
                        </div>
                        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn sm"
                            style={{ padding: '3px 8px', fontSize: 11.5 }}
                            onClick={() => sendMonthlyDoc('quotation', ym, paidInMonth)}
                          >
                            📄 Monthly Quote
                          </button>
                          <button
                            type="button"
                            className="btn sm"
                            style={{ padding: '3px 8px', fontSize: 11.5 }}
                            onClick={() => sendMonthlyDoc('receipt', ym, paidInMonth)}
                          >
                            ✓ Received Note
                          </button>
                          <button
                            type="button"
                            className="btn pri sm"
                            style={{ padding: '3px 8px', fontSize: 11.5 }}
                            onClick={() =>
                              onRecordPayment(lead.id, {
                                paymentType: 'Recurring',
                                billingCycle: lead.recurringCycle || 'Monthly',
                                billingMonth: ym,
                                amount: bal > 0 ? bal : monthlyAmt,
                              })
                            }
                          >
                            + Pay
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            );
          })()}
        </div>
      )}

      <div className="dsec">
        <div className="row">
          <b style={{ margin: 0 }}>Payments</b>
          <span className="sp" />
          <button className="btn sm" onClick={() => onRecordPayment(lead.id)}>
            Record payment
          </button>
        </div>
        <div style={{ margin: '10px 0 4px' }}>
          <ProgressBar pct={(pd / Math.max(1, lead.value)) * 100} color="#30b14c" />
        </div>
        <div className="sm muted">
          {money(pd, cur)} received · {money(Math.max(0, lead.value - pd), cur)} remaining
        </div>
        {leadPayments.length > 0 && (
          <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
            {leadPayments.map((p) => (
              <div
                key={p.id}
                style={{
                  padding: '8px 10px',
                  borderRadius: 10,
                  background: 'var(--fill)',
                  display: 'grid',
                  gap: 6,
                }}
              >
                <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <b style={{ fontWeight: 600, color: 'var(--green)' }}>{money(p.amount, cur)}</b>
                  <Chip
                    text={p.paymentType === 'Recurring' ? `Recurring${p.billingCycle ? ` · ${p.billingCycle}` : ''}` : 'One-time'}
                    color={p.paymentType === 'Recurring' ? '#af52de' : '#34c759'}
                  />
                  <span className="sm muted">
                    {p.method} · {fmtDate(p.date)}
                  </span>
                  <span className="sp" />
                  {p.attachmentData && (
                    <a
                      href={p.attachmentData}
                      download={p.attachmentName || `receipt-${p.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn sm"
                      style={{ padding: '3px 9px', minHeight: 24, fontSize: 12 }}
                    >
                      📎 {p.attachmentName ? p.attachmentName.slice(0, 16) : 'Receipt'}
                    </a>
                  )}
                </div>
                {p.attachmentData && p.attachmentData.startsWith('data:image/') && (
                  <a href={p.attachmentData} target="_blank" rel="noopener noreferrer">
                    <img
                      src={p.attachmentData}
                      alt={p.attachmentName || 'Payment receipt'}
                      style={{
                        width: '100%',
                        maxHeight: 130,
                        objectFit: 'cover',
                        borderRadius: 8,
                        border: '1px solid var(--line)',
                        display: 'block',
                      }}
                    />
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="dsec">
        <div className="row">
          <b style={{ margin: 0 }}>Quotations</b>
          <span className="sp" />
          <button className="btn sm" onClick={() => onNewQuoteForLead(lead.id)}>
            New quotation
          </button>
        </div>
        {linkedQuotes.length === 0 ? (
          <p className="muted sm" style={{ margin: '8px 0 0' }}>
            None yet.
          </p>
        ) : (
          linkedQuotes.map((q) => (
            <div
              key={q.id}
              className="row"
              style={{ padding: '7px 0', cursor: 'pointer' }}
              onClick={() => onOpenQuote(q.id)}
            >
              <b style={{ fontWeight: 600 }}>{q.number}</b>
              <Chip text={q.status} color={QUOTE_STATUS_COLOR[q.status] || '#8e8e93'} />
              <span className="sp" />
              <span>{money(calcQuoteTotals(q).total, cur)}</span>
            </div>
          ))
        )}
      </div>

      <div className="dsec">
        <b>Notes & activity</b>
        <form
          className="row"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!noteText.trim()) return;
            await api.addLeadNote(lead.id, noteText.trim());
            setNoteText('');
            await onRefresh('Note added');
          }}
        >
          <input
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Add a note or call summary"
          />
          <button className="btn sm">Add</button>
        </form>
        <div className="feed" style={{ marginTop: 8 }}>
          {lead.activities.map((a) => (
            <div key={a.id}>
              <span>{a.text}</span>
              <time>{fmtDate(a.date)}</time>
            </div>
          ))}
        </div>
      </div>

      <button
        className="btn danger"
        style={{ marginTop: 10 }}
        onClick={async () => {
          await api.deleteLead(lead.id);
          onClose();
          await onRefresh('Lead deleted');
        }}
      >
        Delete lead
      </button>
    </aside>
  );
}
