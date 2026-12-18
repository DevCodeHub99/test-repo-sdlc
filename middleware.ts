import { withAuth } from '@custom-auth/nextjs';
import { getAuthSecret } from '@/lib/env';

export const PUBLIC_PATHS = [
  '/',
  '/login',
  '/register',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
  '/magic-link',
  '/api/auth',
];

export default async function middleware(request: Request): Promise<Response> {
  let secret: string;
  try {
    secret = getAuthSecret({ required: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Server auth configuration error.';
    if (new URL(request.url).pathname.startsWith('/api/')) {
      return Response.json({ error: message }, { status: 500 });
    }
    return new Response(message, { status: 500 });
  }

  return withAuth({
    secret,
    loginUrl: '/login',
    publicPaths: PUBLIC_PATHS,
  })(request);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
