import { useEffect, useState } from 'react';
import { api } from '../api';
import type { Proposal, Quotation, WorkspaceData } from '../types';
import {
  calcQuoteTotals,
  compactMoney,
  daysDiff,
  fmtDate,
  fmtDateYear,
  money,
  PROP_STATUS_COLOR,
  QUOTE_STATUS_COLOR,
} from '../utils';
import { Chip } from '../components/Charts';
import { Icon } from '../components/Icons';

const PROPOSAL_SECTIONS: [keyof Proposal, string][] = [
  ['summary', 'Executive summary'],
  ['scope', 'Scope of work'],
  ['timeline', 'Timeline'],
  ['terms', 'Terms & warranty'],
];

export const DEFAULT_QUOTE_TERMS = `1. Quotation Validity: This quotation is valid for 15 days from the date of issuance.
2. Payment: Payment shall be made according to the agreed payment schedule. Work will commence upon receipt of the advance payment, where applicable.
3. Scope of Work: Only the services and features mentioned in this quotation are included. Additional requirements will be charged separately.
4. Delivery: Project timelines are subject to timely payments, client approvals and provision of required information.
5. Software Ownership: All proprietary software, source code and intellectual property remain the property of Zarstech unless otherwise agreed in writing.
6. Support & Maintenance: Technical support and maintenance are subject to the agreed package or service plan.
7. Cancellation & Refunds: Payments for completed work and activated licenses are non-refundable, except where required by applicable law or agreed in writing.
8. Acceptance: Approval of this quotation confirms acceptance of the proposed scope, pricing and terms.`;

