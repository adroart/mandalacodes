/**
 * Browser-side Better Auth client for customer accounts. Email one-time-code
 * sign-in (no passwords). The session is a cookie, so authenticated requests
 * to our own API just need credentials included — no bearer token.
 *
 * Talks to the catch-all handler at /api/auth/* (same origin).
 */

import { createAuthClient } from 'better-auth/react';
import { emailOTPClient } from 'better-auth/client/plugins';
import { clearAccountProfiles } from '../profile/storage';

export const authClient = createAuthClient({
  // Shared UI imports this client even when native account actions are disabled.
  // Better Auth requires an HTTP origin at construction, not capacitor://localhost.
  baseURL: import.meta.env.VITE_ORACLE_APP === 'true' ? 'https://mandalacodes.com' : undefined,
  basePath: '/api/auth',
  plugins: [emailOTPClient()],
});

/** Send a 6-digit sign-in code to the given email. */
export function sendSignInCode(email: string) {
  return authClient.emailOtp.sendVerificationOtp({ email, type: 'sign-in' });
}

/** Verify the code and create a session. */
export function verifySignInCode(email: string, otp: string) {
  return authClient.signIn.emailOtp({ email, otp });
}

/** Create an account with email + password. */
export function signUpWithPassword(email: string, password: string, name?: string) {
  return authClient.signUp.email({ email, password, name: name ?? '' });
}

/** Log in with email + password. */
export function signInWithPassword(email: string, password: string) {
  return authClient.signIn.email({ email, password });
}

/**
 * Coerce a post-login return target to a SAME-SITE relative path. Rejects
 * absolute URLs and protocol-relative (`//host`) / backslash tricks so the
 * OAuth `callbackURL` can never become an open redirect. Defense-in-depth:
 * Better Auth also checks it against trustedOrigins server-side.
 */
function safeReturnPath(path: string): string {
  if (typeof path !== 'string' || !path.startsWith('/')) return '/';
  if (path.startsWith('//') || path.startsWith('/\\') || path.includes('\\')) return '/';
  return path;
}

/** Continue with Google (redirects to Google, returns to the site). */
export function signInWithGoogle(callbackURL: string = '/') {
  return authClient.signIn.social({ provider: 'google', callbackURL: safeReturnPath(callbackURL) });
}

/** Sign out, clear the session cookie and forget the account's birth details on this device. */
export async function signOut() {
  const result = await authClient.signOut();
  if (!result.error) clearAccountProfiles();
  return result;
}
