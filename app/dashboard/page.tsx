'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ChevronDown,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MonitorSmartphone,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { useAuth, useSessions, useSignOut, type SessionInfo, type User } from '@custom-auth/react';
import { ApiKeysCard } from '@/components/ApiKeysCard';
import { AuditLogCard } from '@/components/AuditLogCard';
import { AuthShell } from '@/components/AuthShell';
import { SecuritySettingsCard } from '@/components/SecuritySettingsCard';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Badge } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CopyButton } from '@/components/ui/copy-button';
import { ConfirmDialog } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Alert, EmptyState, ErrorState, Skeleton } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { rbac } from '@/lib/rbac';
import { cn } from '@/lib/utils';

type DashboardUser = User & { mfaEnabled?: boolean };
type DashboardSection = 'overview' | 'security' | 'sessions' | 'api-keys' | 'audit-logs';

const NAV_ITEMS: Array<{
  id: DashboardSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'security', label: 'Security', icon: ShieldCheck },
  { id: 'sessions', label: 'Sessions', icon: MonitorSmartphone },
  { id: 'api-keys', label: 'API Keys', icon: KeyRound },
  { id: 'audit-logs', label: 'Audit Logs', icon: Activity },
];

export default function DashboardPage() {
  const router = useRouter();
  const { toast } = useToast();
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

  const [activeSection, setActiveSection] = useState<DashboardSection>('overview');
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [hasLoadedSessions, setHasLoadedSessions] = useState(false);
  const [pendingRevokeSession, setPendingRevokeSession] = useState<SessionInfo | null>(null);
  const [confirmRevokeOthers, setConfirmRevokeOthers] = useState(false);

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

  async function handleConfirmRevokeSession() {
    if (!pendingRevokeSession) return;
    const target = pendingRevokeSession;
    try {
      await revokeSession(target.id);
      setPendingRevokeSession(null);
      if (target.current) {
        router.push('/login');
        router.refresh();
        return;
      }
      toast({ title: 'Session revoked', variant: 'info' });
      await loadSessions();
    } catch {
      // Surfaced via sessionsError
    }
  }

  async function handleConfirmRevokeOtherSessions() {
    try {
      await revokeAllSessions(false);
      setConfirmRevokeOthers(false);
      toast({ title: 'Other sessions revoked', variant: 'info' });
      await loadSessions();
    } catch {
      // Surfaced via sessionsError
    }
  }

  async function handleSignOut() {
    await signOut();
    router.push('/login');
    router.refresh();
  }

  if (authLoading) {
    return (
      <AuthShell variant="centered">
        <Card className="mx-auto max-w-2xl" aria-labelledby="dashboard-heading">
          <CardHeader>
            <CardTitle id="dashboard-heading">Account dashboard</CardTitle>
            <CardDescription role="status">Loading your session…</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
          </CardContent>
        </Card>
      </AuthShell>
    );
  }

  if (!user) {
    return (
      <AuthShell variant="centered">
        <Card className="mx-auto max-w-md" aria-labelledby="dashboard-heading">
          <CardHeader>
            <CardTitle id="dashboard-heading">Session required</CardTitle>
            <CardDescription>
              Your session has expired or you are not signed in. Please sign in to continue.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Link href="/login" className={buttonClasses({ variant: 'primary' })}>
              Sign in
            </Link>
            <Button type="button" variant="secondary" onClick={() => void refresh()}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry session check
            </Button>
          </CardContent>
        </Card>
      </AuthShell>
    );
  }

  const isAdmin = rbac.hasPermission(user, 'admin:access');

  return (
    <div className="flex min-h-dvh flex-col bg-bg text-foreground">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Workspace Top Bar */}
      <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-foreground no-underline"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>Auth Portal</span>
            </Link>
            <span className="hidden text-border sm:inline">/</span>
            <span className="hidden text-xs font-medium text-muted sm:inline">IAM Console</span>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="secondary" size="sm" className="gap-1.5">
                  <UserIcon className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                  <span className="max-w-[140px] truncate">{user.email}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <div className="px-2.5 py-1.5">
                  <p className="text-xs font-medium text-foreground">{user.name || user.email}</p>
                  <p className="text-[11px] text-muted">Role: {user.role}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => setActiveSection('security')}>
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Security settings
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setActiveSection('sessions')}>
                  <MonitorSmartphone className="h-3.5 w-3.5" aria-hidden="true" />
                  Active sessions
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  disabled={signOutLoading}
                  onSelect={() => void handleSignOut()}
                  className="text-danger-text focus:text-danger-text"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  {signOutLoading ? 'Signing out…' : 'Sign out'}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12 lg:py-8">
        {/* Sidebar Navigation (Desktop) + Horizontal Nav (Mobile) */}
        <aside className="lg:col-span-3" aria-label="Dashboard sections">
          <nav className="flex gap-1 overflow-x-auto pb-2 lg:flex-col lg:pb-0">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors cursor-pointer',
                    active
                      ? 'bg-surface text-foreground shadow-sm border border-border'
                      : 'text-muted hover:bg-surface-muted/60 hover:text-foreground border border-transparent'
                  )}
                >
                  <Icon className={cn('h-4 w-4', active ? 'text-accent' : 'text-muted')} aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.id === 'sessions' && hasLoadedSessions ? (
                    <Badge className="ml-auto hidden lg:inline-flex">{sessions.length}</Badge>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div className="mt-6 hidden rounded-xl border border-border bg-surface p-4 lg:block">
            <p className="text-xs font-medium text-foreground">Quick sign out</p>
            <p className="mt-1 text-xs text-muted">
              End your current browser session immediately.
            </p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="mt-3 w-full"
              loading={signOutLoading}
              onClick={() => void handleSignOut()}
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              {signOutLoading ? 'Signing out…' : 'Sign out'}
            </Button>
          </div>
        </aside>

        {/* Main Workspace Content */}
        <main id="main-content" tabIndex={-1} className="space-y-6 lg:col-span-9">
          {signOutError ? <Alert variant="error">{signOutError}</Alert> : null}

          {activeSection === 'overview' ? (
            <div className="space-y-6">
              <Card aria-labelledby="dashboard-heading">
                <CardHeader>
                  <div className="space-y-1">
                    <h1
                      id="dashboard-heading"
                      className="text-xl font-semibold tracking-tight text-foreground"
                    >
                      Account overview
                    </h1>
                    <CardDescription>Signed in as {user.email}</CardDescription>
                  </div>
                  <Badge variant={isAdmin ? 'success' : 'default'}>{user.role}</Badge>
                </CardHeader>

                <CardContent>
                  <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-lg border border-border bg-surface-muted/35 p-3.5">
                      <dt className="text-xs font-medium text-muted">Name</dt>
                      <dd className="mt-1 text-sm font-medium text-foreground">
                        {user.name || 'Not set'}
                      </dd>
                    </div>
                    <div className="rounded-lg border border-border bg-surface-muted/35 p-3.5">
                      <dt className="text-xs font-medium text-muted">Email</dt>
                      <dd className="mt-1 text-sm font-medium text-foreground break-all">
                        {user.email}
                      </dd>
                    </div>
                    <div className="rounded-lg border border-border bg-surface-muted/35 p-3.5">
                      <dt className="text-xs font-medium text-muted">Two-factor authentication</dt>
                      <dd className="mt-1">
                        <Badge variant={user.mfaEnabled ? 'success' : 'warning'}>
                          {user.mfaEnabled ? 'TOTP Enabled' : 'Not configured'}
                        </Badge>
                      </dd>
                    </div>
                    <div className="rounded-lg border border-border bg-surface-muted/35 p-3.5">
                      <dt className="text-xs font-medium text-muted">User ID</dt>
                      <dd className="mt-1 flex items-center justify-between gap-2">
                        <code className="truncate font-mono text-xs text-foreground">{user.id}</code>
                        <CopyButton value={user.id} label="Copy ID" />
                      </dd>
                    </div>
                  </dl>
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Security &amp; MFA</CardTitle>
                    <CardDescription>
                      Manage WebAuthn passkeys and 6-digit TOTP verification.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setActiveSection('security')}
                    >
                      Manage security
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Active sessions</CardTitle>
                    <CardDescription>
                      {hasLoadedSessions
                        ? `${sessions.length} active session${sessions.length === 1 ? '' : 's'} on this account.`
                        : 'Inspect and revoke signed-in devices.'}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setActiveSection('sessions')}
                    >
                      View sessions
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </div>
          ) : null}

          {activeSection === 'security' ? (
            <SecuritySettingsCard mfaEnabled={user.mfaEnabled} />
          ) : null}

          {activeSection === 'sessions' ? (
            <Card aria-labelledby="sessions-heading">
              <CardHeader>
                <div className="space-y-1">
                  <CardTitle id="sessions-heading" className="flex items-center gap-2">
                    <MonitorSmartphone className="h-4 w-4 text-accent" aria-hidden="true" />
                    <span>Active sessions</span>
                  </CardTitle>
                  <CardDescription>
                    Manage devices currently signed in to your account.
                  </CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={sessionsLoading}
                    onClick={() => void loadSessions()}
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Refresh
                  </Button>
                  {sessions.length > 1 ? (
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      disabled={sessionsLoading}
                      onClick={() => setConfirmRevokeOthers(true)}
                    >
                      Revoke other sessions
                    </Button>
                  ) : null}
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                {sessionsError ? (
                  <ErrorState
                    title="Unable to load sessions"
                    message={sessionsError}
                    onRetry={() => void loadSessions()}
                  />
                ) : null}

                {!hasLoadedSessions && sessionsLoading ? (
                  <div className="space-y-2.5" role="status" aria-label="Loading active sessions">
                    <Skeleton className="h-14 w-full" />
                    <Skeleton className="h-14 w-full" />
                  </div>
                ) : sessions.length === 0 ? (
                  <EmptyState
                    icon={<MonitorSmartphone className="h-5 w-5" aria-hidden="true" />}
                    title="No active sessions found"
                    description="Active device sessions will appear here."
                  />
                ) : (
                  <ul className="divide-y divide-border rounded-lg border border-border">
                    {sessions.map((session) => (
                      <li
                        key={session.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-medium text-foreground">
                              Session {session.id.slice(0, 8)}
                            </span>
                            {session.current ? <Badge variant="info">Current session</Badge> : null}
                          </div>
                          <p className="text-xs text-muted">
                            Expires {new Date(session.expiresAt).toLocaleString()}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          disabled={sessionsLoading}
                          onClick={() => setPendingRevokeSession(session)}
                        >
                          {session.current ? 'Sign out this session' : 'Revoke'}
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          ) : null}

          {activeSection === 'api-keys' ? <ApiKeysCard userRole={user.role} /> : null}

          {activeSection === 'audit-logs' ? <AuditLogCard /> : null}
        </main>
      </div>

      <ConfirmDialog
        open={Boolean(pendingRevokeSession)}
        onOpenChange={(open) => {
          if (!open) setPendingRevokeSession(null);
        }}
        title={pendingRevokeSession?.current ? 'Sign out of this session?' : 'Revoke session?'}
        description={
          pendingRevokeSession?.current
            ? 'You will be signed out and redirected to the sign-in page.'
            : 'That device will be signed out immediately and must authenticate again.'
        }
        confirmLabel={pendingRevokeSession?.current ? 'Sign out' : 'Revoke session'}
        loading={sessionsLoading}
        onConfirm={handleConfirmRevokeSession}
      />

      <ConfirmDialog
        open={confirmRevokeOthers}
        onOpenChange={setConfirmRevokeOthers}
        title="Revoke all other sessions?"
        description="Every other signed-in device will be logged out immediately. Your current session will remain active."
        confirmLabel="Revoke other sessions"
        loading={sessionsLoading}
        onConfirm={handleConfirmRevokeOtherSessions}
      />
    </div>
  );
}