export function QuotationsView({
  data,
  sub,
  selectedId,
  onSelect,
  onNewQuote,
  onOpenProposal,
  onRefresh,
}: {
  data: WorkspaceData;
  sub: string;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onNewQuote: () => void;
  onOpenProposal: (id: string) => void;
  onRefresh: (msg?: string) => Promise<void>;
}) {
  const cur = data.settings.currencySymbol || 'Rs';
  const found = data.quotes.find((x) => x.id === selectedId) || null;
  const [draft, setDraft] = useState<Quotation | null>(found);

  useEffect(() => {
    setDraft(found ? JSON.parse(JSON.stringify(found)) : null);
  }, [found?.id, data.quotes]);

  if (sub === 'all') {
    return (
      <>
        <div className="grid g4" style={{ marginBottom: 16 }}>
          {Object.keys(QUOTE_STATUS_COLOR).map((s, i) => {
            const qs = data.quotes.filter((q) => q.status === s);
            return (
              <div key={s} className="card kpi rise" style={{ ['--i' as string]: i }}>
                <div className="l">
                  <i className="dot" style={{ ['--c' as string]: QUOTE_STATUS_COLOR[s] }} />
                  {s}
                </div>
                <div className="v">{qs.length}</div>
                <div className="d">
                  {compactMoney(qs.reduce((acc, q) => acc + calcQuoteTotals(q).total, 0), cur)}
                </div>
              </div>
            );
          })}
        </div>
        <div className="card rise" style={{ ['--i' as string]: 4, padding: 6 }}>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Number</th>
                  <th>Client</th>
                  <th>Date</th>
                  <th>Valid until</th>
                  <th>Status</th>
                  <th className="num">Total</th>
                </tr>
              </thead>
              <tbody>
                {[...data.quotes].reverse().map((q) => {
                  const l = data.leads.find((x) => x.id === q.leadId);
                  return (
                    <tr key={q.id} className="click" onClick={() => onSelect(q.id)}>
                      <td style={{ fontWeight: 600 }}>{q.number}</td>
                      <td>{l ? l.company : '—'}</td>
                      <td className="nowrap">{fmtDate(q.date)}</td>
                      <td className={`nowrap ${q.status === 'Sent' && daysDiff(q.validUntil) < 0 ? 'dn' : ''}`}>
                        {fmtDate(q.validUntil)}
                      </td>
                      <td>
                        <Chip text={q.status} color={QUOTE_STATUS_COLOR[q.status] || '#8e8e93'} />
                      </td>
                      <td className="num">{money(calcQuoteTotals(q).total, cur)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </>
    );
  }

  if (!draft) {
    return (
      <div className="card empty rise">
        <p>Pick a quotation to edit, or start a new one.</p>
        <button className="btn pri" onClick={onNewQuote}>
          <Icon name="plus" size={16} />
          New quotation
        </button>
        <div style={{ marginTop: 20, display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
          {data.quotes.map((x) => (
            <button key={x.id} className="btn sm" onClick={() => onSelect(x.id)}>
              {x.number}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const saveQuote = async (next: Quotation, msg?: string) => {
    setDraft(next);
    const res = await api.updateQuotation(next.id, next);
    const fullMsg = res.stageMessage ? `${msg || 'Saved'} · ${res.stageMessage}` : msg;
    await onRefresh(fullMsg);
  };

  const t = calcQuoteTotals(draft);
  const lead = data.leads.find((l) => l.id === draft.leadId);

  return (
    <div className="grid g12" style={{ alignItems: 'start' }}>
      <div className="card ed rise">
        <h3 style={{ flexWrap: 'wrap' }}>
          <span className="nowrap">{draft.number}</span>
          <Chip text={draft.status} color={QUOTE_STATUS_COLOR[draft.status] || '#8e8e93'} />
          <span className="sp" />
          <select
            className="sel"
            style={{ fontSize: 13, width: 'auto' }}
            value={draft.id}
            onChange={(e) => onSelect(e.target.value)}
          >
            {data.quotes.map((x) => (
              <option key={x.id} value={x.id}>
                {x.number}
              </option>
            ))}
          </select>
        </h3>

        <div className="f2">
          <label>
            Client (lead)
            <select
              value={draft.leadId}
              onChange={(e) => saveQuote({ ...draft, leadId: e.target.value })}
            >
              {data.leads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.company}
                </option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select
              value={draft.status}
              onChange={(e) =>
                saveQuote(
                  { ...draft, status: e.target.value as Quotation['status'] },
                  `${draft.number} ${e.target.value.toLowerCase()}`
                )
              }
            >
              {Object.keys(QUOTE_STATUS_COLOR).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label>
            Date
            <input
              type="date"
              value={draft.date}
              onChange={(e) => saveQuote({ ...draft, date: e.target.value })}
            />
          </label>
          <label>
            Valid until
            <input
              type="date"
              value={draft.validUntil}
              onChange={(e) => saveQuote({ ...draft, validUntil: e.target.value })}
            />
          </label>
        </div>

        <div className="sm muted" style={{ margin: '6px 0' }}>
          Line items
        </div>
        <datalist id="quote-price-units">
          <option value="per branch" />
          <option value="per month" />
          <option value="per day" />
          <option value="per year" />
          <option value="per user" />
          <option value="per device" />
          <option value="per terminal" />
          <option value="per outlet" />
          <option value="one-time" />
          <option value="per hour" />
        </datalist>
        {draft.items.map((item, idx) => (
          <div key={idx} className="line">
            <input
              placeholder="Description"
              value={item.description}
              onChange={(e) => {
                const items = [...draft.items];
                items[idx] = { ...items[idx], description: e.target.value };
                setDraft({ ...draft, items });
              }}
              onBlur={() => saveQuote(draft)}
            />
            <input
              type="number"
              min={0}
              value={item.quantity}
              aria-label="Quantity"
              onChange={(e) => {
                const items = [...draft.items];
                items[idx] = { ...items[idx], quantity: Number(e.target.value) || 0 };
                setDraft({ ...draft, items });
              }}
              onBlur={() => saveQuote(draft)}
            />
            <input
              type="number"
              min={0}
              value={item.rate}
              aria-label="Rate"
              onChange={(e) => {
                const items = [...draft.items];
                items[idx] = { ...items[idx], rate: Number(e.target.value) || 0 };
                setDraft({ ...draft, items });
              }}
              onBlur={() => saveQuote(draft)}
            />
            <input
              list="quote-price-units"
              placeholder="per month / branch"
              aria-label="Price unit"
              value={item.unit || ''}
              onChange={(e) => {
                const items = [...draft.items];
                items[idx] = { ...items[idx], unit: e.target.value };
                setDraft({ ...draft, items });
              }}
              onBlur={() => saveQuote(draft)}
            />
            <span className="amt">{compactMoney((item.quantity || 0) * (item.rate || 0), cur)}</span>
            <button
              className="ib"
              aria-label="Remove line"
              onClick={() => {
                const items = draft.items.filter((_, i) => i !== idx);
                saveQuote({ ...draft, items });
              }}
            >
              <Icon name="x" size={13} />
            </button>
          </div>
        ))}
        <button
          className="btn sm"
          onClick={() => saveQuote({ ...draft, items: [...draft.items, { description: '', quantity: 1, rate: 0, unit: '' }] })}
        >
          <Icon name="plus" size={14} />
          Add line
        </button>

        <div className="f2" style={{ marginTop: 16 }}>
          <label>
            Discount %
            <input
              type="number"
              min={0}
              max={100}
              value={draft.discountPct}
              onChange={(e) => setDraft({ ...draft, discountPct: Number(e.target.value) || 0 })}
              onBlur={() => saveQuote(draft)}
            />
          </label>
          <label>
            Tax %
            <input
              type="number"
              min={0}
              max={100}
              value={draft.taxPct}
              onChange={(e) => setDraft({ ...draft, taxPct: Number(e.target.value) || 0 })}
              onBlur={() => saveQuote(draft)}
            />
          </label>
        </div>

        <label>
          <span className="row" style={{ marginBottom: 4 }}>
            <span>Terms &amp; Conditions</span>
            <span className="sp" />
            <button
              type="button"
              className="link-btn"
              style={{ fontSize: 11.5 }}
              onClick={() => saveQuote({ ...draft, notes: DEFAULT_QUOTE_TERMS }, 'Default Terms & Conditions restored')}
            >
              Reset default
            </button>
          </span>
          <textarea
            rows={9}
            value={draft.notes}
            placeholder="Terms & Conditions..."
            onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
            onBlur={() => saveQuote(draft)}
          />
        </label>

        <div className="row" style={{ marginTop: 16, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 20, fontWeight: 650 }}>{money(t.total, cur)}</span>
          <span className="sp" />
          <button
            className="btn sm danger"
            onClick={async () => {
              await api.deleteQuotation(draft.id);
              onSelect(null);
              await onRefresh('Quotation deleted');
            }}
          >
            Delete
          </button>
          <button
            className="btn sm"
            onClick={async () => {
              const copy = await api.duplicateQuotation(draft.id);
              onSelect(copy.id);
              await onRefresh(`Duplicated as ${copy.number}`);
            }}
          >
            Duplicate
          </button>
          <button
            className="btn sm"
            onClick={async () => {
              const prop = await api.quotationToProposal(draft.id);
              await onRefresh(`Proposal ${prop.number} created from ${draft.number}`);
              onOpenProposal(prop.id);
            }}
          >
            Make proposal
          </button>
          <button className="btn sm" onClick={() => window.print()}>
            <Icon name="print" size={14} />
            Print / PDF
          </button>
          {draft.status === 'Draft' && (
            <button
              className="btn sm pri"
              onClick={() => saveQuote({ ...draft, status: 'Sent' }, `${draft.number} sent`)}
            >
              Mark as sent
            </button>
          )}
          {draft.status === 'Sent' && (
            <button
              className="btn sm pri"
              onClick={() => saveQuote({ ...draft, status: 'Accepted' }, `${draft.number} accepted`)}
            >
              Mark accepted
            </button>
          )}
        </div>
      </div>

      <div className="sticky rise" style={{ ['--i' as string]: 1 }}>
        <div className="paper">
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <div>
              <h2>Quotation</h2>
              <div style={{ color: '#6e6e73' }}>
                {draft.number} · {fmtDateYear(draft.date)}
              </div>
            </div>
            <span className="sp" />
            <div style={{ textAlign: 'right', maxWidth: 260 }}>
              <img src={data.settings.companyLogo || '/zarstech-logo.png'} alt={data.settings.companyName} className="paper-logo" />
              <div>
                <b>{data.settings.companyName}</b>
              </div>
              {data.settings.companyTagline && <div style={{ color: '#6e6e73', fontSize: 11 }}>{data.settings.companyTagline}</div>}
              <div style={{ color: '#6e6e73' }}>{data.settings.companyAddress}</div>
              {(data.settings.companyPhone || data.settings.companyEmail) && (
                <div style={{ color: '#6e6e73', fontSize: 11 }}>
                  {[data.settings.companyPhone, data.settings.companyEmail].filter(Boolean).join(' · ')}
                </div>
              )}
              {(data.settings.companyWebsite || data.settings.companyTaxId) && (
                <div style={{ color: '#6e6e73', fontSize: 11 }}>
                  {[data.settings.companyWebsite, data.settings.companyTaxId ? `Tax ID: ${data.settings.companyTaxId}` : '']
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              )}
            </div>
          </div>

          <div style={{ margin: '24px 0 18px', display: 'flex', gap: 30, flexWrap: 'wrap' }}>
            <div>
              <div style={{ color: '#6e6e73', fontSize: 11 }}>Prepared for</div>
              <b>{lead?.company || '—'}</b>
              <div>{lead?.contactName || ''}</div>
            </div>
            <div>
              <div style={{ color: '#6e6e73', fontSize: 11 }}>Valid until</div>
              <b>{fmtDateYear(draft.validUntil)}</b>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Description</th>
                <th className="num">Qty</th>
                <th className="num">Rate</th>
                <th className="num">Amount</th>
              </tr>
            </thead>
            <tbody>
              {draft.items.map((i, idx) => (
                <tr key={idx}>
                  <td>{i.description}</td>
                  <td className="num">{i.quantity}</td>
                  <td className="num">
                    {money(i.rate, cur)}
                    {i.unit?.trim() ? <span style={{ color: '#6e6e73', fontSize: 11 }}> / {i.unit.trim()}</span> : null}
                  </td>
                  <td className="num">
                    {money((i.quantity || 0) * (i.rate || 0), cur)}
                    {i.unit?.trim() ? <span style={{ color: '#6e6e73', fontSize: 11 }}> {i.unit.trim()}</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ display: 'flex' }}>
            <div className="tot">
              <div>
                <span>Subtotal</span>
                <span>{money(t.sub, cur)}</span>
              </div>
              {draft.discountPct > 0 && (
                <div>
                  <span>Discount {draft.discountPct}%</span>
                  <span>− {money(t.disc, cur)}</span>
                </div>
              )}
              {draft.taxPct > 0 && (
                <div>
                  <span>Tax {draft.taxPct}%</span>
                  <span>{money(t.tax, cur)}</span>
                </div>
              )}
              <div className="g">
                <span>Total</span>
                <span>{money(t.total, cur)}</span>
              </div>
            </div>
          </div>

          {data.settings.bankDetails && (
            <>
              <h4>Bank &amp; Payment Details</h4>
              <p style={{ whiteSpace: 'pre-wrap', fontSize: 11.5, lineHeight: 1.5 }}>{data.settings.bankDetails}</p>
            </>
          )}

          {draft.notes && (
            <>
              <h4>Terms &amp; Conditions</h4>
              <p style={{ whiteSpace: 'pre-wrap', fontSize: 11.5, lineHeight: 1.55 }}>{draft.notes}</p>
            </>
          )}
        </div>
        <p className="sm muted no-print">Live preview · Click Print / PDF to export</p>
      </div>
    </div>
  );
}

export function ProposalsView({
  data,
  sub,
  selectedId,
  onSelect,
  onNewProposal,
  onRefresh,
}: {
  data: WorkspaceData;
  sub: string;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onNewProposal: () => void;
  onRefresh: (msg?: string) => Promise<void>;
}) {
  const cur = data.settings.currencySymbol || 'Rs';
  const found = data.proposals.find((x) => x.id === selectedId) || null;
  const [draft, setDraft] = useState<Proposal | null>(found);

  useEffect(() => {
    setDraft(found ? JSON.parse(JSON.stringify(found)) : null);
  }, [found?.id, data.proposals]);

  if (sub === 'all') {
    return (
      <div className="grid g3">
        {[...data.proposals].reverse().map((p, i) => {
          const l = data.leads.find((x) => x.id === p.leadId);
          const q = data.quotes.find((x) => x.id === p.quotationId);
          return (
            <div
              key={p.id}
              className="card hov rise"
              style={{ ['--i' as string]: i, cursor: 'pointer' }}
              onClick={() => onSelect(p.id)}
            >
              <div className="row">
                <span className="sm muted">
                  {p.number} · {fmtDate(p.date)}
                </span>
                <span className="sp" />
                <Chip text={p.status} color={PROP_STATUS_COLOR[p.status] || '#8e8e93'} />
              </div>
              <h3 style={{ margin: '12px 0 4px', fontSize: 17 }}>{p.title}</h3>
              <div className="muted">{l ? l.company : '—'}</div>
              <div className="row" style={{ marginTop: 18 }}>
                <span style={{ fontSize: 20, fontWeight: 650 }}>
                  {q ? money(calcQuoteTotals(q).total, cur) : 'No quotation'}
                </span>
                <span className="sp" />
                {q && <span className="sm muted">{q.number}</span>}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  if (!draft) {
    return (
      <div className="card empty rise">
        <p>Pick a proposal to edit, or start a new one.</p>
        <button className="btn pri" onClick={onNewProposal}>
          <Icon name="plus" size={16} />
          New proposal
        </button>
        <div style={{ marginTop: 20, display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
          {data.proposals.map((x) => (
            <button key={x.id} className="btn sm" onClick={() => onSelect(x.id)}>
              {x.number}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const saveProp = async (next: Proposal, msg?: string) => {
    setDraft(next);
    await api.updateProposal(next.id, next);
    await onRefresh(msg);
  };

  const lead = data.leads.find((l) => l.id === draft.leadId);
  const linkedQuote = data.quotes.find((q) => q.id === draft.quotationId);

  return (
    <div className="grid g12" style={{ alignItems: 'start' }}>
      <div className="card ed rise">
        <h3>
          {draft.number} <Chip text={draft.status} color={PROP_STATUS_COLOR[draft.status] || '#8e8e93'} />
        </h3>
        <label style={{ marginBottom: 12 }}>
          Title
          <input
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            onBlur={() => saveProp(draft)}
          />
        </label>
        <div className="f2">
          <label>
            Client (lead)
            <select
              value={draft.leadId}
              onChange={(e) => saveProp({ ...draft, leadId: e.target.value })}
            >
              {data.leads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.company}
                </option>
              ))}
            </select>
          </label>
          <label>
            Linked quotation
            <select
              value={draft.quotationId || ''}
              onChange={(e) => saveProp({ ...draft, quotationId: e.target.value || null })}
            >
              <option value="">None</option>
              {data.quotes.map((q) => {
                const ql = data.leads.find((l) => l.id === q.leadId);
                return (
                  <option key={q.id} value={q.id}>
                    {q.number} · {ql?.company || ''}
                  </option>
                );
              })}
            </select>
          </label>
          <label>
            Status
            <select
              value={draft.status}
              onChange={(e) =>
                saveProp({ ...draft, status: e.target.value as Proposal['status'] }, `Proposal ${e.target.value.toLowerCase()}`)
              }
            >
              {Object.keys(PROP_STATUS_COLOR).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label>
            Date
            <input
              type="date"
              value={draft.date}
              onChange={(e) => saveProp({ ...draft, date: e.target.value })}
            />
          </label>
        </div>

        {PROPOSAL_SECTIONS.map(([k, label]) => (
          <label key={k} style={{ marginBottom: 12 }}>
            {label}
            <textarea
              rows={4}
              value={String(draft[k] || '')}
              onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
              onBlur={() => saveProp(draft)}
            />
          </label>
        ))}

        <div className="row" style={{ flexWrap: 'wrap' }}>
          <span className="sp" />
          <button
            className="btn sm danger"
            onClick={async () => {
              await api.deleteProposal(draft.id);
              onSelect(null);
              await onRefresh('Proposal deleted');
            }}
          >
            Delete
          </button>
          <button className="btn sm" onClick={() => window.print()}>
            <Icon name="print" size={14} />
            Print / PDF
          </button>
          {draft.status === 'Draft' && (
            <button
              className="btn sm pri"
              onClick={() => saveProp({ ...draft, status: 'Sent' }, 'Proposal marked as sent')}
            >
              Mark as sent
            </button>
          )}
        </div>
      </div>

      <div className="sticky rise" style={{ ['--i' as string]: 1 }}>
        <div className="paper">
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <div>
              <div style={{ color: '#6e6e73' }}>
                {draft.number} · {fmtDateYear(draft.date)}
              </div>
              <h2 style={{ margin: '6px 0 4px' }}>{draft.title}</h2>
              <div>
                Prepared for <b>{lead?.company || '—'}</b> by {data.settings.companyName}
              </div>
            </div>
            <span className="sp" />
            <img src={data.settings.companyLogo || '/zarstech-logo.png'} alt={data.settings.companyName} className="paper-logo" />
          </div>

          {PROPOSAL_SECTIONS.map(([k, label]) => (
            <div key={k}>
              <h4>{label}</h4>
              <p>{String(draft[k] || '')}</p>
            </div>
          ))}

          {linkedQuote && (
            <div>
              <h4>Investment</h4>
              <p>
                Quotation {linkedQuote.number}: <b>{money(calcQuoteTotals(linkedQuote).total, cur)}</b> ·{' '}
                {linkedQuote.items.length} line items
              </p>
            </div>
          )}
        </div>
        <p className="sm muted no-print">Live preview · Click Print / PDF to export</p>
      </div>
    </div>
  );
}
