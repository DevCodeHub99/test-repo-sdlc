'use client';

import { useCallback, useEffect, useState } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states';

interface AuditLogItem {
  id: string;
  outcome: string;
  event: string;
  email: string | null;
  errorMessage: string | null;
  createdAt: string;
}

const COLUMNS: Array<DataTableColumn<AuditLogItem>> = [
  {
    key: 'time',
    header: 'Time',
    className: 'whitespace-nowrap text-xs text-muted',
    render: (entry) => new Date(entry.createdAt).toLocaleString(),
  },
  {
    key: 'event',
    header: 'Event',
    render: (entry) => (
      <code className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
        {entry.event}
      </code>
    ),
  },
  {
    key: 'outcome',
    header: 'Outcome',
    render: (entry) => (
      <Badge variant={entry.outcome === 'success' ? 'success' : 'danger'}>
        {entry.outcome}
      </Badge>
    ),
  },
  {
    key: 'email',
    header: 'Account',
    className: 'font-mono text-xs text-muted',
    render: (entry) => entry.email ?? '—',
  },
  {
    key: 'details',
    header: 'Details',
    className: 'text-xs text-muted',
    render: (entry) => entry.errorMessage ?? '—',
  },
];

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
    <Card aria-labelledby="audit-heading">
      <CardHeader>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle id="audit-heading" className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>Audit log</span>
            </CardTitle>
            <Badge variant={scope === 'all' ? 'info' : 'default'}>
              {scope === 'all' ? 'All users (Admin)' : 'Your account'}
            </Badge>
          </div>
          <CardDescription>
            Recent authentication events with masked email PII.
          </CardDescription>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={loading}
          onClick={() => void loadLogs()}
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {error ? (
          <ErrorState
            title="Unable to load audit logs"
            message={error}
            onRetry={() => void loadLogs()}
          />
        ) : null}

        {loading ? (
          <div className="space-y-2" role="status" aria-label="Loading audit events">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : logs.length === 0 ? (
          <EmptyState
            icon={<Activity className="h-5 w-5" aria-hidden="true" />}
            title="No audit events recorded yet"
            description="Sign-in, passkey, MFA, and API key events will appear here."
          />
        ) : (
          <DataTable
            caption="Authentication audit log"
            columns={COLUMNS}
            rows={logs}
            getRowKey={(row) => row.id}
          />
        )}
      </CardContent>
    </Card>
  );
}
