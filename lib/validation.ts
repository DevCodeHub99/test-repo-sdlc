export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 72;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface RegisterValidationResult {
  valid: boolean;
  fieldErrors: Record<string, string>;
}

/**
 * Validates registration fields consistently across client and server boundaries.
 */
export function validateRegisterInput(input: {
  email?: unknown;
  password?: unknown;
  name?: unknown;
}): RegisterValidationResult {
  const fieldErrors: Record<string, string> = {};

  const email = typeof input.email === 'string' ? input.email.trim() : '';
  if (!email) {
    fieldErrors.email = 'Email address is required.';
  } else if (!EMAIL_RE.test(email)) {
    fieldErrors.email = 'Enter a valid email address.';
  }

  const password = typeof input.password === 'string' ? input.password : '';
  if (!password) {
    fieldErrors.password = 'Password is required.';
  } else if (password.length < MIN_PASSWORD_LENGTH) {
    fieldErrors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  } else if (password.length > MAX_PASSWORD_LENGTH) {
    fieldErrors.password = `Password must be ${MAX_PASSWORD_LENGTH} characters or fewer.`;
  }

  if (input.name !== undefined && input.name !== null) {
    if (typeof input.name !== 'string') {
      fieldErrors.name = 'Name must be text.';
    } else if (input.name.trim().length > 100) {
      fieldErrors.name = 'Name must be 100 characters or fewer.';
    }
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}

/**
 * Validates a safe relative callback path to prevent open-redirect attacks.
 */
export function sanitizeCallbackUrl(raw: string | null | undefined, fallback = '/dashboard'): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback;
  }
  return trimmed;
}
