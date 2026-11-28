import React, { useState } from 'react';

export interface FieldDef {
  k: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'email' | 'password' | 'select' | 'textarea';
  req?: boolean;
  full?: boolean;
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
