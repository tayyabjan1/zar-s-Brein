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
  const cur = data.settings.currencySymbol || 'Rs';
  const f = calcFinance(data);
  const m = lastSixMonths();

  if (sub === 'overview') {
    const cats = EXP_CATS.map((c) => {
      const v = data.expenses.filter((e) => e.category === c).reduce((s, e) => s + e.amount, 0);
      return { name: c, color: EXP_COLORS[c], value: v, fmt: compactMoney(v, cur) };
    });
    const openStages = data.stages.filter((s) => s.kind === 'open');
    const mx = Math.max(
      1,
      ...openStages.map((s) => data.leads.filter((l) => l.stageId === s.id).reduce((acc, l) => acc + l.value, 0))
    );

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

    return (
      <>
        <div className="grid g4">
          <KpiCard
            label="Expected revenue"
            value={compactMoney(f.weighted, cur)}
            detail={`${compactMoney(f.pipeline, cur)} open pipeline × stage probability`}
            color="#5856d6"
            index={0}
          />
          <KpiCard
            label="Closings booked"
            value={compactMoney(f.booked, cur)}
            detail={`${f.won.length} deals won`}
            color="#34c759"
            index={1}
          />
          <KpiCard
            label="Installations done"
            value={compactMoney(f.installs.reduce((s, l) => s + l.value, 0), cur)}
            detail={`${f.installs.length} sites`}
            color="#0a84ff"
            index={2}
          />
          <KpiCard
            label="Payments received"
            value={compactMoney(f.rec, cur)}
            detail={`${compactMoney(f.out, cur)} outstanding`}
            color="#28a745"
            index={3}
          />
          <KpiCard label="Expenses" value={compactMoney(f.exp, cur)} detail="Last 6 months" color="#ff9f0a" index={4} />
          <KpiCard
            label="Net cash"
            value={compactMoney(f.net, cur)}
            detail={f.net >= 0 ? <span className="up">Positive</span> : <span className="dn">Negative</span>}
            color="#8e8e93"
            index={5}
          />
          <KpiCard
            label="Marketing spent"
            value={compactMoney(f.mSpent, cur)}
            detail={`of ${compactMoney(f.mBudget, cur)} budget`}
            color="#ff2d55"
            index={6}
          />
          <KpiCard
            label="Cost per lead"
            value={compactMoney(f.mSpent / Math.max(1, f.mLeads), cur)}
            detail={`${f.mLeads} marketing leads`}
            color="#af52de"
            index={7}
          />
        </div>

        <div className="grid g21" style={{ marginTop: 16 }}>
          <div className="card rise" style={{ ['--i' as string]: 8 }}>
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

          <div className="card rise" style={{ ['--i' as string]: 9 }}>
            <h3>Expenses by category</h3>
            <div className="row" style={{ gap: 18, flexWrap: 'wrap' }}>
              <DonutChart parts={cats} center={compactMoney(f.exp, cur)} sublabel="total" />
              <div style={{ flex: 1, minWidth: 150 }}>
                <Legend parts={cats} />
              </div>
            </div>
          </div>
        </div>

        <div className="card rise" style={{ ['--i' as string]: 10, marginTop: 16 }}>
          <h3>Expected revenue by stage</h3>
          <div className="pipe">
            {openStages.map((s) => {
              const v = data.leads.filter((l) => l.stageId === s.id).reduce((acc, l) => acc + l.value, 0);
              return (
                <div key={s.id} className="pr">
                  <span className="row">
                    <i className="dot" style={{ ['--c' as string]: s.color }} />
                    {s.name}
                  </span>
                  <ProgressBar pct={(v / mx) * 100} color={s.color} />
                  <span className="num">{compactMoney((v * s.probability) / 100, cur)}</span>
                </div>
              );
            })}
          </div>
          <p className="sm muted" style={{ margin: '10px 0 0' }}>
            Bar length is full deal value; the figure on the right is weighted by the stage's probability.
          </p>
        </div>
      </>
    );
  }

  if (sub === 'income') {
    const rcv = f.won.map((l) => ({ l, p: paidForLead(data, l.id) })).filter((x) => x.p < x.l.value);
    const sortedPayments = [...data.payments].sort((a, b) => (a.date < b.date ? 1 : -1));
    return (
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
                  <th>Method</th>
                  <th>Receipt</th>
                  <th className="num">Amount</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {sortedPayments.map((p) => {
                  const l = p.leadId ? data.leads.find((x) => x.id === p.leadId) : null;
                  return (
                    <tr key={p.id}>
                      <td className="nowrap">{fmtDateYear(p.date)}</td>
                      <td style={{ fontWeight: 500 }}>{l ? l.company : p.clientName || '—'}</td>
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
    );
  }

  if (sub === 'expenses') {
    const expSeries = [
      {
        name: 'Expenses',
        color: '#5856d6',
        values: m.map(([k]) => data.expenses.filter((e) => e.date.startsWith(k)).reduce((s, e) => s + e.amount, 0)),
      },
    ];
    const maxCat = Math.max(
      1,
      ...EXP_CATS.map((k) => data.expenses.filter((e) => e.category === k).reduce((s, e) => s + e.amount, 0))
    );
    const sortedExp = [...data.expenses].sort((a, b) => (a.date < b.date ? 1 : -1));

    return (
      <>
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
