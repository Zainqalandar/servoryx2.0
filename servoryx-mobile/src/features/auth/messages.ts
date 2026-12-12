import { ApiError } from '../../services/http';

export function authMessage(error: unknown) {
  const code = error instanceof ApiError ? error.code : '';
  switch (code) {
    case 'INVALID_CREDENTIALS':
      return 'Check your email and password and try again.';
    case 'CONFLICT':
      return 'This email is already registered. Sign in to continue.';
    case 'AUDIENCE_MISMATCH':
      return 'This account belongs to a different Servoryx app.';
    case 'ACCOUNT_BLOCKED':
      return 'This account is blocked.';
    case 'NETWORK':
      return 'Could not reach Servoryx. Check your connection and try again.';
    case 'RATE_LIMITED':
      return 'Too many attempts. Wait a moment and try again.';
    case 'STORAGE':
      return 'Secure storage is unavailable. Unlock your device and try again.';
    case 'VALIDATION_ERROR':
      return 'Check the fields and try again.';
    default:
      return 'Servoryx is temporarily unavailable. Try again shortly.';
  }
}
