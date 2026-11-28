import React, { useEffect, useRef, useState } from 'react';
import type { WorkspaceData } from '../types';
import { compactMoney, getProject, getStage, QUOTE_STATUS_COLOR } from '../utils';
import { Icon } from './Icons';

interface SpotItem {
  title: string;
  sub: string;
  color: string;
  go: () => void;
}

export function Spotlight({
  data,
  pages,
  onClose,
  onNavigate,
  onOpenTask,
  onOpenLead,
  onOpenProject,
  onOpenQuote,
}: {
  data: WorkspaceData;
  pages: { id: string; name: string }[];
  onClose: () => void;
  onNavigate: (page: string) => void;
  onOpenTask: (id: string) => void;
  onOpenLead: (id: string) => void;
  onOpenProject: (id: string) => void;
  onOpenQuote: (id: string) => void;
}) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const cur = data.settings.currencySymbol || 'Rs';

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const all: SpotItem[] = [
    ...pages.map((p) => ({ title: p.name, sub: 'Go to page', color: '#0a84ff', go: () => onNavigate(p.id) })),
    ...data.tasks.map((t) => {
      const p = getProject(data, t.projectId);
      return { title: t.title, sub: `Task · ${p.name}`, color: p.color, go: () => onOpenTask(t.id) };
    }),
    ...data.leads.map((l) => {
      const s = getStage(data, l.stageId);
      return {
        title: l.company,
        sub: `Lead · ${s.name} · ${compactMoney(l.value, cur)}`,
        color: s.color,
        go: () => onOpenLead(l.id),
      };
    }),
    ...data.projects.map((p) => ({
      title: p.name,
      sub: 'Project',
      color: p.color,
      go: () => onOpenProject(p.id),
    })),
    ...data.quotes.map((x) => {
      const l = data.leads.find((ld) => ld.id === x.leadId);
      return {
        title: `${x.number} — ${l?.company || ''}`,
        sub: `Quotation · ${x.status}`,
        color: QUOTE_STATUS_COLOR[x.status] || '#8e8e93',
        go: () => onOpenQuote(x.id),
      };
    }),
  ];

  const query = q.toLowerCase().trim();
  const res = (query ? all.filter((r) => (r.title + ' ' + r.sub).toLowerCase().includes(query)) : all.slice(0, 7)).slice(
    0,
    9
  );

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSel((s) => Math.min(Math.max(0, res.length - 1), s + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSel((s) => Math.max(0, s - 1));
    } else if (e.key === 'Enter' && res[sel]) {
      e.preventDefault();
      onClose();
      res[sel].go();
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  return (
    <div className="spot" onKeyDown={onKeyDown}>
      <span className="si">
        <Icon name="search" size={18} />
      </span>
      <input
        ref={inputRef}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setSel(0);
        }}
        placeholder="Search tasks, leads, projects, quotations..."
        autoComplete="off"
      />
      <ul>
        {res.length === 0 ? (
          <li className="muted">No results</li>
        ) : (
          res.map((r, i) => (
            <li
              key={i}
              className={i === sel ? 'on' : ''}
              onMouseEnter={() => setSel(i)}
              onClick={() => {
                onClose();
                r.go();
              }}
            >
              <i className="dot" style={{ ['--c' as string]: r.color }} />
              <span style={{ flex: 1 }}>{r.title}</span>
              <span className="sm muted">{r.sub}</span>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
