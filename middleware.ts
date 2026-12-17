import { withAuth } from '@custom-auth/nextjs';
import { getAuthSecret } from '@/lib/env';

export const PUBLIC_PATHS = [
  '/',
  '/login',
  '/register',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
  '/api/auth',
];

export default withAuth({
  secret: getAuthSecret(),
  loginUrl: '/login',
  publicPaths: PUBLIC_PATHS,
});

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
