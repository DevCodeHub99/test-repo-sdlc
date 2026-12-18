'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { useAuth, useSessions, useSignOut, type SessionInfo, type User } from '@custom-auth/react';
import { ApiKeysCard } from '@/components/ApiKeysCard';
import { AuditLogCard } from '@/components/AuditLogCard';
import { AuthShell } from '@/components/AuthShell';
import { SecuritySettingsCard } from '@/components/SecuritySettingsCard';
import { rbac } from '@/lib/rbac';

type DashboardUser = User & { mfaEnabled?: boolean };

export default function DashboardPage() {
  const router = useRouter();
  const { user, isLoading: authLoading, refresh } = useAuth<DashboardUser>();
  const {
    listSessions,
    revokeSession,
    revokeAllSessions,
    isLoading: sessionsLoading,
    error: sessionsError,
    clearError: clearSessionsError,
  } = useSessions('/api/auth');
  const { signOut, isLoading: signOutLoading, error: signOutError } = useSignOut();

  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [hasLoadedSessions, setHasLoadedSessions] = useState(false);

  const loadSessions = useCallback(async () => {
    clearSessionsError();
    try {
      const items = await listSessions();
      setSessions(items);
      setHasLoadedSessions(true);
    } catch {
      setHasLoadedSessions(true);
    }
  }, [clearSessionsError, listSessions]);

  useEffect(() => {
    if (authLoading || !user) return;
    let cancelled = false;
    clearSessionsError();
    listSessions()
      .then((items) => {
        if (!cancelled) {
          setSessions(items);
          setHasLoadedSessions(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHasLoadedSessions(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [authLoading, user, clearSessionsError, listSessions]);

  async function handleRevokeSession(sessionId: string, isCurrent: boolean) {
    try {
      await revokeSession(sessionId);
      if (isCurrent) {
        router.push('/login');
        router.refresh();
        return;
      }
      await loadSessions();
    } catch {
      // Error surfaced via sessionsError
    }
  }

  async function handleRevokeOtherSessions() {
    try {
      await revokeAllSessions(false);
      await loadSessions();
    } catch {
      // Error surfaced via sessionsError
    }
  }

  async function handleSignOut() {
    await signOut();
    router.push('/login');
    router.refresh();
  }

  if (authLoading) {
    return (
      <AuthShell>
        <section className="card" aria-labelledby="dashboard-heading">
          <h1 id="dashboard-heading">Account dashboard</h1>
          <p className="subtitle" role="status">
            Loading your session…
          </p>
        </section>
      </AuthShell>
    );
  }

  if (!user) {
    return (
      <AuthShell>
        <section className="card" aria-labelledby="dashboard-heading">
          <h1 id="dashboard-heading">Session required</h1>
          <p className="subtitle">
            Your session has expired or you are not signed in. Please sign in to continue.
          </p>
          <div className="cta-row">
            <Link href="/login" className="btn btn-primary">
              Sign in
            </Link>
            <button type="button" className="btn btn-secondary" onClick={() => void refresh()}>
              Retry session check
            </button>
          </div>
        </section>
      </AuthShell>
    );
  }

  const isAdmin = rbac.hasPermission(user, 'admin:access');

  return (
    <AuthShell>
      <div className="dashboard-stack">
        <section className="card" aria-labelledby="dashboard-heading">
          <div className="card-header">
            <div>
              <h1 id="dashboard-heading">Account dashboard</h1>
              <p className="subtitle" style={{ marginBottom: 0 }}>
                Signed in as {user.email}
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={signOutLoading}
              onClick={() => void handleSignOut()}
            >
              {signOutLoading ? 'Signing out…' : 'Sign out'}
            </button>
          </div>

          {signOutError ? (
            <div className="alert alert-error" role="alert">
              {signOutError}
            </div>
          ) : null}

          <dl className="kv-grid">
            <div className="kv-item">
              <dt>Name</dt>
              <dd>{user.name || 'Not set'}</dd>
            </div>
            <div className="kv-item">
              <dt>Email</dt>
              <dd>{user.email}</dd>
            </div>
            <div className="kv-item">
              <dt>Role</dt>
              <dd>
                <span className={isAdmin ? 'badge badge-success' : 'badge'}>{user.role}</span>
              </dd>
            </div>
            <div className="kv-item">
              <dt>User ID</dt>
              <dd>{user.id}</dd>
            </div>
          </dl>
        </section>

        <SecuritySettingsCard mfaEnabled={user.mfaEnabled} />

        <ApiKeysCard userRole={user.role} />

        <section className="card" aria-labelledby="sessions-heading">
          <div className="card-header">
            <div>
              <h2 id="sessions-heading">Active sessions</h2>
              <p className="subtitle" style={{ marginBottom: 0 }}>
                Manage devices currently signed in to your account.
              </p>
            </div>
            <div className="cta-row" style={{ marginTop: 0 }}>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={sessionsLoading}
                onClick={() => void loadSessions()}
              >
                Refresh
              </button>
              {sessions.length > 1 ? (
                <button
                  type="button"
                  className="btn btn-danger"
                  disabled={sessionsLoading}
                  onClick={() => void handleRevokeOtherSessions()}
                >
                  Revoke other sessions
                </button>
              ) : null}
            </div>
          </div>

          {sessionsError ? (
            <div className="alert alert-error" role="alert">
              {sessionsError}{' '}
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => void loadSessions()}
              >
                Retry
              </button>
            </div>
          ) : null}

          {!hasLoadedSessions && sessionsLoading ? (
            <p className="subtitle" role="status">
              Loading active sessions…
            </p>
          ) : sessions.length === 0 ? (
            <p className="subtitle">No active sessions found.</p>
          ) : (
            <ul className="session-list">
              {sessions.map((session) => (
                <li key={session.id} className="session-item">
                  <div>
                    <div>
                      <strong>Session {session.id.slice(0, 8)}</strong>{' '}
                      {session.current ? <span className="badge">Current session</span> : null}
                    </div>
                    <div className="form-hint">
                      Expires: {new Date(session.expiresAt).toLocaleString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-danger"
                    disabled={sessionsLoading}
                    onClick={() => void handleRevokeSession(session.id, session.current)}
                  >
                    {session.current ? 'Sign out this session' : 'Revoke'}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <AuditLogCard />
      </div>
    </AuthShell>
  );
}
