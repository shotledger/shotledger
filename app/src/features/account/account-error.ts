// Why an email sign-in or sign-up failed, in words the Account & Sync screen
// shows (account.error.*); the web app's sign-in mirrors it (web/src/api.ts).
import { AuthError } from '@shotledger/shared';

export type AccountErrorKey =
  | 'invalidCredentials'
  | 'emailInUse'
  | 'weakPassword'
  | 'emailNotVerified'
  | 'signUpPending'
  | 'signUpClosed'
  | 'network'
  | 'unknown';

/**
 * better-auth answers 401/422 with a JSON body; the status is the reliable
 * part, and the code tells apart the refusals that need their own words.
 */
export function errorKeyFor(error: unknown, intent: 'signIn' | 'signUp'): AccountErrorKey {
  if (error instanceof AuthError) {
    if (error.code === 'EMAIL_NOT_VERIFIED') return 'emailNotVerified';
    if (error.code === 'SIGNUP_PENDING_VERIFICATION') return 'signUpPending';
    if (error.code === 'SIGNUP_CLOSED') return 'signUpClosed';
    if (error.status === 401 || error.status === 403) return 'invalidCredentials';
    if (error.status === 422 || error.status === 400) {
      return intent === 'signUp' ? 'emailInUse' : 'invalidCredentials';
    }
    if (error.status >= 500) return 'network';
    return 'unknown';
  }
  // No AuthError means no HTTP status came back at all — the request never
  // reached the server. See classifySyncError for why `instanceof TypeError`
  // is not a reliable test for that on React Native.
  return 'network';
}
