'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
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
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [keyName, setKeyName] = useState('');
  const [selectedScopes, setSelectedScopes] = useState<string[]>(['read:profile']);
  const [newlyCreatedSecret, setNewlyCreatedSecret] = useState<string | null>(null);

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
      await loadKeys();
    } catch {
      setError('Network error while creating API key.');
    } finally {
      setCreating(false);
    }
  }

  async function handleRevokeKey(id: string) {
    setError(null);
    try {
      const res = await fetch(`/api/auth/api-keys/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? 'Failed to revoke API key.');
        return;
      }
      await loadKeys();
    } catch {
      setError('Network error while revoking API key.');
    }
  }

  return (
    <section className="card" aria-labelledby="api-keys-heading">
      <div className="card-header">
        <div>
          <h2 id="api-keys-heading">API keys</h2>
          <p className="subtitle" style={{ marginBottom: 0 }}>
            Create scoped API keys for programmatic access (SHA-256 hashed at rest).
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={loading}
          onClick={() => void loadKeys()}
        >
          Refresh
        </button>
      </div>

      {newlyCreatedSecret ? (
        <div className="alert alert-success" role="status">
          <strong>Copy your API key now</strong> (you will not be able to view it again):{' '}
          <code className="code-chip">{newlyCreatedSecret}</code>
        </div>
      ) : null}

      {error ? (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      ) : null}

      <form onSubmit={handleCreateKey} style={{ marginBottom: '1.25rem' }} noValidate>
        <div className="form-group">
          <label htmlFor="api-key-name" className="form-label">
            Key name
          </label>
          <input
            id="api-key-name"
            type="text"
            className="form-input"
            value={keyName}
            onChange={(e) => setKeyName(e.target.value)}
            placeholder="CI deploy script"
            maxLength={100}
            required
          />
        </div>

        <fieldset style={{ border: 0, padding: 0, margin: '0 0 1rem' }}>
          <legend className="form-label" style={{ marginBottom: '0.5rem' }}>
            Permitted scopes ({userRole} role)
          </legend>
          <div className="scope-grid">
            {availableScopes.map((scope) => (
              <label key={scope} className="scope-option">
                <input
                  type="checkbox"
                  checked={selectedScopes.includes(scope)}
                  onChange={() => toggleScope(scope)}
                />
                <span>{scope}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <button type="submit" className="btn btn-secondary" disabled={creating}>
          {creating ? 'Creating key…' : 'Create API key'}
        </button>
      </form>

      {loading ? (
        <p className="subtitle" role="status">
          Loading API keys…
        </p>
      ) : keys.length === 0 ? (
        <p className="subtitle">No active API keys.</p>
      ) : (
        <ul className="session-list">
          {keys.map((item) => (
            <li key={item.id} className="session-item">
              <div>
                <div>
                  <strong>{item.name}</strong>{' '}
                  <code className="code-chip">{item.prefix}…</code>
                </div>
                <div className="form-hint">
                  Scopes: {item.scopes.join(', ') || 'none'} · Created{' '}
                  {new Date(item.createdAt).toLocaleDateString()}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => void handleRevokeKey(item.id)}
              >
                Revoke
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
