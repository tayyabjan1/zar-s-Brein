import { useEffect, useState } from 'react';
import { api } from '../api';
import type { TeamMember, WorkspaceSettings } from '../types';
import { DEFAULT_QUOTE_TERMS } from './DocumentsView';
import { Chip } from '../components/Charts';

export function CompanyProfileView({
  settings,
  currentUser,
  onRefresh,
  onToast,
}: {
  settings: WorkspaceSettings;
  currentUser: TeamMember;
  onRefresh: (msg?: string) => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [form, setForm] = useState<WorkspaceSettings>(() => ({
    ...settings,
    companyTagline: settings.companyTagline || '',
    companyPhone: settings.companyPhone || '',
    companyEmail: settings.companyEmail || '',
    companyWebsite: settings.companyWebsite || '',
    companyTaxId: settings.companyTaxId || '',
    companyLogo: settings.companyLogo || '',
    bankDetails: settings.bankDetails || '',
    defaultQuoteTerms: settings.defaultQuoteTerms || DEFAULT_QUOTE_TERMS,
  }));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm({
      ...settings,
      companyTagline: settings.companyTagline || '',
      companyPhone: settings.companyPhone || '',
      companyEmail: settings.companyEmail || '',
      companyWebsite: settings.companyWebsite || '',
      companyTaxId: settings.companyTaxId || '',
      companyLogo: settings.companyLogo || '',
      bankDetails: settings.bankDetails || '',
      defaultQuoteTerms: settings.defaultQuoteTerms || DEFAULT_QUOTE_TERMS,
    });
  }, [settings]);

  if (currentUser.systemRole !== 'Admin') {
    return (
      <div className="card empty rise">
        <h3>Admin Access Only</h3>
        <p className="muted">Only Administrators are allowed to view and configure the Company Profile.</p>
      </div>
    );
  }

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast('Please choose an image file (PNG, JPG, WebP, or SVG).');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      onToast('Logo must be smaller than 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, companyLogo: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.companyName.trim()) {
      onToast('Company name is required.');
      return;
    }
    setSaving(true);
    try {
      await api.updateSettings({
        ...form,
        companyName: form.companyName.trim(),
        currencySymbol: form.currencySymbol.trim() || 'Rs',
      });
      await onRefresh('Company profile saved');
      onToast('Company profile updated across workspace & documents');
    } catch (err) {
      onToast((err as Error).message || 'Failed to save company profile');
    } finally {
      setSaving(false);
    }
  };

  const previewLogo = form.companyLogo || '/zarstech-logo.png';

  return (
    <div className="grid g12" style={{ alignItems: 'start' }}>
      <form className="card ed rise" onSubmit={handleSave}>
        <div className="row" style={{ marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
          <h3 style={{ margin: 0 }}>Company Profile Setup</h3>
          <Chip text="Admin Only" color="#ff2d55" />
          <span className="sp" />
          <button type="submit" className="btn pri" disabled={saving}>
            {saving ? 'Saving...' : 'Save Company Profile'}
          </button>
        </div>

        <div
          className="row"
          style={{
            padding: 14,
            borderRadius: 14,
            background: 'var(--bg)',
            border: '1px solid var(--sep)',
            marginBottom: 16,
            gap: 14,
            flexWrap: 'wrap',
          }}
        >
          <img
            src={previewLogo}
            alt="Company Logo"
            style={{ width: 64, height: 64, objectFit: 'contain', borderRadius: 12 }}
          />
          <div style={{ flex: 1, minWidth: 180 }}>
            <div style={{ fontWeight: 650, fontSize: 15 }}>Company Logo</div>
            <div className="sm muted">Displayed in the sidebar and on printed Quotations &amp; Proposals (PNG with transparent background recommended).</div>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <label className="btn sm" style={{ cursor: 'pointer', margin: 0 }}>
              Upload Logo
              <input type="file" accept="image/*" onChange={handleLogoUpload} style={{ display: 'none' }} />
            </label>
            {form.companyLogo && (
              <button
                type="button"
                className="btn sm"
                onClick={() => setForm((prev) => ({ ...prev, companyLogo: '' }))}
              >
                Reset Default
              </button>
            )}
          </div>
        </div>

        <div className="sm muted" style={{ fontWeight: 600, marginBottom: 8 }}>
          Identity &amp; Currency
        </div>
        <div className="f2">
          <label>
            Company Name *
            <input
              required
              value={form.companyName}
              placeholder="e.g. ZarsTech (Pvt) Ltd"
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
            />
          </label>
          <label>
            Tagline / Subtitle
            <input
              value={form.companyTagline || ''}
              placeholder="e.g. Enterprise POS, ERP & Cloud Solutions"
              onChange={(e) => setForm({ ...form, companyTagline: e.target.value })}
            />
          </label>
          <label>
            Tax / NTN / Registration No.
            <input
              value={form.companyTaxId || ''}
              placeholder="e.g. NTN 1234567-8"
              onChange={(e) => setForm({ ...form, companyTaxId: e.target.value })}
            />
          </label>
          <label>
            Currency Symbol
            <input
              value={form.currencySymbol}
              placeholder="Rs, USD, AED, GBP..."
              onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })}
            />
          </label>
        </div>

        <div className="sm muted" style={{ fontWeight: 600, margin: '12px 0 8px' }}>
          Contact &amp; Address
        </div>
        <label style={{ marginBottom: 12 }}>
          Office Address
          <input
            value={form.companyAddress}
            placeholder="Street, Area, City, Country"
            onChange={(e) => setForm({ ...form, companyAddress: e.target.value })}
          />
        </label>
        <div className="f2">
          <label>
            Phone / WhatsApp
            <input
              value={form.companyPhone || ''}
              placeholder="+92 300 0000000"
              onChange={(e) => setForm({ ...form, companyPhone: e.target.value })}
            />
          </label>
          <label>
            Official Email
            <input
              type="email"
              value={form.companyEmail || ''}
              placeholder="info@zarstech.com"
              onChange={(e) => setForm({ ...form, companyEmail: e.target.value })}
            />
          </label>
          <label>
            Website
            <input
              value={form.companyWebsite || ''}
              placeholder="https://zarstech.com"
              onChange={(e) => setForm({ ...form, companyWebsite: e.target.value })}
            />
          </label>
          <div className="f2" style={{ margin: 0 }}>
            <label>
              Next Quote #
              <input
                type="number"
                min={1}
                value={form.nextQuoteNumber}
                onChange={(e) => setForm({ ...form, nextQuoteNumber: Number(e.target.value) || 1 })}
              />
            </label>
            <label>
              Next Proposal #
              <input
                type="number"
                min={1}
                value={form.nextProposalNumber}
                onChange={(e) => setForm({ ...form, nextProposalNumber: Number(e.target.value) || 1 })}
              />
            </label>
          </div>
        </div>

        <div className="sm muted" style={{ fontWeight: 600, margin: '12px 0 8px' }}>
          Payment &amp; Document Defaults
        </div>
        <label style={{ marginBottom: 12 }}>
          Bank &amp; Payment Account Details (printed on Quotations when filled)
          <textarea
            rows={3}
            value={form.bankDetails || ''}
            placeholder="e.g. Bank: Meezan Bank · Account Title: ZarsTech (Pvt) Ltd · IBAN: PK00MEZN0000000000000000"
            onChange={(e) => setForm({ ...form, bankDetails: e.target.value })}
          />
        </label>

        <label>
          <span className="row" style={{ marginBottom: 4 }}>
            <span>Default Quotation Terms &amp; Conditions</span>
            <span className="sp" />
            <button
              type="button"
              className="link-btn"
              style={{ fontSize: 11.5 }}
              onClick={() => setForm({ ...form, defaultQuoteTerms: DEFAULT_QUOTE_TERMS })}
            >
              Restore standard 8 clauses
            </button>
          </span>
          <textarea
            rows={9}
            value={form.defaultQuoteTerms || ''}
            onChange={(e) => setForm({ ...form, defaultQuoteTerms: e.target.value })}
          />
        </label>

        <div className="row" style={{ marginTop: 16 }}>
          <span className="sm muted">Changes apply immediately across Quotations, Proposals, Finance currency, and Mobile sync.</span>
          <span className="sp" />
          <button type="submit" className="btn pri" disabled={saving}>
            {saving ? 'Saving...' : 'Save Company Profile'}
          </button>
        </div>
      </form>

      <div className="sticky rise" style={{ ['--i' as string]: 1 }}>
        <div className="paper">
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <div>
              <h2>Quotation</h2>
              <div style={{ color: '#6e6e73' }}>Q-{form.nextQuoteNumber} · Live Header Preview</div>
            </div>
            <span className="sp" />
            <div style={{ textAlign: 'right', maxWidth: 260 }}>
              <img src={previewLogo} alt={form.companyName} className="paper-logo" />
              <div>
                <b>{form.companyName || 'Company Name'}</b>
              </div>
              {form.companyTagline && <div style={{ color: '#6e6e73', fontSize: 11 }}>{form.companyTagline}</div>}
              {form.companyAddress && <div style={{ color: '#6e6e73', fontSize: 11.5 }}>{form.companyAddress}</div>}
              {(form.companyPhone || form.companyEmail) && (
                <div style={{ color: '#6e6e73', fontSize: 11 }}>
                  {[form.companyPhone, form.companyEmail].filter(Boolean).join(' · ')}
                </div>
              )}
              {(form.companyWebsite || form.companyTaxId) && (
                <div style={{ color: '#6e6e73', fontSize: 11 }}>
                  {[form.companyWebsite, form.companyTaxId ? `Tax ID: ${form.companyTaxId}` : ''].filter(Boolean).join(' · ')}
                </div>
              )}
            </div>
          </div>

          <hr style={{ border: 0, borderTop: '1px solid #e5e5ea', margin: '18px 0' }} />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: '#6e6e73', fontSize: 12 }}>Sample Total ({form.currencySymbol || 'Rs'})</span>
            <b style={{ fontSize: 17 }}>{form.currencySymbol || 'Rs'} 150,000</b>
          </div>

          {form.bankDetails && (
            <>
              <h4>Bank &amp; Payment Details</h4>
              <p style={{ whiteSpace: 'pre-wrap', fontSize: 11.5, lineHeight: 1.5 }}>{form.bankDetails}</p>
            </>
          )}

          {form.defaultQuoteTerms && (
            <>
              <h4>Terms &amp; Conditions</h4>
              <p style={{ whiteSpace: 'pre-wrap', fontSize: 11, lineHeight: 1.5 }}>{form.defaultQuoteTerms}</p>
            </>
          )}
        </div>
        <p className="sm muted">Live preview of how your Company Profile appears on Quotations &amp; Proposals</p>
      </div>
    </div>
  );
}
