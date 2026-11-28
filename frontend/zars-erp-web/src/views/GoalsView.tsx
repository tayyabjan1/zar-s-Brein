import type { Goal, WorkspaceData } from '../types';
import { fmtDate, getUser, GOAL_METRICS, goalFmt, goalInfo } from '../utils';
import { ActivityRings, Avatar, Chip, ProgressBar } from '../components/Charts';

export function GoalsView({
  data,
  sub,
  onEditGoal,
}: {
  data: WorkspaceData;
  sub: string;
  onEditGoal: (g: Goal) => void;
}) {
  const cur = data.settings.currencySymbol || 'Rs';
  const gs = data.goals.map((g) => ({ g, ...goalInfo(data, g) }));

  if (sub === 'overview') {
    return (
      <>
        <div className="grid g12">
          <div className="card rise" style={{ display: 'grid', placeItems: 'center', padding: 28 }}>
            <ActivityRings list={gs.slice(0, 4).map((x) => ({ p: x.p, c: x.g.color }))} size={250} sw={22} />
            <div className="legend" style={{ width: '100%', marginTop: 18 }}>
              {gs.slice(0, 4).map((x) => (
                <div key={x.g.id}>
                  <i className="dot" style={{ ['--c' as string]: x.g.color }} />
                  <span>{x.g.name}</span>
                  <span>{Math.round(x.p)}%</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
            {gs.map((x, i) => (
              <div
                key={x.g.id}
                className="card hov rise"
                style={{ ['--i' as string]: i + 1, cursor: 'pointer' }}
                onClick={() => onEditGoal(x.g)}
              >
                <div className="row">
                  <i className="dot" style={{ ['--c' as string]: x.g.color }} />
                  <span style={{ fontWeight: 600, flex: 1 }}>{x.g.name}</span>
                  <Chip text={x.ok ? 'On track' : 'Behind'} color={x.ok ? '#34c759' : '#ff9f0a'} />
                </div>
                <div
                  style={{
                    fontSize: 28,
                    fontWeight: 650,
                    letterSpacing: '-0.02em',
                    margin: '12px 0 2px',
                    color: x.g.color,
                  }}
                >
                  {Math.round(x.p)}%
                </div>
                <div className="sm muted" style={{ marginBottom: 10 }}>
                  {goalFmt(x.g, x.v, cur)} achieved of {goalFmt(x.g, x.g.target, cur)}
                </div>
                <div className="bar" style={{ position: 'relative', height: 8 }}>
                  <i style={{ width: `${Math.min(100, x.p)}%`, ['--c' as string]: x.g.color }} />
                  <span
                    style={{
                      position: 'absolute',
                      top: -3,
                      bottom: -3,
                      width: 2,
                      background: 'var(--ink)',
                      opacity: 0.5,
                      left: `${x.pace}%`,
                    }}
                    title="Expected pace today"
                  />
                </div>
                <div className="row sm muted" style={{ marginTop: 10 }}>
                  <span>
                    Remaining <b style={{ color: 'var(--ink)' }}>{goalFmt(x.g, x.rem, cur)}</b>
                  </span>
                  <span className="sp" />
                  <span>{x.left} days left</span>
                </div>
              </div>
            ))}
          </div>
        </div>
        <p className="sm muted">
          The thin marker on each bar shows where you should be today if progress were even across the period. Revenue,
          deals, installations and tasks update automatically from the other modules.
        </p>
      </>
    );
  }

  return (
    <div className="card rise" style={{ padding: 6 }}>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Goal</th>
              <th>Tracks</th>
              <th>Owner</th>
              <th>Period</th>
              <th className="num">Target</th>
              <th className="num">Achieved</th>
              <th className="num">Remaining</th>
              <th>Progress</th>
            </tr>
          </thead>
          <tbody>
            {gs.map(({ g, v, rem, p }) => {
              const u = getUser(data, g.ownerId);
              return (
                <tr key={g.id} className="click" onClick={() => onEditGoal(g)}>
                  <td style={{ fontWeight: 600 }}>
                    <span className="row">
                      <i className="dot" style={{ ['--c' as string]: g.color }} />
                      {g.name}
                    </span>
                  </td>
                  <td className="muted">{(GOAL_METRICS[g.metric] || g.metric).split(' (')[0]}</td>
                  <td>
                    <Avatar name={u.name} color={u.color} size={22} />
                  </td>
                  <td className="nowrap">
                    {fmtDate(g.startDate)} – {fmtDate(g.endDate)}
                  </td>
                  <td className="num">{goalFmt(g, g.target, cur)}</td>
                  <td className="num">{goalFmt(g, v, cur)}</td>
                  <td className="num">{goalFmt(g, rem, cur)}</td>
                  <td style={{ minWidth: 130 }}>
                    <div className="row">
                      <ProgressBar pct={p} color={g.color} flex />
                      <span className="sm muted">{Math.round(p)}%</span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
