'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { KeyRound, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CopyButton } from '@/components/ui/copy-button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Input, Label } from '@/components/ui/input';
import { Alert, EmptyState, ErrorState, Skeleton } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { getAllowedScopesForRole } from '@/lib/rbac';

interface ApiKeyItem {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  createdAt: string;
  expiresAt?: string;
  lastUsedAt?: string;
}

export function ApiKeysCard({ userRole }: { userRole: string }) {
  const availableScopes = getAllowedScopesForRole(userRole);
  const { toast } = useToast();

  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [keyName, setKeyName] = useState('');
  const [selectedScopes, setSelectedScopes] = useState<string[]>(['read:profile']);
  const [newlyCreatedSecret, setNewlyCreatedSecret] = useState<string | null>(null);
  const [pendingRevoke, setPendingRevoke] = useState<ApiKeyItem | null>(null);
  const [revoking, setRevoking] = useState(false);

  const loadKeys = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/api-keys', { credentials: 'include' });
      const data = (await res.json().catch(() => ({}))) as {
        apiKeys?: ApiKeyItem[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? 'Failed to load API keys.');
        return;
      }
      setKeys(data.apiKeys ?? []);
    } catch {
      setError('Network error while loading API keys.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/api-keys', { credentials: 'include' })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          apiKeys?: ApiKeyItem[];
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok) {
          setError(data.error ?? 'Failed to load API keys.');
          return;
        }
        setKeys(data.apiKeys ?? []);
      })
      .catch(() => {
        if (!cancelled) setError('Network error while loading API keys.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function toggleScope(scope: string) {
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((item) => item !== scope) : [...prev, scope]
    );
  }

  async function handleCreateKey(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (creating) return;
    setError(null);
    setNewlyCreatedSecret(null);

    const trimmedName = keyName.trim();
    if (!trimmedName) {
      setError('Enter a name for the API key.');
      return;
    }

    setCreating(true);
    try {
      const res = await fetch('/api/auth/api-keys', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          name: trimmedName,
          scopes: selectedScopes.length > 0 ? selectedScopes : ['read:profile'],
          expiresInDays: 90,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        key?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? 'Failed to create API key.');
        return;
      }
      setKeyName('');
      if (data.key) {
        setNewlyCreatedSecret(data.key);
      }
      toast({ title: 'API key created', variant: 'success' });
      await loadKeys();
    } catch {
      setError('Network error while creating API key.');
    } finally {
      setCreating(false);
    }
  }

  async function confirmRevokeKey() {
    if (!pendingRevoke) return;
    setRevoking(true);
    setError(null);
    try {
      const res = await fetch(`/api/auth/api-keys/${encodeURIComponent(pendingRevoke.id)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? 'Failed to revoke API key.');
        return;
      }
      toast({ title: 'API key revoked', variant: 'info' });
      setPendingRevoke(null);
      await loadKeys();
    } catch {
      setError('Network error while revoking API key.');
    } finally {
      setRevoking(false);
    }
  }

  return (
    <Card aria-labelledby="api-keys-heading">
      <CardHeader>
        <div className="space-y-1">
          <CardTitle id="api-keys-heading" className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>API keys</span>
          </CardTitle>
          <CardDescription>
            Create scoped API keys for programmatic access (SHA-256 hashed at rest).
          </CardDescription>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={loading}
          onClick={() => void loadKeys()}
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh
        </Button>
      </CardHeader>

      <CardContent className="space-y-5">
        {newlyCreatedSecret ? (
          <Alert variant="success">
            <div className="space-y-2">
              <p className="font-medium">
                Copy your API key now (you will not be able to view it again):
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <code className="rounded-md border border-success-border bg-surface px-2.5 py-1 font-mono text-xs text-foreground break-all">
                  {newlyCreatedSecret}
                </code>
                <CopyButton value={newlyCreatedSecret} label="Copy API key" />
              </div>
            </div>
          </Alert>
        ) : null}

        {error ? (
          <ErrorState
            title="API key error"
            message={error}
            onRetry={() => void loadKeys()}
          />
        ) : null}

        <form
          onSubmit={handleCreateKey}
          className="space-y-4 rounded-lg border border-border bg-surface-muted/35 p-4"
          noValidate
        >
          <div className="space-y-1.5">
            <Label htmlFor="api-key-name">Key name</Label>
            <Input
              id="api-key-name"
              type="text"
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              placeholder="CI deploy script"
              maxLength={100}
              required
            />
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-foreground">
              Permitted scopes ({userRole} role)
            </legend>
            <div className="flex flex-wrap gap-2">
              {availableScopes.map((scope) => (
                <label
                  key={scope}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-border-strong"
                >
                  <input
                    type="checkbox"
                    checked={selectedScopes.includes(scope)}
                    onChange={() => toggleScope(scope)}
                    className="h-3.5 w-3.5 accent-accent"
                  />
                  <span className="font-mono">{scope}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <Button type="submit" variant="primary" size="sm" loading={creating}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {creating ? 'Creating key…' : 'Create API key'}
          </Button>
        </form>

        {loading ? (
          <div className="space-y-2.5" role="status" aria-label="Loading API keys">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : keys.length === 0 ? (
          <EmptyState
            icon={<KeyRound className="h-5 w-5" aria-hidden="true" />}
            title="No active API keys"
            description="Create a scoped key above to authenticate scripts or services."
          />
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {keys.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-foreground">{item.name}</span>
                    <code className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-xs text-muted">
                      {item.prefix}…
                    </code>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
                    {item.scopes.map((s) => (
                      <Badge key={s} variant="outline" className="font-mono text-[11px]">
                        {s}
                      </Badge>
                    ))}
                    <span>· Created {new Date(item.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={() => setPendingRevoke(item)}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Revoke
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>

      <ConfirmDialog
        open={Boolean(pendingRevoke)}
        onOpenChange={(open) => {
          if (!open) setPendingRevoke(null);
        }}
        title="Revoke API key?"
        description={
          pendingRevoke
            ? `Requests using "${pendingRevoke.name}" (${pendingRevoke.prefix}…) will immediately fail.`
            : ''
        }
        confirmLabel="Revoke key"
        loading={revoking}
        onConfirm={confirmRevokeKey}
      />
    </Card>
  );
}
