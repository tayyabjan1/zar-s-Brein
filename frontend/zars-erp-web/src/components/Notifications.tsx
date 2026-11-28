import { Icon } from './Icons';

export interface AppNotification {
  id: string;
  module: 'Leads' | 'Deal Closed' | 'Finance' | 'Tasks' | 'Quotations' | 'Proposals' | 'Goals' | 'Products' | 'Users';
  title: string;
  body: string;
  color: string;
  page: string;
  sub?: string;
  time: string;
  read: boolean;
}

export function playNotifyChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1174.66, now + 0.09);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  } catch {
    /* ignore audio restrictions */
  }
}

export function sendBrowserPush(title: string, body: string) {
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, {
        body,
        icon: '/zarstech-logo.jpg',
        silent: false,
      });
    }
  } catch {
    /* ignore */
  }
}

export function NotificationBanners({
  banners,
  onDismiss,
  onOpen,
}: {
  banners: AppNotification[];
  onDismiss: (id: string) => void;
  onOpen: (n: AppNotification) => void;
}) {
  if (!banners.length) return null;
  return (
    <div
      className="no-print"
      style={{
        position: 'fixed',
        top: 18,
        right: 20,
        zIndex: 80,
        display: 'grid',
        gap: 10,
        width: 'min(365px, calc(100vw - 32px))',
        pointerEvents: 'none',
      }}
    >
      {banners.map((n) => (
        <div
          key={n.id}
          onClick={() => onOpen(n)}
          style={{
            pointerEvents: 'auto',
            cursor: 'pointer',
            background: 'var(--glass)',
            backdropFilter: 'saturate(180%) blur(28px)',
            WebkitBackdropFilter: 'saturate(180%) blur(28px)',
            border: '1px solid var(--line)',
            borderRadius: 16,
            boxShadow: '0 14px 40px rgba(0,0,0,0.18), 0 1px 4px rgba(0,0,0,0.08)',
            padding: '12px 14px',
            display: 'flex',
            gap: 12,
            alignItems: 'flex-start',
            animation: 'rise 0.38s var(--spring) both',
          }}
        >
          <img
            src="/zarstech-logo.jpg"
            alt="ZarsTech"
            style={{
              width: 36,
              height: 36,
              borderRadius: 9,
              objectFit: 'cover',
              background: '#fff',
              border: '1px solid var(--line)',
              flex: 'none',
              marginTop: 1,
            }}
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="row" style={{ gap: 6, marginBottom: 2 }}>
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: n.color,
                  display: 'inline-block',
                  flex: 'none',
                }}
              />
              <span style={{ fontSize: 11, fontWeight: 600, color: n.color, textTransform: 'uppercase', letterSpacing: '.03em' }}>
                {n.module}
              </span>
              <span className="sp" />
              <span className="sm muted" style={{ fontSize: 11 }}>
                now
              </span>
            </div>
            <div style={{ fontWeight: 650, fontSize: 14, lineHeight: 1.25 }}>{n.title}</div>
            <div className="sm muted" style={{ marginTop: 2, lineHeight: 1.35 }}>
              {n.body}
            </div>
          </div>
          <button
            className="ib"
            style={{ width: 22, height: 22 }}
            onClick={(e) => {
              e.stopPropagation();
              onDismiss(n.id);
            }}
            aria-label="Dismiss notification"
          >
            <Icon name="x" size={11} />
          </button>
        </div>
      ))}
    </div>
  );
}

export function NotificationCenter({
  items,
  soundOn,
  onToggleSound,
  onMarkAllRead,
  onClear,
  onOpen,
  onClose,
  onRequestBrowserPush,
  pushPermission,
}: {
  items: AppNotification[];
  soundOn: boolean;
  onToggleSound: () => void;
  onMarkAllRead: () => void;
  onClear: () => void;
  onOpen: (n: AppNotification) => void;
  onClose: () => void;
  onRequestBrowserPush: () => void;
  pushPermission: string;
}) {
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <aside className="drawer" style={{ width: 'min(410px, calc(100vw - 24px))' }} aria-label="Notification Center">
        <div className="dh">
          <h3 style={{ margin: 0, fontSize: 18 }}>Notifications</h3>
          <span className="sp" />
          {items.some((x) => !x.read) && (
            <button className="link-btn" onClick={onMarkAllRead}>
              Mark all read
            </button>
          )}
          <button className="ib" onClick={onClose} aria-label="Close">
            <Icon name="x" size={14} />
          </button>
        </div>

        <div className="card" style={{ padding: 12, marginBottom: 14 }}>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button className="btn sm" onClick={onToggleSound}>
              Sound: {soundOn ? 'On' : 'Muted'}
            </button>
            {pushPermission !== 'granted' && pushPermission !== 'unsupported' && (
              <button className="btn sm pri" onClick={onRequestBrowserPush}>
                Enable OS Push
              </button>
            )}
            {pushPermission === 'granted' && (
              <span className="sm" style={{ color: 'var(--green)', fontWeight: 600 }}>
                ✓ OS Push Active
              </span>
            )}
            <span className="sp" />
            {items.length > 0 && (
              <button className="link-btn" style={{ color: 'var(--red)' }} onClick={onClear}>
                Clear
              </button>
            )}
          </div>
        </div>

        {items.length === 0 ? (
          <div className="empty">No notifications yet. Alerts for new leads, closings, payments, tasks & more appear here.</div>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {items.map((n) => (
              <div
                key={n.id}
                className="card hov"
                onClick={() => onOpen(n)}
                style={{
                  padding: '12px 14px',
                  cursor: 'pointer',
                  borderLeft: `3px solid ${n.color}`,
                  opacity: n.read ? 0.72 : 1,
                }}
              >
                <div className="row" style={{ gap: 6, marginBottom: 3 }}>
                  <span style={{ fontSize: 11, fontWeight: 600, color: n.color, textTransform: 'uppercase' }}>
                    {n.module}
                  </span>
                  {!n.read && <i className="dot" style={{ ['--c' as string]: 'var(--blue)', width: 6, height: 6 }} />}
                  <span className="sp" />
                  <span className="sm muted">{n.time}</span>
                </div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{n.title}</div>
                <div className="sm muted" style={{ marginTop: 2 }}>
                  {n.body}
                </div>
              </div>
            ))}
          </div>
        )}
      </aside>
    </>
  );
}
