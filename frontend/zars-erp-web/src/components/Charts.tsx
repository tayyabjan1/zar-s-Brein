import React from 'react';
import { compactMoney, money } from '../utils';

export function ProgressBar({ pct, color, flex }: { pct: number; color?: string; flex?: boolean }) {
  const clamped = Math.max(0, Math.min(100, pct || 0));
  return (
    <div className="bar" style={flex ? { flex: 1 } : undefined}>
      <i style={{ width: `${clamped}%`, ['--c' as string]: color || 'var(--blue)' }} />
    </div>
  );
}

export function Chip({ text, color }: { text: string; color: string }) {
  return (
    <span className="chip" style={{ ['--c' as string]: color }}>
      {text}
    </span>
  );
}

export function Avatar({ name, color, size = 26 }: { name: string; color: string; size?: number }) {
  const ini = (name || '?')
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return (
    <span className="av" style={{ ['--c' as string]: color, ['--s' as string]: `${size}px` }} title={name}>
      {ini}
    </span>
  );
}

export function KpiCard({
  label,
  value,
  detail,
  color,
  index = 0,
}: {
  label: string;
  value: string;
  detail: React.ReactNode;
  color?: string;
  index?: number;
}) {
  return (
    <div className="card kpi rise hov" style={{ ['--i' as string]: index }}>
      <div className="l">
        {color && <i className="dot" style={{ ['--c' as string]: color }} />}
        {label}
      </div>
      <div className="v">{value}</div>
      <div className="d">{detail}</div>
    </div>
  );
}

export function DonutChart({
  parts,
  center,
  sublabel,
}: {
  parts: { name: string; color: string; value: number; fmt?: string }[];
  center: string;
  sublabel: string;
}) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  let offset = 0;
  return (
    <div className="donut">
      <svg viewBox="0 0 120 120">
        <g transform="rotate(-90 60 60)">
          <circle r="48" cx="60" cy="60" className="track" />
          {parts
            .filter((p) => p.value > 0)
            .map((p, idx) => {
              const len = (p.value / total) * 100;
              const l = Math.max(len - 0.8, 0.1);
              const seg = (
                <circle
                  key={idx}
                  r="48"
                  cx="60"
                  cy="60"
                  pathLength={100}
                  className="rf"
                  stroke={p.color}
                  strokeDasharray={`${l} ${100 - l}`}
                  strokeDashoffset={-offset}
                />
              );
              offset += len;
              return seg;
            })}
        </g>
      </svg>
      <div className="dc">
        <b>{center}</b>
        <span>{sublabel}</span>
      </div>
    </div>
  );
}

export function Legend({ parts }: { parts: { name: string; color: string; value: number; fmt?: string }[] }) {
  return (
    <div className="legend">
      {parts.map((p, i) => (
        <div key={i}>
          <i className="dot" style={{ ['--c' as string]: p.color }} />
          <span>{p.name}</span>
          <span>{p.fmt ?? p.value}</span>
        </div>
      ))}
    </div>
  );
}

export function ActivityRings({
  list,
  size = 170,
  sw = 16,
}: {
  list: { p: number; c: string }[];
  size?: number;
  sw?: number;
}) {
  const gap = 4;
  return (
    <svg className="rings" viewBox={`0 0 ${size} ${size}`} width={size} height={size} style={{ maxWidth: '100%' }}>
      <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
        {list.map((r, i) => {
          const rad = size / 2 - sw / 2 - i * (sw + gap);
          if (rad <= 4) return null;
          return (
            <React.Fragment key={i}>
              <circle cx={size / 2} cy={size / 2} r={rad} stroke={r.c} strokeWidth={sw} className="rt" />
              <circle
                cx={size / 2}
                cy={size / 2}
                r={rad}
                stroke={r.c}
                strokeWidth={sw}
                pathLength={100}
                className="rf"
                strokeDasharray={`${Math.max(0.01, Math.min(r.p, 100))} 100`}
                style={{ animationDelay: `${200 + i * 140}ms` }}
              />
            </React.Fragment>
          );
        })}
      </g>
    </svg>
  );
}

const niceMax = (m: number) => {
  const p = 10 ** Math.floor(Math.log10(m || 1));
  const n = m / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
};

export function ColumnChart({
  labels,
  series,
  cur = 'Rs',
}: {
  labels: string[];
  series: { name: string; color: string; values: number[] }[];
  cur?: string;
}) {
  const W = 640;
  const H = 240;
  const pl = 56;
  const pr = 10;
  const pt = 10;
  const pb = 26;
  const iw = W - pl - pr;
  const ih = H - pt - pb;
  const max = niceMax(Math.max(1, ...series.flatMap((s) => s.values)));
  const gw = iw / Math.max(1, labels.length);
  const bw = Math.min(22, (gw * 0.7) / Math.max(1, series.length));

  return (
    <div className="fig">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        {[0, 1, 2, 3, 4].map((i) => {
          const y = pt + ih - (ih * i) / 4;
          return (
            <React.Fragment key={i}>
              <line x1={pl} x2={W - pr} y1={y} y2={y} className="gridline" />
              <text x={pl - 8} y={y + 4} textAnchor="end" className="ax">
                {compactMoney((max * i) / 4, cur).replace(`${cur} `, '')}
              </text>
            </React.Fragment>
          );
        })}
        {labels.map((lb, i) => {
          const cx = pl + gw * i + gw / 2;
          return (
            <g key={i}>
              {series.map((s, j) => {
                const v = s.values[i] || 0;
                const h = Math.max(0, (ih * v) / max);
                const x = cx - (bw * series.length) / 2 + j * bw + 1.5;
                return (
                  <rect
                    key={j}
                    className="gb"
                    x={x}
                    y={pt + ih - h}
                    width={Math.max(2, bw - 3)}
                    height={h}
                    rx={4}
                    fill={s.color}
                    style={{ animationDelay: `${i * 60 + j * 30}ms` }}
                  >
                    <title>{`${s.name} · ${lb}: ${money(v, cur)}`}</title>
                  </rect>
                );
              })}
              <text x={cx} y={H - 6} textAnchor="middle" className="ax">
                {lb}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
