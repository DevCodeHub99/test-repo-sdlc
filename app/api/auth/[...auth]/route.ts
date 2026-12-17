import { getAuth } from '@/lib/auth';
import { validateRegisterInput } from '@/lib/validation';

function isRegisterRequest(req: Request): boolean {
  const pathname = new URL(req.url).pathname.replace(/\/+$/, '');
  return req.method.toUpperCase() === 'POST' && pathname === '/api/auth/register';
}

export async function GET(req: Request): Promise<Response> {
  return getAuth().handleRequest(req);
}

export async function POST(req: Request): Promise<Response> {
  if (isRegisterRequest(req)) {
    const cloned = req.clone();
    let body: Record<string, unknown>;
    try {
      const parsed = await cloned.json();
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return Response.json(
          { error: 'Request body must be a JSON object.', fieldErrors: {} },
          { status: 400 }
        );
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return Response.json(
        { error: 'Invalid JSON request body.', fieldErrors: {} },
        { status: 400 }
      );
    }

    const validation = validateRegisterInput(body);
    if (!validation.valid) {
      const firstError = Object.values(validation.fieldErrors)[0] ?? 'Invalid registration input.';
      return Response.json(
        { error: firstError, fieldErrors: validation.fieldErrors },
        { status: 400 }
      );
    }
  }

  return getAuth().handleRequest(req);
}

export async function DELETE(req: Request): Promise<Response> {
  return getAuth().handleRequest(req);
}
