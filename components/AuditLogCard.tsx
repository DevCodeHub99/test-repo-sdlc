'use client';

import { useCallback, useEffect, useState } from 'react';

interface AuditLogItem {
  id: string;
  outcome: string;
  event: string;
  email: string | null;
  errorMessage: string | null;
  createdAt: string;
}

export function AuditLogCard() {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [scope, setScope] = useState<'own' | 'all'>('own');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/audit-logs', { credentials: 'include' });
      const data = (await res.json().catch(() => ({}))) as {
        auditLogs?: AuditLogItem[];
        scope?: 'own' | 'all';
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? 'Failed to load audit logs.');
        return;
      }
      setLogs(data.auditLogs ?? []);
      if (data.scope) setScope(data.scope);
    } catch {
      setError('Network error while loading audit logs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/audit-logs', { credentials: 'include' })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          auditLogs?: AuditLogItem[];
          scope?: 'own' | 'all';
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok) {
          setError(data.error ?? 'Failed to load audit logs.');
          return;
        }
        setLogs(data.auditLogs ?? []);
        if (data.scope) setScope(data.scope);
      })
      .catch(() => {
        if (!cancelled) setError('Network error while loading audit logs.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="card" aria-labelledby="audit-heading">
      <div className="card-header">
        <div>
          <h2 id="audit-heading">
            Audit log{' '}
            <span className="badge">{scope === 'all' ? 'All users (Admin)' : 'Your account'}</span>
          </h2>
          <p className="subtitle" style={{ marginBottom: 0 }}>
            Recent authentication events with masked PII.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={loading}
          onClick={() => void loadLogs()}
        >
          Refresh
        </button>
      </div>

      {error ? (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      ) : null}

      {loading ? (
        <p className="subtitle" role="status">
          Loading audit events…
        </p>
      ) : logs.length === 0 ? (
        <p className="subtitle">No audit events recorded yet.</p>
      ) : (
        <div className="table-wrap">
          <table className="audit-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Event</th>
                <th>Outcome</th>
                <th>Account</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((entry) => (
                <tr key={entry.id}>
                  <td>{new Date(entry.createdAt).toLocaleString()}</td>
                  <td>
                    <code>{entry.event}</code>
                  </td>
                  <td>
                    <span
                      className={
                        entry.outcome === 'success' ? 'badge badge-success' : 'badge badge-danger'
                      }
                    >
                      {entry.outcome}
                    </span>
                  </td>
                  <td>{entry.email ?? '—'}</td>
                  <td>{entry.errorMessage ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
