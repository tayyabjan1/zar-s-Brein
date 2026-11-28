import React, { useState } from 'react';
import { api, getApiBase, setApiBase, setAuthToken } from '../api';
import type { TeamMember } from '../types';

export function LoginView({ onSuccess }: { onSuccess: (user: TeamMember) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showServer, setShowServer] = useState(false);
  const [serverUrl, setServerUrl] = useState(getApiBase());
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setError('Please enter your username or email and password.');
      return;
    }
    if (showServer) {
      setApiBase(serverUrl.trim());
    }
    setLoading(true);
    try {
      const res = await api.login(trimmedUser, password);
      setAuthToken(res.token, remember);
      onSuccess(res.user);
    } catch (err) {
      setError((err as Error).message || 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        display: 'grid',
        placeItems: 'center',
        minHeight: '100vh',
        padding: 20,
      }}
    >
      <div
        className="card rise"
        style={{
          width: 'min(410px, 100%)',
          padding: '34px 32px 28px',
          background: 'var(--glass)',
          backdropFilter: 'saturate(180%) blur(30px)',
          WebkitBackdropFilter: 'saturate(180%) blur(30px)',
          boxShadow: 'var(--sh2)',
          borderRadius: 20,
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <img
            src="/zarstech-logo.png"
            alt="ZarsTech"
            className="logo-adaptive"
            style={{
              width: 72,
              height: 72,
              objectFit: 'contain',
              background: 'transparent',
              marginBottom: 12,
            }}
          />
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, letterSpacing: '-0.025em' }}>Zar's Brain</h1>
          <p className="muted" style={{ margin: '4px 0 0', fontSize: 13 }}>
            Sign in to your ZarsTech workspace
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 13 }}>
          <label style={{ display: 'grid', gap: 5, fontSize: 12, color: 'var(--sub)', fontWeight: 500 }}>
            Username or email
            <input
              className="inp"
              style={{ width: '100%', padding: '10px 12px', fontSize: 15 }}
              placeholder="ceo@zarstech.com or username"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (error) setError(null);
              }}
              autoComplete="username"
              autoFocus
              required
            />
          </label>

          <label style={{ display: 'grid', gap: 5, fontSize: 12, color: 'var(--sub)', fontWeight: 500 }}>
            Password
            <input
              className="inp"
              type="password"
              style={{ width: '100%', padding: '10px 12px', fontSize: 15 }}
              placeholder="Enter password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError(null);
              }}
              autoComplete="current-password"
              required
            />
          </label>

          {showServer && (
            <label style={{ display: 'grid', gap: 5, fontSize: 12, color: 'var(--sub)', fontWeight: 500 }}>
              API Server URL (leave blank for standalone browser mode)
              <input
                className="inp"
                style={{ width: '100%', padding: '9px 12px', fontSize: 13 }}
                value={serverUrl}
                onChange={(e) => {
                  setServerUrl(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="http://localhost:5270 or blank"
              />
            </label>
          )}

          <div className="row" style={{ marginTop: 2 }}>
            <label className="row sm muted" style={{ cursor: 'pointer', gap: 7 }}>
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                style={{ width: 15, height: 15, accentColor: 'var(--blue)' }}
              />
              Keep me signed in
            </label>
            <span className="sp" />
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setShowServer((s) => {
                  if (!s) setServerUrl(getApiBase());
                  return !s;
                });
              }}
            >
              {showServer ? 'Hide server' : 'Server URL'}
            </button>
          </div>

          {error && (
            <div
              style={{
                background: 'color-mix(in srgb, var(--red) 12%, transparent)',
                color: 'var(--red)',
                padding: '9px 12px',
                borderRadius: 10,
                fontSize: 13,
                fontWeight: 500,
              }}
            >
              {error}
            </div>
          )}

          <button
            className="btn pri"
            disabled={loading}
            style={{ width: '100%', justifyContent: 'center', minHeight: 42, fontSize: 15, marginTop: 4 }}
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <div
          style={{
            marginTop: 20,
            paddingTop: 14,
            borderTop: '1px solid var(--line)',
            fontSize: 12,
            color: 'var(--sub)',
            textAlign: 'center',
          }}
        >
          ZarsTech Secure Workspace
        </div>
      </div>
    </div>
  );
}
