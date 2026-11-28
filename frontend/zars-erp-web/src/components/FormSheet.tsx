import React, { useState } from 'react';

export interface FieldDef {
  k: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'email' | 'password' | 'select' | 'textarea' | 'file';
  req?: boolean;
  full?: boolean;
  accept?: string;
  opts?: ([string, string] | string)[];
}

export interface SheetConfig {
  title: string;
  note?: string;
  okLabel?: string;
  fields: FieldDef[];
  initial: Record<string, string | number>;
  onSave: (vals: Record<string, string | number>) => Promise<void> | void;
  onDelete?: () => Promise<void> | void;
}

export function FormSheet({ config, onClose }: { config: SheetConfig; onClose: () => void }) {
  const [vals, setVals] = useState<Record<string, string | number>>(() => {
    const init: Record<string, string | number> = {};
    for (const f of config.fields) {
      init[f.k] = config.initial[f.k] ?? (f.type === 'number' ? 0 : '');
    }
    return init;
  });
  const [errKey, setErrKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const readAttachment = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const raw = String(reader.result || '');
        if (!file.type.startsWith('image/')) return resolve(raw);
        const img = new Image();
        img.onerror = () => resolve(raw);
        img.onload = () => {
          const maxW = 1400;
          const sc = img.width > maxW ? maxW / img.width : 1;
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * sc);
          c.height = Math.round(img.height * sc);
          const ctx = c.getContext('2d');
          if (!ctx) return resolve(raw);
          ctx.drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', 0.84));
        };
        img.src = raw;
      };
      reader.readAsDataURL(file);
    });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    for (const f of config.fields) {
      if (f.req && !String(vals[f.k] ?? '').trim()) {
        setErrKey(f.k);
        return;
      }
    }
    setSaving(true);
    try {
      const out: Record<string, string | number> = {};
      for (const f of config.fields) {
        out[f.k] = f.type === 'number' ? Number(vals[f.k]) || 0 : String(vals[f.k] ?? '');
        if (f.type === 'file') {
          out[f.k + 'Name'] = String(vals[f.k + 'Name'] ?? '');
        }
      }
      await config.onSave(out);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="sheetw">
      <form className="sheet" onSubmit={handleSubmit} noValidate>
        <h3>{config.title}</h3>
        {config.note && (
          <p className="sm muted" style={{ margin: '-8px 0 14px' }}>
            {config.note}
          </p>
        )}
        <div className="fgrid">
          {config.fields.map((f) => (
            <label key={f.k} className={f.full ? 'full' : undefined}>
              {f.label}
              {f.type === 'select' ? (
                <select
                  value={String(vals[f.k] ?? '')}
                  onChange={(e) => setVals((p) => ({ ...p, [f.k]: e.target.value }))}
                >
                  {(f.opts || []).map((o) => {
                    const [ov, ol] = Array.isArray(o) ? o : [o, o];
                    return (
                      <option key={ov} value={ov}>
                        {ol}
                      </option>
                    );
                  })}
                </select>
              ) : f.type === 'textarea' ? (
                <textarea
                  rows={3}
                  value={String(vals[f.k] ?? '')}
                  onChange={(e) => setVals((p) => ({ ...p, [f.k]: e.target.value }))}
                />
              ) : f.type === 'file' ? (
                <div style={{ display: 'grid', gap: 6 }}>
                  <div className="row" style={{ gap: 8 }}>
                    <label
                      className="btn sm"
                      style={{ cursor: 'pointer', display: 'inline-flex', width: 'auto', margin: 0 }}
                    >
                      📎 Choose file (Image / PDF)
                      <input
                        type="file"
                        accept={f.accept || 'image/*,.pdf'}
                        style={{ display: 'none' }}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const dataUrl = await readAttachment(file);
                          setVals((p) => ({ ...p, [f.k]: dataUrl, [f.k + 'Name']: file.name }));
                        }}
                      />
                    </label>
                    {vals[f.k + 'Name'] && (
                      <>
                        <span className="sm" style={{ color: 'var(--ink)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {String(vals[f.k + 'Name'])}
                        </span>
                        <button
                          type="button"
                          className="link-btn"
                          style={{ color: 'var(--red)' }}
                          onClick={() => setVals((p) => ({ ...p, [f.k]: '', [f.k + 'Name']: '' }))}
                        >
                          Remove
                        </button>
                      </>
                    )}
                  </div>
                  {String(vals[f.k] || '').startsWith('data:image/') && (
                    <img
                      src={String(vals[f.k])}
                      alt="Attachment preview"
                      style={{ maxHeight: 110, borderRadius: 8, border: '1px solid var(--line)', objectFit: 'contain', background: '#fff' }}
                    />
                  )}
                </div>
              ) : (
                <input
                  type={f.type || 'text'}
                  value={vals[f.k] ?? ''}
                  min={f.type === 'number' ? 0 : undefined}
                  step={f.type === 'number' ? 'any' : undefined}
                  style={errKey === f.k ? { borderColor: 'var(--red)' } : undefined}
                  onChange={(e) => {
                    setErrKey(null);
                    setVals((p) => ({ ...p, [f.k]: e.target.value }));
                  }}
                />
              )}
            </label>
          ))}
        </div>
        <div className="sheet-act">
          {config.onDelete && (
            <button
              type="button"
              className="btn danger"
              onClick={async () => {
                await config.onDelete?.();
                onClose();
              }}
            >
              Delete
            </button>
          )}
          <span className="sp" />
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn pri" disabled={saving}>
            {saving ? 'Saving...' : config.okLabel || 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
}
