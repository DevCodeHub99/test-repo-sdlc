import { getServerSession } from '@custom-auth/nextjs';
import { getAuthSecret } from '@/lib/env';
import { getPrisma } from '@/lib/prisma';

async function authenticatePasskeyRequest(req: Request) {
  const secret = getAuthSecret({ required: true });
  return getServerSession(req, {
    secret,
    verifySession: async (s) => {
      if (!process.env.DATABASE_URL?.trim() || !s.jti) return true;
      const dbSession = await getPrisma().session.findUnique({ where: { id: s.jti } });
      return Boolean(dbSession && dbSession.expiresAt > new Date());
    },
  });
}

export async function GET(req: Request): Promise<Response> {
  try {
    const session = await authenticatePasskeyRequest(req);
    if (!session) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!process.env.DATABASE_URL?.trim()) {
      return Response.json({ passkeys: [] });
    }

    const passkeys = await getPrisma().authenticator.findMany({
      where: { userId: session.user.id },
      select: {
        credentialID: true,
        credentialDeviceType: true,
        credentialBackedUp: true,
        transports: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return Response.json({ passkeys });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load passkeys.';
    return Response.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: Request): Promise<Response> {
  try {
    const session = await authenticatePasskeyRequest(req);
    if (!session) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const url = new URL(req.url);
    const credentialID = url.searchParams.get('id')?.trim();
    if (!credentialID) {
      return Response.json({ error: 'Passkey id is required.' }, { status: 400 });
    }

    if (!process.env.DATABASE_URL?.trim()) {
      return Response.json({ error: 'Passkey not found.' }, { status: 404 });
    }

    const deleted = await getPrisma().authenticator.deleteMany({
      where: { credentialID, userId: session.user.id },
    });

    if (deleted.count === 0) {
      return Response.json({ error: 'Passkey not found.' }, { status: 404 });
    }

    return Response.json({ success: true, deletedId: credentialID });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete passkey.';
    return Response.json({ error: message }, { status: 500 });
  }
}
