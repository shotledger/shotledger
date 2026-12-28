// Settings -> Account & sync (docs/specs/sync-app-spec.md §1). Email +
// password, or a passkey (#681): the backend's better-auth config enables
// emailAndPassword, passkey and the bearer plugin and configures no social
// provider, so there is no Google/Apple button to render that could work.
import { useCallback, useEffect, useState } from 'react';

import { db } from '@/db/client';
import { resetSyncState } from '@/db/queries/sync-store';
import { getPasskey } from '@/platform/passkey';
import { clearSessionToken, setSessionToken } from '@/platform/secure-store';
import { errorKeyFor, type AccountErrorKey } from '@/features/account/account-error';
import { passkeyErrorKey, type PasskeyErrorKey } from '@/features/account/passkey-error';
import { getAccountApi, loadSessionTokenCache, setSessionTokenCache } from '@/features/sync/client';
import {
  refreshPendingCount,
  requestSync,
  resetSyncController,
} from '@/features/sync/sync-controller';

export type { AccountErrorKey };

export interface AccountState {
  loading: boolean;
  signedIn: boolean;
  email: string | null;
  error: AccountErrorKey | null;
  /** Set after a sign-up the server wants confirmed: the address its link went to. */
  verifyEmailSentTo: string | null;
  /** Resolves to `verifyEmail` when the account must confirm its email before signing in. */
  signUp: (email: string, password: string) => Promise<'verifyEmail' | null>;
  signIn: (email: string, password: string) => Promise<void>;
  /** Resolves to why it failed, or null once signed in. A dismissed prompt is `cancelled`. */
  signInWithPasskey: () => Promise<PasskeyErrorKey | null>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<boolean>;
}

export function useAccount(): AccountState {
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [error, setError] = useState<AccountErrorKey | null>(null);
  const [verifyEmailSentTo, setVerifyEmailSentTo] = useState<string | null>(null);

  useEffect(() => {
    let canceled = false;
    void (async () => {
      const token = await loadSessionTokenCache();
      if (token === null) {
        if (!canceled) setLoading(false);
        return;
      }
      // A stored token can have been revoked (sign-out elsewhere, account
      // deleted); verify before claiming the user is signed in.
      const user = await getAccountApi()
        .currentUser()
        .catch(() => null);
      if (canceled) return;
      if (user === null) {
        setSessionTokenCache(null);
        await clearSessionToken();
      } else {
        setSignedIn(true);
        setEmail(user.email);
      }
      setLoading(false);
      void refreshPendingCount();
    })();
    return () => {
      canceled = true;
    };
  }, []);

  const finishSignIn = useCallback(async (token: string, userEmail: string) => {
    await setSessionToken(token);
    setSessionTokenCache(token);
    setSignedIn(true);
    setEmail(userEmail);
    void requestSync();
  }, []);

  const signUp = useCallback(
    async (address: string, password: string): Promise<'verifyEmail' | null> => {
      setLoading(true);
      setError(null);
      setVerifyEmailSentTo(null);
      try {
        const session = await getAccountApi().signUp(address.trim(), password, address.trim());
        if (session === null) {
          setVerifyEmailSentTo(address.trim());
          return 'verifyEmail';
        }
        await finishSignIn(session.token, session.email);
        return null;
      } catch (err) {
        setError(errorKeyFor(err, 'signUp'));
        return null;
      } finally {
        setLoading(false);
      }
    },
    [finishSignIn],
  );

  const signIn = useCallback(
    async (address: string, password: string) => {
      setLoading(true);
      setError(null);
      setVerifyEmailSentTo(null);
      try {
        const session = await getAccountApi().signIn(address.trim(), password);
        await finishSignIn(session.token, session.email);
      } catch (err) {
        setError(errorKeyFor(err, 'signIn'));
      } finally {
        setLoading(false);
      }
    },
    [finishSignIn],
  );

  const signInWithPasskey = useCallback(async (): Promise<PasskeyErrorKey | null> => {
    setLoading(true);
    setError(null);
    try {
      const api = getAccountApi();
      const ceremony = await api.passkeySignInOptions();
      const response = await getPasskey(ceremony.options);
      const session = await api.signInWithPasskey(ceremony, response);
      await finishSignIn(session.token, session.email);
      return null;
    } catch (err) {
      return passkeyErrorKey(err, 'signIn');
    } finally {
      setLoading(false);
    }
  }, [finishSignIn]);

  const forgetSession = useCallback(async () => {
    setSessionTokenCache(null);
    await clearSessionToken();
    // Cursors and queued changes belong to the account that produced them.
    // The logbook itself is untouched — the app stays fully usable offline.
    resetSyncState(db);
    resetSyncController();
    setSignedIn(false);
    setEmail(null);
  }, []);

  const signOut = useCallback(async () => {
    setLoading(true);
    try {
      await getAccountApi()
        .signOut()
        .catch(() => undefined); // a dead session is already signed out
      await forgetSession();
    } finally {
      setLoading(false);
    }
  }, [forgetSession]);

  const deleteAccount = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await getAccountApi().deleteAccount(false);
      await forgetSession();
      return true;
    } catch (err) {
      setError(errorKeyFor(err, 'signIn'));
      return false;
    } finally {
      setLoading(false);
    }
  }, [forgetSession]);

  return {
    loading,
    signedIn,
    email,
    error,
    verifyEmailSentTo,
    signUp,
    signIn,
    signInWithPasskey,
    signOut,
    deleteAccount,
  };
}
