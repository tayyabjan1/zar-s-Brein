import React, { useState } from 'react';
import { api } from '../api';
import type { AccessLevel, TeamMember, WorkspaceData } from '../types';
import { ALL_MODULES, canEditModule, defaultModuleAccess, getModuleAccess, parseDepartments } from '../utils';
import { Avatar, Chip, KpiCard } from '../components/Charts';

const ROLE_COLORS: Record<string, string> = {
  Admin: '#ff2d55',
  Manager: '#0a84ff',
  Member: '#34c759',
};

const LEVEL_COLORS: Record<AccessLevel, string> = {
  full: '#34c759',
  view: '#ff9f0a',
  none: '#8e8e93',
};

const LEVEL_LABELS: Record<AccessLevel, string> = {
  full: 'Full',
  view: 'View',
  none: 'None',
};

export function UsersView({
  data,
  sub,
  currentUser,
  openNewUserSignal,
  onClearNewUserSignal,
  onRefresh,
  onError,
}: {
  data: WorkspaceData;
  sub: string;
  currentUser: TeamMember;
  openNewUserSignal: boolean;
  onClearNewUserSignal: () => void;
  onRefresh: (msg?: string) => Promise<void>;
  onError: (msg: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [newDept, setNewDept] = useState('');
  const [editing, setEditing] = useState<TeamMember | null>(null);
  const [isNewModal, setIsNewModal] = useState(false);

  const departments = parseDepartments(data.settings);
  const canManageUsers = canEditModule(currentUser, 'users');

  const saveDepartments = async (next: string[], msg: string) => {
    try {
      await api.updateSettings({ ...data.settings, departments: next.join(',') });
      await onRefresh(msg);
    } catch (err) {
      onError((err as Error).message || 'Could not update departments');
    }
  };

  if (openNewUserSignal && !isNewModal && !editing && canManageUsers) {
    onClearNewUserSignal();
    setIsNewModal(true);
    setEditing({
      id: '',
      name: '',
      username: '',
      email: '',
      role: 'Team member',
      systemRole: 'Member',
      color: '#0071e3',
      isActive: true,
      moduleAccess: defaultModuleAccess('Member'),
    });
  } else if (openNewUserSignal && !canManageUsers) {
    onClearNewUserSignal();
  }

  const activeCount = data.team.filter((u) => u.isActive).length;
  const adminCount = data.team.filter((u) => u.systemRole === 'Admin').length;
  const managerCount = data.team.filter((u) => u.systemRole === 'Manager').length;

  const accessSummary = (u: TeamMember) => {
    if (u.systemRole === 'Admin') return 'All 9 modules (Full)';
    let full = 0;
    let view = 0;
    ALL_MODULES.forEach((m) => {
      const lvl = getModuleAccess(u, m.id);
      if (lvl === 'full') full++;
      else if (lvl === 'view') view++;
    });
    return `${full} full · ${view} view`;
  };

  const openEdit = (u: TeamMember) => {
    if (!canManageUsers) {
      onError('You have view-only access to Users.');
      return;
    }
    setIsNewModal(false);
    setEditing({
      ...u,
      moduleAccess:
        u.systemRole === 'Admin'
          ? defaultModuleAccess('Admin')
          : { ...defaultModuleAccess(u.systemRole), ...(u.moduleAccess || {}) },
    });
  };

  if (sub === 'roles') {
    return (
      <>
        <div className="card rise" style={{ padding: 6 }}>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  {ALL_MODULES.map((m) => (
                    <th key={m.id} style={{ textAlign: 'center' }}>
                      {m.label.split(' ')[0]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.team.map((u) => (
                  <tr key={u.id} className={canManageUsers ? 'click' : undefined} onClick={() => canManageUsers && openEdit(u)}>
                    <td>
                      <div className="row">
                        <Avatar name={u.name} color={u.color} size={26} />
                        <span style={{ fontWeight: 600 }}>{u.name}</span>
                      </div>
                    </td>
                    <td>
                      <Chip text={u.systemRole} color={ROLE_COLORS[u.systemRole] || '#8e8e93'} />
                    </td>
                    {ALL_MODULES.map((m) => {
                      const lvl = getModuleAccess(u, m.id);
                      return (
                        <td key={m.id} style={{ textAlign: 'center' }}>
                          <Chip text={LEVEL_LABELS[lvl]} color={LEVEL_COLORS[lvl]} />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <p className="sm muted" style={{ marginTop: 10 }}>
          <b>Admin</b> always has full access to every module. Click any user row to customize their per-module permissions (None / View / Full).
        </p>

        {editing && (
          <UserAccessSheet
            user={editing}
            departments={departments}
            isNew={isNewModal}
            isSelf={editing.id === currentUser.id}
            onClose={() => {
              setEditing(null);
              setIsNewModal(false);
            }}
            onSaved={async (msg) => {
              setEditing(null);
              setIsNewModal(false);
              await onRefresh(msg);
            }}
            onError={onError}
          />
        )}
      </>
    );
  }

  const filtered = data.team.filter(
    (u) =>
      (roleFilter === 'all' || u.systemRole === roleFilter) &&
      (deptFilter === 'all' || (u.department || 'General') === deptFilter) &&
      (!search || `${u.name} ${u.username} ${u.email} ${u.role} ${u.department || ''}`.toLowerCase().includes(search.toLowerCase()))
  );

  const fmtLastLogin = (iso?: string | null) => {
    if (!iso) return 'Never';
    const d = new Date(iso);
    return (
      d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) +
      ' ' +
      d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    );
  };

  return (
    <>
      <div className="grid g4" style={{ marginBottom: 16 }}>
        <KpiCard label="Total users" value={String(data.team.length)} detail="Across ZarsTech" color="#0a84ff" index={0} />
        <KpiCard
          label="Active accounts"
          value={String(activeCount)}
          detail={`${data.team.length - activeCount} inactive`}
          color="#34c759"
          index={1}
        />
        <KpiCard label="Admins" value={String(adminCount)} detail="Full access to all modules" color="#ff2d55" index={2} />
        <KpiCard label="Managers" value={String(managerCount)} detail="Custom module permissions" color="#ff9f0a" index={3} />
      </div>

      {/* Departments Manager */}
      <div className="card rise" style={{ marginBottom: 14, padding: '12px 16px' }}>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <b style={{ fontSize: 13.5 }}>Departments</b>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', flex: 1 }}>
            {departments.map((d) => (
              <span
                key={d}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 10px',
                  borderRadius: 980,
                  fontSize: 12.5,
                  fontWeight: 500,
                  background: 'var(--bg-soft)',
                  border: '1px solid var(--line)',
                }}
              >
                {d}
                {canManageUsers && departments.length > 1 && (
                  <button
                    type="button"
                    style={{ border: 0, background: 'none', cursor: 'pointer', color: 'var(--muted)', padding: 0, fontSize: 13 }}
                    title={`Remove ${d}`}
                    onClick={() => saveDepartments(departments.filter((x) => x !== d), `Department "${d}" removed`)}
                  >
                    ×
                  </button>
                )}
              </span>
            ))}
          </div>
          {canManageUsers && (
            <form
              className="row"
              style={{ gap: 6 }}
              onSubmit={(e) => {
                e.preventDefault();
                const name = newDept.trim();
                if (!name) return;
                if (departments.some((x) => x.toLowerCase() === name.toLowerCase())) {
                  onError('Department already exists.');
                  return;
                }
                setNewDept('');
                saveDepartments([...departments, name], `Department "${name}" added`);
              }}
            >
              <input
                className="inp"
                style={{ width: 165, padding: '6px 10px', fontSize: 12.5 }}
                placeholder="New department..."
                value={newDept}
                onChange={(e) => setNewDept(e.target.value)}
              />
              <button className="btn pri sm" type="submit">
                + Add
              </button>
            </form>
          )}
        </div>
      </div>

      <div className="toolbar">
        <input
          className="inp s"
          type="search"
          placeholder="Search users..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="sel" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
          <option value="all">All roles</option>
          <option value="Admin">Admin</option>
          <option value="Manager">Manager</option>
          <option value="Member">Member</option>
        </select>
        <select className="sel" value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}>
          <option value="all">All departments</option>
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      <div className="card rise" style={{ padding: 6 }}>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Department</th>
                <th>Username</th>
                <th>Role</th>
                <th>Module Access</th>
                <th>Status</th>
                <th>Last Login</th>
                {canManageUsers && <th className="num">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={canManageUsers ? 7 : 6} className="empty">
                    No users match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((u) => {
                  const isMe = u.id === currentUser.id;
                  return (
                    <tr key={u.id} className={canManageUsers ? 'click' : undefined} onClick={() => canManageUsers && openEdit(u)}>
                      <td>
                        <div className="row">
                          <Avatar name={u.name} color={u.color} size={30} />
                          <div>
                            <div style={{ fontWeight: 600 }}>
                              {u.name} {isMe && <span className="sm muted">(You)</span>}
                            </div>
                            <div className="sm muted">{u.role}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <Chip text={u.department || 'General'} color="#5856d6" />
                      </td>
                      <td style={{ fontFamily: 'ui-monospace, monospace', fontSize: 13 }}>@{u.username}</td>
                      <td>
                        <Chip text={u.systemRole || 'Member'} color={ROLE_COLORS[u.systemRole] || '#8e8e93'} />
                      </td>
                      <td className="sm muted">{accessSummary(u)}</td>
                      <td>
                        <Chip text={u.isActive ? 'Active' : 'Inactive'} color={u.isActive ? '#34c759' : '#8e8e93'} />
                      </td>
                      <td className="sm muted nowrap">{fmtLastLogin(u.lastLoginAt)}</td>
                      {canManageUsers && (
                        <td className="num" onClick={(e) => e.stopPropagation()}>
                          <div className="row" style={{ justifyContent: 'flex-end', gap: 6 }}>
                            <button className="btn sm" onClick={() => openEdit(u)}>
                              Access & Edit
                            </button>
                            {!isMe && (
                              <button
                                className="btn sm"
                                onClick={async () => {
                                  try {
                                    await api.toggleUserActive(u.id);
                                    await onRefresh(u.isActive ? `${u.name} deactivated` : `${u.name} activated`);
                                  } catch (err) {
                                    onError((err as Error).message);
                                  }
                                }}
                              >
                                {u.isActive ? 'Disable' : 'Enable'}
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {editing && (
        <UserAccessSheet
          user={editing}
          departments={departments}
          isNew={isNewModal}
          isSelf={editing.id === currentUser.id}
          onClose={() => {
            setEditing(null);
            setIsNewModal(false);
          }}
          onSaved={async (msg) => {
            setEditing(null);
            setIsNewModal(false);
            await onRefresh(msg);
          }}
          onError={onError}
        />
      )}
    </>
  );
}

function UserAccessSheet({
  user,
  departments,
  isNew,
  isSelf,
  onClose,
  onSaved,
  onError,
}: {
  user: TeamMember;
  departments: string[];
  isNew: boolean;
  isSelf: boolean;
  onClose: () => void;
  onSaved: (msg: string) => Promise<void>;
  onError: (msg: string) => void;
}) {
  const [name, setName] = useState(user.name);
  const [username, setUsername] = useState(user.username);
  const [email, setEmail] = useState(user.email);
  const [role, setRole] = useState(user.role);
  const [department, setDepartment] = useState(user.department || departments[0] || 'General');
  const [systemRole, setSystemRole] = useState<TeamMember['systemRole']>(user.systemRole || 'Member');
  const [color, setColor] = useState(user.color || '#0071e3');
  const [password, setPassword] = useState('');
  const [access, setAccess] = useState<Record<string, AccessLevel>>(
    user.systemRole === 'Admin'
      ? defaultModuleAccess('Admin')
      : { ...defaultModuleAccess(user.systemRole), ...(user.moduleAccess || {}) }
  );
  const [saving, setSaving] = useState(false);

  const handleRoleChange = (nextRole: TeamMember['systemRole']) => {
    setSystemRole(nextRole);
    setAccess(defaultModuleAccess(nextRole));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !username.trim()) return onError('Name and username are required.');
    if (isNew && password.length < 4) return onError('Password must be at least 4 characters.');
    if (!isNew && password && password.length < 4) return onError('New password must be at least 4 characters.');
    setSaving(true);
    try {
      const finalAccess = systemRole === 'Admin' ? defaultModuleAccess('Admin') : access;
      if (isNew) {
        await api.createUser({
          name: name.trim(),
          username: username.trim().toLowerCase(),
          email: email.trim().toLowerCase(),
          role: role.trim() || 'Team member',
          department,
          systemRole,
          color,
          password,
          moduleAccess: finalAccess,
        });
        await onSaved(`User ${name.trim()} created`);
      } else {
        await api.updateUser(user.id, {
          name: name.trim(),
          username: username.trim().toLowerCase(),
          email: email.trim().toLowerCase(),
          role: role.trim() || 'Team member',
          department,
          systemRole,
          color,
          isActive: user.isActive,
          newPassword: password || undefined,
          moduleAccess: finalAccess,
        });
        await onSaved(`Updated access for ${name.trim()}`);
      }
    } catch (err) {
      onError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="sheetw">
        <form className="sheet" style={{ width: 'min(640px, 100%)' }} onSubmit={handleSubmit}>
          <h3>{isNew ? 'Add user & module access' : `Edit ${user.name}`}</h3>
          <div className="fgrid">
            <label>
              Full name
              <input value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
            <label>
              Username
              <input value={username} onChange={(e) => setUsername(e.target.value)} required />
            </label>
            <label>
              Email
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label>
              Job title
              <input value={role} onChange={(e) => setRole(e.target.value)} />
            </label>
            <label>
              Department
              <select value={department} onChange={(e) => setDepartment(e.target.value)}>
                {Array.from(new Set([...departments, department].filter(Boolean))).map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Role preset
              <select
                value={systemRole}
                onChange={(e) => handleRoleChange(e.target.value as TeamMember['systemRole'])}
              >
                <option value="Admin">Admin (Full access to all modules)</option>
                <option value="Manager">Manager (Customizable)</option>
                <option value="Member">Member (Customizable)</option>
              </select>
            </label>
            <label>
              Avatar colour
              <select value={color} onChange={(e) => setColor(e.target.value)}>
                <option value="#0071e3">Blue</option>
                <option value="#28b14c">Green</option>
                <option value="#af52de">Purple</option>
                <option value="#f08c00">Orange</option>
                <option value="#ff2d55">Pink</option>
                <option value="#2aa5bd">Teal</option>
              </select>
            </label>
            <label className="full">
              {isNew ? 'Password' : 'New password (leave blank to keep current)'}
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required={isNew}
              />
            </label>

            <div className="full" style={{ marginTop: 6 }}>
              <div className="row" style={{ marginBottom: 8 }}>
                <b style={{ fontSize: 13 }}>Module Access Permissions</b>
                <span className="sp" />
                {systemRole === 'Admin' && (
                  <Chip text="Admin has full access to every module" color="#34c759" />
                )}
              </div>

              <div
                style={{
                  border: '1px solid var(--line)',
                  borderRadius: 12,
                  overflow: 'hidden',
                  background: 'var(--card2)',
                }}
              >
                {ALL_MODULES.map((m, idx) => {
                  const val: AccessLevel = systemRole === 'Admin' ? 'full' : access[m.id] || 'none';
                  return (
                    <div
                      key={m.id}
                      className="row"
                      style={{
                        padding: '8px 12px',
                        borderTop: idx > 0 ? '1px solid var(--line)' : undefined,
                      }}
                    >
                      <span style={{ flex: 1, fontWeight: 500, fontSize: 13 }}>{m.label}</span>
                      <div
                        style={{
                          display: 'inline-flex',
                          background: 'var(--fill)',
                          borderRadius: 8,
                          padding: 2,
                          gap: 2,
                          opacity: systemRole === 'Admin' ? 0.65 : 1,
                        }}
                      >
                        {(['none', 'view', 'full'] as AccessLevel[]).map((lvl) => {
                          const on = val === lvl;
                          return (
                            <button
                              key={lvl}
                              type="button"
                              disabled={systemRole === 'Admin'}
                              onClick={() => setAccess((prev) => ({ ...prev, [m.id]: lvl }))}
                              style={{
                                border: 0,
                                borderRadius: 6,
                                padding: '4px 10px',
                                fontSize: 12,
                                fontWeight: on ? 600 : 500,
                                cursor: systemRole === 'Admin' ? 'default' : 'pointer',
                                background: on ? 'var(--card)' : 'transparent',
                                color: on ? LEVEL_COLORS[lvl] : 'var(--sub)',
                                boxShadow: on ? '0 1px 2px rgba(0,0,0,0.12)' : 'none',
                              }}
                            >
                              {LEVEL_LABELS[lvl]}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="sheet-act">
            {!isNew && !isSelf && (
              <button
                type="button"
                className="btn danger"
                onClick={async () => {
                  try {
                    await api.deleteUser(user.id);
                    await onSaved('User deleted');
                  } catch (err) {
                    onError((err as Error).message);
                  }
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
              {saving ? 'Saving...' : isNew ? 'Create user' : 'Save changes'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
