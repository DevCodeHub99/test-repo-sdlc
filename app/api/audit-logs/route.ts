import { getServerSession } from '@custom-auth/nextjs';
import { getAuthSecret } from '@/lib/env';
import { getPrisma } from '@/lib/prisma';
import { rbac } from '@/lib/rbac';

export async function GET(req: Request): Promise<Response> {
  let secret: string;
  try {
    secret = getAuthSecret({ required: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Server auth configuration error.';
    return Response.json({ error: message }, { status: 500 });
  }

  const session = await getServerSession(req, {
    secret,
    verifySession: async (s) => {
      if (!process.env.DATABASE_URL?.trim() || !s.jti) return true;
      const dbSession = await getPrisma().session.findUnique({ where: { id: s.jti } });
      return Boolean(dbSession && dbSession.expiresAt > new Date());
    },
  });

  if (!session) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!process.env.DATABASE_URL?.trim()) {
    return Response.json({ auditLogs: [], scope: rbac.hasPermission(session.user, 'read:audit:all') ? 'all' : 'own' });
  }

  const canReadAll = rbac.hasPermission(session.user, 'read:audit:all');
  const prisma = getPrisma();

  try {
    const auditLogs = await prisma.auditLog.findMany({
      ...(canReadAll ? {} : { where: { userId: session.user.id } }),
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return Response.json({
      auditLogs,
      scope: canReadAll ? 'all' : 'own',
    });
  } catch (err) {
    console.error('[audit-logs] Failed to query audit logs:', err);
    return Response.json({ error: 'Failed to load audit logs.' }, { status: 500 });
  }
}
