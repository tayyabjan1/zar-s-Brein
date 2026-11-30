import { useState } from 'react';
import { api } from '../api';
import type { Expense, MarketingChannel, WorkspaceData } from '../types';
import {
  calcFinance,
  compactMoney,
  EXP_CATS,
  EXP_COLORS,
  fmtDateYear,
  getStage,
  lastSixMonths,
  money,
  paidForLead,
} from '../utils';
import { Chip, ColumnChart, DonutChart, KpiCard, Legend, ProgressBar } from '../components/Charts';
import { Icon } from '../components/Icons';

interface Props {
  data: WorkspaceData;
  sub: string;
  onOpenLead: (id: string) => void;
  onNewPayment: (leadId?: string) => void;
  onEditExpense: (e: Expense) => void;
  onNewChannel: () => void;
  onEditChannel: (c: MarketingChannel) => void;
  onRefresh: (msg?: string) => Promise<void>;
}

export function FinanceView({
  data,
  sub,
  onOpenLead,
  onNewPayment,
  onEditExpense,
  onNewChannel,
  onEditChannel,
  onRefresh,
}: Props) {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const cur = data.settings.currencySymbol || 'Rs';
  const f = calcFinance(data, fromDate || undefined, toDate || undefined);
  const m = lastSixMonths();

  const inRange = (d: string) => {
    if (!d) return !fromDate && !toDate;
    if (fromDate && d < fromDate) return false;
    if (toDate && d > toDate) return false;
    return true;
  };

  const setThisMonth = () => {
    const now = new Date();
    const y = now.getFullYear();
    const mo = String(now.getMonth() + 1).padStart(2, '0');
    const lastDay = String(new Date(y, now.getMonth() + 1, 0).getDate()).padStart(2, '0');
    setFromDate(`${y}-${mo}-01`);
    setToDate(`${y}-${mo}-${lastDay}`);
  };

  const setLast30 = () => {
    const now = new Date();
    const past = new Date(now);
    past.setDate(past.getDate() - 30);
    setFromDate(past.toISOString().slice(0, 10));
    setToDate(now.toISOString().slice(0, 10));
  };

  const dateFilterBar = (
    <div className="toolbar" style={{ marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
      <span className="sm muted" style={{ fontWeight: 600 }}>Date range:</span>
      <label className="row sm" style={{ gap: 6 }}>
        <span className="muted">From</span>
        <input type="date" className="inp" style={{ padding: '5px 8px', width: 142 }} value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
      </label>
      <label className="row sm" style={{ gap: 6 }}>
        <span className="muted">To</span>
        <input type="date" className="inp" style={{ padding: '5px 8px', width: 142 }} value={toDate} onChange={(e) => setToDate(e.target.value)} />
      </label>
      <button type="button" className="btn sm" onClick={setThisMonth}>This month</button>
      <button type="button" className="btn sm" onClick={setLast30}>Last 30 days</button>
      {(fromDate || toDate) && (
        <button type="button" className="btn sm" onClick={() => { setFromDate(''); setToDate(''); }}>
          Clear
        </button>
      )}
    </div>
  );

  if (sub === 'overview') {
    const cats = EXP_CATS.map((c) => {
      const v = data.expenses.filter((e) => e.category === c && inRange(e.date)).reduce((s, e) => s + e.amount, 0);
      return { name: c, color: EXP_COLORS[c], value: v, fmt: compactMoney(v, cur) };
    });

    const cashSeries = [
      {
        name: 'Received',
        color: '#30b14c',
        values: m.map(([k]) => data.payments.filter((p) => !!p.leadId && p.date.startsWith(k) && inRange(p.date)).reduce((s, p) => s + p.amount, 0)),
      },
      {
        name: 'Expenses',
        color: '#ff9f0a',
        values: m.map(([k]) => data.expenses.filter((e) => e.date.startsWith(k) && inRange(e.date)).reduce((s, e) => s + e.amount, 0)),
      },
    ];

    const expectedBreakdown = [
      { label: 'Quotation shared', val: f.quoteSharedVal, color: '#5856d6' },
      { label: 'Near closing', val: f.nearClosingVal, color: '#ff9f0a' },
      { label: 'Development / Installation', val: f.devInstallVal, color: '#0a84ff' },
    ];
    const maxExpBar = Math.max(1, ...expectedBreakdown.map((x) => x.val));

    return (
      <>
        {dateFilterBar}
        <div className="grid g4">
          <div className="card kpi rise hov" style={{ ['--i' as string]: 0 }}>
            <div className="l">
              <i className="dot" style={{ ['--c' as string]: '#5856d6' }} />
              Expected revenue
            </div>
            <div className="v">{compactMoney(f.expectedTotal, cur)}</div>
            <div style={{ display: 'grid', gap: 3, marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--line)', fontSize: 12 }}>
              {expectedBreakdown.map((b) => (
                <div key={b.label} className="row" style={{ gap: 6 }}>
                  <i className="dot" style={{ ['--c' as string]: b.color, width: 6, height: 6 }} />
                  <span className="muted" style={{ flex: 1 }}>{b.label}</span>
                  <span style={{ fontWeight: 600 }}>{compactMoney(b.val, cur)}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="card kpi rise hov" style={{ ['--i' as string]: 1 }}>
            <div className="l">
              <i className="dot" style={{ ['--c' as string]: '#af52de' }} />
              Recurring revenue
            </div>
            <div className="v">{compactMoney(f.activeRecurring, cur)}</div>
            <div style={{ display: 'grid', gap: 3, marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--line)', fontSize: 12 }}>
              <div className="row" style={{ gap: 6 }}>
                <i className="dot" style={{ ['--c' as string]: '#af52de', width: 6, height: 6 }} />
                <span className="muted" style={{ flex: 1 }}>Active leads (non-lost)</span>
                <span style={{ fontWeight: 600 }}>{f.activeRecurringCount}</span>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <i className="dot" style={{ ['--c' as string]: '#34c759', width: 6, height: 6 }} />
                <span className="muted" style={{ flex: 1 }}>Collected so far</span>
                <span style={{ fontWeight: 600 }}>{compactMoney(f.recurringRec, cur)}</span>
              </div>
            </div>
          </div>
          <div className="card kpi rise hov" style={{ ['--i' as string]: 2 }}>
            <div className="l">
              <i className="dot" style={{ ['--c' as string]: '#28a745' }} />
              Payments received
            </div>
            <div className="v">{compactMoney(f.rec, cur)}</div>
            <div style={{ display: 'grid', gap: 3, marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--line)', fontSize: 12 }}>
              <div className="row" style={{ gap: 6 }}>
                <i className="dot" style={{ ['--c' as string]: '#34c759', width: 6, height: 6 }} />
                <span className="muted" style={{ flex: 1 }}>One-time (Install/Impl)</span>
                <span style={{ fontWeight: 600 }}>{compactMoney(f.oneTimeRec, cur)}</span>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <i className="dot" style={{ ['--c' as string]: '#af52de', width: 6, height: 6 }} />
                <span className="muted" style={{ flex: 1 }}>Recurring</span>
                <span style={{ fontWeight: 600 }}>{compactMoney(f.recurringRec, cur)}</span>
              </div>
            </div>
          </div>
          <div className="card kpi rise hov" style={{ ['--i' as string]: 3 }}>
            <div className="l">
              <i className="dot" style={{ ['--c' as string]: '#8e8e93' }} />
              Net cash
            </div>
            <div className="v">{compactMoney(f.net, cur)}</div>
            <div style={{ display: 'grid', gap: 3, marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--line)', fontSize: 12 }}>
              <div className="row" style={{ gap: 6 }}>
                <i className="dot" style={{ ['--c' as string]: '#ff9f0a', width: 6, height: 6 }} />
                <span className="muted" style={{ flex: 1 }}>Expenses</span>
                <span style={{ fontWeight: 600 }}>{compactMoney(f.exp, cur)}</span>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <span className="muted" style={{ flex: 1 }}>Status</span>
                <span style={{ fontWeight: 600 }} className={f.net >= 0 ? 'up' : 'dn'}>
                  {f.net >= 0 ? 'Positive' : 'Negative'}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid g21" style={{ marginTop: 16 }}>
          <div className="card rise" style={{ ['--i' as string]: 4 }}>
            <h3>
              Received vs expenses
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

          <div className="card rise" style={{ ['--i' as string]: 5 }}>
            <h3>Expenses by category</h3>
            <div className="row" style={{ gap: 18, flexWrap: 'wrap' }}>
              <DonutChart parts={cats} center={compactMoney(f.exp, cur)} sublabel="total" />
              <div style={{ flex: 1, minWidth: 150 }}>
                <Legend parts={cats} />
              </div>
            </div>
          </div>
        </div>

        <div className="card rise" style={{ ['--i' as string]: 6, marginTop: 16 }}>
          <h3>
            Expected revenue breakdown
            <span className="sp" />
            <span style={{ fontWeight: 700, color: 'var(--ink)' }}>Total: {money(f.expectedTotal, cur)}</span>
          </h3>
          <div className="pipe">
            {expectedBreakdown.map((b) => (
              <div key={b.label} className="pr" style={{ gridTemplateColumns: '180px minmax(0,1fr) 100px' }}>
                <span className="row">
                  <i className="dot" style={{ ['--c' as string]: b.color }} />
                  {b.label}
                </span>
                <ProgressBar pct={(b.val / maxExpBar) * 100} color={b.color} />
                <span className="num">{compactMoney(b.val, cur)}</span>
              </div>
            ))}
          </div>
        </div>
      </>
    );
  }

  if (sub === 'income') {
    const rcv = f.won.map((l) => ({ l, p: paidForLead(data, l.id) })).filter((x) => x.p < x.l.value);
    const sortedPayments = data.payments.filter((p) => !!p.leadId && inRange(p.date)).sort((a, b) => (a.date < b.date ? 1 : -1));
    return (
      <>
        {dateFilterBar}
        <div className="grid g12">
        <div className="card rise">
          <h3>
            Receivables
            <span className="sm muted" style={{ fontWeight: 400 }}>
              {compactMoney(f.out, cur)} outstanding
            </span>
          </h3>
          {rcv.length === 0 ? (
            <p className="muted">Everything booked has been collected.</p>
          ) : (
            rcv.map(({ l, p }) => {
              const st = getStage(data, l.stageId);
              return (
                <div key={l.id} style={{ padding: '9px 0', borderTop: '1px solid var(--line)' }}>
                  <div className="row">
                    <b style={{ flex: 1, cursor: 'pointer' }} onClick={() => onOpenLead(l.id)}>
                      {l.company}
                    </b>
                    <Chip text={st.name} color={st.color} />
                  </div>
                  <div className="row" style={{ margin: '6px 0 4px' }}>
                    <ProgressBar pct={(p / Math.max(1, l.value)) * 100} color="#30b14c" flex />
                    <button className="btn sm" onClick={() => onNewPayment(l.id)}>
                      Record
                    </button>
                  </div>
                  <div className="sm muted">
                    {money(p, cur)} of {money(l.value, cur)} · {money(l.value - p, cur)} due
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="card rise" style={{ ['--i' as string]: 1, padding: 6 }}>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Client</th>
                  <th>Type</th>
                  <th>Method</th>
                  <th>Receipt</th>
                  <th className="num">Amount</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {sortedPayments.map((p) => {
                  const l = p.leadId ? data.leads.find((x) => x.id === p.leadId) : null;
                  const isRec = p.paymentType === 'Recurring';
                  return (
                    <tr key={p.id}>
                      <td className="nowrap">{fmtDateYear(p.date)}</td>
                      <td style={{ fontWeight: 500 }}>{l ? l.company : p.clientName || '—'}</td>
                      <td>
                        <Chip
                          text={isRec ? `Recurring${p.billingCycle ? ` · ${p.billingCycle}` : ''}` : 'One-time'}
                          color={isRec ? '#af52de' : '#34c759'}
                        />
                      </td>
                      <td>{p.method}</td>
                      <td>
                        {p.attachmentData ? (
                          <a
                            href={p.attachmentData}
                            download={p.attachmentName || `receipt-${p.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="link-btn"
                          >
                            📎 {p.attachmentName ? p.attachmentName.slice(0, 18) : 'View'}
                          </a>
                        ) : (
                          <span className="sm muted">—</span>
                        )}
                      </td>
                      <td className="num">{money(p.amount, cur)}</td>
                      <td>
                        <button
                          className="ib"
                          aria-label="Delete payment"
                          onClick={async () => {
                            await api.deletePayment(p.id);
                            await onRefresh('Payment deleted');
                          }}
                        >
                          <Icon name="trash" size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      </>
    );
  }

  if (sub === 'expenses') {
    const filteredExp = data.expenses.filter((e) => inRange(e.date));
    const expSeries = [
      {
        name: 'Expenses',
        color: '#5856d6',
        values: m.map(([k]) => filteredExp.filter((e) => e.date.startsWith(k)).reduce((s, e) => s + e.amount, 0)),
      },
    ];
    const maxCat = Math.max(
      1,
      ...EXP_CATS.map((k) => filteredExp.filter((e) => e.category === k).reduce((s, e) => s + e.amount, 0))
    );
    const sortedExp = [...filteredExp].sort((a, b) => (a.date < b.date ? 1 : -1));

    return (
      <>
        {dateFilterBar}
        <div className="grid g21">
          <div className="card rise">
            <h3>Monthly expenses</h3>
            <ColumnChart labels={m.map((x) => x[1])} series={expSeries} cur={cur} />
          </div>
          <div className="card rise" style={{ ['--i' as string]: 1 }}>
            <h3>By category</h3>
            <div className="pipe">
              {EXP_CATS.map((c) => {
                const v = data.expenses.filter((e) => e.category === c).reduce((s, e) => s + e.amount, 0);
                return (
                  <div key={c} className="pr" style={{ gridTemplateColumns: '90px minmax(0,1fr) 70px' }}>
                    <span>{c}</span>
                    <ProgressBar pct={(v / maxCat) * 100} color={EXP_COLORS[c]} />
                    <span className="num">{compactMoney(v, cur)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="card rise" style={{ ['--i' as string]: 2, marginTop: 16, padding: 6 }}>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Category</th>
                  <th>Description</th>
                  <th className="num">Amount</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {sortedExp.map((e) => (
                  <tr key={e.id} className="click" onClick={() => onEditExpense(e)}>
                    <td className="nowrap">{fmtDateYear(e.date)}</td>
                    <td>
                      <Chip text={e.category} color={EXP_COLORS[e.category] || '#8e8e93'} />
                    </td>
                    <td>{e.description}</td>
                    <td className="num">{money(e.amount, cur)}</td>
                    <td className="muted">›</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </>
    );
  }

  // Marketing
  const mktSeries = [
    { name: 'Budget', color: '#c7c7cc', values: data.channels.map((c) => c.budget) },
    { name: 'Spent', color: '#ff9f0a', values: data.channels.map((c) => c.spent) },
  ];

  return (
    <>
      <div className="grid g4">
        <KpiCard label="Marketing budget" value={compactMoney(f.mBudget, cur)} detail="Across all channels" color="#8e8e93" index={0} />
        <KpiCard
          label="Spent"
          value={compactMoney(f.mSpent, cur)}
          detail={`${Math.round((f.mSpent / Math.max(1, f.mBudget)) * 100)}% of budget`}
          color="#ff9f0a"
          index={1}
        />
        <KpiCard label="Remaining" value={compactMoney(f.mBudget - f.mSpent, cur)} detail="Left to spend" color="#34c759" index={2} />
        <KpiCard
          label="Leads generated"
          value={String(f.mLeads)}
          detail={`${compactMoney(f.mSpent / Math.max(1, f.mLeads), cur)} per lead`}
          color="#5856d6"
          index={3}
        />
      </div>

      <div className="card rise" style={{ ['--i' as string]: 4, marginTop: 16 }}>
        <h3>
          Budget vs spent
          <span className="lg">
            <span>
              <i className="dot" style={{ ['--c' as string]: '#c7c7cc' }} />
              Budget
            </span>
            <span>
              <i className="dot" style={{ ['--c' as string]: '#ff9f0a' }} />
              Spent
            </span>
          </span>
        </h3>
        <ColumnChart labels={data.channels.map((c) => c.name)} series={mktSeries} cur={cur} />
      </div>

      <div className="card rise" style={{ ['--i' as string]: 5, marginTop: 16, padding: 6 }}>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Channel</th>
                <th className="num">Budget</th>
                <th className="num">Spent</th>
                <th>Used</th>
                <th className="num">Leads</th>
                <th className="num">Cost per lead</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.channels.map((c) => (
                <tr key={c.id} className="click" onClick={() => onEditChannel(c)}>
                  <td style={{ fontWeight: 600 }}>{c.name}</td>
                  <td className="num">{money(c.budget, cur)}</td>
                  <td className="num">{money(c.spent, cur)}</td>
                  <td style={{ minWidth: 110 }}>
                    <ProgressBar
                      pct={(c.spent / Math.max(1, c.budget)) * 100}
                      color={c.spent > c.budget ? '#ff3b30' : '#ff9f0a'}
                    />
                  </td>
                  <td className="num">{c.leadsGenerated}</td>
                  <td className="num">{money(c.spent / Math.max(1, c.leadsGenerated), cur)}</td>
                  <td className="muted">›</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ padding: '10px 12px' }}>
          <button className="btn" onClick={onNewChannel}>
            <Icon name="plus" size={16} />
            Channel
          </button>
        </div>
      </div>
    </>
  );
}
